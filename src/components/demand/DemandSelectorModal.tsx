import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Search,
  Sparkles,
  RotateCcw,
  Check,
  Zap,
  Plus
} from 'lucide-react';
import { DemandListItem, DemandUnitType } from '../../types';
import { useStore } from '../../context/StoreContext';
import { resolveProductImage, resolveProductFallbackImage, handleImageFallback } from '../../utils/imageUtils';
import { buildMandiDemandCatalog, MandiCatalogEntry } from '../../data/mandiDemandCatalog';
import {
  getQuickPackOptions,
  formatQuickPackButtonLabel,
  formatDemandInputToken,
  formatDemandPackLabel,
  formatDemandTotalLabel,
  parseDemandPacksInput
} from '../../utils/demandFormat';

interface DemandSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingItems: DemandListItem[];
  onApplySelection: (items: DemandListItem[]) => void;
}

type SelectorFilterTab = 'All' | 'Essentials' | 'Vegetable' | 'Leafy' | 'Root' | 'Fruit';

interface DraftEntry {
  selected: boolean;
  packs: number[];
  rawText: string;
  note: string;
  unitType: DemandUnitType;
}

const FILTER_TABS: SelectorFilterTab[] = [
  'All',
  'Essentials',
  'Vegetable',
  'Leafy',
  'Root',
  'Fruit'
];

export const DemandSelectorModal: React.FC<DemandSelectorModalProps> = ({
  isOpen,
  onClose,
  existingItems,
  onApplySelection
}) => {
  const { products, darkMode, showToast } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<SelectorFilterTab>('All');
  const [drafts, setDrafts] = useState<Record<string, DraftEntry>>({});

  const selectorCatalog: MandiCatalogEntry[] = useMemo(
    () => buildMandiDemandCatalog(products, existingItems),
    [products, existingItems]
  );

  // Initialize drafts whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    const nextDrafts: Record<string, DraftEntry> = {};
    selectorCatalog.forEach((entry) => {
      const match = existingItems.find(
        (ex) =>
          (entry.productId && ex.productId === entry.productId) ||
          ex.id === entry.key ||
          ex.name.toLowerCase() === entry.name.toLowerCase()
      );
      const packs = match?.packs ? [...match.packs] : [];
      const resolvedUnit = match?.unitType || entry.unitType;
      nextDrafts[entry.key] = {
        selected: Boolean(match && (packs.length > 0 || match.totalQty > 0)),
        packs,
        rawText: packs.map((p) => formatDemandInputToken(p, resolvedUnit)).join(', '),
        note: match?.note || '',
        unitType: resolvedUnit
      };
    });
    setDrafts(nextDrafts);
  }, [isOpen, existingItems, selectorCatalog]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return selectorCatalog.filter((item) => {
      if (activeFilter === 'Essentials' && !item.isEssential) return false;
      if (activeFilter === 'Vegetable' && item.smartGroup === 'Fruit') return false;
      if (activeFilter === 'Leafy' && item.smartGroup !== 'Leafy') return false;
      if (activeFilter === 'Root' && item.smartGroup !== 'Root') return false;
      if (activeFilter === 'Fruit' && item.smartGroup !== 'Fruit') return false;

      if (!q) return true;
      return item.searchAliases.includes(q);
    });
  }, [selectorCatalog, activeFilter, searchQuery]);

  const summary = useMemo(() => {
    let selectedCount = 0;
    let totalPacks = 0;
    let totalKg = 0;
    let totalOther = 0;

    selectorCatalog.forEach((item) => {
      const d = drafts[item.key];
      if (!d || !d.selected) return;
      selectedCount += 1;
      totalPacks += d.packs.length;
      const sum = d.packs.reduce((s, n) => s + n, 0);
      if (d.unitType === 'kg') totalKg += sum;
      else totalOther += sum;
    });

    return {
      selectedCount,
      totalPacks,
      totalKg: Number(totalKg.toFixed(2)),
      totalOther: Number(totalOther.toFixed(2))
    };
  }, [selectorCatalog, drafts]);

  if (!isOpen) return null;

  const updateDraft = (key: string, updater: (prev: DraftEntry) => DraftEntry) => {
    setDrafts((prev) => {
      const fallbackUnit =
        selectorCatalog.find((c) => c.key === key)?.unitType || 'kg';
      const current: DraftEntry = prev[key] || {
        selected: false,
        packs: [],
        rawText: '',
        note: '',
        unitType: fallbackUnit
      };
      return { ...prev, [key]: updater(current) };
    });
  };

  const handleToggleSelect = (key: string) => {
    updateDraft(key, (curr) => {
      const nextSelected = !curr.selected;
      if (nextSelected && curr.packs.length === 0) {
        return { ...curr, selected: true, packs: [1], rawText: '1' };
      }
      return { ...curr, selected: nextSelected };
    });
  };

  const handleCycleUnit = (key: string) => {
    const order: DemandUnitType[] = ['kg', 'pcs', 'bundle', 'dozen'];
    updateDraft(key, (curr) => {
      const idx = order.indexOf(curr.unitType);
      const nextUnit = order[(idx + 1) % order.length];
      return {
        ...curr,
        unitType: nextUnit,
        rawText: curr.packs.map((p) => formatDemandInputToken(p, nextUnit)).join(', ')
      };
    });
  };

  const handleRawPacksChange = (key: string, val: string) => {
    updateDraft(key, (curr) => {
      const parsed = parseDemandPacksInput(val, curr.unitType);
      return {
        ...curr,
        rawText: val,
        packs: parsed,
        selected: parsed.length > 0 ? true : val.trim() === '' ? false : curr.selected
      };
    });
  };

  const handleAddQuickPack = (key: string, amount: number) => {
    updateDraft(key, (curr) => {
      const nextPacks = [...curr.packs, amount];
      return {
        ...curr,
        selected: true,
        packs: nextPacks,
        rawText: nextPacks.map((p) => formatDemandInputToken(p, curr.unitType)).join(', ')
      };
    });
  };

  const handleRemovePackAt = (key: string, idx: number) => {
    updateDraft(key, (curr) => {
      const nextPacks = curr.packs.filter((_, i) => i !== idx);
      return {
        ...curr,
        selected: nextPacks.length > 0,
        packs: nextPacks,
        rawText: nextPacks.map((p) => formatDemandInputToken(p, curr.unitType)).join(', ')
      };
    });
  };

  const handleSelectDailyEssentials = () => {
    let addedCount = 0;
    setDrafts((prev) => {
      const next = { ...prev };
      selectorCatalog.forEach((item) => {
        if (!item.isEssential) return;
        const curr = next[item.key] || {
          selected: false,
          packs: [],
          rawText: '',
          note: '',
          unitType: item.unitType
        };
        const defaultAmt = curr.unitType === 'pcs' ? 10 : curr.unitType === 'bundle' ? 2 : 5;
        const packs = curr.packs.length > 0 ? curr.packs : [defaultAmt];
        next[item.key] = {
          ...curr,
          selected: true,
          packs,
          rawText: packs.map((p) => formatDemandInputToken(p, curr.unitType)).join(', ')
        };
        addedCount += 1;
      });
      return next;
    });
    showToast(`Selected ${addedCount} daily essential vegetables!`, 'success');
  };

  const handleClearAll = () => {
    setDrafts((prev) => {
      const next: Record<string, DraftEntry> = {};
      Object.keys(prev).forEach((k) => {
        next[k] = {
          ...prev[k],
          selected: false,
          packs: [],
          rawText: ''
        };
      });
      return next;
    });
    showToast('Cleared all selections in selector.', 'info');
  };

  const handleGenerateSheet = () => {
    const selectedItems: DemandListItem[] = [];
    selectorCatalog.forEach((item) => {
      const d = drafts[item.key];
      if (!d || !d.selected) return;
      const cleanPacks = d.packs.filter((n) => Number.isFinite(n) && n > 0);
      if (cleanPacks.length === 0) return;
      const totalQty = Number(cleanPacks.reduce((s, n) => s + n, 0).toFixed(3));
      selectedItems.push({
        id: item.key,
        productId: item.productId,
        name: item.name,
        urduName: item.urduName,
        category: item.smartGroup,
        imageUrl: item.imageUrl,
        image: item.image,
        fallbackImage: item.fallbackImage,
        unitType: d.unitType,
        packs: cleanPacks,
        totalQty,
        note: d.note.trim(),
        isCustom: item.isCustom,
        serialOrder: item.defaultOrder
      });
    });

    if (selectedItems.length === 0) {
      showToast('Select at least one vegetable with packing weight to generate sheet.', 'error');
      return;
    }

    onApplySelection(selectedItems);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-5xl min-w-0 overflow-x-hidden max-h-[95vh] sm:max-h-[92vh] rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden flex flex-col ${
          darkMode ? 'bg-[#0E1712] border-[#1F3427] text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Emerald Top Banner */}
        <div className="bg-linear-to-r from-[#147A44] to-[#16A34A] px-4 sm:px-6 py-4 text-white flex items-start sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Zap size={20} className="text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-black tracking-tight">
                  Daily Demand Order Selector
                </h3>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white/15 border border-white/20">
                  روزانہ ڈیمانڈ سلیکٹر
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-emerald-50/90 mt-0.5 leading-snug">
                علیحدہ علیحدہ پیکنگ / وزن درج کریں (جیسے 250g, 500g, 1, 5, 10) تاکہ منڈی میں پیک کرنے والے کے لیے ہر پیکٹ واضح ہو
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors"
            aria-label="Close demand selector"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search + Quick Actions + Category Filter Tabs */}
        <div className={`px-4 sm:px-6 py-3 border-b space-y-2.5 shrink-0 ${
          darkMode ? 'bg-[#121D16] border-[#1F3427]' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search vegetable by English or Urdu name (Aloo, Potato, Pyaz, Ginger...)"
                className={`w-full pl-9 pr-9 py-2 min-h-[40px] rounded-xl border text-sm sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                  darkMode
                    ? 'bg-[#0A110D] border-[#213529] text-white placeholder:text-slate-500'
                    : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 min-w-0">
              <button
                type="button"
                onClick={handleSelectDailyEssentials}
                className={`flex-1 sm:flex-none min-w-0 inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                  darkMode
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                <Sparkles size={14} className="shrink-0" />
                <span className="truncate">Select Daily Essentials</span>
              </button>

              <button
                type="button"
                onClick={handleClearAll}
                className={`flex-1 sm:flex-none min-w-0 inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                  darkMode
                    ? 'bg-[#17241C] border-[#253B2E] text-slate-300 hover:bg-[#1E2E24]'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <RotateCcw size={13} className="shrink-0" />
                <span className="truncate">Clear All</span>
              </button>
            </div>
          </div>

          <div className="max-w-full flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                  activeFilter === tab
                    ? 'bg-[#22C55E] text-[#051209] border-[#22C55E] font-black'
                    : darkMode
                      ? 'bg-[#0E1712] border-[#1F3427] text-slate-300 hover:bg-[#17261D]'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* 2-Column Product Selection Grid */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 p-3 sm:p-5">
          {filteredCatalog.length === 0 ? (
            <div className={`w-full max-w-full overflow-x-hidden min-w-0 py-14 rounded-2xl border text-center space-y-2 ${
              darkMode ? 'bg-[#121D16] border-[#1F3427]' : 'bg-slate-50 border-slate-200'
            }`}>
              <p className="text-sm font-bold text-slate-300">No matching items found in catalog</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('All');
                }}
                className="px-4 py-2 rounded-xl bg-[#22C55E] text-slate-950 font-bold text-xs cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 min-w-0">
              {filteredCatalog.map((item) => {
                const draft: DraftEntry = drafts[item.key] || {
                  selected: false,
                  packs: [],
                  rawText: '',
                  note: '',
                  unitType: item.unitType
                };
                const total = Number(draft.packs.reduce((s, n) => s + n, 0).toFixed(3));
                const quickButtons = getQuickPackOptions(draft.unitType);

                return (
                  <div
                    key={item.key}
                    className={`w-full max-w-full overflow-x-hidden min-w-0 rounded-2xl p-3.5 sm:p-4 border transition-all space-y-2.5 ${
                      draft.selected
                        ? darkMode
                          ? 'bg-[#132219] border-[#22C55E]/70 shadow-sm shadow-emerald-950/30'
                          : 'bg-emerald-50/40 border-emerald-500 shadow-xs'
                        : darkMode
                          ? 'bg-[#121B15] border-[#213327]'
                          : 'bg-white border-slate-200'
                    }`}
                  >
                    {/* Card Header: Photo, Name, Urdu, Category·Unit, Checkbox */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl overflow-hidden border-2 shrink-0 shadow-sm ${
                          darkMode ? 'border-[#2E4D3A] bg-[#0B120E]' : 'border-emerald-200 bg-white'
                        }`}>
                          <img
                            src={resolveProductImage(item)}
                            alt={item.name}
                            onError={(e) => handleImageFallback(e, resolveProductFallbackImage(item))}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-black truncate">{item.name}</span>
                            {item.urduName && (
                              <span className="text-xs font-bold text-[#22C55E]">
                                {item.urduName}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <span>{item.smartGroup}</span>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => handleCycleUnit(item.key)}
                              title="Click to switch unit (KG / PCS / BUNDLE / DOZEN)"
                              className="hover:text-[#22C55E] transition-colors cursor-pointer underline decoration-dotted underline-offset-2"
                            >
                              UNIT: {draft.unitType.toUpperCase()}
                            </button>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleSelect(item.key)}
                        aria-label={`Select ${item.name}`}
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-all ${
                          draft.selected
                            ? 'bg-[#22C55E] border-[#22C55E] text-[#051209]'
                            : darkMode
                              ? 'bg-[#0C130F] border-[#294032] text-transparent hover:border-[#22C55E]/60'
                              : 'bg-slate-50 border-slate-300 text-transparent hover:border-emerald-500'
                        }`}
                      >
                        <Check size={15} strokeWidth={3} />
                      </button>
                    </div>

                    {/* Separate Packs Label & Live Total */}
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-slate-400">
                        علیحدہ پیکنگ (Separate Packs):
                      </span>
                      <span className="font-black text-[#22C55E] tabular-nums">
                        ٹوٹل: {total > 0 ? formatDemandTotalLabel(total, draft.unitType) : `0 ${draft.unitType}`}
                      </span>
                    </div>

                    {/* Comma-Separated Packs Input */}
                    <div className={`flex items-center rounded-xl border overflow-hidden ${
                      darkMode ? 'bg-[#0A110D] border-[#23392B]' : 'bg-white border-slate-200'
                    }`}>
                      <input
                        type="text"
                        value={draft.rawText}
                        onChange={(e) => handleRawPacksChange(item.key, e.target.value)}
                        placeholder={
                          draft.unitType === 'kg'
                            ? 'e.g. 250g, 500g, 1, 2, 5'
                            : `e.g. ${quickButtons.slice(0, 3).join(', ')}`
                        }
                        className="flex-1 min-w-0 px-3 py-2 text-base sm:text-xs font-mono font-bold bg-transparent focus:outline-none tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => handleCycleUnit(item.key)}
                        title="Click to switch unit"
                        className={`px-2.5 py-2 text-[11px] font-bold border-l cursor-pointer transition-colors ${
                          darkMode
                            ? 'border-[#23392B] text-slate-300 hover:text-[#22C55E] bg-[#0F1913]'
                            : 'border-slate-200 text-slate-600 hover:text-emerald-700 bg-slate-50'
                        }`}
                      >
                        {draft.unitType}
                      </button>
                    </div>

                    {/* Quick + ADD PACK Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-slate-400 mr-0.5 flex items-center gap-0.5">
                        <Plus size={10} /> ADD PACK:
                      </span>
                      {quickButtons.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => handleAddQuickPack(item.key, amt)}
                          className={`px-2 py-1 min-h-[30px] rounded-lg border text-[11px] font-bold cursor-pointer transition-all tabular-nums ${
                            darkMode
                              ? 'bg-[#17261D] border-[#253C2E] text-slate-200 hover:border-[#22C55E]/60 hover:text-[#22C55E]'
                              : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          {formatQuickPackButtonLabel(amt, draft.unitType)}
                        </button>
                      ))}
                    </div>

                    {/* Active Individual Pack Chips (Click x to remove) */}
                    {draft.packs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {draft.packs.map((packVal, idx) => (
                          <button
                            key={`${item.key}-p-${idx}`}
                            type="button"
                            onClick={() => handleRemovePackAt(item.key, idx)}
                            title="Click to remove this pack"
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${
                              darkMode
                                ? 'bg-[#0C1410] border-[#24392C] text-slate-200 hover:border-rose-500/50 hover:text-rose-400'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-rose-300 hover:text-rose-600'
                            }`}
                          >
                            <span>{formatDemandPackLabel(packVal, draft.unitType)}</span>
                            <X size={11} className="text-slate-400" />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Quality / Packing Note Input */}
                    <input
                      type="text"
                      value={draft.note}
                      onChange={(e) =>
                        updateDraft(item.key, (curr) => ({ ...curr, note: e.target.value }))
                      }
                      placeholder="Note / quality (e.g. Achi quality, Medium size, Fresh stock)..."
                      className={`w-full px-3 py-1.5 rounded-xl border text-[11px] focus:outline-none focus:border-[#22C55E] ${
                        darkMode
                          ? 'bg-[#0A110D] border-[#1F3226] text-slate-200 placeholder:text-slate-500'
                          : 'bg-slate-50 border-slate-200 text-slate-700 placeholder:text-slate-400'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Summary Footer */}
        <div className={`px-4 sm:px-6 py-3 sm:py-3.5 pb-safe border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 shrink-0 ${
          darkMode ? 'bg-[#121D16] border-[#1F3427]' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <div>
              <span className="text-slate-400">Vegetables: </span>
              <strong className={`font-black tabular-nums ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                {summary.selectedCount}
              </strong>
            </div>
            <div>
              <span className="text-slate-400">Total Packs: </span>
              <strong className="text-sky-400 font-black tabular-nums">{summary.totalPacks}</strong>
            </div>
            <div>
              <span className="text-slate-400">Final Total: </span>
              <strong className="text-[#22C55E] font-black tabular-nums">
                {summary.totalKg} kg
                {summary.totalOther > 0 ? ` + ${summary.totalOther} pcs/units` : ''}
              </strong>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer transition-all shrink-0 ${
                darkMode
                  ? 'border-[#253B2E] bg-[#16241C] text-slate-300 hover:bg-[#1D2F24]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleGenerateSheet}
              className="flex-1 sm:flex-initial min-w-0 px-3 sm:px-5 min-h-[42px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#051209] font-black text-xs cursor-pointer transition-all shadow-sm tabular-nums text-center leading-tight truncate"
            >
              Generate Sheet ({summary.selectedCount} Items · {summary.totalPacks} Packs)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
