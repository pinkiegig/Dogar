import React, { useMemo, useState } from 'react';
import {
  Percent,
  Save,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Search,
  CheckCircle2,
  RefreshCw,
  Eye,
  Tag
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { resolveProductImage, resolveProductFallbackImage, handleImageFallback } from '../../utils/imageUtils';

interface AdminBulkPricingModuleProps {
  onBackToOverview: () => void;
}

const PRESET_PERCENTAGES = [20, 25, 30, 40, 50] as const;
const SECONDARY_PERCENTAGES = [-10, -5, 10, 15] as const;

export const AdminBulkPricingModule: React.FC<AdminBulkPricingModuleProps> = ({
  onBackToOverview
}) => {
  const {
    products,
    categories,
    currentUser,
    darkMode,
    quickUpdateDailyPrices,
    showToast
  } = useStore();

  const [selectedPercent, setSelectedPercent] = useState<number | null>(null);
  const [customPercent, setCustomPercent] = useState<string>('');
  const [baseMode, setBaseMode] = useState<'selling' | 'buying'>('selling');
  const [targetCategory, setTargetCategory] = useState<string>('All');
  const [roundingMode, setRoundingMode] = useState<'1' | '5'>('1');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPreviewOnlyChanged, setShowPreviewOnlyChanged] = useState(false);

  // Per-product manual price overrides or exclusions within preview
  const [manualOverrides, setManualOverrides] = useState<Record<string, number>>({});
  const [excludedIds, setExcludedIds] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedSummary, setLastSavedSummary] = useState<{
    count: number;
    pctLabel: string;
    at: string;
  } | null>(null);

  const isStrictAdmin = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';

  const matchesCategory = (prodCategory: string, filterCat: string) => {
    if (filterCat === 'All') return true;
    const f = filterCat.toLowerCase();
    const c = prodCategory.toLowerCase();
    if (f === 'vegetables' || f === 'vegetable') {
      return c === 'vegetables' || c === 'vegetable';
    }
    return c === f;
  };

  const previewRows = useMemo(() => {
    return products.map(prod => {
      const currentSell = Number(prod.sellingPrice) || 0;
      const currentBuy = Number(prod.purchasePrice) || 0;
      const isInScope = matchesCategory(prod.category, targetCategory);
      const isExcluded = Boolean(excludedIds[prod.id]);

      let computedPrice = currentSell;
      if (isInScope && !isExcluded && selectedPercent !== null) {
        const base = baseMode === 'buying' && currentBuy > 0 ? currentBuy : currentSell;
        const raw = Math.max(0, base * (1 + selectedPercent / 100));
        computedPrice =
          roundingMode === '5'
            ? Math.max(0, Math.round(raw / 5) * 5)
            : Math.max(0, Math.round(raw));
      }

      const hasOverride = manualOverrides[prod.id] !== undefined && !isExcluded;
      const newSell = hasOverride ? Math.max(0, Number(manualOverrides[prod.id]) || 0) : computedPrice;
      const diffAmount = newSell - currentSell;
      const diffPct = currentSell > 0 ? Math.round((diffAmount / currentSell) * 1000) / 10 : 0;
      const newProfit = newSell - currentBuy;
      const newMarginPct = currentBuy > 0 ? Math.round((newProfit / currentBuy) * 100) : 0;
      const isChanged = newSell !== currentSell;

      return {
        product: prod,
        currentSell,
        currentBuy,
        newSell,
        diffAmount,
        diffPct,
        newProfit,
        newMarginPct,
        isInScope,
        isExcluded,
        hasOverride,
        isChanged
      };
    });
  }, [
    products,
    targetCategory,
    excludedIds,
    selectedPercent,
    baseMode,
    roundingMode,
    manualOverrides
  ]);

  const filteredPreviewRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return previewRows.filter(row => {
      if (showPreviewOnlyChanged && !row.isChanged) return false;
      if (!matchesCategory(row.product.category, targetCategory)) return false;
      if (!q) return true;
      return (
        row.product.name.toLowerCase().includes(q) ||
        (row.product.urduName || '').toLowerCase().includes(q) ||
        row.product.category.toLowerCase().includes(q)
      );
    });
  }, [previewRows, searchQuery, showPreviewOnlyChanged, targetCategory]);

  const summaryStats = useMemo(() => {
    const changedRows = previewRows.filter(r => r.isChanged);
    const scopeRows = previewRows.filter(r => r.isInScope);
    const totalCurrent = scopeRows.reduce((s, r) => s + r.currentSell, 0);
    const totalNew = scopeRows.reduce((s, r) => s + r.newSell, 0);
    const avgCurrent = scopeRows.length > 0 ? Math.round(totalCurrent / scopeRows.length) : 0;
    const avgNew = scopeRows.length > 0 ? Math.round(totalNew / scopeRows.length) : 0;
    const avgChange = avgNew - avgCurrent;

    return {
      totalProducts: products.length,
      scopeCount: scopeRows.length,
      changedCount: changedRows.length,
      avgCurrent,
      avgNew,
      avgChange,
      changedRows
    };
  }, [previewRows, products.length]);

  if (!isStrictAdmin) {
    return null;
  }

  const formatPKR = (n: number) => `Rs. ${Math.round(n).toLocaleString('en-PK')}`;

  const handleSelectPercentage = (pct: number) => {
    if (Number.isNaN(pct)) {
      showToast('Enter a valid percentage value', 'error');
      return;
    }
    setSelectedPercent(pct);
    setManualOverrides({});
    setLastSavedSummary(null);
    const label = pct > 0 ? `+${pct}%` : `${pct}%`;
    showToast(`Preview generated for ${label} across ${targetCategory === 'All' ? 'all products' : targetCategory}.`);
  };

  const handleResetPreview = () => {
    setSelectedPercent(null);
    setCustomPercent('');
    setManualOverrides({});
    setExcludedIds({});
    setLastSavedSummary(null);
    showToast('Preview cleared. Current saved prices remain unchanged.');
  };

  const handleToggleExclude = (productId: string) => {
    setExcludedIds(prev => ({
      ...prev,
      [productId]: !prev[productId]
    }));
  };

  const handleSaveAllChanges = () => {
    if (summaryStats.changedCount === 0) {
      showToast('Select a percentage (e.g. +20%, +25%) first to preview price changes.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const updates = summaryStats.changedRows.map(row => ({
        id: row.product.id,
        sellingPrice: row.newSell,
        purchasePrice: row.currentBuy,
        previousSellingPrice: row.currentSell,
        isActive: row.product.isActive,
        baseUnit: row.product.baseUnit
      }));

      quickUpdateDailyPrices(updates);

      const pctLabel =
        selectedPercent !== null
          ? selectedPercent > 0
            ? `+${selectedPercent}%`
            : `${selectedPercent}%`
          : 'Custom';

      setLastSavedSummary({
        count: updates.length,
        pctLabel,
        at: new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })
      });
      setSelectedPercent(null);
      setCustomPercent('');
      setManualOverrides({});
      setExcludedIds({});
    } catch {
      showToast('Failed to save bulk price changes', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const cardSurface = darkMode
    ? 'bg-[#121B15] border-[#223328] text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-xs';

  const subSurface = darkMode
    ? 'bg-[#0C140F] border-[#1F3025]'
    : 'bg-slate-50 border-slate-200';

  const orderedCategories = ['All', ...(categories || ['Vegetables', 'Fruits', 'Fresh Meat', 'Spices'])];

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-4 sm:space-y-5 min-w-0">
      {/* Header Card */}
      <div className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-4 ${cardSurface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#16A34A] dark:text-[#22C55E]">
              Admin-Only Pricing Control · {products.length} Total Products
            </div>
            <h3 className="text-base sm:text-xl font-black tracking-tight mt-0.5 flex items-center gap-2">
              <Percent size={18} className="text-[#22C55E] shrink-0" />
              <span>Bulk Percentage Pricing Module</span>
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select 20%, 25%, 30%, 40%, 50% (or custom %), preview every item’s new rate side-by-side, and save all changes at once.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {summaryStats.changedCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleResetPreview}
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer transition-all ${
                    darkMode
                      ? 'border-[#25382B] bg-[#17231B] hover:bg-[#1E2E24] text-slate-200'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                  }`}
                >
                  <RotateCcw size={14} />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveAllChanges}
                  disabled={isSaving}
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-[#051209] font-black text-xs shadow-sm cursor-pointer transition-all disabled:opacity-50"
                >
                  {isSaving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>Save Changes ({summaryStats.changedCount})</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onBackToOverview}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer transition-all ${
                darkMode
                  ? 'border-[#25382B] bg-[#17231B] hover:bg-[#1E2E24] text-slate-200'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
              }`}
            >
              <ArrowLeft size={14} />
              <span>Back to Overview</span>
            </button>
          </div>
        </div>

        {/* Success Banner After Bulk Save */}
        {lastSavedSummary && (
          <div className="p-3 sm:p-3.5 rounded-2xl border border-[#22C55E]/40 bg-[#22C55E]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#16A34A] dark:text-[#22C55E]">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>
                Saved {lastSavedSummary.pctLabel} price update across{' '}
                <strong>{lastSavedSummary.count}</strong> products at {lastSavedSummary.at}. Storefront &amp; billing rates are now live!
              </span>
            </div>
          </div>
        )}

        {/* Step 1: Select Percentage & Options */}
        <div className={`max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-4 rounded-2xl border space-y-3.5 ${subSurface}`}>
          {/* Primary Requested Percentages (20%, 25%, 30%, 40%, 50%) + Secondary & Custom */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                1. Choose Percentage Adjustment
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {PRESET_PERCENTAGES.map(pct => {
                  const active = selectedPercent === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleSelectPercentage(pct)}
                      className={`px-3.5 sm:px-4 min-h-[42px] rounded-xl border text-xs sm:text-sm font-black tabular-nums cursor-pointer transition-all active:scale-[0.97] ${
                        active
                          ? 'bg-[#22C55E] border-[#22C55E] text-[#051209] shadow-sm ring-2 ring-[#22C55E]/30'
                          : darkMode
                            ? 'bg-[#142018] border-[#253A2C] text-[#22C55E] hover:bg-[#1B2C21] hover:border-[#22C55E]/50'
                            : 'bg-emerald-50 border-emerald-200 text-[#16834A] hover:bg-emerald-100'
                      }`}
                    >
                      +{pct}%
                    </button>
                  );
                })}

                <div className="hidden sm:block h-6 w-px bg-slate-300/60 dark:bg-white/10 mx-1" />

                {SECONDARY_PERCENTAGES.map(pct => {
                  const active = selectedPercent === pct;
                  const isNeg = pct < 0;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleSelectPercentage(pct)}
                      className={`px-2.5 min-h-[38px] rounded-xl border text-xs font-bold tabular-nums cursor-pointer transition-all ${
                        active
                          ? 'bg-[#22C55E] border-[#22C55E] text-[#051209] font-black'
                          : isNeg
                            ? darkMode
                              ? 'bg-rose-500/10 border-rose-500/25 text-rose-400 hover:bg-rose-500/20'
                              : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                            : darkMode
                              ? 'bg-[#142018] border-[#223328] text-slate-300 hover:bg-[#1B2C21]'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Percentage Form */}
            <form
              onSubmit={e => {
                e.preventDefault();
                const parsed = parseFloat(customPercent);
                if (Number.isNaN(parsed)) {
                  showToast('Enter a valid number (e.g. 20 or -10)', 'error');
                  return;
                }
                handleSelectPercentage(parsed);
              }}
              className="w-full sm:w-auto flex items-end gap-2 shrink-0 min-w-0"
            >
              <div className="flex-1 sm:flex-none min-w-0">
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Custom %
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    placeholder="e.g. 35"
                    value={customPercent}
                    onChange={e => setCustomPercent(e.target.value)}
                    className={`w-full sm:w-28 min-w-0 pl-3 pr-7 min-h-[40px] rounded-xl border font-mono font-bold text-sm sm:text-xs tabular-nums focus:outline-none focus:border-[#22C55E] ${
                      darkMode
                        ? 'bg-[#121B15] border-[#25382B] text-white placeholder-slate-500'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
                </div>
              </div>
              <button
                type="submit"
                className={`px-3.5 min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer transition-colors shrink-0 ${
                  darkMode
                    ? 'bg-[#1A2B20] border-[#284030] text-white hover:bg-[#223829]'
                    : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                Preview
              </button>
            </form>
          </div>

          {/* Step 2: Calculation Base, Category Scope, Rounding */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10 text-[11px]">
            {/* Calculation Base */}
            <div className={`w-full sm:w-auto flex flex-wrap sm:inline-flex items-center p-0.5 rounded-xl border gap-0.5 ${
              darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => setBaseMode('selling')}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all text-center ${
                  baseMode === 'selling'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Increase Selling Price
              </button>
              <button
                type="button"
                onClick={() => setBaseMode('buying')}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all text-center ${
                  baseMode === 'buying'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Markup on Buying Cost
              </button>
            </div>

            {/* Category Scope */}
            <div className="flex items-center gap-1.5 w-full sm:w-auto">
              <Tag size={13} className="text-[#22C55E] shrink-0" />
              <select
                value={targetCategory}
                onChange={e => setTargetCategory(e.target.value)}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold focus:outline-none cursor-pointer ${
                  darkMode
                    ? 'bg-[#121B15] border-[#223328] text-slate-200'
                    : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                {orderedCategories.map(cat => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? `All Products (${products.length})` : cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Rounding */}
            <div className={`w-full sm:w-auto flex flex-wrap sm:inline-flex items-center p-0.5 rounded-xl border gap-0.5 ${
              darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => setRoundingMode('1')}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all text-center ${
                  roundingMode === '1'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Exact Rs. 1
              </button>
              <button
                type="button"
                onClick={() => setRoundingMode('5')}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all text-center ${
                  roundingMode === '5'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Round Rs. 5
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl p-4 border ${cardSurface}`}>
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Products in Scope
          </div>
          <div className="text-xl sm:text-2xl font-black mt-1 tabular-nums">
            {summaryStats.scopeCount}
            <span className="text-xs font-semibold text-slate-400 ml-1">/ {summaryStats.totalProducts}</span>
          </div>
        </div>

        <div className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl p-4 border ${cardSurface}`}>
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Selected % Adjustment
          </div>
          <div className={`text-xl sm:text-2xl font-black mt-1 tabular-nums ${
            selectedPercent === null
              ? 'text-slate-400'
              : selectedPercent >= 0
                ? 'text-[#16A34A] dark:text-[#22C55E]'
                : 'text-rose-500 dark:text-rose-400'
          }`}>
            {selectedPercent === null
              ? 'None'
              : selectedPercent > 0
                ? `+${selectedPercent}%`
                : `${selectedPercent}%`}
          </div>
        </div>

        <div className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl p-4 border ${cardSurface}`}>
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Avg. Rate Preview
          </div>
          <div className="text-base sm:text-lg font-black mt-1.5 tabular-nums flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400 line-through font-semibold text-sm">
              {formatPKR(summaryStats.avgCurrent)}
            </span>
            <ArrowRight size={14} className="text-[#22C55E] shrink-0" />
            <span className="text-[#16A34A] dark:text-[#22C55E]">
              {formatPKR(summaryStats.avgNew)}
            </span>
          </div>
        </div>

        <div className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl p-4 border ${cardSurface}`}>
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Ready to Save
          </div>
          <div className="text-xl sm:text-2xl font-black mt-1 tabular-nums text-amber-500 dark:text-amber-400">
            {summaryStats.changedCount}
            <span className="text-xs font-semibold text-slate-400 ml-1.5">items modified</span>
          </div>
        </div>
      </div>

      {/* Preview Table Card */}
      <div className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl border overflow-hidden ${cardSurface}`}>
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Eye size={16} className="text-[#22C55E] shrink-0" />
            <div>
              <h4 className="text-sm font-black tracking-tight">
                Live Price Change Preview
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Review current vs. new selling prices, uncheck any item to skip, or fine-tune any price manually before saving.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto shrink-0">
            <div className="relative flex-1 sm:flex-initial">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search item..."
                className={`pl-8 pr-3 py-1.5 min-h-[38px] rounded-xl border text-xs focus:outline-none focus:border-[#22C55E] w-full sm:w-52 ${
                  darkMode
                    ? 'bg-[#0C140F] border-[#223328] text-white placeholder-slate-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowPreviewOnlyChanged(prev => !prev)}
              className={`px-3 min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                showPreviewOnlyChanged
                  ? 'bg-[#22C55E] border-[#22C55E] text-[#051209] font-black'
                  : darkMode
                    ? 'bg-[#0C140F] border-[#223328] text-slate-300'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              Changed Only ({summaryStats.changedCount})
            </button>
          </div>
        </div>

        {/* Sticky Save Bar inside Preview when changes exist */}
        {summaryStats.changedCount > 0 && (
          <div className={`px-4 py-3 sm:px-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            darkMode
              ? 'bg-[#15281C] border-[#22C55E]/30'
              : 'bg-emerald-50 border-emerald-200'
          }`}>
            <div className="text-xs font-bold text-[#16A34A] dark:text-[#22C55E] tabular-nums">
              {summaryStats.changedCount} products will be updated in your live store &amp; Firestore database.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetPreview}
                className={`px-3 min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer inline-flex items-center gap-1 ${
                  darkMode
                    ? 'border-[#253B2D] bg-[#0F1B13] text-slate-300 hover:text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <RotateCcw size={13} />
                <span>Discard</span>
              </button>
              <button
                type="button"
                onClick={handleSaveAllChanges}
                disabled={isSaving}
                className="px-4 min-h-[36px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-[#051209] font-black text-xs shadow-sm cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSaving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                <span>Save All Changes ({summaryStats.changedCount})</span>
              </button>
            </div>
          </div>
        )}

        {/* Responsive Preview Table / Mobile Cards */}
        {filteredPreviewRows.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No products matched your current filter.
          </div>
        ) : (
          <>
            {/* Mobile Preview Cards (< 640px) */}
            <div className="sm:hidden divide-y divide-slate-200/70 dark:divide-white/10 max-h-[540px] overflow-y-auto tabular-nums">
              {filteredPreviewRows.map(row => {
                const p = row.product;
                return (
                  <div
                    key={p.id}
                    className={`max-w-full overflow-x-hidden min-w-0 p-3.5 space-y-2.5 ${
                      row.isExcluded
                        ? 'opacity-45'
                        : row.isChanged
                          ? darkMode
                            ? 'bg-[#16271C]/60'
                            : 'bg-emerald-50/50'
                          : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={!row.isExcluded}
                          onChange={() => handleToggleExclude(p.id)}
                          className="w-4 h-4 accent-[#22C55E] cursor-pointer shrink-0"
                        />
                        <img
                          src={resolveProductImage(p)}
                          alt={p.name}
                          onError={(e) => handleImageFallback(e, resolveProductFallbackImage(p))}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-xl object-cover shrink-0 border border-white/10"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-xs truncate">{p.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {p.category} · /{p.baseUnit}
                          </div>
                        </div>
                      </div>

                      {row.isChanged && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            row.diffAmount > 0
                              ? 'bg-[#22C55E]/15 text-[#16A34A] dark:text-[#22C55E]'
                              : 'bg-rose-500/15 text-rose-500 dark:text-rose-400'
                          }`}
                        >
                          {row.diffAmount > 0 ? `+Rs. ${row.diffAmount}` : `-Rs. ${Math.abs(row.diffAmount)}`}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs pl-6">
                      <div>
                        <div className="text-[10px] text-slate-400">Current Rate</div>
                        <div className="font-bold text-slate-400">{formatPKR(row.currentSell)}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-400">New: Rs.</span>
                        <input
                          type="number"
                          min="0"
                          disabled={row.isExcluded}
                          value={row.newSell}
                          onChange={e => {
                            const val = Math.max(0, Number(e.target.value));
                            setManualOverrides(prev => ({ ...prev, [p.id]: val }));
                          }}
                          className={`w-22 px-2.5 py-1.5 rounded-xl border text-right font-mono font-black text-xs focus:outline-none focus:border-[#22C55E] ${
                            row.isChanged
                              ? darkMode
                                ? 'bg-[#102016] border-[#22C55E]/60 text-[#22C55E]'
                                : 'bg-white border-emerald-400 text-[#16834A]'
                              : darkMode
                                ? 'bg-[#0C140F] border-[#223328] text-slate-300'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet & Desktop Table (640px+) */}
            <div className="hidden sm:block overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
              <thead className={`sticky top-0 z-10 border-b text-[11px] font-bold uppercase tracking-wider ${
                darkMode
                  ? 'bg-[#0F1812] border-[#223328] text-slate-400'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}>
                <tr>
                  <th className="py-3 px-3 sm:px-4 w-10">Apply</th>
                  <th className="py-3 px-3">Product</th>
                  <th className="py-3 px-3 text-right hidden md:table-cell">Buying Cost</th>
                  <th className="py-3 px-3 text-right">Current Price</th>
                  <th className="py-3 px-3 text-right">New Price Preview</th>
                  <th className="py-3 px-3 text-right hidden sm:table-cell">Change</th>
                  <th className="py-3 px-3 sm:px-4 text-right hidden lg:table-cell">New Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10 tabular-nums">
                {filteredPreviewRows.map(row => {
                  const p = row.product;
                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        row.isExcluded
                          ? 'opacity-45'
                          : row.isChanged
                            ? darkMode
                              ? 'bg-[#16271C]/60'
                              : 'bg-emerald-50/50'
                            : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 sm:px-4">
                        <input
                          type="checkbox"
                          checked={!row.isExcluded}
                          onChange={() => handleToggleExclude(p.id)}
                          className="w-4 h-4 accent-[#22C55E] cursor-pointer"
                          title={row.isExcluded ? 'Include this product' : 'Skip this product'}
                        />
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={resolveProductImage(p)}
                            alt={p.name}
                            onError={(e) => handleImageFallback(e, resolveProductFallbackImage(p))}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-lg object-cover shrink-0 border border-white/10"
                          />
                          <div className="min-w-0">
                            <div className="font-bold truncate max-w-[150px] sm:max-w-[230px]">
                              {p.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {p.category} · /{p.baseUnit}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-right hidden md:table-cell text-amber-500 dark:text-amber-400 font-semibold">
                        {formatPKR(row.currentBuy)}
                      </td>

                      <td className="py-2.5 px-3 text-right font-semibold text-slate-500 dark:text-slate-300">
                        {formatPKR(row.currentSell)}
                      </td>

                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span className="text-[11px] text-slate-400">Rs.</span>
                          <input
                            type="number"
                            min="0"
                            disabled={row.isExcluded}
                            value={row.newSell}
                            onChange={e => {
                              const val = Math.max(0, Number(e.target.value));
                              setManualOverrides(prev => ({ ...prev, [p.id]: val }));
                            }}
                            className={`w-20 px-2 py-1 rounded-lg border text-right font-mono font-black text-xs focus:outline-none focus:border-[#22C55E] ${
                              row.isChanged
                                ? darkMode
                                  ? 'bg-[#102016] border-[#22C55E]/60 text-[#22C55E]'
                                  : 'bg-white border-emerald-400 text-[#16834A]'
                                : darkMode
                                  ? 'bg-[#0C140F] border-[#223328] text-slate-300'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          />
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-right hidden sm:table-cell">
                        {row.isChanged ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              row.diffAmount > 0
                                ? 'bg-[#22C55E]/15 text-[#16A34A] dark:text-[#22C55E]'
                                : 'bg-rose-500/15 text-rose-500 dark:text-rose-400'
                            }`}
                          >
                            {row.diffAmount > 0 ? `+Rs. ${row.diffAmount}` : `-Rs. ${Math.abs(row.diffAmount)}`}
                            <span>({row.diffPct > 0 ? `+${row.diffPct}%` : `${row.diffPct}%`})</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">No change</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 sm:px-4 text-right hidden lg:table-cell">
                        {row.currentBuy > 0 ? (
                          <span className={`font-bold ${row.newProfit >= 0 ? 'text-[#22C55E]' : 'text-rose-400'}`}>
                            {formatPKR(row.newProfit)} ({row.newMarginPct}%)
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
