import React, { useEffect, useState } from 'react';
import {
  X,
  Camera,
  Loader2,
  Lock,
  LogIn,
  MessageCircle,
  ExternalLink,
  Download,
  Trash2
} from 'lucide-react';
import { Order } from '../../types';
import { useStore } from '../../context/StoreContext';
import { generateReceiptImage, preloadReceiptLogos } from '../../lib/receiptCanvas';
import {
  buildWhatsAppChatUrl,
  copyImageToClipboard,
  shareImageWithTextOnWhatsApp,
  triggerFileDownload
} from '../../utils/whatsappShare';
import {
  formatWeightKgGram,
  formatWeightedBillLine,
  getItemRatePerKg,
  isWeightedKgItem
} from '../../utils/weightBilling';

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

const MCB_LOGO_SRC = '/images/mcb-logo.png';
const JAZZCASH_LOGO_SRC = '/images/jazzcash-logo.png';

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ order, onClose }) => {
  const { settings, showToast, currentUser, setIsAuthModalOpen, deleteOrder } = useStore();
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSendingWhatsapp, setIsSendingWhatsapp] = useState(false);
  const [confirmDeleteBill, setConfirmDeleteBill] = useState(false);
  const [preparedBill, setPreparedBill] = useState<{
    blob: Blob;
    dataUrl: string;
    fileName: string;
    waUrl: string;
    hasCustomerPhone: boolean;
    source: 'downloaded' | 'fallback';
  } | null>(null);

  useEffect(() => {
    preloadReceiptLogos().catch(() => {});
  }, []);

  useEffect(() => {
    setPreparedBill(null);
    setConfirmDeleteBill(false);
  }, [order?.id]);

  const isOwnerAdmin = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';

  if (!order) return null;

  if (!currentUser) {
    return (
      <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
        <div className="bg-[#121E16] text-white border border-[#1F3325] rounded-3xl max-w-sm w-full min-w-0 overflow-x-hidden p-6 shadow-2xl text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 mx-auto flex items-center justify-center">
            <Lock size={24} />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-black">Login Required to View Bill</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Bills and invoices are protected. Please sign in with your account first to view or download this bill.
            </p>
          </div>
          <div className="flex flex-col gap-2 pt-1">
            <button
              onClick={() => {
                onClose();
                setIsAuthModalOpen(true);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn size={15} />
              <span>Sign In Now</span>
            </button>
            <button
              onClick={onClose}
              className="w-full py-2 px-4 rounded-xl border border-white/10 text-slate-400 hover:text-white text-xs font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const sanitizeInvoiceText = (val?: string) => (val || '').replace(/fresh\s*qoot/gi, 'Dogar Sabzi');
  const isLegacyPayment = (val?: string) => {
    const clean = sanitizeInvoiceText(val).trim();
    return (
      !clean ||
      clean.includes('(Dogar Sabzi)') ||
      clean.includes('0321-8823388') ||
      clean.includes('03218823388') ||
      clean.includes('(Name: Alam Sher)')
    );
  };

  const bankName = sanitizeInvoiceText(settings.bankName) || 'MCB Bank';
  const bankAccountTitle = sanitizeInvoiceText(settings.bankAccountTitle) || 'Alam Sher';
  const bankAccountNumber = sanitizeInvoiceText(settings.bankAccountNumber) || '1166043241000889';
  const jazzCashNumber = isLegacyPayment(settings.jazzCashNumber)
    ? '03008540545'
    : sanitizeInvoiceText(settings.jazzCashNumber).trim();
  const jazzCashAccountTitle = sanitizeInvoiceText(settings.jazzCashAccountTitle) || 'Alam Sher';

  const cleanTagline = sanitizeInvoiceText(settings.tagline) || 'Multan Chungi Sabzi Mandi';
  const cleanAddress = sanitizeInvoiceText(settings.address) || 'Multan Chungi Sabzi Mandi, Lahore';
  const cleanFooterMessage =
    sanitizeInvoiceText(settings.invoiceFooterMessage) ||
    'Thank you for choosing Dogar Sabzi! Check quality and quantity at your doorstep before payment.';

  const targetPhoneRaw = order.customerWhatsapp || order.customerPhone || '';

  // Capture & Download Screenshot (and prepare instant 1-tap push to WhatsApp)
  const handleCaptureScreenshot = async () => {
    try {
      setIsCapturing(true);
      const res = await generateReceiptImage(order, settings);
      const fileName = `Dogar_Sabzi_Bill_${order.id}.${res.extension || 'jpg'}`;
      const sizeKb = Math.max(1, Math.round(res.blob.size / 1024));

      triggerFileDownload(res.dataUrl, fileName);
      await copyImageToClipboard(res.blob, res.dataUrl);

      const { waUrl, hasCustomerPhone } = buildWhatsAppChatUrl(targetPhoneRaw);
      setPreparedBill({
        blob: res.blob,
        dataUrl: res.dataUrl,
        fileName,
        waUrl,
        hasCustomerPhone,
        source: 'downloaded'
      });

      showToast(`Bill downloaded (${fileName}, ${sizeKb} KB)! Tap "Send on WhatsApp" to send invoice image.`);
    } catch (err) {
      console.error('Screenshot capture error:', err);
      showToast('Error capturing screenshot, please try again', 'error');
    } finally {
      setIsCapturing(false);
    }
  };

  // Generate Screenshot (if not already ready) & Share ONLY the Invoice Image to WhatsApp (no extra text)
  const handleSendDirectWhatsapp = async () => {
    try {
      setIsSendingWhatsapp(true);
      const res = preparedBill
        ? { blob: preparedBill.blob, dataUrl: preparedBill.dataUrl, extension: 'jpg' as const }
        : await generateReceiptImage(order, settings);
      const fileName = preparedBill?.fileName || `Dogar_Sabzi_Bill_${order.id}.${res.extension || 'jpg'}`;

      const result = await shareImageWithTextOnWhatsApp({
        blob: res.blob,
        dataUrl: res.dataUrl,
        fileName,
        phone: targetPhoneRaw,
        downloadOnFallback: !preparedBill || preparedBill.source !== 'downloaded'
      });

      if (result.method === 'cancelled') {
        return;
      }

      if (result.method === 'native_share_file_and_text') {
        setPreparedBill({
          blob: res.blob,
          dataUrl: res.dataUrl,
          fileName,
          waUrl: result.waUrl,
          hasCustomerPhone: result.hasCustomerPhone,
          source: 'fallback'
        });
        showToast(`Invoice image opened for ${order.customerName} on WhatsApp!`);
        return;
      }

      setPreparedBill({
        blob: res.blob,
        dataUrl: res.dataUrl,
        fileName,
        waUrl: result.waUrl,
        hasCustomerPhone: result.hasCustomerPhone,
        source: 'fallback'
      });

      if (result.method === 'wa_me_opened') {
        showToast(
          result.imageCopiedToClipboard
            ? `WhatsApp opened for ${order.customerName}! Bill image copied — press Paste (Ctrl+V) or attach ${fileName}.`
            : `WhatsApp opened for ${order.customerName}! Attach ${fileName} from Downloads.`
        );
      } else {
        showToast('Bill ready! Tap "Open WhatsApp Chat" below to send.', 'info');
      }
    } catch (err) {
      console.error('Direct WhatsApp send error:', err);
      showToast('Could not prepare WhatsApp bill screenshot', 'error');
    } finally {
      setIsSendingWhatsapp(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl max-w-2xl w-full min-w-0 overflow-x-hidden p-4 sm:p-6 pb-safe shadow-2xl border border-[#E2E8E5] space-y-3 sm:space-y-4 max-h-[94vh] sm:max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Pull Handle */}
        <div className="w-12 h-1.5 rounded-full bg-slate-300 mx-auto sm:hidden shrink-0" />

        {/* Controls Bar: Blue Screenshot Button + Direct WhatsApp Button + Close Icon */}
        <div className="no-print flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8E5]">
          <div className="flex flex-1 sm:flex-none items-center gap-2 min-w-0">
            <button
              onClick={handleCaptureScreenshot}
              disabled={isCapturing || isSendingWhatsapp}
              className="flex-1 sm:flex-none min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              title="Download lightweight bill image"
            >
              {isCapturing ? <Loader2 size={15} className="animate-spin shrink-0" /> : <Camera size={15} className="shrink-0" />}
              <span className="truncate">{isCapturing ? 'Saving...' : 'Screenshot'}</span>
            </button>

            <button
              onClick={handleSendDirectWhatsapp}
              disabled={isSendingWhatsapp || isCapturing}
              className="flex-1 sm:flex-none min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              title={`Send invoice image to ${order.customerName} on WhatsApp`}
            >
              {isSendingWhatsapp ? (
                <Loader2 size={15} className="animate-spin shrink-0" />
              ) : (
                <MessageCircle size={15} className="shrink-0" />
              )}
              <span className="truncate">
                {isSendingWhatsapp ? 'Preparing...' : 'Send on WhatsApp'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOwnerAdmin && (
              <button
                type="button"
                onClick={() => setConfirmDeleteBill(v => !v)}
                className="w-10 h-10 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 flex items-center justify-center text-rose-600 cursor-pointer shrink-0 transition-colors"
                title="Delete Bill & Update Khata (Admin Only)"
                aria-label="Delete bill"
              >
                <Trash2 size={16} />
              </button>
            )}

            <button
              onClick={onClose}
              className="w-10 h-10 rounded-xl border border-[#E2E8E5] flex items-center justify-center text-slate-500 hover:text-slate-700 cursor-pointer shrink-0"
              title="Close bill"
              aria-label="Close bill"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Admin-Only Delete Bill Confirmation Strip */}
        {isOwnerAdmin && confirmDeleteBill && (
          <div className="no-print rounded-xl bg-rose-50 border border-rose-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="min-w-0 text-rose-950 font-semibold">
              Delete Bill <strong>#{order.id}</strong>? Khata balance &amp; item stock will auto-update.
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDeleteBill(false)}
                className="px-3 min-h-[34px] rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = deleteOrder(order.id);
                  if (ok) onClose();
                }}
                className="px-3 min-h-[34px] rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}

        {/* Ready-to-Push / Direct WhatsApp Bar (ensures downloaded bills & blocked popups always push cleanly) */}
        {preparedBill && (
          <div className="no-print rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="min-w-0 text-emerald-950 font-semibold">
              {preparedBill.source === 'downloaded'
                ? 'Bill saved! Push invoice image to WhatsApp:'
                : 'Bill image copied/saved. Need direct customer chat?'}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {preparedBill.source === 'downloaded' && (
                <button
                  type="button"
                  onClick={handleSendDirectWhatsapp}
                  disabled={isSendingWhatsapp}
                  className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold cursor-pointer"
                >
                  <MessageCircle size={13} />
                  <span>Push Invoice</span>
                </button>
              )}
              <a
                href={preparedBill.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 font-bold"
              >
                <ExternalLink size={13} />
                <span>{preparedBill.hasCustomerPhone ? 'Open Customer Chat' : 'Open WhatsApp'}</span>
              </a>
              <button
                type="button"
                onClick={() => triggerFileDownload(preparedBill.dataUrl, preparedBill.fileName)}
                className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                title="Download bill image again"
              >
                <Download size={13} />
                <span>JPG</span>
              </button>
            </div>
          </div>
        )}

        {/* Classic Printable Receipt Container with Clean Bottom Spacing */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 p-1 pb-2">
          <div
            id="printable-receipt"
            className="mx-auto w-full max-w-xl min-w-0 overflow-x-hidden bg-white p-3.5 sm:p-7 pb-5 text-xs text-slate-800 border border-slate-200 rounded-2xl shadow-sm transition-all"
          >
            {/* Header: Logo & Brand */}
            <div className="text-center pb-4 border-b border-dashed border-slate-300">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#16834A] text-white font-black text-xl mb-1 shadow-xs">
                DS
              </div>
              <h2 className="text-xl font-black text-[#16834A] tracking-tight">
                Dogar Sabzi
              </h2>
              <p className="text-xs font-bold text-slate-700">
                {cleanTagline}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {cleanAddress} · WhatsApp / Call: {settings.phone || '0321-8823388'}
              </p>
            </div>

            {/* Order & Customer Metadata */}
            <div className="py-3 border-b border-dashed border-slate-300 space-y-1">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Order ID:</span>
                <span className="font-extrabold text-slate-900 text-right break-all">{order.id}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Date &amp; Time:</span>
                <span className="tabular-nums text-right">
                  {new Date(order.orderDate).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Customer:</span>
                <span className="font-bold text-slate-800 text-right break-words min-w-0">{order.customerName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Contact:</span>
                <span className="font-mono text-right">{order.customerPhone}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Area:</span>
                <span className="font-medium text-slate-800 text-right break-words min-w-0">{order.deliveryArea}</span>
              </div>
              <div className="flex justify-between gap-3 text-[10px] text-slate-500 pt-0.5">
                <span className="shrink-0">Address:</span>
                <span className="font-medium text-slate-700 text-right break-words min-w-0">{order.deliveryAddress}</span>
              </div>
              <div className="flex justify-between gap-3 text-[10px] text-slate-500 pt-0.5">
                <span className="shrink-0">Dispatch Slot:</span>
                <span className="font-semibold text-[#16834A] text-right">{order.deliverySlot}</span>
              </div>
            </div>

            {/* Itemized Table */}
            <div className="py-3 border-b border-dashed border-slate-300 overflow-x-auto">
              <table className="w-full text-left text-[11px] sm:text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-[10px] uppercase font-bold">
                    <th className="pb-1.5 pr-2">Vegetable</th>
                    <th className="pb-1.5 px-1 text-center">Unit</th>
                    <th className="pb-1.5 px-1 text-center">Qty</th>
                    <th className="pb-1.5 px-1 text-right">Price</th>
                    <th className="pb-1.5 pl-1 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.items.map((item, idx) => {
                    const weighted = isWeightedKgItem(item);
                    const ratePerKg = weighted ? getItemRatePerKg(item) : 0;
                    const roundedTotal = Math.round(item.total);
                    return (
                      <tr key={idx} className="py-1">
                        <td className="py-1.5 pr-2 font-bold text-slate-800">
                          {item.productName}
                          {weighted && (
                            <div className="text-[10px] font-medium text-slate-500 mt-0.5 leading-snug">
                              {formatWeightedBillLine(item.productName, item.customWeight!, ratePerKg, roundedTotal)}
                            </div>
                          )}
                        </td>
                        <td className="py-1.5 px-1 text-center text-slate-600 whitespace-nowrap">
                          {weighted ? 'KG' : item.selectedUnit}
                        </td>
                        <td className="py-1.5 px-1 text-center font-bold tabular-nums whitespace-nowrap">
                          {weighted ? formatWeightKgGram(item.customWeight!) : item.quantity}
                        </td>
                        <td className="py-1.5 px-1 text-right tabular-nums whitespace-nowrap">
                          {weighted
                            ? `Rs. ${Math.round(ratePerKg).toLocaleString('en-PK')}/KG`
                            : `Rs. ${item.unitPrice}`}
                        </td>
                        <td className="py-1.5 pl-1 text-right font-bold tabular-nums whitespace-nowrap">
                          Rs. {roundedTotal.toLocaleString('en-PK')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Financial Summary */}
            <div className="py-3 border-b border-dashed border-slate-300 space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="tabular-nums font-semibold">Rs. {order.subtotal}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-[#E7473D]">
                  <span>Discount:</span>
                  <span className="tabular-nums font-semibold">- Rs. {order.discount}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-[#16834A] pt-1">
                <span>Vegetable Total (Payable to Dogar Sabzi):</span>
                <span className="tabular-nums font-extrabold text-sm">Rs. {order.vegetableTotal}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>{order.deliveryCharges > 0 ? 'Delivery Charges (Included in Bill):' : 'Delivery Charges:'}</span>
                <span className="tabular-nums font-semibold">
                  {order.deliveryCharges > 0 ? `Rs. ${order.deliveryCharges}` : 'Separate (not in bill)'}
                </span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-[#202923] pt-1 border-t border-slate-300 bg-emerald-50/70 p-2 rounded-xl mt-1">
                <span className="text-[#14532D]">Grand Total:</span>
                <span className="tabular-nums text-[#16834A] text-base font-black">Rs. {order.grandTotal}</span>
              </div>
            </div>

            {/* Payment Status & Policy */}
            <div className="py-2.5 text-[11px] space-y-1 bg-slate-50/80 p-3 rounded-xl my-2.5 border border-slate-200/80">
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-slate-600 shrink-0">Payment Status:</span>
                <span className={`font-bold text-right ${order.paymentStatus === 'Paid' ? 'text-[#16834A]' : 'text-amber-700'}`}>
                  {order.paymentStatus}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-slate-600 shrink-0">Payment Method:</span>
                <span className="font-medium text-slate-800 text-right">{order.paymentMethod}</span>
              </div>
              <div className="pt-1.5 text-[10px] text-slate-600 border-t border-slate-200/60 mt-1 space-y-0.5">
                <p>
                  Check the quality and weight of your vegetables at doorstep. Once satisfied, send vegetable total (
                  <span className="font-bold text-[#16834A]">Rs. {order.vegetableTotal}</span>) using either payment option below.
                </p>
                {order.deliveryCharges > 0 ? (
                  <p className="text-slate-500">• Delivery fee (Rs. {order.deliveryCharges}) is included in this bill.</p>
                ) : (
                  <p className="text-slate-500">• Delivery charges are separate from this vegetable bill.</p>
                )}
              </div>
            </div>

            {/* Prominent Bottom "FOR PAYMENT" Box with MCB Bank & JazzCash Logos */}
            <div className="my-3 rounded-2xl border-2 border-[#16834A] bg-white overflow-hidden shadow-xs">
              <div className="bg-[#16834A] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-white">
                <span className="text-[11px] font-black tracking-wide uppercase">
                  For Payment · ادائیگی کے لیے
                </span>
                <span className="text-[11px] font-bold text-emerald-100">
                  Account Title: {bankAccountTitle}
                </span>
              </div>

              <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* MCB Bank Card */}
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 min-w-0">
                  <div className="w-14 h-14 rounded-xl bg-white border border-emerald-200 p-1.5 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
                    <img
                      src={MCB_LOGO_SRC}
                      alt="MCB Bank Logo"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-black text-[#005A31] uppercase tracking-wide">
                      {bankName}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-600 truncate">
                      Title: {bankAccountTitle}
                    </div>
                    <div className="text-sm font-black font-mono text-slate-950 tracking-tight break-all select-all mt-0.5">
                      {bankAccountNumber}
                    </div>
                  </div>
                </div>

                {/* JazzCash Card */}
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 min-w-0">
                  <div className="w-14 h-14 rounded-xl bg-white border border-amber-200 p-1.5 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
                    <img
                      src={JAZZCASH_LOGO_SRC}
                      alt="JazzCash Logo"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-black text-[#9F1239] uppercase tracking-wide">
                      JazzCash
                    </div>
                    <div className="text-[10px] font-semibold text-slate-600 truncate">
                      Title: {jazzCashAccountTitle}
                    </div>
                    <div className="text-sm sm:text-base font-black font-mono text-slate-950 tracking-tight break-all select-all mt-0.5">
                      {jazzCashNumber}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="text-center pt-2 text-[10px] text-slate-500 space-y-0.5">
              <p className="font-bold text-slate-700">{cleanTagline}</p>
              <p>{cleanFooterMessage}</p>
              <p className="text-slate-400">Dogar Sabzi Lahore Operations · 24/7 Hotline: {settings.phone || '0321-8823388'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
