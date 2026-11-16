import { DemandListItem, Order, Product, SystemSettings } from '../types';
import { DEFAULT_PRODUCT_IMAGE, getProductImageUrl } from '../utils/imageUtils';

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

function getInvoicePaymentLabel(settings: SystemSettings): string {
  const raw = sanitizeBrandText(settings.jazzCashNumber || settings.easyPaisaNumber || '').trim();
  if (!raw || raw.includes('(Dogar Sabzi)') || raw === '0321-8823388') {
    return '0321-8823388 (Name: Alam Sher)';
  }
  return raw;
}

/**
 * High-definition Canvas 2D renderer for Dogar Sabzi Receipts.
 * Restores the classic centered Dogar Sabzi receipt styling with tight, balanced bottom spacing.
 */
export function drawReceiptToCanvas(order: Order, settings: SystemSettings): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const width = 800; // Sharp high-res width

  // Calculate exact height based on item count and discount row so bottom spacing is crisp
  const itemCount = Math.max(order.items.length, 1);
  const hasDiscount = Boolean(order.discount && order.discount > 0);
  const lastBaselineY = 828 + (hasDiscount ? 26 : 0) + itemCount * 32;
  const totalHeight = lastBaselineY + 42;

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
    if (index % 2 === 1) {
      ctx.fillStyle = '#fafbfc';
      ctx.fillRect(35, y - 16, width - 70, 30);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

    let displayName = item.productName;
    if (displayName.length > 34) {
      displayName = displayName.substring(0, 32) + '...';
    }
    ctx.fillText(displayName, 45, y + 2);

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

    y += 32;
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
    drawRow('Rider Delivery Charges:', 'Pay to rider at doorstep');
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

  // 6. Payment & Delivery Policy Box
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(35, y - 10, width - 70, 158, 12);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.stroke();

  let boxY = y + 14;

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
  ctx.fillText('Vegetable Payment Method:', leftColX + 10, boxY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(order.paymentMethod || 'JazzCash', rightColX - 10, boxY);

  boxY += 24;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#16834a';
  ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Dogar Sabzi Post-Delivery Policy:', leftColX + 10, boxY);

  boxY += 18;
  ctx.fillStyle = '#475569';
  ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`Check quality & weight at doorstep. Once satisfied, send vegetable total (Rs. ${order.vegetableTotal}) via:`, leftColX + 10, boxY);

  boxY += 18;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`• For Payment (JazzCash & EasyPaisa): ${getInvoicePaymentLabel(settings)}`, leftColX + 10, boxY);

  boxY += 18;
  ctx.fillStyle = '#64748b';
  ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  if (order.deliveryCharges && order.deliveryCharges > 0) {
    ctx.fillText(`• Delivery fee (Rs. ${order.deliveryCharges}) included in bill.`, leftColX + 10, boxY);
  } else {
    ctx.fillText('• Hand delivery fee directly to rider at doorstep.', leftColX + 10, boxY);
  }

  y += 174;

  // 7. Footer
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

/**
 * Generates high-resolution PNG screenshot from the Canvas 2D receipt engine.
 */
export async function generateReceiptImage(
  order: Order,
  settings: SystemSettings
): Promise<{ blob: Blob; dataUrl: string }> {
  const canvas2d = drawReceiptToCanvas(order, settings);
  const dataUrl = canvas2d.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve) => {
    canvas2d.toBlob((b) => resolve(b || new Blob()), 'image/png', 0.98);
  });

  return { blob, dataUrl };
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
    uniqueUrls.add(getProductImageUrl(p.image));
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
      const imgUrl = getProductImageUrl(p.image);
      const loadedImg = imageMap?.get(imgUrl) || fallbackImg;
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
): Promise<{ blob: Blob; dataUrl: string }> {
  const imageMap = await preloadRateListImages(products);
  const canvas2d = drawRateListToCanvas(products, settings, categoryTitle, imageMap);
  const dataUrl = canvas2d.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve) => {
    canvas2d.toBlob((b) => resolve(b || new Blob()), 'image/png', 0.98);
  });
  return { blob, dataUrl };
}

/**
 * High-definition Canvas 2D renderer for Dogar Sabzi Daily Mandi Demand List (Order Sheet).
 * Draws product photos, Urdu/English names, notes, wrapped separate-pack chips, and final totals.
 */
export async function generateDemandSheetImage(
  items: DemandListItem[],
  settings: SystemSettings,
  format: 'png' | 'jpeg' = 'png',
  sheetTitle = 'Daily Mandi Demand Sheet'
): Promise<{ blob: Blob; dataUrl: string }> {
  const imageUrls = Array.from(
    new Set([DEFAULT_PRODUCT_IMAGE, ...items.map((it) => getProductImageUrl(it.image))])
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

  const formatPackNum = (n: number) => (Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3))));
  const formatDemandChip = (n: number, unit: string) =>
    unit === 'kg' && n > 0 && n < 1 ? `${Math.round(n * 1000)} g` : `${formatPackNum(n)} ${unit}`;

  const computedRows: ComputedRow[] = items.map((item) => {
    const unitLabel = item.unitType || 'kg';
    const labels = (item.packs || []).map((p) => formatDemandChip(p, unitLabel));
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
  const totalKg = Number(
    items
      .filter((it) => it.unitType === 'kg')
      .reduce((sum, it) => sum + (it.totalQty || 0), 0)
      .toFixed(2)
  );
  const totalPcs = Number(
    items
      .filter((it) => it.unitType !== 'kg')
      .reduce((sum, it) => sum + (it.totalQty || 0), 0)
      .toFixed(2)
  );

  const headerH = 210;
  const tableHeaderH = 42;
  const bodyH = computedRows.length > 0 ? computedRows.reduce((s, r) => s + r.rowHeight, 0) : 70;
  const footerH = 74;
  const totalHeight = headerH + tableHeaderH + bodyH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { blob: new Blob(), dataUrl: '' };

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
      const imgUrl = getProductImageUrl(item.image);
      const loadedImg = imageMap.get(imgUrl) || fallbackImg;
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
      ctx.fillText(formatDemandChip(item.totalQty, item.unitType || 'kg'), width - 48, midY + 6);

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

  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const dataUrl = canvas.toDataURL(mimeType, 0.96);
  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b || new Blob()), mimeType, 0.96);
  });
  return { blob, dataUrl };
}

