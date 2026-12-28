import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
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
  EXTRA_DANA_PRESETS,
  getQuickPackOptions,
  formatQuickPackCompactLabel,
  formatDemandPackLabel,
  formatDemandItemTotalLabel,
  formatDemandItemPacksInput,
  getPackUnitAt,
  resolveNormalizedPackUnits,
  computeDemandItemBreakdown,
  parseDemandPackEntriesInput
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
  packUnits?: DemandUnitType[];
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

interface DemandCatalogCardProps {
  item: MandiCatalogEntry;
  index: number;
  draft: DraftEntry;
  darkMode: boolean;
  onToggleSelect: (key: string) => void;
  onCycleUnit: (key: string) => void;
  onRawPacksChange: (key: string, val: string) => void;
  onAddQuickPack: (key: string, amount: number, unitOverride?: DemandUnitType) => void;
  onRemovePackAt: (key: string, idx: number) => void;
  onNoteChange: (key: string, note: string) => void;
}

const DemandCatalogCard = memo<DemandCatalogCardProps>(({
  item,
  index,
  draft,
  darkMode,
  onToggleSelect,
  onCycleUnit,
  onRawPacksChange,
  onAddQuickPack,
  onRemovePackAt,
  onNoteChange
}) => {
  const quickButtons = getQuickPackOptions(draft.unitType);
  const kgPrimaryButtons = draft.unitType === 'kg' ? quickButtons.filter((a) => a >= 0.25) : quickButtons;
  const totalDisplay = formatDemandItemTotalLabel({
    packs: draft.packs,
    unitType: draft.unitType,
    packUnits: draft.packUnits,
    totalQty: 0
  });

  return (
    <div
      className={`[content-visibility:auto] [contain-intrinsic-size:auto_245px] w-full max-w-full overflow-x-hidden min-w-0 rounded-2xl p-3 sm:p-3.5 border transition-colors space-y-2.5 ${
        draft.selected
          ? darkMode
            ? 'bg-[#132219] border-[#22C55E]/75 shadow-sm shadow-emerald-950/30'
            : 'bg-emerald-50/40 border-emerald-500 shadow-xs'
          : darkMode
            ? 'bg-[#121E16] border-[#1F3325]'
            : 'bg-white border-slate-200'
      }`}
    >
      {/* Card Header: Photo with Rank Badge, Name & Urdu, Unit Switcher, Select Toggle */}
      <div className="flex items-center justify-between gap-2.5 min-w-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0">
            <div className={`w-full h-full rounded-xl overflow-hidden border shadow-2xs ${
              darkMode ? 'border-white/15 bg-white' : 'border-emerald-200 bg-white'
            }`}>
              <img
                src={resolveProductImage(item)}
                alt={item.name}
                loading={index < 8 ? 'eager' : 'lazy'}
                decoding="async"
                onError={(e) => handleImageFallback(e, resolveProductFallbackImage(item))}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <span
              className={`absolute -top-1 -left-1 z-10 px-1.5 py-0.5 rounded-md font-black text-[10px] leading-none shadow-sm tabular-nums ${
                draft.selected
                  ? 'bg-[#22C55E] text-[#051209]'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              #{index + 1}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5 flex-wrap min-w-0">
              <span className="text-[13px] sm:text-sm font-black truncate">{item.name}</span>
              {item.urduName && (
                <span className="text-xs font-bold text-[#22C55E] shrink-0">
                  ({item.urduName})
                </span>
              )}
            </div>
            <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => onCycleUnit(item.key)}
                title="Click to switch unit (KG / PCS / دانہ / BUNDLE / DOZEN)"
                className="font-bold uppercase tracking-wider text-slate-400 hover:text-[#22C55E] transition-colors cursor-pointer underline decoration-dotted underline-offset-2"
              >
                {item.smartGroup} · {draft.unitType === 'dana' ? 'دانہ' : draft.unitType.toUpperCase()}
              </button>
              <span className="font-black text-[#22C55E] tabular-nums">
                Total: {totalDisplay}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleSelect(item.key)}
          aria-label={`Select ${item.name}`}
          className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer shrink-0 transition-all ${
            draft.selected
              ? 'bg-[#22C55E] border-[#22C55E] text-[#051209]'
              : darkMode
                ? 'bg-[#0C1410] border-[#294032] text-transparent hover:border-[#22C55E]/60'
                : 'bg-slate-50 border-slate-300 text-transparent hover:border-emerald-500'
          }`}
        >
          <Check size={16} strokeWidth={3} />
        </button>
      </div>

      {/* Quick Weight / Pack Selector Grid (Matching Homepage 250g–10kg Design) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-1">
            <Plus size={10} className="text-[#22C55E]" />
            Quick Add Pack ({draft.unitType}):
          </span>
          <span className="text-[10px] font-semibold text-slate-400">
            Tap to add
          </span>
        </div>

        <div
          className={`grid gap-1 sm:gap-1.5 min-w-0 ${
            draft.unitType === 'kg'
              ? 'grid-cols-6'
              : draft.unitType === 'dana'
                ? 'grid-cols-4'
                : 'grid-cols-5'
          }`}
        >
          {kgPrimaryButtons.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => onAddQuickPack(item.key, amt)}
              className={`min-h-[34px] px-0.5 py-1 rounded-lg border text-[11px] leading-none whitespace-nowrap transition-transform cursor-pointer active:scale-95 text-center tabular-nums font-bold ${
                darkMode
                  ? 'bg-[#16271C] border-[#24402E] text-[#22C55E] hover:border-[#22C55E]/70 hover:bg-[#1C3324] active:bg-[#22C55E] active:text-[#051209]'
                  : 'bg-emerald-50/70 border-emerald-200 text-[#16834A] hover:border-emerald-400 hover:bg-emerald-100/70 active:bg-emerald-600 active:text-white'
              }`}
            >
              {formatQuickPackCompactLabel(amt, draft.unitType)}
            </button>
          ))}
        </div>

        {/* Extra KG tab options: 1g, 50 دانہ, 60 دانہ, 80 دانہ */}
        {draft.unitType === 'kg' && (
          <div className="grid grid-cols-4 gap-1 sm:gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => onAddQuickPack(item.key, 0.001, 'kg')}
              className={`min-h-[34px] px-1 py-1 rounded-lg border text-[11px] leading-none whitespace-nowrap transition-transform cursor-pointer active:scale-95 text-center tabular-nums font-bold ${
                darkMode
                  ? 'bg-[#16271C] border-[#24402E] text-[#22C55E] hover:border-[#22C55E]/70 hover:bg-[#1C3324] active:bg-[#22C55E] active:text-[#051209]'
                  : 'bg-emerald-50/70 border-emerald-200 text-[#16834A] hover:border-emerald-400 hover:bg-emerald-100/70 active:bg-emerald-600 active:text-white'
              }`}
            >
              1g
            </button>
            {EXTRA_DANA_PRESETS.map((danaAmt) => (
              <button
                key={`dana-${danaAmt}`}
                type="button"
                onClick={() => onAddQuickPack(item.key, danaAmt, 'dana')}
                className={`min-h-[34px] px-1 py-1 rounded-lg border text-[11px] leading-none whitespace-nowrap transition-transform cursor-pointer active:scale-95 text-center tabular-nums font-bold ${
                  darkMode
                    ? 'bg-amber-500/10 border-amber-500/35 text-amber-300 hover:border-amber-400 hover:bg-amber-500/20 active:bg-amber-400 active:text-slate-950'
                    : 'bg-amber-50 border-amber-200 text-amber-700 hover:border-amber-400 hover:bg-amber-100 active:bg-amber-500 active:text-white'
                }`}
              >
                {danaAmt} دانہ
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Comma-Separated Packs Input */}
      <div className={`flex items-center rounded-xl border overflow-hidden ${
        darkMode ? 'bg-[#0A110D] border-[#23392B]' : 'bg-white border-slate-200'
      }`}>
        <input
          type="text"
          value={draft.rawText}
          onChange={(e) => onRawPacksChange(item.key, e.target.value)}
          placeholder={
            draft.unitType === 'kg'
              ? 'Custom: e.g. 1g, 250g, 500g, 1, 50دانہ'
              : draft.unitType === 'dana'
                ? 'Custom: e.g. 50, 60, 80'
                : `Custom: e.g. ${quickButtons.slice(0, 3).join(', ')}`
          }
          className="flex-1 min-w-0 px-3 py-1.5 text-base sm:text-xs font-mono font-bold bg-transparent focus:outline-none tabular-nums"
        />
        <button
          type="button"
          onClick={() => onCycleUnit(item.key)}
          title="Click to switch unit"
          className={`px-2.5 py-1.5 text-[11px] font-bold border-l cursor-pointer transition-colors ${
            darkMode
              ? 'border-[#23392B] text-slate-300 hover:text-[#22C55E] bg-[#0F1913]'
              : 'border-slate-200 text-slate-600 hover:text-emerald-700 bg-slate-50'
          }`}
        >
          {draft.unitType === 'dana' ? 'دانہ' : draft.unitType}
        </button>
      </div>

      {/* Active Individual Pack Chips (Click x to remove) */}
      {draft.packs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {draft.packs.map((packVal, idx) => {
            const pUnit = getPackUnitAt(draft.packs, draft.unitType, draft.packUnits, idx);
            return (
              <button
                key={`${item.key}-p-${idx}`}
                type="button"
                onClick={() => onRemovePackAt(item.key, idx)}
                title="Click to remove this pack"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${
                  darkMode
                    ? 'bg-[#0C1410] border-[#24392C] text-slate-200 hover:border-rose-500/50 hover:text-rose-400'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-rose-300 hover:text-rose-600'
                }`}
              >
                <span>{formatDemandPackLabel(packVal, pUnit)}</span>
                <X size={11} className="text-slate-400" />
              </button>
            );
          })}
        </div>
      )}

      {/* Quality / Packing Note Input */}
      <input
        type="text"
        value={draft.note}
        onChange={(e) => onNoteChange(item.key, e.target.value)}
        placeholder="Note / quality (e.g. Achi quality, Medium size, Fresh stock)..."
        className={`w-full px-3 py-1.5 rounded-xl border text-[11px] focus:outline-none focus:border-[#22C55E] ${
          darkMode
            ? 'bg-[#0A110D] border-[#1F3226] text-slate-200 placeholder:text-slate-500'
            : 'bg-slate-50 border-slate-200 text-slate-700 placeholder:text-slate-400'
        }`}
      />
    </div>
  );
});

DemandCatalogCard.displayName = 'DemandCatalogCard';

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

  const tabCounts = useMemo(() => {
    const counts: Record<SelectorFilterTab, number> = {
      All: selectorCatalog.length,
      Essentials: 0,
      Vegetable: 0,
      Leafy: 0,
      Root: 0,
      Fruit: 0
    };
    for (const item of selectorCatalog) {
      if (item.isEssential) counts.Essentials += 1;
      if (item.smartGroup !== 'Fruit') counts.Vegetable += 1;
      if (item.smartGroup === 'Leafy') counts.Leafy += 1;
      if (item.smartGroup === 'Root') counts.Root += 1;
      if (item.smartGroup === 'Fruit') counts.Fruit += 1;
    }
    return counts;
  }, [selectorCatalog]);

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
      const packUnits = match?.packUnits ? [...match.packUnits] : undefined;
      nextDrafts[entry.key] = {
        selected: Boolean(match && (packs.length > 0 || match.totalQty > 0)),
        packs,
        packUnits,
        rawText: formatDemandItemPacksInput(packs, resolvedUnit, packUnits),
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
      const br = computeDemandItemBreakdown(d.packs, d.unitType, d.packUnits);
      totalKg += br.totalKg;
      totalOther += br.totalOther;
    });

    return {
      selectedCount,
      totalPacks,
      totalKg: Number(totalKg.toFixed(3)),
      totalOther: Number(totalOther.toFixed(2))
    };
  }, [selectorCatalog, drafts]);

  const defaultUnitByKey = useMemo(() => {
    const map = new Map<string, DemandUnitType>();
    for (const entry of selectorCatalog) {
      map.set(entry.key, entry.unitType);
    }
    return map;
  }, [selectorCatalog]);

  const updateDraft = useCallback(
    (key: string, updater: (prev: DraftEntry) => DraftEntry) => {
      setDrafts((prev) => {
        const fallbackUnit = defaultUnitByKey.get(key) || 'kg';
        const current: DraftEntry = prev[key] || {
          selected: false,
          packs: [],
          rawText: '',
          note: '',
          unitType: fallbackUnit
        };
        return { ...prev, [key]: updater(current) };
      });
    },
    [defaultUnitByKey]
  );

  const handleToggleSelect = useCallback(
    (key: string) => {
      updateDraft(key, (curr) => {
        const nextSelected = !curr.selected;
        if (nextSelected && curr.packs.length === 0) {
          return { ...curr, selected: true, packs: [1], rawText: '1' };
        }
        return { ...curr, selected: nextSelected };
      });
    },
    [updateDraft]
  );

  const handleCycleUnit = useCallback(
    (key: string) => {
      const order: DemandUnitType[] = ['kg', 'pcs', 'dana', 'bundle', 'dozen'];
      updateDraft(key, (curr) => {
        const idx = order.indexOf(curr.unitType);
        const nextUnit = order[(idx + 1) % order.length];
        return {
          ...curr,
          unitType: nextUnit,
          packUnits: undefined,
          rawText: formatDemandItemPacksInput(curr.packs, nextUnit)
        };
      });
    },
    [updateDraft]
  );

  const handleRawPacksChange = useCallback(
    (key: string, val: string) => {
      updateDraft(key, (curr) => {
        const parsed = parseDemandPackEntriesInput(val, curr.unitType);
        const nextUnits = resolveNormalizedPackUnits(curr.unitType, parsed.packUnits, parsed.packs.length);
        return {
          ...curr,
          rawText: val,
          packs: parsed.packs,
          packUnits: nextUnits,
          selected: parsed.packs.length > 0 ? true : val.trim() === '' ? false : curr.selected
        };
      });
    },
    [updateDraft]
  );

  const handleAddQuickPack = useCallback(
    (key: string, amount: number, unitOverride?: DemandUnitType) => {
      updateDraft(key, (curr) => {
        const targetUnit = unitOverride || curr.unitType;
        // If adding dana to an empty item, cleanly switch base unit to dana
        if (curr.packs.length === 0 && targetUnit !== curr.unitType) {
          const nextPacks = [amount];
          return {
            ...curr,
            unitType: targetUnit,
            selected: true,
            packs: nextPacks,
            packUnits: undefined,
            rawText: formatDemandItemPacksInput(nextPacks, targetUnit)
          };
        }
        const existingUnits = curr.packs.map((_, idx) =>
          getPackUnitAt(curr.packs, curr.unitType, curr.packUnits, idx)
        );
        const nextPacks = [...curr.packs, amount];
        const nextUnitsRaw = [...existingUnits, targetUnit];
        const nextUnits = resolveNormalizedPackUnits(curr.unitType, nextUnitsRaw, nextPacks.length);
        return {
          ...curr,
          selected: true,
          packs: nextPacks,
          packUnits: nextUnits,
          rawText: formatDemandItemPacksInput(nextPacks, curr.unitType, nextUnits)
        };
      });
    },
    [updateDraft]
  );

  const handleRemovePackAt = useCallback(
    (key: string, idx: number) => {
      updateDraft(key, (curr) => {
        const existingUnits = curr.packs.map((_, i) =>
          getPackUnitAt(curr.packs, curr.unitType, curr.packUnits, i)
        );
        const nextPacks = curr.packs.filter((_, i) => i !== idx);
        const nextUnitsRaw = existingUnits.filter((_, i) => i !== idx);
        const nextUnits = resolveNormalizedPackUnits(curr.unitType, nextUnitsRaw, nextPacks.length);
        return {
          ...curr,
          selected: nextPacks.length > 0,
          packs: nextPacks,
          packUnits: nextUnits,
          rawText: formatDemandItemPacksInput(nextPacks, curr.unitType, nextUnits)
        };
      });
    },
    [updateDraft]
  );

  const handleNoteChange = useCallback(
    (key: string, note: string) => {
      updateDraft(key, (curr) => ({ ...curr, note }));
    },
    [updateDraft]
  );

  if (!isOpen) return null;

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
        const nextUnits = curr.packs.length > 0 ? curr.packUnits : undefined;
        next[item.key] = {
          ...curr,
          selected: true,
          packs,
          packUnits: nextUnits,
          rawText: formatDemandItemPacksInput(packs, curr.unitType, nextUnits)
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
          packUnits: undefined,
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
      const validEntries = d.packs
        .map((val, idx) => ({
          val,
          unit: getPackUnitAt(d.packs, d.unitType, d.packUnits, idx)
        }))
        .filter((e) => Number.isFinite(e.val) && e.val > 0);
      if (validEntries.length === 0) return;
      const cleanPacks = validEntries.map((e) => e.val);
      const cleanUnits = resolveNormalizedPackUnits(
        d.unitType,
        validEntries.map((e) => e.unit),
        cleanPacks.length
      );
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
        ...(cleanUnits ? { packUnits: cleanUnits } : {}),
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
          darkMode ? 'bg-[#0B130E] border-[#1F3427] text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Emerald Top Banner */}
        <div className="bg-linear-to-r from-[#147A44] to-[#16A34A] px-4 sm:px-6 py-3.5 sm:py-4 text-white flex items-start sm:items-center justify-between gap-3 shrink-0">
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
                1g، 250g سے 10kg یا 50/60/80 دانہ بٹن دبا کر منتخب کریں یا الگ الگ درج کریں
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
        <div className={`px-3.5 sm:px-6 py-3 border-b space-y-2.5 shrink-0 ${
          darkMode ? 'bg-[#121D16] border-[#1F3427]' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search vegetable by English or Urdu name (Aloo, Pyaz, Tamatar...)"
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
                className={`px-3 py-1.5 rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 border tabular-nums ${
                  activeFilter === tab
                    ? 'bg-[#22C55E] text-[#051209] border-[#22C55E] font-black'
                    : darkMode
                      ? 'bg-[#131F17] border-[#223528] text-slate-200 hover:bg-[#1B2C21] font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100 font-bold'
                }`}
              >
                {tab} ({tabCounts[tab]})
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3.5 min-w-0">
              {filteredCatalog.map((item, idx) => {
                const draft: DraftEntry = drafts[item.key] || {
                  selected: false,
                  packs: [],
                  rawText: '',
                  note: '',
                  unitType: item.unitType
                };

                return (
                  <DemandCatalogCard
                    key={item.key}
                    item={item}
                    index={idx}
                    draft={draft}
                    darkMode={darkMode}
                    onToggleSelect={handleToggleSelect}
                    onCycleUnit={handleCycleUnit}
                    onRawPacksChange={handleRawPacksChange}
                    onAddQuickPack={handleAddQuickPack}
                    onRemovePackAt={handleRemovePackAt}
                    onNoteChange={handleNoteChange}
                  />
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
