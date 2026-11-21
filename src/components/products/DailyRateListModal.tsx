import React, { useMemo, useState } from 'react';
import {
  X,
  MessageCircle,
  Loader2,
  ListChecks,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { sortProductsBySales } from '../../utils/productUtils';
import { resolveProductImage, resolveProductFallbackImage, handleImageFallback } from '../../utils/imageUtils';
import { generateRateListImage } from '../../lib/receiptCanvas';
import { shareImageWithTextOnWhatsApp } from '../../utils/whatsappShare';

interface DailyRateListModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DailyRateListModal: React.FC<DailyRateListModalProps> = ({ isOpen, onClose }) => {
  const { products, orders, categories: storeCategories, settings, darkMode, showToast, refreshCatalogAndRates } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('Vegetables');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isRefreshingRates, setIsRefreshingRates] = useState(false);
  const [waFallbackUrl, setWaFallbackUrl] = useState<string | null>(null);

  const activeProducts = useMemo(() => {
    const sorted = sortProductsBySales(products, orders).filter((p) => p.isActive !== false);
    if (selectedCategory === 'All') return sorted;
    return sorted.filter(
      (p) => p.category.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [products, orders, selectedCategory]);

  if (!isOpen) return null;

  const baseCategories = storeCategories?.length ? storeCategories : ['Vegetables', 'Fruits', 'Fresh Meat', 'Spices'];
  const priority = ['Vegetables', 'Fruits', 'Fresh Meat'];
  const availableCategories = [
    ...priority.filter(p => baseCategories.some(c => c.toLowerCase() === p.toLowerCase())),
    ...baseCategories.filter(c => !priority.some(p => p.toLowerCase() === c.toLowerCase())),
    'All'
  ];
  const todayStr = new Date().toLocaleDateString('en-PK', {
    timeZone: 'Asia/Karachi',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const handleShareWhatsAppImage = async () => {
    if (activeProducts.length === 0) {
      showToast('No active items in this category', 'error');
      return;
    }

    try {
      setIsGeneratingImage(true);
      setWaFallbackUrl(null);
      const categoryLabel = selectedCategory === 'All' ? 'All Fresh Items' : selectedCategory;
      const res = await generateRateListImage(activeProducts, settings, categoryLabel);
      const dateSlug = new Date().toISOString().slice(0, 10);
      const fileName = `Dogar_Sabzi_Rate_List_${dateSlug}.${res.extension || 'jpg'}`;

      const result = await shareImageWithTextOnWhatsApp({
        blob: res.blob,
        dataUrl: res.dataUrl,
        fileName,
        downloadOnFallback: true
      });

      if (result.method === 'cancelled') {
        return;
      }

      if (result.method === 'native_share_file_and_text') {
        showToast('Rate list image opened on WhatsApp!');
        return;
      }

      if (result.method === 'wa_me_opened') {
        showToast(
          result.imageCopiedToClipboard
            ? `WhatsApp opened! Rate list image copied — paste (Ctrl+V) or attach ${fileName}.`
            : `WhatsApp opened! Attach ${fileName} from Downloads.`
        );
        return;
      }

      setWaFallbackUrl(result.waUrl);
      showToast('Rate list image downloaded! Tap "Open WhatsApp" to send.', 'info');
    } catch (err) {
      console.error('Rate list image error:', err);
      showToast('Failed to prepare rate list image', 'error');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-2xl min-w-0 overflow-x-hidden max-h-[93vh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden flex flex-col ${
          darkMode ? 'bg-[#121E16] border-[#1F3325] text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Modal Header */}
        <div className={`p-4 sm:p-5 border-b flex items-center justify-between gap-3 shrink-0 ${
          darkMode ? 'border-[#1F3325] bg-[#16231A]' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-[#22C55E] flex items-center justify-center shrink-0">
              <ListChecks size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black tracking-tight truncate">
                Today&apos;s Morning Rate List
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {todayStr} · Send today&apos;s rate list image directly on WhatsApp
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                if (isRefreshingRates) return;
                setIsRefreshingRates(true);
                await refreshCatalogAndRates(true);
                setIsRefreshingRates(false);
              }}
              disabled={isRefreshingRates}
              className={`min-h-[38px] px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 ${
                darkMode
                  ? 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
              }`}
              title="Sync latest vegetable rates from cloud now"
            >
              <RefreshCw size={13} className={isRefreshingRates ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Sync Rates</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer shrink-0"
              aria-label="Close rate list modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className={`max-w-full px-4 py-2.5 border-b flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0 ${
          darkMode ? 'border-[#1F3325] bg-[#0F1812]' : 'border-slate-200 bg-white'
        }`}>
          {availableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                selectedCategory === cat
                  ? 'bg-[#22C55E] text-slate-950 border-[#22C55E]'
                  : darkMode
                    ? 'bg-[#152319] border-[#223828] text-slate-300 hover:bg-[#1B2D20]'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Live Preview List */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 p-4 sm:p-5 space-y-3">
          <div className="w-full max-w-full overflow-x-hidden min-w-0 bg-white text-slate-800 border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="text-center pb-3 border-b border-dashed border-slate-300">
              <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#16834A] text-white font-black text-base mb-1">
                DS
              </div>
              <h4 className="text-base sm:text-lg font-black text-[#16834A]">
                Dogar Sabzi — Today&apos;s Rate List
              </h4>
              <p className="text-[11px] font-bold text-slate-600">
                {todayStr} · {selectedCategory === 'All' ? 'All Fresh Items' : selectedCategory} ({activeProducts.length} Items)
              </p>
            </div>

            {activeProducts.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No active items found in this category.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activeProducts.map((p, idx) => {
                  const displayName = !p.name.includes('(') && p.urduName ? `${p.name} (${p.urduName})` : p.name;
                  return (
                    <div key={p.id} className="py-2 flex items-center justify-between gap-2 sm:gap-3 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] font-bold text-slate-400 tabular-nums w-5 shrink-0">
                          {idx + 1}.
                        </span>
                        <div className="w-9 h-9 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                          <img
                            src={resolveProductImage(p)}
                            alt={displayName}
                            onError={(e) => handleImageFallback(e, resolveProductFallbackImage(p))}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="font-bold text-slate-900 truncate">{displayName}</span>
                      </div>
                      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        <span className="text-[10px] sm:text-[11px] text-slate-500">
                          {p.baseUnit === 'KG' ? '1 KG' : p.baseUnit}
                        </span>
                        <span className="font-black text-[#16834A] tabular-nums min-w-[60px] sm:min-w-[68px] text-right">
                          Rs. {Number(p.sellingPrice || 0).toLocaleString('en-PK')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Action: Single Direct WhatsApp Image Share Button */}
        <div className={`min-w-0 p-4 pb-safe border-t flex flex-col gap-2 shrink-0 ${
          darkMode ? 'border-[#1F3325] bg-[#142017]' : 'border-slate-200 bg-slate-50'
        }`}>
          {waFallbackUrl && (
            <div className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-xs ${
              darkMode
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}>
              <span className="font-medium truncate">Image ready! Open WhatsApp to send:</span>
              <a
                href={waFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold shrink-0"
              >
                <ExternalLink size={13} />
                <span>Open WhatsApp</span>
              </a>
            </div>
          )}

          <button
            type="button"
            onClick={handleShareWhatsAppImage}
            disabled={isGeneratingImage}
            className="w-full min-h-[46px] px-4 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-all shadow-xs disabled:opacity-50"
          >
            {isGeneratingImage ? <Loader2 size={16} className="animate-spin shrink-0" /> : <MessageCircle size={16} className="shrink-0" />}
            <span>{isGeneratingImage ? 'Preparing Image...' : 'Send on WhatsApp'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
