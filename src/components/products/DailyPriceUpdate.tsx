import React, { useState } from 'react';
import { 
  TrendingUp, 
  CheckCircle, 
  RotateCcw, 
  Search, 
  ArrowUpRight, 
  Percent, 
  DollarSign, 
  Info,
  History,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Product } from '../../types';
import { resolveProductImage, resolveProductFallbackImage, handleImageFallback } from '../../utils/imageUtils';
import { sortProductsBySales } from '../../utils/productUtils';

export const DailyPriceUpdate: React.FC = () => {
  const { products, orders, quickUpdateDailyPrices, applyMarkupToCategory, showToast } = useStore();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [bulkMarkupPercent, setBulkMarkupPercent] = useState<number>(30);
  const [viewHistoryProd, setViewHistoryProd] = useState<Product | null>(null);

  // Local state for batch editing
  const [draftPrices, setDraftPrices] = useState<{ [id: string]: { sellingPrice: number; purchasePrice: number } }>(() => {
    const initial: { [id: string]: { sellingPrice: number; purchasePrice: number } } = {};
    products.forEach(p => {
      initial[p.id] = {
        sellingPrice: p.sellingPrice,
        purchasePrice: p.purchasePrice
      };
    });
    return initial;
  });

  const handlePriceChange = (id: string, field: 'sellingPrice' | 'purchasePrice', value: number) => {
    setDraftPrices(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: Math.max(0, value)
      }
    }));
  };

  const handleSaveAll = () => {
    const updates = Object.entries(draftPrices).map(([id, prices]) => ({
      id,
      sellingPrice: prices.sellingPrice,
      purchasePrice: prices.purchasePrice
    }));
    quickUpdateDailyPrices(updates);
  };

  const handleApplyBulkMarkup = () => {
    applyMarkupToCategory(selectedCategory, bulkMarkupPercent);
    // Refresh drafts
    const updated: { [id: string]: { sellingPrice: number; purchasePrice: number } } = {};
    products.forEach(p => {
      const match = selectedCategory === 'All' || p.category === selectedCategory;
      const targetPurchase = draftPrices[p.id]?.purchasePrice || p.purchasePrice;
      const newSelling = match ? Math.round(targetPurchase * (1 + bulkMarkupPercent / 100)) : (draftPrices[p.id]?.sellingPrice || p.sellingPrice);
      updated[p.id] = {
        purchasePrice: targetPurchase,
        sellingPrice: newSelling
      };
    });
    setDraftPrices(updated);
  };

  const handleResetToCurrent = () => {
    const initial: { [id: string]: { sellingPrice: number; purchasePrice: number } } = {};
    products.forEach(p => {
      initial[p.id] = {
        sellingPrice: p.sellingPrice,
        purchasePrice: p.purchasePrice
      };
    });
    setDraftPrices(initial);
    showToast('Reset draft prices to active store rates', 'info');
  };

  const salesSorted = sortProductsBySales(products, orders);
  const filtered = salesSorted.filter(p => {
    const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesSearch = !search || 
      p.name.toLowerCase().includes(search.toLowerCase()) || 
      (p.urduName && p.urduName.includes(search)) ||
      p.category.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <TrendingUp size={15} />
            <span>Badami Bagh Mandi Daily Price Sync</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Quick Daily Vegetable Price Update
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Update morning wholesale auction costs and retail selling prices for all vegetables in one place.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleResetToCurrent}
            className="px-4 py-2.5 rounded-xl border border-[#E2E8E5] hover:bg-[#F4F7F5] text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Reset Draft</span>
          </button>
          <button
            onClick={handleSaveAll}
            className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle size={15} />
            <span>Save All Today's Rates</span>
          </button>
        </div>
      </div>

      {/* Bulk Percentage Markup Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-2 text-xs">
          <Sparkles size={16} className="text-[#16834A] shrink-0" />
          <span className="font-bold text-slate-800">Quick Bulk Markup Tool:</span>
          <span className="text-slate-500 hidden md:inline">Auto-calculate selling prices from wholesale cost</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[20, 25, 30, 40, 50].map(pct => (
            <button
              key={pct}
              onClick={() => {
                setBulkMarkupPercent(pct);
                // Apply to drafts
                setDraftPrices(prev => {
                  const next = { ...prev };
                  filtered.forEach(p => {
                    const cost = next[p.id]?.purchasePrice || p.purchasePrice;
                    next[p.id] = {
                      purchasePrice: cost,
                      sellingPrice: Math.round(cost * (1 + pct / 100))
                    };
                  });
                  return next;
                });
                showToast(`Applied draft +${pct}% markup on filtered items`);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                bulkMarkupPercent === pct 
                  ? 'bg-emerald-100 text-[#16834A] border border-[#16834A]/40' 
                  : 'bg-[#F4F7F5] text-slate-700 hover:bg-slate-200'
              }`}
            >
              +{pct}% Markup
            </button>
          ))}

          <button
            onClick={handleApplyBulkMarkup}
            className="px-4 py-1.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold text-xs cursor-pointer shadow-2xs"
          >
            Apply & Save
          </button>
        </div>
      </div>

      {/* Info Notice */}
      <div className="bg-amber-50/70 border border-amber-200/60 p-3.5 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
        <Info size={16} className="text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Mandi Pricing Integrity: </span>
          Updating daily rates here updates the selling price for all future POS orders while preserving saved prices on all previous orders and financial history logs.
        </div>
      </div>

      {/* Search and Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-sm w-full">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search vegetable by Urdu or English name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#F4F7F5] border border-transparent focus:border-[#16834A] rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="All">All Categories</option>
              <option value="Vegetables">Vegetables</option>
              <option value="Leafy Vegetables">Leafy Vegetables</option>
              <option value="Dry Vegetables">Dry Vegetables</option>
              <option value="Spices">Spices</option>
              <option value="Fruits">Fruits</option>
              <option value="Pickles">Pickles</option>
              <option value="Grocery">Grocery</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F4F7F5]/60 text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#E2E8E5]">
                <th className="py-3 px-4 font-bold">Vegetable Name</th>
                <th className="py-3 px-4 font-bold">Base Unit</th>
                <th className="py-3 px-4 font-bold text-center">Previous Rate</th>
                <th className="py-3 px-4 font-bold text-center">Purchase Cost (Mandi)</th>
                <th className="py-3 px-4 font-bold text-center">Selling Price (Dogar Sabzi)</th>
                <th className="py-3 px-4 font-bold text-center">Profit Margin</th>
                <th className="py-3 px-4 font-bold text-right">Price History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((prod) => {
                const currentDraft = draftPrices[prod.id] || { sellingPrice: prod.sellingPrice, purchasePrice: prod.purchasePrice };
                const profitPerUnit = currentDraft.sellingPrice - currentDraft.purchasePrice;
                const marginPercent = currentDraft.sellingPrice > 0 ? Math.round((profitPerUnit / currentDraft.sellingPrice) * 100) : 0;

                return (
                  <tr key={prod.id} className="hover:bg-[#F4F7F5]/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <img 
                          src={resolveProductImage(prod)} 
                          alt={prod.name} 
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-lg object-cover bg-slate-100 shrink-0" 
                          onError={(e) => handleImageFallback(e, resolveProductFallbackImage(prod))}
                        />
                        <div>
                          <div className="font-bold text-[#202923]">{prod.name}</div>
                          {prod.urduName && (
                            <div className="text-[11px] text-slate-500">{prod.urduName}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-bold">{prod.baseUnit}</td>
                    
                    {/* Previous Price indicator */}
                    <td className="py-3.5 px-4 text-center text-slate-400 tabular-nums">
                      Rs. {prod.previousSellingPrice || prod.sellingPrice}
                    </td>

                    {/* Mandi Purchase Cost input */}
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center bg-[#F4F7F5] border border-[#E2E8E5] focus-within:border-[#16834A] rounded-xl px-2.5 py-1">
                        <span className="text-[10px] text-slate-400 font-bold mr-1">Rs.</span>
                        <input
                          type="number"
                          min="0"
                          value={currentDraft.purchasePrice}
                          onChange={(e) => handlePriceChange(prod.id, 'purchasePrice', Number(e.target.value))}
                          className="w-20 text-xs font-bold text-slate-800 bg-transparent outline-none tabular-nums text-center"
                        />
                      </div>
                    </td>

                    {/* Dogar Sabzi Retail Selling Price input */}
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center bg-white border-2 border-[#16834A]/30 focus-within:border-[#16834A] rounded-xl px-2.5 py-1 shadow-2xs">
                        <span className="text-[10px] text-[#16834A] font-extrabold mr-1">Rs.</span>
                        <input
                          type="number"
                          min="0"
                          value={currentDraft.sellingPrice}
                          onChange={(e) => handlePriceChange(prod.id, 'sellingPrice', Number(e.target.value))}
                          className="w-20 text-xs font-extrabold text-[#16834A] bg-transparent outline-none tabular-nums text-center"
                        />
                      </div>
                    </td>

                    {/* Margin Badge */}
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums inline-block ${
                        marginPercent >= 25 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : marginPercent > 0 
                            ? 'bg-amber-100 text-amber-800' 
                            : 'bg-red-100 text-red-800'
                      }`}>
                        +{marginPercent}% (Rs. {profitPerUnit})
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setViewHistoryProd(prod)}
                        className="p-1.5 rounded-lg border border-[#E2E8E5] text-slate-600 hover:text-[#16834A] hover:bg-emerald-50 transition-colors cursor-pointer"
                        title="View price history"
                      >
                        <History size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Price History Modal */}
      {viewHistoryProd && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <div>
                <h3 className="text-sm font-bold text-[#202923]">
                  Price History: {viewHistoryProd.name}
                </h3>
                <span className="text-xs text-slate-500">Mandi rate revisions over time</span>
              </div>
              <button onClick={() => setViewHistoryProd(null)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {viewHistoryProd.priceHistory && viewHistoryProd.priceHistory.length > 0 ? (
                viewHistoryProd.priceHistory.map((h, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-[#F4F7F5] border border-[#E2E8E5] text-xs flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-800">
                        Sell: Rs. {h.sellingPrice} | Cost: Rs. {h.purchasePrice}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(h.date).toLocaleDateString('en-PK')} · By: {h.updatedBy || 'Manager'}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#16834A] px-2 py-0.5 rounded bg-emerald-50">
                      +{h.markupPercent}%
                    </span>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">
                  Initial active price: Rs. {viewHistoryProd.sellingPrice}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setViewHistoryProd(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
