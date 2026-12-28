import { DemandListItem, Order, Product, SystemSettings } from '../types';
import { DEFAULT_PRODUCT_IMAGE, resolveProductImage, resolveProductFallbackImage } from '../utils/imageUtils';
import {
  computeDemandItemBreakdown,
  formatDemandItemTotalLabel,
  formatDemandPackLabel,
  getPackUnitAt
} from '../utils/demandFormat';
import {
  formatWeightKgGram,
  formatWeightedBillLine,
  getItemRatePerKg,
  isWeightedKgItem
} from '../utils/weightBilling';

/**
 * Clean phone number to Pakistani international standard (e.g., 923001234567)
 */
export function cleanPhoneNumber(phone?: string): string {
  if (!phone) return '923214650552';
  let clean = phone.replace(/\D/g, '');
  if (clean.startsWith('0')) {
    clean = '92' + clean.slice(1);
  }
  return clean;
}

function sanitizeBrandText(text?: string): string {
  return (text || '').replace(/fresh\s*qoot/gi, 'Dogar Sabzi');
}

function getReceiptPaymentCredentials(settings: SystemSettings) {
  const clean = (v?: string) => sanitizeBrandText(v).trim();
  const isLegacy = (v?: string) => {
    const c = clean(v);
    return (
      !c ||
      c.includes('(Dogar Sabzi)') ||
      c.includes('0321-8823388') ||
      c.includes('03218823388') ||
      c.includes('(Name: Alam Sher)')
    );
  };

  return {
    bankName: clean(settings.bankName) || 'MCB Bank',
    bankAccountTitle: clean(settings.bankAccountTitle) || 'Alam Sher',
    bankAccountNumber: clean(settings.bankAccountNumber) || '1166043241000889',
    jazzCashNumber: isLegacy(settings.jazzCashNumber) ? '03008540545' : clean(settings.jazzCashNumber),
    jazzCashAccountTitle: clean(settings.jazzCashAccountTitle) || 'Alam Sher'
  };
}

function drawMcbBankLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  // Deep MCB Green rounded badge
  ctx.fillStyle = '#005A31';
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 10);
  ctx.fill();

  // Subtle inner gold border accent
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x + 2.5, y + 2.5, size - 5, size - 5, 8);
  ctx.stroke();

  // Gold header bar strip at top inside badge
  ctx.fillStyle = '#EAB308';
  ctx.beginPath();
  ctx.roundRect(x + 7, y + 7, size - 14, 5, 2.5);
  ctx.fill();

  // MCB bold wordmark
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MCB', x + size / 2, y + size * 0.52);

  // BANK sub-label
  ctx.fillStyle = '#FDE047';
  ctx.font = 'bold 8px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('BANK', x + size / 2, y + size * 0.78);
  ctx.restore();
}

function drawJazzCashLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  // JazzCash Crimson/Maroon rounded badge
  ctx.fillStyle = '#9F1239';
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 10);
  ctx.fill();

  // Dynamic gold/amber corner arc
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(x + size - 8, y + 10, 6, 0, Math.PI * 2);
  ctx.fill();

  // Subtle diagonal gold underline
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.roundRect(x + 8, y + size - 10, size - 16, 3.5, 2);
  ctx.fill();

  // "Jazz" white
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Jazz', x + size / 2 - 2, y + size * 0.36);

  // "Cash" vibrant amber-yellow
  ctx.fillStyle = '#FACC15';
  ctx.font = '900 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Cash', x + size / 2 + 1, y + size * 0.63);
  ctx.restore();
}

const MCB_LOGO_PATH = '/images/mcb-logo.png';
const JAZZCASH_LOGO_PATH = '/images/jazzcash-logo.png';

function drawContainedLogoCard(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  borderColor: string
) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 10);
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const pad = 6;
  const maxDim = size - pad * 2;
  const nw = img.naturalWidth || maxDim;
  const nh = img.naturalHeight || maxDim;
  const scale = Math.min(maxDim / nw, maxDim / nh);
  const drawW = nw * scale;
  const drawH = nh * scale;
  const drawX = x + (size - drawW) / 2;
  const drawY = y + (size - drawH) / 2;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();
}

/**
 * High-definition Canvas 2D renderer for Dogar Sabzi Receipts.
 * Includes prominent bottom MCB Bank + JazzCash payment boxes with logos.
 */
export function drawReceiptToCanvas(
  order: Order,
  settings: SystemSettings,
  logos?: { mcbLogo?: HTMLImageElement | null; jazzCashLogo?: HTMLImageElement | null }
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const width = 800; // Sharp high-res width

  const itemsBlockHeight = order.items.reduce(
    (sum, item) => sum + (isWeightedKgItem(item) ? 48 : 32),
    0
  );
  const hasDiscount = Boolean(order.discount && order.discount > 0);
  const lastBaselineY = 918 + (hasDiscount ? 26 : 0) + itemsBlockHeight;
  const totalHeight = lastBaselineY + 38;

  canvas.width = width;
  canvas.height = totalHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, totalHeight);

  // Outer border with subtle card feel
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, width - 20, totalHeight - 20);

  let y = 45;

  // 1. Logo Badge
  const badgeSize = 56;
  const badgeX = (width - badgeSize) / 2;
  ctx.fillStyle = '#16834a';
  ctx.beginPath();
  ctx.roundRect(badgeX, y, badgeSize, badgeSize, 14);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DS', width / 2, y + badgeSize / 2);

  y += badgeSize + 22;

  // Brand Name
  ctx.fillStyle = '#16834a';
  ctx.font = 'bold 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Dogar Sabzi', width / 2, y);

  y += 24;

  // Tagline
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(sanitizeBrandText(settings.tagline) || 'Multan Chungi Sabzi Mandi', width / 2, y);

  y += 20;

  // Address & Hubs
  ctx.fillStyle = '#64748b';
  ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `${sanitizeBrandText(settings.address) || 'Multan Chungi Sabzi Mandi, Lahore'} · WhatsApp / Call: ${settings.phone || '0321-8823388'}`,
    width / 2,
    y
  );

  y += 25;

  // Helper function for dashed divider
  const drawDashedLine = (currY: number) => {
    ctx.save();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(35, currY);
    ctx.lineTo(width - 35, currY);
    ctx.stroke();
    ctx.restore();
  };

  drawDashedLine(y);
  y += 26;

  // 2. Order Metadata Grid
  ctx.textAlign = 'left';
  const leftColX = 40;
  const rightColX = width - 40;
  const lineSpacing = 26;

  const drawRow = (label: string, val: string, isGreen = false, isBold = false) => {
    ctx.fillStyle = '#64748b';
    ctx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, leftColX, y);

    ctx.fillStyle = isGreen ? '#16834a' : '#0f172a';
    ctx.font = `${isBold ? 'bold' : '500'} 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(val, rightColX, y);

    y += lineSpacing;
  };

  const formattedDate = new Date(order.orderDate || order.createdAt).toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });

  drawRow('Order ID:', order.id, false, true);
  drawRow('Date & Time:', formattedDate);
  drawRow('Customer:', order.customerName, false, true);
  drawRow('Contact:', order.customerPhone || 'N/A');
  drawRow('Area:', order.deliveryArea || 'Lahore');
  drawRow('Address:', order.deliveryAddress || 'Standard Delivery');
  drawRow('Dispatch Slot:', order.deliverySlot || 'Regular (5:00 AM - 11:00 AM)', true, true);

  y += 6;
  drawDashedLine(y);
  y += 26;

  // 3. Table Header
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(35, y - 18, width - 70, 32);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VEGETABLE', 45, y + 2);

  ctx.textAlign = 'center';
  ctx.fillText('UNIT', 450, y + 2);
  ctx.fillText('QTY', 540, y + 2);

  ctx.textAlign = 'right';
  ctx.fillText('PRICE', 670, y + 2);
  ctx.fillText('TOTAL', width - 45, y + 2);

  y += 28;

  // 4. Item Rows
  order.items.forEach((item, index) => {
    const weighted = isWeightedKgItem(item);
    const rowHeight = weighted ? 48 : 32;

    if (index % 2 === 1) {
      ctx.fillStyle = '#fafbfc';
      ctx.fillRect(35, y - 16, width - 70, rowHeight - 2);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

    let displayName = item.productName;
    if (displayName.length > 34) {
      displayName = displayName.substring(0, 32) + '...';
    }
    ctx.fillText(displayName, 45, y + 2);

    if (weighted) {
      const ratePerKg = getItemRatePerKg(item);
      const roundedTotal = Math.round(item.total);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#475569';
      ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('KG', 450, y + 2);

      ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(formatWeightKgGram(item.customWeight!), 540, y + 2);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#475569';
      ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`Rs. ${Math.round(ratePerKg).toLocaleString('en-PK')}/KG`, 670, y + 2);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`Rs. ${roundedTotal.toLocaleString('en-PK')}`, width - 45, y + 2);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748b';
      ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(
        formatWeightedBillLine(item.productName, item.customWeight!, ratePerKg, roundedTotal),
        45,
        y + 20
      );
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#475569';
      ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(item.selectedUnit, 450, y + 2);

      ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(String(item.quantity), 540, y + 2);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#475569';
      ctx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`Rs. ${item.unitPrice}`, 670, y + 2);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`Rs. ${item.total}`, width - 45, y + 2);
    }

    y += rowHeight;
  });

  y += 6;
  drawDashedLine(y);
  y += 26;

  // 5. Financial Summary
  drawRow('Subtotal:', `Rs. ${order.subtotal}`);
  if (hasDiscount) {
    drawRow('Discount:', `- Rs. ${order.discount}`, false, false);
  }

  // Payable to Dogar Sabzi in Bold Green
  ctx.fillStyle = '#16834a';
  ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Vegetable Total (Payable to Dogar Sabzi):', leftColX, y);
  ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Rs. ${order.vegetableTotal}`, rightColX, y);
  y += lineSpacing + 2;

  if (order.deliveryCharges && order.deliveryCharges > 0) {
    drawRow('Delivery Charges (Included in Bill):', `Rs. ${order.deliveryCharges}`);
  } else {
    drawRow('Delivery Charges:', 'Separate (not in bill)');
  }

  // Grand Total Banner
  ctx.fillStyle = '#f0fdf4';
  ctx.fillRect(35, y - 18, width - 70, 36);
  ctx.strokeStyle = '#bbf7d0';
  ctx.strokeRect(35, y - 18, width - 70, 36);

  ctx.fillStyle = '#14532d';
  ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Grand Total:', leftColX + 5, y + 6);

  ctx.fillStyle = '#16834a';
  ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Rs. ${order.grandTotal}`, rightColX - 5, y + 6);

  y += 44;

  // 6. Payment Status & Delivery Policy Box
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(35, y - 10, width - 70, 92, 12);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let boxY = y + 12;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Payment Status:', leftColX + 10, boxY);

  ctx.textAlign = 'right';
  ctx.fillStyle = order.paymentStatus === 'Paid' ? '#16834a' : '#d97706';
  ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(order.paymentStatus, rightColX - 10, boxY);

  boxY += 22;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Payment Method:', leftColX + 10, boxY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(order.paymentMethod || 'MCB Bank / JazzCash', rightColX - 10, boxY);

  boxY += 22;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const deliveryNote =
    order.deliveryCharges && order.deliveryCharges > 0
      ? `Check quality at doorstep. Send Rs. ${order.vegetableTotal} via MCB or JazzCash (Delivery Rs. ${order.deliveryCharges} included).`
      : `Check quality at doorstep. Send vegetable total Rs. ${order.vegetableTotal} using either payment option below.`;
  ctx.fillText(deliveryNote, leftColX + 10, boxY);

  y += 98;

  // 7. Prominent "FOR PAYMENT" Box with MCB Bank & JazzCash Logos
  const payCreds = getReceiptPaymentCredentials(settings);
  const payBoxX = 35;
  const payBoxY = y - 8;
  const payBoxW = width - 70;
  const payBoxH = 148;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(payBoxX, payBoxY, payBoxW, payBoxH, 14);
  ctx.fill();
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Header Strip inside Payment Box
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(payBoxX, payBoxY, payBoxW, 34, [14, 14, 0, 0]);
  ctx.fillStyle = '#16834a';
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FOR PAYMENT  ·  ONLINE BANK / JAZZCASH', payBoxX + 16, payBoxY + 17);

  ctx.fillStyle = '#dcfce7';
  ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Account Title: ${payCreds.bankAccountTitle}`, payBoxX + payBoxW - 16, payBoxY + 17);
  ctx.textBaseline = 'alphabetic';

  const cardTop = payBoxY + 46;
  const cardGap = 16;
  const innerPad = 14;
  const cardW = (payBoxW - innerPad * 2 - cardGap) / 2;
  const cardH = 88;

  // Left Card: MCB Bank
  const mcbX = payBoxX + innerPad;
  ctx.fillStyle = '#f0fdf4';
  ctx.beginPath();
  ctx.roundRect(mcbX, cardTop, cardW, cardH, 10);
  ctx.fill();
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (logos?.mcbLogo) {
    drawContainedLogoCard(ctx, logos.mcbLogo, mcbX + 10, cardTop + 13, 62, '#bbf7d0');
  } else {
    drawMcbBankLogo(ctx, mcbX + 12, cardTop + 17, 54);
  }

  const mcbTextX = mcbX + (logos?.mcbLogo ? 84 : 78);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#005A31';
  ctx.font = '900 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(payCreds.bankName.toUpperCase(), mcbTextX, cardTop + 26);

  ctx.fillStyle = '#334155';
  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`Title: ${payCreds.bankAccountTitle}`, mcbTextX, cardTop + 45);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace';
  ctx.fillText(payCreds.bankAccountNumber, mcbTextX, cardTop + 70);

  // Right Card: JazzCash
  const jcX = mcbX + cardW + cardGap;
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.roundRect(jcX, cardTop, cardW, cardH, 10);
  ctx.fill();
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (logos?.jazzCashLogo) {
    drawContainedLogoCard(ctx, logos.jazzCashLogo, jcX + 10, cardTop + 13, 62, '#fde68a');
  } else {
    drawJazzCashLogo(ctx, jcX + 12, cardTop + 17, 54);
  }

  const jcTextX = jcX + (logos?.jazzCashLogo ? 84 : 78);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9f1239';
  ctx.font = '900 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('JAZZCASH', jcTextX, cardTop + 26);

  ctx.fillStyle = '#334155';
  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`Title: ${payCreds.jazzCashAccountTitle}`, jcTextX, cardTop + 45);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace';
  ctx.fillText(payCreds.jazzCashNumber, jcTextX, cardTop + 71);

  y += 166;

  // 8. Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#16834a';
  ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(sanitizeBrandText(settings.tagline) || 'Multan Chungi Sabzi Mandi', width / 2, y);

  y += 20;
  ctx.fillStyle = '#64748b';
  ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    sanitizeBrandText(settings.invoiceFooterMessage) || 'Thank you for choosing Dogar Sabzi! Check quality and quantity at your doorstep before payment.',
    width / 2,
    y
  );

  y += 18;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`Dogar Sabzi Lahore Operations · 24/7 Hotline: ${settings.phone || '0321-8823388'}`, width / 2, y);

  return canvas;
}

let cachedReceiptLogos: { mcbLogo: HTMLImageElement | null; jazzCashLogo: HTMLImageElement | null } | null = null;
let receiptLogosPromise: Promise<{ mcbLogo: HTMLImageElement | null; jazzCashLogo: HTMLImageElement | null }> | null = null;

/**
 * Preloads static MCB Bank & JazzCash logos once into memory so clicking
 * "Send on WhatsApp" renders the PNG receipt almost instantaneously,
 * preserving browser user-gesture activation for native file sharing.
 */
export function preloadReceiptLogos(): Promise<{
  mcbLogo: HTMLImageElement | null;
  jazzCashLogo: HTMLImageElement | null;
}> {
  if (cachedReceiptLogos) {
    return Promise.resolve(cachedReceiptLogos);
  }
  if (!receiptLogosPromise) {
    receiptLogosPromise = Promise.all([
      loadCanvasImage(MCB_LOGO_PATH),
      loadCanvasImage(JAZZCASH_LOGO_PATH)
    ]).then(([mcbLogo, jazzCashLogo]) => {
      cachedReceiptLogos = { mcbLogo, jazzCashLogo };
      return cachedReceiptLogos;
    });
  }
  return receiptLogosPromise;
}

export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png';
  extension: 'jpg' | 'png';
  sizeBytes: number;
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b || new Blob([], { type: mimeType })), mimeType, quality);
  });
}

function blobToDataUrl(blob: Blob, fallbackCanvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<string> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
          resolve(reader.result);
        } else {
          resolve(fallbackCanvas.toDataURL(mimeType, quality));
        }
      };
      reader.onerror = () => resolve(fallbackCanvas.toDataURL(mimeType, quality));
      reader.readAsDataURL(blob);
    } catch {
      resolve(fallbackCanvas.toDataURL(mimeType, quality));
    }
  });
}

function createScaledCanvas(source: HTMLCanvasElement, scale: number): HTMLCanvasElement {
  const target = document.createElement('canvas');
  target.width = Math.max(1, Math.round(source.width * scale));
  target.height = Math.max(1, Math.round(source.height * scale));
  const ctx = target.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, target.width, target.height);
  }
  return target;
}

/**
 * Compresses a rendered Canvas 2D document (invoice, rate list, demand sheet, statement)
 * into a lightweight, fast-sharing JPEG with adaptive quality stepping and optional
 * gentle resolution scaling so WhatsApp shares use minimal data while text stays crisp.
 */
async function exportCompressedCanvasImage(
  canvas: HTMLCanvasElement,
  options?: {
    format?: 'jpeg' | 'png';
    initialQuality?: number;
    minQuality?: number;
    targetMaxBytes?: number;
    fallbackScale?: number;
  }
): Promise<CompressedImageResult> {
  const format = options?.format ?? 'jpeg';
  if (format === 'png') {
    const blob = await canvasToBlobAsync(canvas, 'image/png', 0.92);
    const dataUrl = await blobToDataUrl(blob, canvas, 'image/png');
    return {
      blob,
      dataUrl,
      mimeType: 'image/png',
      extension: 'png',
      sizeBytes: blob.size
    };
  }

  const mimeType: 'image/jpeg' = 'image/jpeg';
  const minQuality = Math.max(0.58, Math.min(0.85, options?.minQuality ?? 0.64));
  const initialQuality = Math.max(minQuality, Math.min(0.9, options?.initialQuality ?? 0.82));
  const targetMaxBytes = options?.targetMaxBytes ?? 140 * 1024;
  const fallbackScale = options?.fallbackScale ?? 0.85;

  const rawSteps = [initialQuality, 0.76, 0.7, 0.64, minQuality]
    .map((q) => Math.max(minQuality, Math.min(initialQuality, Number(q.toFixed(2)))))
    .filter((q, idx, arr) => arr.indexOf(q) === idx)
    .sort((a, b) => b - a);

  let bestCanvas = canvas;
  let bestQuality = rawSteps[0];
  let bestBlob = await canvasToBlobAsync(canvas, mimeType, bestQuality);

  if (bestBlob.size > targetMaxBytes) {
    for (let i = 1; i < rawSteps.length; i++) {
      const q = rawSteps[i];
      const candidate = await canvasToBlobAsync(canvas, mimeType, q);
      if (candidate.size > 0 && (bestBlob.size === 0 || candidate.size < bestBlob.size)) {
        bestBlob = candidate;
        bestQuality = q;
      }
      if (bestBlob.size > 0 && bestBlob.size <= targetMaxBytes) {
        break;
      }
    }
  }

  // If still noticeably over budget (e.g., very tall or photo-dense lists), apply one high-quality gentle downscale
  const hardScaleTriggerBytes = Math.max(Math.round(targetMaxBytes * 1.35), 240 * 1024);
  if (bestBlob.size > hardScaleTriggerBytes && fallbackScale > 0.6 && fallbackScale < 1) {
    const scaledCanvas = createScaledCanvas(canvas, fallbackScale);
    const scaledQuality = Math.min(0.74, initialQuality);
    let scaledBlob = await canvasToBlobAsync(scaledCanvas, mimeType, scaledQuality);
    if (scaledBlob.size > targetMaxBytes && minQuality < scaledQuality) {
      const tighterScaledBlob = await canvasToBlobAsync(scaledCanvas, mimeType, minQuality);
      if (tighterScaledBlob.size > 0 && tighterScaledBlob.size < scaledBlob.size) {
        scaledBlob = tighterScaledBlob;
        bestQuality = minQuality;
      } else {
        bestQuality = scaledQuality;
      }
    } else {
      bestQuality = scaledQuality;
    }

    if (scaledBlob.size > 0 && scaledBlob.size < bestBlob.size) {
      bestBlob = scaledBlob;
      bestCanvas = scaledCanvas;
    }
  }

  const dataUrl = await blobToDataUrl(bestBlob, bestCanvas, mimeType, bestQuality);
  return {
    blob: bestBlob,
    dataUrl,
    mimeType,
    extension: 'jpg',
    sizeBytes: bestBlob.size
  };
}

/**
 * Generates lightweight, sharp JPEG screenshot from the Canvas 2D receipt engine
 * optimized for instant WhatsApp sharing and minimal data usage.
 */
export async function generateReceiptImage(
  order: Order,
  settings: SystemSettings
): Promise<CompressedImageResult> {
  const logos = await preloadReceiptLogos();
  const canvas2d = drawReceiptToCanvas(order, settings, logos);
  const pixelCount = canvas2d.width * canvas2d.height;
  const targetMaxBytes = Math.min(220 * 1024, Math.max(115 * 1024, Math.round(pixelCount / 7)));
  return exportCompressedCanvasImage(canvas2d, {
    format: 'jpeg',
    initialQuality: 0.82,
    minQuality: 0.64,
    targetMaxBytes,
    fallbackScale: 0.85
  });
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }

    const img = new Image();
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(null), 3500);
    if (!src.startsWith('data:image/')) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      window.clearTimeout(timer);
      finish(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    img.src = src;
  });
}

async function preloadRateListImages(products: Product[]): Promise<Map<string, HTMLImageElement>> {
  const uniqueUrls = new Set<string>([DEFAULT_PRODUCT_IMAGE]);
  products.forEach((p) => {
    uniqueUrls.add(resolveProductImage(p));
    uniqueUrls.add(resolveProductFallbackImage(p));
  });

  const entries = await Promise.all(
    Array.from(uniqueUrls).map(async (url) => {
      const img = await loadCanvasImage(url);
      return [url, img] as const;
    })
  );

  const map = new Map<string, HTMLImageElement>();
  entries.forEach(([url, img]) => {
    if (img) map.set(url, img);
  });
  return map;
}

function drawRoundedCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  radius: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const scale = Math.max(size / iw, size / ih);
  const sw = size / scale;
  const sh = size / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, radius);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, x, y, size, size);
  ctx.restore();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, radius);
  ctx.stroke();
}

/**
 * High-definition Canvas 2D renderer for Dogar Sabzi Morning "Today's Rate List" (with product photos).
 */
export function drawRateListToCanvas(
  products: Product[],
  settings: SystemSettings,
  categoryTitle = 'All Fresh Items',
  imageMap?: Map<string, HTMLImageElement>
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const width = 820;
  const rowH = 54;
  const itemCount = Math.max(products.length, 1);
  const headerH = 185;
  const tableHeaderH = 38;
  const footerH = 88;
  const totalHeight = headerH + tableHeaderH + itemCount * rowH + footerH;

  canvas.width = width;
  canvas.height = totalHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const todayLabel = new Date().toLocaleDateString('en-PK', {
    timeZone: 'Asia/Karachi',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const phone = settings.phone || '0321-8823388';
  const fallbackImg = imageMap?.get(DEFAULT_PRODUCT_IMAGE) || null;

  // Background & Border
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, totalHeight);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, width - 20, totalHeight - 20);

  // Header
  let y = 42;
  const badgeSize = 52;
  ctx.fillStyle = '#16834a';
  ctx.beginPath();
  ctx.roundRect((width - badgeSize) / 2, y, badgeSize, badgeSize, 13);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 22px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DS', width / 2, y + badgeSize / 2);

  y += badgeSize + 24;
  ctx.fillStyle = '#16834a';
  ctx.font = `bold 28px ${fontStack}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText("Dogar Sabzi — Today's Rate List", width / 2, y);

  y += 24;
  ctx.fillStyle = '#334155';
  ctx.font = `bold 15px ${fontStack}`;
  ctx.fillText(`${todayLabel} · ${categoryTitle}`, width / 2, y);

  y += 20;
  ctx.fillStyle = '#64748b';
  ctx.font = `13px ${fontStack}`;
  ctx.fillText(
    `${sanitizeBrandText(settings.address) || 'Multan Chungi Sabzi Mandi, Lahore'} · WhatsApp / Call: ${phone}`,
    width / 2,
    y
  );

  y += 22;

  // Table Header
  ctx.fillStyle = '#16834a';
  ctx.fillRect(35, y, width - 70, tableHeaderH);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 12px ${fontStack}`;
  ctx.textAlign = 'left';
  ctx.fillText('#', 46, y + 23);
  ctx.fillText('PHOTO & ITEM (ENGLISH / URDU)', 74, y + 23);
  ctx.textAlign = 'center';
  ctx.fillText('UNIT', 565, y + 23);
  ctx.textAlign = 'right';
  ctx.fillText("TODAY'S RATE", width - 48, y + 23);

  y += tableHeaderH;

  // Rows
  if (products.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = `14px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText('No active items found.', width / 2, y + 32);
    y += rowH;
  } else {
    const thumbSize = 40;
    const thumbX = 74;
    const nameStartX = thumbX + thumbSize + 12;

    products.forEach((p, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(35, y, width - 70, rowH);
      }

      const centerY = y + rowH / 2 + 5;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = `bold 12px ${fontStack}`;
      ctx.fillText(String(idx + 1), 46, centerY);

      // Draw crisp rounded product photo
      const thumbY = y + (rowH - thumbSize) / 2;
      const primaryUrl = resolveProductImage(p);
      const backupUrl = resolveProductFallbackImage(p);
      const loadedImg = imageMap?.get(primaryUrl) || imageMap?.get(backupUrl) || fallbackImg;
      if (loadedImg) {
        drawRoundedCoverImage(ctx, loadedImg, thumbX, thumbY, thumbSize, 8);
      } else {
        ctx.fillStyle = '#ecfdf5';
        ctx.beginPath();
        ctx.roundRect(thumbX, thumbY, thumbSize, thumbSize, 8);
        ctx.fill();
        ctx.strokeStyle = '#bbf7d0';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      const label =
        !p.name.includes('(') && p.urduName
          ? `${p.name} (${p.urduName})`
          : p.name;
      const cleanLabel = label.length > 36 ? `${label.slice(0, 33)}...` : label;

      ctx.fillStyle = '#0f172a';
      ctx.font = `bold 14px ${fontStack}`;
      ctx.fillText(cleanLabel, nameStartX, centerY);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#475569';
      ctx.font = `13px ${fontStack}`;
      ctx.fillText(p.baseUnit === 'KG' ? '1 KG' : p.baseUnit, 565, centerY);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#16834a';
      ctx.font = `bold 15px ${fontStack}`;
      ctx.fillText(`Rs. ${Number(p.sellingPrice || 0).toLocaleString('en-PK')}`, width - 48, centerY);

      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(35, y + rowH);
      ctx.lineTo(width - 35, y + rowH);
      ctx.stroke();

      y += rowH;
    });
  }

  y += 30;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#16834a';
  ctx.font = `bold 14px ${fontStack}`;
  ctx.fillText(`Order on WhatsApp: ${phone} · Doorstep Delivery Across Lahore`, width / 2, y);

  y += 20;
  ctx.fillStyle = '#64748b';
  ctx.font = `12px ${fontStack}`;
  ctx.fillText('Fresh Mandi Quality Guaranteed — Check Quality & Weight at Doorstep', width / 2, y);

  return canvas;
}

export async function generateRateListImage(
  products: Product[],
  settings: SystemSettings,
  categoryTitle = 'All Fresh Items'
): Promise<CompressedImageResult> {
  const imageMap = await preloadRateListImages(products);
  const canvas2d = drawRateListToCanvas(products, settings, categoryTitle, imageMap);
  const pixelCount = canvas2d.width * canvas2d.height;
  const targetMaxBytes = Math.min(300 * 1024, Math.max(150 * 1024, Math.round(pixelCount / 8)));
  return exportCompressedCanvasImage(canvas2d, {
    format: 'jpeg',
    initialQuality: 0.78,
    minQuality: 0.62,
    targetMaxBytes,
    fallbackScale: 0.85
  });
}

/**
 * High-definition Canvas 2D renderer for Dogar Sabzi Daily Mandi Demand List (Order Sheet).
 * Draws product photos, Urdu/English names, notes, wrapped separate-pack chips, and final totals.
 */
export async function generateDemandSheetImage(
  items: DemandListItem[],
  settings: SystemSettings,
  format: 'png' | 'jpeg' = 'jpeg',
  sheetTitle = 'Daily Mandi Demand Sheet'
): Promise<CompressedImageResult> {
  const imageUrls = Array.from(
    new Set([
      DEFAULT_PRODUCT_IMAGE,
      ...items.flatMap((it) => [resolveProductImage(it), resolveProductFallbackImage(it)])
    ])
  );
  const entries = await Promise.all(
    imageUrls.map(async (url) => {
      const img = await loadCanvasImage(url);
      return [url, img] as const;
    })
  );
  const imageMap = new Map<string, HTMLImageElement>();
  entries.forEach(([url, img]) => {
    if (img) imageMap.set(url, img);
  });

  const width = 960;
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const tempCanvas = document.createElement('canvas');
  const measureCtx = tempCanvas.getContext('2d');

  // Pre-compute pack chip lines & row heights
  const packAreaWidth = 305;
  const chipH = 24;
  const chipGapX = 6;
  const chipGapY = 6;

  interface ComputedRow {
    item: DemandListItem;
    chipRows: string[][];
    rowHeight: number;
  }

  const computedRows: ComputedRow[] = items.map((item) => {
    const unitLabel = item.unitType || 'kg';
    const packs = item.packs || [];
    const labels = packs.map((p, idx) =>
      formatDemandPackLabel(p, getPackUnitAt(packs, unitLabel, item.packUnits, idx))
    );
    const rows: string[][] = [];
    let currentLine: string[] = [];
    let lineW = 0;

    if (measureCtx) {
      measureCtx.font = `bold 12px ${fontStack}`;
    }

    labels.forEach((lbl) => {
      const textW = measureCtx ? measureCtx.measureText(lbl).width : lbl.length * 7;
      const chipW = Math.ceil(textW + 18);
      if (currentLine.length > 0 && lineW + chipGapX + chipW > packAreaWidth) {
        rows.push(currentLine);
        currentLine = [lbl];
        lineW = chipW;
      } else {
        currentLine.push(lbl);
        lineW = currentLine.length === 1 ? chipW : lineW + chipGapX + chipW;
      }
    });
    if (currentLine.length > 0) rows.push(currentLine);
    if (rows.length === 0) rows.push([]);

    const chipsBlockH = rows[0].length > 0 ? rows.length * chipH + (rows.length - 1) * chipGapY : 24;
    const textBlockH = item.note ? 68 : 48;
    const rowHeight = Math.max(108, Math.max(chipsBlockH, textBlockH) + 24);
    return { item, chipRows: rows, rowHeight };
  });

  const totalPacks = items.reduce((sum, it) => sum + (it.packs?.length || 0), 0);
  const aggregated = items.reduce(
    (acc, it) => {
      const br = computeDemandItemBreakdown(it.packs, it.unitType || 'kg', it.packUnits, it.totalQty);
      acc.kg += br.totalKg;
      acc.other += br.totalOther;
      return acc;
    },
    { kg: 0, other: 0 }
  );
  const totalKg = Number(aggregated.kg.toFixed(3));
  const totalPcs = Number(aggregated.other.toFixed(2));

  const headerH = 210;
  const tableHeaderH = 42;
  const bodyH = computedRows.length > 0 ? computedRows.reduce((s, r) => s + r.rowHeight, 0) : 70;
  const footerH = 74;
  const totalHeight = headerH + tableHeaderH + bodyH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      blob: new Blob(),
      dataUrl: '',
      mimeType: format === 'png' ? 'image/png' : 'image/jpeg',
      extension: format === 'png' ? 'png' : 'jpg',
      sizeBytes: 0
    };
  }

  const todayLabel = new Date().toLocaleDateString('en-PK', {
    timeZone: 'Asia/Karachi',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const phone = settings.phone || '0321-8823388';
  const fallbackImg = imageMap.get(DEFAULT_PRODUCT_IMAGE) || null;

  // White paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, totalHeight);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, width - 20, totalHeight - 20);

  // Header brand block
  let y = 38;
  const badgeSize = 46;
  ctx.fillStyle = '#16834a';
  ctx.beginPath();
  ctx.roundRect(35, y, badgeSize, badgeSize, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 20px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DS', 35 + badgeSize / 2, y + badgeSize / 2);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0f172a';
  ctx.font = `bold 24px ${fontStack}`;
  ctx.fillText(`Dogar Sabzi — ${sheetTitle}`, 94, y + 22);

  ctx.fillStyle = '#64748b';
  ctx.font = `13px ${fontStack}`;
  ctx.fillText(
    `${todayLabel} · ${sanitizeBrandText(settings.address) || 'Multan Chungi Sabzi Mandi, Lahore'} · ${phone}`,
    94,
    y + 42
  );

  // 3 Summary KPI pills in header
  y += 66;
  const cardW = (width - 70 - 24) / 3;
  const cardH = 66;
  const kpis = [
    { label: 'TOTAL VEGETABLES', val: `${items.length} Items`, sub: 'Mandi Demand Sheet' },
    { label: 'SEPARATE PACKS / علیحدہ پیکٹس', val: `${totalPacks} Packs`, sub: 'Packed individually' },
    {
      label: 'TOTAL WEIGHT / PIECES',
      val: `${totalKg} kg`,
      sub: totalPcs > 0 ? `+ ${totalPcs} pcs / units` : 'Verified total weight'
    }
  ];

  kpis.forEach((kpi, idx) => {
    const cx = 35 + idx * (cardW + 12);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(cx, y, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = `bold 10px ${fontStack}`;
    ctx.textAlign = 'left';
    ctx.fillText(kpi.label, cx + 14, y + 20);

    ctx.fillStyle = idx === 2 ? '#16834a' : '#0f172a';
    ctx.font = `bold 22px ${fontStack}`;
    ctx.fillText(kpi.val, cx + 14, y + 46);

    ctx.fillStyle = '#64748b';
    ctx.font = `11px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(kpi.sub, cx + cardW - 12, y + 46);
  });

  y += cardH + 22;

  // Table Header
  ctx.fillStyle = '#16834a';
  ctx.fillRect(35, y, width - 70, tableHeaderH);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 12px ${fontStack}`;
  ctx.textAlign = 'left';
  ctx.fillText('SR.', 48, y + 26);
  ctx.fillText('VEGETABLE', 92, y + 26);
  ctx.fillText('PHOTO', 318, y + 26);
  ctx.fillText('SEPARATE PACKING (علیحدہ پیکنگ)', 430, y + 26);
  ctx.textAlign = 'right';
  ctx.fillText('FINAL TOTAL (کل وزن)', width - 48, y + 26);

  y += tableHeaderH;

  if (computedRows.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = `14px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText('No demand items selected.', width / 2, y + 42);
    y += 70;
  } else {
    computedRows.forEach(({ item, chipRows, rowHeight }, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(35, y, width - 70, rowHeight);
      }

      const midY = y + rowHeight / 2;

      // SR.
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = `bold 14px ${fontStack}`;
      ctx.fillText(String(idx + 1), 48, midY + 5);

      // VEGETABLE name + urdu + category + note (vertically centered beside large photo)
      const displayName = !item.name.includes('(') && item.urduName ? `${item.name}  ${item.urduName}` : item.name;
      const truncatedName = displayName.length > 26 ? `${displayName.slice(0, 24)}...` : displayName;
      const nameBaseY = item.note ? midY - 12 : midY - 3;
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold 15px ${fontStack}`;
      ctx.fillText(truncatedName, 92, nameBaseY);

      ctx.fillStyle = '#16834a';
      ctx.font = `bold 12px ${fontStack}`;
      ctx.fillText(item.category || 'Vegetable', 92, nameBaseY + 18);

      if (item.note) {
        const cleanNote = item.note.length > 30 ? `${item.note.slice(0, 28)}...` : item.note;
        ctx.fillStyle = '#64748b';
        ctx.font = `italic 11px ${fontStack}`;
        ctx.fillText(cleanNote, 92, nameBaseY + 34);
      }

      // PHOTO (Prominent 86x86 framed photo so drivers/packers recognize items instantly)
      const thumbSize = 86;
      const thumbX = 316;
      const thumbY = y + (rowHeight - thumbSize) / 2;
      const primaryUrl = resolveProductImage(item);
      const backupUrl = resolveProductFallbackImage(item);
      const loadedImg = imageMap.get(primaryUrl) || imageMap.get(backupUrl) || fallbackImg;
      if (loadedImg) {
        drawRoundedCoverImage(ctx, loadedImg, thumbX, thumbY, thumbSize, 14);
      } else {
        ctx.fillStyle = '#ecfdf5';
        ctx.beginPath();
        ctx.roundRect(thumbX, thumbY, thumbSize, thumbSize, 14);
        ctx.fill();
      }
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(thumbX, thumbY, thumbSize, thumbSize, 14);
      ctx.stroke();

      // SEPARATE PACKING CHIPS
      const totalChipsHeight =
        chipRows[0]?.length > 0 ? chipRows.length * chipH + (chipRows.length - 1) * chipGapY : 24;
      let chipY = y + (rowHeight - totalChipsHeight) / 2;
      ctx.font = `bold 12px ${fontStack}`;

      chipRows.forEach((line) => {
        let chipX = 430;
        line.forEach((lbl) => {
          const tw = ctx.measureText(lbl).width;
          const cw = Math.ceil(tw + 18);
          ctx.fillStyle = '#eef2f6';
          ctx.beginPath();
          ctx.roundRect(chipX, chipY, cw, chipH, 12);
          ctx.fill();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = '#1e293b';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, chipX + cw / 2, chipY + chipH / 2 + 0.5);

          chipX += cw + chipGapX;
        });
        chipY += chipH + chipGapY;
      });

      // FINAL TOTAL
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold 18px ${fontStack}`;
      ctx.fillText(formatDemandItemTotalLabel(item), width - 48, midY + 6);

      // Row divider
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(35, y + rowHeight);
      ctx.lineTo(width - 35, y + rowHeight);
      ctx.stroke();

      y += rowHeight;
    });
  }

  // Footer
  y += 30;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#16834a';
  ctx.font = `bold 13px ${fontStack}`;
  ctx.fillText(
    `Dogar Sabzi Mandi Order Manager · ${items.length} Vegetables · ${totalPacks} Separate Packs · Total ${totalKg} kg${totalPcs > 0 ? ` + ${totalPcs} pcs` : ''}`,
    width / 2,
    y
  );
  y += 20;
  ctx.fillStyle = '#64748b';
  ctx.font = `11px ${fontStack}`;
  ctx.fillText(`Pack each packet according to separate weights listed above · Contact: ${phone}`, width / 2, y);

  const pixelCount = canvas.width * canvas.height;
  const targetMaxBytes = Math.min(320 * 1024, Math.max(160 * 1024, Math.round(pixelCount / 8)));
  return exportCompressedCanvasImage(canvas, {
    format,
    initialQuality: 0.8,
    minQuality: 0.64,
    targetMaxBytes,
    fallbackScale: 0.85
  });
}

export interface MonthlyStatementOrderRow {
  dateStr: string;
  orderId: string;
  itemsSummary: string;
  total: number;
  paid: number;
  balanceDue: number;
  paymentStatus: string;
}

export interface MonthlyStatementPaymentRow {
  dateStr: string;
  method: string;
  reference: string;
  amount: number;
}

export async function generateMonthlyStatementImage(params: {
  customerName: string;
  customerPhone: string;
  customerArea: string;
  customerAddress: string;
  monthLabel: string;
  openingBalance: number;
  monthBilled: number;
  monthPaid: number;
  closingBalance: number;
  orders: MonthlyStatementOrderRow[];
  payments: MonthlyStatementPaymentRow[];
  settings: SystemSettings;
}): Promise<CompressedImageResult> {
  const {
    customerName,
    customerPhone,
    customerArea,
    customerAddress,
    monthLabel,
    openingBalance,
    monthBilled,
    monthPaid,
    closingBalance,
    orders,
    payments,
    settings
  } = params;

  const width = 960;
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const rowH = 44;
  const payRowH = 34;

  const ordersSectionH = orders.length > 0 ? 44 + orders.length * rowH : 88;
  const paymentsSectionH = payments.length > 0 ? 54 + payments.length * payRowH : 0;
  const totalHeight = 290 + ordersSectionH + paymentsSectionH + 100;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      blob: new Blob(),
      dataUrl: '',
      mimeType: 'image/jpeg',
      extension: 'jpg',
      sizeBytes: 0
    };
  }

  const phone = settings.phone || '0321-8823388';
  const payCreds = getReceiptPaymentCredentials(settings);
  const payAccount = `${payCreds.bankName}: ${payCreds.bankAccountNumber} · JazzCash: ${payCreds.jazzCashNumber} (${payCreds.bankAccountTitle})`;

  // White paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, totalHeight);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, width - 20, totalHeight - 20);

  // Top green header bar
  ctx.fillStyle = '#16834a';
  ctx.fillRect(10, 10, width - 20, 88);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 24px ${fontStack}`;
  ctx.textAlign = 'left';
  ctx.fillText('DOGAR SABZI — MONTHLY ACCOUNT STATEMENT', 36, 48);

  ctx.fillStyle = '#dcfce7';
  ctx.font = `bold 13px ${fontStack}`;
  ctx.fillText(
    `${sanitizeBrandText(settings.address) || 'Multan Chungi Sabzi Mandi, Lahore'} · Contact: ${phone}`,
    36,
    74
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 18px ${fontStack}`;
  ctx.fillText(monthLabel.toUpperCase(), width - 36, 50);
  ctx.fillStyle = '#bbf7d0';
  ctx.font = `12px ${fontStack}`;
  ctx.fillText(`Generated: ${new Date().toLocaleDateString('en-PK')}`, width - 36, 74);

  // Customer info strip
  let y = 118;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(35, y, width - 70, 68, 12);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = `bold 10px ${fontStack}`;
  ctx.fillText('CUSTOMER / HOTEL ACCOUNT', 52, y + 20);
  ctx.fillStyle = '#0f172a';
  ctx.font = `bold 18px ${fontStack}`;
  ctx.fillText(`${customerName || 'Customer'}  (${customerPhone || 'No Phone'})`, 52, y + 42);
  ctx.fillStyle = '#475569';
  ctx.font = `12px ${fontStack}`;
  const cleanAddr = `${customerAddress || ''}${customerArea ? ` · ${customerArea}` : ''}`;
  ctx.fillText(cleanAddr.length > 78 ? `${cleanAddr.slice(0, 75)}...` : cleanAddr || 'Lahore', 52, y + 59);

  // 4 KPI Summary Cards
  y += 84;
  const kpiW = (width - 70 - 30) / 4;
  const kpiH = 68;
  const kpis = [
    { label: 'PREVIOUS BALANCE', val: `Rs. ${openingBalance.toLocaleString()}`, color: '#334155' },
    { label: 'MONTH BILLED', val: `Rs. ${monthBilled.toLocaleString()}`, color: '#0f172a' },
    { label: 'PAID / RECEIVED', val: `Rs. ${monthPaid.toLocaleString()}`, color: '#16834a' },
    {
      label: 'CLOSING UDHAAR DUE',
      val: `Rs. ${closingBalance.toLocaleString()}`,
      color: closingBalance > 0 ? '#dc2626' : '#16834a'
    }
  ];

  kpis.forEach((k, idx) => {
    const cx = 35 + idx * (kpiW + 10);
    ctx.fillStyle = idx === 3 && closingBalance > 0 ? '#fef2f2' : '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(cx, y, kpiW, kpiH, 10);
    ctx.fill();
    ctx.strokeStyle = idx === 3 && closingBalance > 0 ? '#fecaca' : '#e2e8f0';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = `bold 10px ${fontStack}`;
    ctx.fillText(k.label, cx + 12, y + 22);

    ctx.fillStyle = k.color;
    ctx.font = `bold 19px ${fontStack}`;
    ctx.fillText(k.val, cx + 12, y + 50);
  });

  // Orders Table Header
  y += 88;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(35, y, width - 70, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 11px ${fontStack}`;
  ctx.textAlign = 'left';
  ctx.fillText('DATE', 48, y + 22);
  ctx.fillText('BILL ID', 142, y + 22);
  ctx.fillText('ITEMS SUMMARY', 260, y + 22);
  ctx.textAlign = 'right';
  ctx.fillText('BILL TOTAL', 660, y + 22);
  ctx.fillText('PAID', 765, y + 22);
  ctx.fillText('BALANCE DUE', width - 48, y + 22);

  y += 36;

  if (orders.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = `13px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText(`No orders billed in ${monthLabel}.`, width / 2, y + 32);
    y += 52;
  } else {
    orders.forEach((ord, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(35, y, width - 70, rowH);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#334155';
      ctx.font = `12px ${fontStack}`;
      ctx.fillText(ord.dateStr, 48, y + 26);

      ctx.fillStyle = '#16834a';
      ctx.font = `bold 12px ${fontStack}`;
      ctx.fillText(ord.orderId, 142, y + 26);

      ctx.fillStyle = '#0f172a';
      ctx.font = `12px ${fontStack}`;
      const summary = ord.itemsSummary.length > 42 ? `${ord.itemsSummary.slice(0, 39)}...` : ord.itemsSummary;
      ctx.fillText(summary, 260, y + 26);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold 12px ${fontStack}`;
      ctx.fillText(`Rs. ${ord.total.toLocaleString()}`, 660, y + 26);

      ctx.fillStyle = '#16834a';
      ctx.font = `12px ${fontStack}`;
      ctx.fillText(`Rs. ${ord.paid.toLocaleString()}`, 765, y + 26);

      ctx.fillStyle = ord.balanceDue > 0 ? '#dc2626' : '#16834a';
      ctx.font = `bold 13px ${fontStack}`;
      ctx.fillText(ord.balanceDue > 0 ? `Rs. ${ord.balanceDue.toLocaleString()}` : 'PAID', width - 48, y + 26);

      ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(35, y + rowH);
      ctx.lineTo(width - 35, y + rowH);
      ctx.stroke();

      y += rowH;
    });
  }

  // Payments / Settlements in this month
  if (payments.length > 0) {
    y += 18;
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(35, y, width - 70, 30);
    ctx.fillStyle = '#166534';
    ctx.font = `bold 11px ${fontStack}`;
    ctx.textAlign = 'left';
    ctx.fillText('DIRECT PAYMENTS / UDHAAR SETTLEMENTS RECEIVED', 48, y + 19);
    y += 30;

    payments.forEach((pay) => {
      ctx.fillStyle = '#334155';
      ctx.font = `12px ${fontStack}`;
      ctx.textAlign = 'left';
      ctx.fillText(pay.dateStr, 48, y + 22);
      ctx.fillText(`${pay.method}${pay.reference ? ` · ${pay.reference}` : ''}`, 180, y + 22);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#16834a';
      ctx.font = `bold 13px ${fontStack}`;
      ctx.fillText(`- Rs. ${pay.amount.toLocaleString()}`, width - 48, y + 22);

      ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(35, y + payRowH);
      ctx.lineTo(width - 35, y + payRowH);
      ctx.stroke();
      y += payRowH;
    });
  }

  // Footer
  y += 28;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#16834a';
  ctx.font = `bold 13px ${fontStack}`;
  ctx.fillText(`For Payment — ${payAccount} · WhatsApp: ${phone}`, width / 2, y);
  y += 20;
  ctx.fillStyle = '#64748b';
  ctx.font = `11px ${fontStack}`;
  ctx.fillText('Please verify your monthly bills and clear any pending balance at your earliest convenience. JazakAllah!', width / 2, y);

  const pixelCount = canvas.width * canvas.height;
  const targetMaxBytes = Math.min(260 * 1024, Math.max(130 * 1024, Math.round(pixelCount / 7)));
  return exportCompressedCanvasImage(canvas, {
    format: 'jpeg',
    initialQuality: 0.8,
    minQuality: 0.64,
    targetMaxBytes,
    fallbackScale: 0.85
  });
}


