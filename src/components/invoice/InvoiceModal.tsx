import React, { useState } from 'react';
import {
  X,
  Camera,
  Loader2,
  Lock,
  LogIn
} from 'lucide-react';
import { Order } from '../../types';
import { useStore } from '../../context/StoreContext';
import { generateReceiptImage } from '../../lib/receiptCanvas';

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ order, onClose }) => {
  const { settings, showToast, currentUser, setIsAuthModalOpen } = useStore();
  const [isCapturing, setIsCapturing] = useState(false);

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

  const getPaymentDisplay = () => {
    const raw = sanitizeInvoiceText(settings.jazzCashNumber || settings.easyPaisaNumber).trim();
    if (!raw || raw.includes('(Dogar Sabzi)') || raw === '0321-8823388') {
      return '0321-8823388 (Name: Alam Sher)';
    }
    return raw;
  };

  const paymentDisplay = getPaymentDisplay();
  const cleanTagline = sanitizeInvoiceText(settings.tagline) || 'Multan Chungi Sabzi Mandi';
  const cleanAddress = sanitizeInvoiceText(settings.address) || 'Multan Chungi Sabzi Mandi, Lahore';
  const cleanFooterMessage =
    sanitizeInvoiceText(settings.invoiceFooterMessage) ||
    'Thank you for choosing Dogar Sabzi! Check quality and quantity at your doorstep before payment.';

  // Capture & Download Screenshot
  const handleCaptureScreenshot = async () => {
    try {
      setIsCapturing(true);
      const res = await generateReceiptImage(order, settings);
      const fileName = `Dogar_Sabzi_Bill_${order.id}.png`;

      const downloadLink = document.createElement('a');
      downloadLink.href = res.dataUrl;
      downloadLink.download = fileName;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);

      try {
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': res.blob })
          ]);
        }
      } catch {
        // clipboard copy not supported or permitted on some browsers
      }

      showToast(`Bill screenshot downloaded! (${fileName})`);
    } catch (err) {
      console.error('Screenshot capture error:', err);
      showToast('Error capturing screenshot, please try again', 'error');
    } finally {
      setIsCapturing(false);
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

        {/* Controls Bar: ONLY Screenshot Button (+ Close Icon) */}
        <div className="no-print flex items-center justify-between gap-2.5 pb-3 border-b border-[#E2E8E5]">
          <button
            onClick={handleCaptureScreenshot}
            disabled={isCapturing}
            className="flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
            title="Download high-resolution PNG screenshot of this bill"
          >
            {isCapturing ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
            <span>{isCapturing ? 'Saving Screenshot...' : 'Screenshot'}</span>
          </button>

          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl border border-[#E2E8E5] flex items-center justify-center text-slate-500 hover:text-slate-700 cursor-pointer shrink-0"
            title="Close bill"
            aria-label="Close bill"
          >
            <X size={18} />
          </button>
        </div>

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
                  {order.items.map((item, idx) => (
                    <tr key={idx} className="py-1">
                      <td className="py-1.5 pr-2 font-bold text-slate-800">
                        {item.productName}
                      </td>
                      <td className="py-1.5 px-1 text-center text-slate-600 whitespace-nowrap">{item.selectedUnit}</td>
                      <td className="py-1.5 px-1 text-center font-bold tabular-nums">{item.quantity}</td>
                      <td className="py-1.5 px-1 text-right tabular-nums whitespace-nowrap">Rs. {item.unitPrice}</td>
                      <td className="py-1.5 pl-1 text-right font-bold tabular-nums whitespace-nowrap">Rs. {item.total}</td>
                    </tr>
                  ))}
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
                <span>{order.deliveryCharges > 0 ? 'Delivery Charges (Included in Bill):' : 'Rider Delivery Charges:'}</span>
                <span className="tabular-nums font-semibold">
                  {order.deliveryCharges > 0 ? `Rs. ${order.deliveryCharges}` : 'Pay to rider directly'}
                </span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-[#202923] pt-1 border-t border-slate-300 bg-emerald-50/70 p-2 rounded-xl mt-1">
                <span className="text-[#14532D]">Grand Total:</span>
                <span className="tabular-nums text-[#16834A] text-base font-black">Rs. {order.grandTotal}</span>
              </div>
            </div>

            {/* Payment & Status */}
            <div className="py-3 border-b border-dashed border-slate-300 text-[11px] space-y-1 bg-slate-50/80 p-3 rounded-xl my-2">
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-slate-600 shrink-0">Payment Status:</span>
                <span className={`font-bold text-right ${order.paymentStatus === 'Paid' ? 'text-[#16834A]' : 'text-amber-700'}`}>
                  {order.paymentStatus}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-slate-600 shrink-0">Vegetable Payment Method:</span>
                <span className="font-medium text-slate-800 text-right">{order.paymentMethod}</span>
              </div>
              <div className="pt-2 text-[10px] text-slate-600 border-t border-slate-200/60 mt-1">
                <p className="font-bold text-[#16834A]">Dogar Sabzi Post-Delivery Policy:</p>
                <p>Check the quality and weight of your vegetables at doorstep. Once satisfied, send vegetable total (Rs. {order.vegetableTotal}) via:</p>
                <p className="font-mono font-bold text-slate-900 mt-0.5">• For Payment (JazzCash &amp; EasyPaisa): {paymentDisplay}</p>
                {order.deliveryCharges > 0 ? (
                  <p className="text-slate-500 mt-0.5">• Delivery fee (Rs. {order.deliveryCharges}) is included in this bill.</p>
                ) : (
                  <p className="text-slate-500 mt-0.5">• Hand delivery fee directly to the rider at doorstep.</p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="text-center pt-2.5 text-[10px] text-slate-500 space-y-0.5">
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
