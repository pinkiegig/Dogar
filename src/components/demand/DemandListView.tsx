import React, { useEffect, useMemo, useState } from 'react';
import {
  Zap,
  Plus,
  Download,
  Search,
  X,
  Package,
  Scale,
  ShoppingBasket,
  Loader2,
  ArrowUpDown,
  Trash2,
  RotateCcw,
  BookmarkPlus,
  History,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Edit3,
  Check,
  Copy,
  Upload,
  FileImage
} from 'lucide-react';
import { DemandListItem, DemandUnitType, SavedDemandList } from '../../types';
import { useStore } from '../../context/StoreContext';
import { resolveProductImage, resolveProductFallbackImage, handleImageFallback } from '../../utils/imageUtils';
import { generateDemandSheetImage } from '../../lib/receiptCanvas';
import { buildMandiDemandCatalog, isCustomUploadedProductImage } from '../../data/mandiDemandCatalog';
import { DemandSelectorModal } from './DemandSelectorModal';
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

type DemandTabMode = 'active' | 'history';
type HistoryRangeFilter = 'all' | 'today' | 'yesterday' | '7d' | 'custom';
type HistoryEventFilter = 'all' | 'download' | 'reset';

function toLocalDateKey(dateInput: string | Date): string {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return dateInput;
  }
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getRecordDateKey(rec: SavedDemandList): string {
  if (rec.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(rec.dateKey)) {
    return rec.dateKey;
  }
  return toLocalDateKey(rec.createdAt || rec.updatedAt || '');
}

function inferTriggerType(rec: SavedDemandList): 'download' | 'reset' | 'manual' {
  if (rec.triggerType) return rec.triggerType;
  const t = (rec.title || '').toLowerCase();
  if (t.includes('download') || t.includes('jpg') || t.includes('png')) return 'download';
  if (t.includes('reset')) return 'reset';
  return 'manual';
}

export const DemandListView: React.FC = () => {
  const {
    products,
    settings,
    darkMode,
    showToast,
    activeDemandItems,
    savedDemandLists,
    setDemandListItems,
    clearDemandList,
    loadActiveDemandList,
    loadSavedDemandLists,
    saveDemandListSnapshot,
    renameSavedDemandList,
    deleteSavedDemandList,
    deleteSavedDemandListsByDate,
    clearAllSavedDemandLists,
    loadSavedDemandList
  } = useStore();

  useEffect(() => {
    loadActiveDemandList();
    loadSavedDemandLists();
  }, []);

  const [activeSubTab, setActiveSubTab] = useState<DemandTabMode>('active');
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [editingQtyItem, setEditingQtyItem] = useState<DemandListItem | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [saveTitleInput, setSaveTitleInput] = useState('');
  const [isSavingSnapshot, setIsSavingSnapshot] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'serial' | 'name' | 'qty_desc' | 'packs_desc'>('serial');
  const [downloadingFormat, setDownloadingFormat] = useState<'jpeg' | 'png' | null>(null);
  const [downloadingRecordKey, setDownloadingRecordKey] = useState<string | null>(null);

  // Quick Edit Qty / Unit / Note Modal State
  const [editPacksText, setEditPacksText] = useState('');
  const [editNoteText, setEditNoteText] = useState('');
  const [editUnitType, setEditUnitType] = useState<DemandUnitType>('kg');

  // Date-Wise History Filters & Actions State
  const [historySearch, setHistorySearch] = useState('');
  const [historyRange, setHistoryRange] = useState<HistoryRangeFilter>('all');
  const [historyEventFilter, setHistoryEventFilter] = useState<HistoryEventFilter>('all');
  const [historyCustomDate, setHistoryCustomDate] = useState('');
  const [expandedRecordIds, setExpandedRecordIds] = useState<Record<string, boolean>>({});
  const [renamingRecordId, setRenamingRecordId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteRecord, setConfirmDeleteRecord] = useState<SavedDemandList | null>(null);
  const [confirmDeleteDateKey, setConfirmDeleteDateKey] = useState<string | null>(null);
  const [isConfirmClearAllOpen, setIsConfirmClearAllOpen] = useState(false);
  const [isDeletingHistory, setIsDeletingHistory] = useState(false);

  const demandCatalog = useMemo(
    () => buildMandiDemandCatalog(products, activeDemandItems),
    [products, activeDemandItems]
  );
  const catalogCount = demandCatalog.length;

  const resolveItemsWithCatalog = (itemsList: DemandListItem[]) =>
    itemsList.map((item) => {
      const byName = demandCatalog.find(
        (c) => c.name.trim().toLowerCase() === item.name.trim().toLowerCase()
      );
      const byId = demandCatalog.find(
        (c) => (item.productId && c.productId === item.productId) || c.key === item.id
      );
      const matched = byName || byId;
      if (!matched) return item;

      const catalogHasLink = Boolean(matched.imageUrl?.trim());
      const itemHasCustom = isCustomUploadedProductImage(item.imageUrl || item.fallbackImage || item.image);
      const catalogHasCustom = isCustomUploadedProductImage(matched.imageUrl || matched.fallbackImage || matched.image);
      const idMismatchedByName = Boolean(byName && byName.productId && item.productId && byName.productId !== item.productId);

      if (catalogHasLink || (!itemHasCustom && catalogHasCustom) || (idMismatchedByName && catalogHasCustom)) {
        return {
          ...item,
          imageUrl: matched.imageUrl,
          image: matched.image,
          fallbackImage: matched.fallbackImage || item.fallbackImage || item.image
        };
      }
      return {
        ...item,
        fallbackImage: item.fallbackImage || matched.fallbackImage
      };
    });

  const resolvedDemandItems = useMemo(
    () => resolveItemsWithCatalog(activeDemandItems),
    [activeDemandItems, demandCatalog]
  );

  const metrics = useMemo(() => {
    const totalVegetables = resolvedDemandItems.length;
    const totalPacks = resolvedDemandItems.reduce((sum, it) => sum + (it.packs?.length || 0), 0);
    const agg = resolvedDemandItems.reduce(
      (acc, it) => {
        const br = computeDemandItemBreakdown(it.packs, it.unitType || 'kg', it.packUnits, it.totalQty);
        acc.kg += br.totalKg;
        acc.other += br.totalOther;
        return acc;
      },
      { kg: 0, other: 0 }
    );
    return {
      totalVegetables,
      totalPacks,
      totalKg: Number(agg.kg.toFixed(3)),
      totalPcs: Number(agg.other.toFixed(2))
    };
  }, [resolvedDemandItems]);

  const todayKey = toLocalDateKey(new Date());
  const yesterdayKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toLocalDateKey(d);
  }, []);

  const summarizeListsForDay = (lists: SavedDemandList[]) => {
    const downloads = lists.filter((l) => inferTriggerType(l) === 'download').length;
    const resets = lists.filter((l) => inferTriggerType(l) === 'reset').length;
    const manual = lists.filter((l) => inferTriggerType(l) === 'manual').length;
    const totalItems = lists.reduce((s, l) => s + (l.totalItems || l.items?.length || 0), 0);
    const totalPacks = lists.reduce((s, l) => s + (l.totalPacks || 0), 0);
    const totalKg = Number(lists.reduce((s, l) => s + (l.totalKg || 0), 0).toFixed(3));
    const totalPcs = Number(lists.reduce((s, l) => s + (l.totalPcs || 0), 0).toFixed(2));
    return {
      total: lists.length,
      downloads,
      resets,
      manual,
      totalItems,
      totalPacks,
      totalKg,
      totalPcs
    };
  };

  const todaySavedLists = useMemo(
    () => savedDemandLists.filter((rec) => getRecordDateKey(rec) === todayKey),
    [savedDemandLists, todayKey]
  );

  const yesterdaySavedLists = useMemo(
    () => savedDemandLists.filter((rec) => getRecordDateKey(rec) === yesterdayKey),
    [savedDemandLists, yesterdayKey]
  );

  const todayStats = useMemo(() => summarizeListsForDay(todaySavedLists), [todaySavedLists]);
  const yesterdayStats = useMemo(() => summarizeListsForDay(yesterdaySavedLists), [yesterdaySavedLists]);

  // Filter & Group Saved Demand Lists by Date (Date-Wise History)
  const groupedHistoryByDate = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    const sevenDaysAgo = (() => {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      return toLocalDateKey(d);
    })();

    const filtered = savedDemandLists.filter((rec) => {
      const dKey = getRecordDateKey(rec);
      if (historyRange === 'today' && dKey !== todayKey) return false;
      if (historyRange === 'yesterday' && dKey !== yesterdayKey) return false;
      if (historyRange === '7d' && (!dKey || dKey < sevenDaysAgo)) return false;
      if (historyRange === 'custom' && historyCustomDate && dKey !== historyCustomDate) return false;

      const tType = inferTriggerType(rec);
      if (historyEventFilter === 'download' && tType !== 'download') return false;
      if (historyEventFilter === 'reset' && tType !== 'reset') return false;

      if (!q) return true;
      const titleMatch = (rec.title || '').toLowerCase().includes(q);
      const authorMatch = (rec.createdBy || '').toLowerCase().includes(q);
      const dateMatch = dKey.includes(q);
      const itemMatch = (rec.items || []).some(
        (it) =>
          it.name.toLowerCase().includes(q) ||
          (it.urduName || '').toLowerCase().includes(q) ||
          (it.note || '').toLowerCase().includes(q)
      );
      return titleMatch || authorMatch || dateMatch || itemMatch;
    });

    const groupsMap = new Map<string, SavedDemandList[]>();
    filtered.forEach((rec) => {
      const dKey = getRecordDateKey(rec) || 'unknown';
      const arr = groupsMap.get(dKey) || [];
      arr.push(rec);
      groupsMap.set(dKey, arr);
    });

    return Array.from(groupsMap.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([dateKey, recs]) => {
        const chronological = [...recs].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        const seqMap = new Map<string, number>();
        chronological.forEach((r, idx) => seqMap.set(r.id, idx + 1));

        const displayRecords = [...chronological]
          .reverse()
          .map((r) => ({
            ...r,
            daySerial: seqMap.get(r.id) || 1
          }));

        const stats = summarizeListsForDay(recs);

        let dateLabel = dateKey;
        if (dateKey && dateKey !== 'unknown') {
          const dObj = new Date(`${dateKey}T12:00:00`);
          if (!Number.isNaN(dObj.getTime())) {
            const formatted = dObj.toLocaleDateString('en-PK', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric'
            });
            if (dateKey === todayKey) dateLabel = `Today · ${formatted}`;
            else if (dateKey === yesterdayKey) dateLabel = `Yesterday · ${formatted}`;
            else dateLabel = formatted;
          }
        }

        return {
          dateKey,
          dateLabel,
          ...stats,
          records: displayRecords
        };
      });
  }, [savedDemandLists, historySearch, historyRange, historyEventFilter, historyCustomDate, todayKey, yesterdayKey]);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = resolvedDemandItems
      .map((item, index) => ({ ...item, _serial: item.serialOrder || index + 1 }))
      .filter((item) => {
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.urduName || '').toLowerCase().includes(q) ||
          (item.category || '').toLowerCase().includes(q) ||
          (item.note || '').toLowerCase().includes(q)
        );
      });

    if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'qty_desc') {
      list.sort((a, b) => b.totalQty - a.totalQty);
    } else if (sortBy === 'packs_desc') {
      list.sort((a, b) => (b.packs?.length || 0) - (a.packs?.length || 0));
    } else {
      list.sort((a, b) => a._serial - b._serial);
    }
    return list;
  }, [resolvedDemandItems, searchQuery, sortBy]);

  const buildSuggestedTitle = () => {
    const now = new Date();
    const nextNum = todaySavedLists.length + 1;
    const hour = now.getHours();
    const slot =
      hour < 11 ? 'Morning Mandi' : hour < 16 ? 'Afternoon Mandi' : 'Evening Mandi';
    return `${slot} #${nextNum} (${now.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })})`;
  };

  const openSaveModal = () => {
    if (resolvedDemandItems.length === 0) {
      showToast('Add at least one vegetable before saving a demand record.', 'error');
      return;
    }
    setSaveTitleInput(buildSuggestedTitle());
    setIsSaveModalOpen(true);
  };

  const handleConfirmSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resolvedDemandItems.length === 0) return;
    try {
      setIsSavingSnapshot(true);
      const saved = await saveDemandListSnapshot(saveTitleInput, resolvedDemandItems, {
        triggerType: 'manual'
      });
      if (saved) {
        setIsSaveModalOpen(false);
        setExpandedRecordIds((prev) => ({ ...prev, [saved.id]: true }));
      }
    } finally {
      setIsSavingSnapshot(false);
    }
  };

  const handleSaveAndResetList = async () => {
    if (resolvedDemandItems.length === 0) {
      setIsResetConfirmOpen(false);
      return;
    }
    try {
      setIsSavingSnapshot(true);
      const nextResetCount = todayStats.resets + 1;
      const now = new Date();
      const timeLabel = now.toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' });
      await saveDemandListSnapshot(
        `List Reset #${nextResetCount} (${timeLabel})`,
        resolvedDemandItems,
        { triggerType: 'reset', silentToast: true }
      );
      clearDemandList();
      setSearchQuery('');
      setIsResetConfirmOpen(false);
      showToast(`Demand list reset & recorded in Today's History (Reset #${nextResetCount}).`, 'info');
    } finally {
      setIsSavingSnapshot(false);
    }
  };

  const handleConfirmResetWithoutSaving = () => {
    clearDemandList();
    setSearchQuery('');
    setIsResetConfirmOpen(false);
  };

  const handleRemoveSinglePack = (itemId: string, packIndex: number) => {
    const next = activeDemandItems
      .map((item) => {
        if (item.id !== itemId) return item;
        const unit = item.unitType || 'kg';
        const existingUnits = (item.packs || []).map((_, i) =>
          getPackUnitAt(item.packs || [], unit, item.packUnits, i)
        );
        const nextPacks = (item.packs || []).filter((_, idx) => idx !== packIndex);
        const nextUnitsRaw = existingUnits.filter((_, idx) => idx !== packIndex);
        const nextUnits = resolveNormalizedPackUnits(unit, nextUnitsRaw, nextPacks.length);
        const updated: DemandListItem = {
          ...item,
          packs: nextPacks,
          totalQty: Number(nextPacks.reduce((s, n) => s + n, 0).toFixed(3))
        };
        if (nextUnits) updated.packUnits = nextUnits;
        else delete updated.packUnits;
        return updated;
      })
      .filter((item) => item.packs.length > 0);
    setDemandListItems(next);
  };

  const handleQuickAddPackToItem = (
    itemId: string,
    amount: number,
    unitOverride?: DemandUnitType
  ) => {
    const next = activeDemandItems.map((item) => {
      if (item.id !== itemId) return item;
      const baseUnit = item.unitType || 'kg';
      const targetUnit = unitOverride || baseUnit;
      if ((item.packs || []).length === 0 && targetUnit !== baseUnit) {
        const updated: DemandListItem = {
          ...item,
          unitType: targetUnit,
          packs: [amount],
          totalQty: Number(amount.toFixed(3))
        };
        delete updated.packUnits;
        return updated;
      }
      const existingUnits = (item.packs || []).map((_, i) =>
        getPackUnitAt(item.packs || [], baseUnit, item.packUnits, i)
      );
      const nextPacks = [...(item.packs || []), amount];
      const nextUnitsRaw = [...existingUnits, targetUnit];
      const nextUnits = resolveNormalizedPackUnits(baseUnit, nextUnitsRaw, nextPacks.length);
      const updated: DemandListItem = {
        ...item,
        packs: nextPacks,
        totalQty: Number(nextPacks.reduce((s, n) => s + n, 0).toFixed(3))
      };
      if (nextUnits) updated.packUnits = nextUnits;
      else delete updated.packUnits;
      return updated;
    });
    setDemandListItems(next);
  };

  const openQuickQtyEditor = (item: DemandListItem) => {
    const unit = item.unitType || 'kg';
    setEditingQtyItem(item);
    setEditPacksText(formatDemandItemPacksInput(item.packs || [], unit, item.packUnits));
    setEditNoteText(item.note || '');
    setEditUnitType(unit);
  };

  const handleQuickAddChipInEditor = (amount: number, unitOverride?: DemandUnitType) => {
    const targetUnit = unitOverride || editUnitType;
    const current = parseDemandPackEntriesInput(editPacksText, editUnitType);
    const nextPacks = [...current.packs, amount];
    const nextUnits = [...current.packUnits, targetUnit];
    setEditPacksText(formatDemandItemPacksInput(nextPacks, editUnitType, nextUnits));
  };

  const handleSaveQuickQtyEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQtyItem) return;
    const parsed = parseDemandPackEntriesInput(editPacksText, editUnitType);
    if (parsed.packs.length === 0) {
      showToast('Enter at least one valid positive pack weight/qty.', 'error');
      return;
    }
    const normalizedUnits = resolveNormalizedPackUnits(
      editUnitType,
      parsed.packUnits,
      parsed.packs.length
    );
    const next = activeDemandItems.map((it) => {
      if (it.id !== editingQtyItem.id) return it;
      const updated: DemandListItem = {
        ...it,
        unitType: editUnitType,
        packs: parsed.packs,
        totalQty: Number(parsed.packs.reduce((s, n) => s + n, 0).toFixed(3)),
        note: editNoteText.trim()
      };
      if (normalizedUnits) updated.packUnits = normalizedUnits;
      else delete updated.packUnits;
      return updated;
    });
    setDemandListItems(next);
    setEditingQtyItem(null);
    showToast(`Updated ${editingQtyItem.name} (${parsed.packs.length} packs).`, 'success');
  };

  const handleRemoveInsideEditor = () => {
    if (!editingQtyItem) return;
    const removedName = editingQtyItem.name;
    setDemandListItems(activeDemandItems.filter((it) => it.id !== editingQtyItem.id));
    setEditingQtyItem(null);
    showToast(`Removed ${removedName} from demand list.`, 'info');
  };

  const handleDeleteDemandItem = (item: DemandListItem) => {
    setDemandListItems(activeDemandItems.filter((it) => it.id !== item.id));
    showToast(`Deleted ${item.name} from demand list.`, 'info');
  };

  // Every JPG or PNG download AUTOMATICALLY saves a full snapshot record to Firestore history
  const handleDownloadDemandImage = async (format: 'jpeg' | 'png') => {
    if (resolvedDemandItems.length === 0) {
      showToast('Open Demand Selector and select vegetables first before downloading.', 'error');
      return;
    }
    try {
      setDownloadingFormat(format);
      const res = await generateDemandSheetImage(resolvedDemandItems, settings, format);
      const dateSlug = toLocalDateKey(new Date());
      const ext = format === 'png' ? 'png' : 'jpg';
      const nextDownloadNum = todayStats.downloads + 1;
      const fileName = `Dogar_Sabzi_Demand_${dateSlug}_#${nextDownloadNum}.${ext}`;
      const link = document.createElement('a');
      link.href = res.dataUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      const timeLabel = new Date().toLocaleTimeString('en-PK', {
        hour: '2-digit',
        minute: '2-digit'
      });
      await saveDemandListSnapshot(
        `Downloaded ${format === 'png' ? 'PNG' : 'JPG'} #${nextDownloadNum} (${timeLabel})`,
        resolvedDemandItems,
        {
          triggerType: 'download',
          fileFormat: format,
          silentToast: true
        }
      );

      showToast(
        `Downloaded ${format === 'png' ? 'PNG' : 'JPG'} (#${nextDownloadNum} today) & saved record!`,
        'success'
      );
    } catch (err) {
      console.error('Demand sheet download error:', err);
      showToast('Failed to generate demand sheet image.', 'error');
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleDownloadSavedRecordImage = async (rec: SavedDemandList, format: 'jpeg' | 'png') => {
    if (!rec.items || rec.items.length === 0) {
      showToast('This saved demand record has no items.', 'error');
      return;
    }
    const key = `${rec.id}-${format}`;
    try {
      setDownloadingRecordKey(key);
      const resolved = resolveItemsWithCatalog(rec.items);
      const res = await generateDemandSheetImage(resolved, settings, format);
      const safeTitle = (rec.title || 'Demand')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 30);
      const ext = format === 'png' ? 'png' : 'jpg';
      const fileName = `Dogar_Sabzi_${safeTitle}_${getRecordDateKey(rec) || 'list'}.${ext}`;
      const link = document.createElement('a');
      link.href = res.dataUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Downloaded ${ext.toUpperCase()} for "${rec.title}"!`);
    } catch (err) {
      console.error('Saved demand image error:', err);
      showToast('Failed to generate demand sheet image.', 'error');
    } finally {
      setDownloadingRecordKey(null);
    }
  };

  const handleCopyRecordText = async (rec: SavedDemandList) => {
    const dKey = getRecordDateKey(rec);
    const timeStr = rec.createdAt
      ? new Date(rec.createdAt).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })
      : '';
    const lines = [
      `*Dogar Sabzi — Mandi Demand List*`,
      `Title: ${rec.title}`,
      `Date: ${dKey}${timeStr ? ` (${timeStr})` : ''}`,
      `Total: ${rec.totalItems} items · ${rec.totalPacks} packs · ${rec.totalKg} kg${rec.totalPcs > 0 ? ` + ${rec.totalPcs} pcs` : ''}`,
      `--------------------------------`,
      ...(rec.items || []).map((it, idx) => {
        const packs = it.packs || [];
        const packsTxt = packs
          .map((p, pi) => formatDemandPackLabel(p, getPackUnitAt(packs, it.unitType, it.packUnits, pi)))
          .join(', ');
        const noteTxt = it.note ? ` [${it.note}]` : '';
        return `${idx + 1}. ${it.name}${it.urduName ? ` (${it.urduName})` : ''}: ${formatDemandItemTotalLabel(it)} (${packsTxt})${noteTxt}`;
      })
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      showToast(`Copied "${rec.title}" text for WhatsApp!`);
    } catch {
      showToast('Could not copy text to clipboard.', 'error');
    }
  };

  const handleLoadRecordToActive = (rec: SavedDemandList) => {
    loadSavedDemandList(rec);
    setActiveSubTab('active');
  };

  const handleSaveRename = async (listId: string) => {
    const ok = await renameSavedDemandList(listId, renameText);
    if (ok) {
      setRenamingRecordId(null);
      setRenameText('');
    }
  };

  const handleConfirmDeleteSingleRecord = async () => {
    if (!confirmDeleteRecord) return;
    try {
      setIsDeletingHistory(true);
      await deleteSavedDemandList(confirmDeleteRecord.id);
      setConfirmDeleteRecord(null);
    } finally {
      setIsDeletingHistory(false);
    }
  };

  const handleConfirmDeleteDateGroup = async () => {
    if (!confirmDeleteDateKey) return;
    try {
      setIsDeletingHistory(true);
      await deleteSavedDemandListsByDate(confirmDeleteDateKey);
      setConfirmDeleteDateKey(null);
    } finally {
      setIsDeletingHistory(false);
    }
  };

  const handleConfirmClearAllHistory = async () => {
    try {
      setIsDeletingHistory(true);
      await clearAllSavedDemandLists();
      setIsConfirmClearAllOpen(false);
    } finally {
      setIsDeletingHistory(false);
    }
  };

  const toggleExpandRecord = (id: string) => {
    setExpandedRecordIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const cardSurface = darkMode
    ? 'bg-[#121B15] border-[#223328]'
    : 'bg-white border-slate-200';

  return (
    <div className="w-full max-w-full overflow-x-hidden min-w-0 space-y-4 sm:space-y-5">
      {/* Top 4 KPI Cards (Including Today's Downloads & Resets Tracker) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 min-w-0">
        <div className={`w-full max-w-full overflow-x-hidden min-w-0 rounded-2xl p-3.5 sm:p-5 border flex items-center justify-between gap-2.5 ${cardSurface}`}>
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-500/15 text-[#22C55E] flex items-center justify-center shrink-0">
              <ShoppingBasket size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-400 truncate">Active Items</div>
              <div className="text-xl sm:text-3xl font-black tabular-nums leading-tight mt-0.5">
                {metrics.totalVegetables}
              </div>
            </div>
          </div>
        </div>

        <div className={`w-full max-w-full overflow-x-hidden min-w-0 rounded-2xl p-3.5 sm:p-5 border flex items-center justify-between gap-2.5 ${cardSurface}`}>
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
              <Package size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-400 truncate">
                Separate Packs
              </div>
              <div className="text-xl sm:text-3xl font-black tabular-nums leading-tight mt-0.5 flex items-baseline gap-1">
                <span>{metrics.totalPacks}</span>
                <span className="text-xs font-bold text-slate-400">Packs</span>
              </div>
            </div>
          </div>
        </div>

        <div className={`w-full max-w-full overflow-x-hidden min-w-0 rounded-2xl p-3.5 sm:p-5 border flex items-center justify-between gap-2.5 ${cardSurface}`}>
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <Scale size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-400 truncate">Total Weight</div>
              <div className="text-xl sm:text-3xl font-black tabular-nums leading-tight mt-0.5 text-[#22C55E] truncate">
                {metrics.totalKg} kg
              </div>
              {metrics.totalPcs > 0 && (
                <div className="text-[11px] font-bold text-slate-400 tabular-nums mt-0.5 truncate">
                  + {metrics.totalPcs} pcs
                </div>
              )}
            </div>
          </div>
        </div>

        {/* KPI 4: Today Downloads & Resets Count */}
        <button
          type="button"
          onClick={() => setActiveSubTab('history')}
          className={`w-full max-w-full overflow-x-hidden min-w-0 rounded-2xl p-3.5 sm:p-5 border flex items-center justify-between gap-2.5 text-left cursor-pointer transition-all hover:border-[#22C55E]/60 ${cardSurface}`}
          title="View Today & Yesterday demand downloads and resets"
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-violet-500/15 text-violet-400 flex items-center justify-center shrink-0">
              <History size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-400 truncate">
                Today (Downloads / Resets)
              </div>
              <div className="text-lg sm:text-2xl font-black tabular-nums leading-tight mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[#22C55E]">{todayStats.downloads}</span>
                <span className="text-xs font-bold text-slate-400">DL</span>
                <span className="text-slate-500">·</span>
                <span className="text-amber-400">{todayStats.resets}</span>
                <span className="text-xs font-bold text-slate-400">RST</span>
              </div>
              <div className="text-[10px] font-semibold text-slate-400 truncate tabular-nums">
                کل: {yesterdayStats.downloads} DL · {yesterdayStats.resets} RST
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Mode Switcher Bar: Active Sheet vs Date-Wise Records & History */}
      <div className={`p-1.5 rounded-2xl border grid grid-cols-2 gap-1.5 ${
        darkMode ? 'bg-[#0A110D] border-[#1E3125]' : 'bg-slate-100 border-slate-200'
      }`}>
        <button
          type="button"
          onClick={() => setActiveSubTab('active')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
            activeSubTab === 'active'
              ? 'bg-[#22C55E] text-[#051209] shadow-xs'
              : darkMode
                ? 'text-slate-300 hover:bg-[#15221A]'
                : 'text-slate-600 hover:bg-white'
          }`}
        >
          <ShoppingBasket size={15} className="shrink-0" />
          <span className="truncate">Active Demand Sheet ({activeDemandItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('history')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
            activeSubTab === 'history'
              ? 'bg-[#22C55E] text-[#051209] shadow-xs'
              : darkMode
                ? 'text-slate-300 hover:bg-[#15221A]'
                : 'text-slate-600 hover:bg-white'
          }`}
        >
          <CalendarDays size={15} className="shrink-0" />
          <span className="truncate">Date-Wise History ({savedDemandLists.length})</span>
        </button>
      </div>

      {activeSubTab === 'history' ? (
        /* DATE-WISE DEMAND DOWNLOADS & RESETS HISTORY SECTION */
        <div className="space-y-4 min-w-0">
          {/* Today vs Yesterday Side-by-Side Comparison Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
            {/* TODAY CARD */}
            <div className="rounded-2xl sm:rounded-3xl bg-linear-to-r from-[#12291C] to-[#173725] p-4 sm:p-5 text-white border border-emerald-500/30 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#22C55E]">
                  Today · آج ({todayKey})
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/10 text-[11px] font-black tabular-nums">
                  Total {todayStats.total} Records
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-0.5 tabular-nums">
                <div className="rounded-xl bg-black/25 px-3 py-2 border border-white/10">
                  <div className="text-[10px] font-bold text-slate-300">PNG / JPG Downloads</div>
                  <div className="text-lg sm:text-xl font-black text-[#22C55E]">
                    {todayStats.downloads} <span className="text-xs font-bold text-slate-300">Times</span>
                  </div>
                </div>
                <div className="rounded-xl bg-black/25 px-3 py-2 border border-white/10">
                  <div className="text-[10px] font-bold text-slate-300">Built &amp; Reset</div>
                  <div className="text-lg sm:text-xl font-black text-amber-300">
                    {todayStats.resets} <span className="text-xs font-bold text-slate-300">Times</span>
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-slate-300 tabular-nums">
                Today&apos;s Saved Data: <strong>{todayStats.totalItems}</strong> items ·{' '}
                <strong>{todayStats.totalPacks}</strong> packs · <strong>{todayStats.totalKg} kg</strong>
                {todayStats.totalPcs > 0 ? ` + ${todayStats.totalPcs} pcs` : ''}
              </div>
            </div>

            {/* YESTERDAY CARD */}
            <div className={`rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-2 min-w-0 ${cardSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-sky-400">
                  Yesterday · کل ({yesterdayKey})
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-black tabular-nums ${
                  darkMode ? 'bg-white/10 text-slate-200' : 'bg-slate-100 text-slate-700'
                }`}>
                  Total {yesterdayStats.total} Records
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-0.5 tabular-nums">
                <div className={`rounded-xl px-3 py-2 border ${
                  darkMode ? 'bg-[#0C1410] border-[#203327]' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="text-[10px] font-bold text-slate-400">PNG / JPG Downloads</div>
                  <div className="text-lg sm:text-xl font-black text-[#16A34A] dark:text-[#22C55E]">
                    {yesterdayStats.downloads} <span className="text-xs font-bold text-slate-400">Times</span>
                  </div>
                </div>
                <div className={`rounded-xl px-3 py-2 border ${
                  darkMode ? 'bg-[#0C1410] border-[#203327]' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="text-[10px] font-bold text-slate-400">Built &amp; Reset</div>
                  <div className="text-lg sm:text-xl font-black text-amber-500 dark:text-amber-400">
                    {yesterdayStats.resets} <span className="text-xs font-bold text-slate-400">Times</span>
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Yesterday&apos;s Saved Data: <strong>{yesterdayStats.totalItems}</strong> items ·{' '}
                <strong>{yesterdayStats.totalPacks}</strong> packs · <strong>{yesterdayStats.totalKg} kg</strong>
                {yesterdayStats.totalPcs > 0 ? ` + ${yesterdayStats.totalPcs} pcs` : ''}
              </div>
            </div>
          </div>

          {/* History Search, Date Range, Event Type & Clear-All Reset Controls */}
          <div className={`w-full max-w-full overflow-x-hidden min-w-0 p-3 sm:p-4 rounded-2xl border space-y-3 ${cardSurface}`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search vegetable inside saved list, title, or date..."
                  className={`w-full min-w-0 pl-9 pr-9 py-2 min-h-[40px] rounded-xl border text-sm sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode
                      ? 'bg-[#0A110D] border-[#203327] text-white placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
                {historySearch && (
                  <button
                    type="button"
                    onClick={() => setHistorySearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(
                  [
                    { id: 'all', label: 'All Dates' },
                    { id: 'today', label: 'Today (آج)' },
                    { id: 'yesterday', label: 'Yesterday (کل)' },
                    { id: '7d', label: '7 Days' },
                    { id: 'custom', label: 'Pick Date' }
                  ] as { id: HistoryRangeFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHistoryRange(f.id)}
                    className={`px-2.5 sm:px-3 min-h-[36px] rounded-xl border text-[11px] sm:text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                      historyRange === f.id
                        ? 'bg-[#22C55E] border-[#22C55E] text-[#051209] font-black'
                        : darkMode
                          ? 'bg-[#0A110D] border-[#203327] text-slate-300 hover:border-white/20'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Events' },
                    { id: 'download', label: 'Downloads Only (PNG/JPG)' },
                    { id: 'reset', label: 'Resets Only' }
                  ] as { id: HistoryEventFilter; label: string }[]
                ).map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setHistoryEventFilter(ev.id)}
                    className={`px-2.5 min-h-[32px] rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                      historyEventFilter === ev.id
                        ? 'bg-sky-500/20 border-sky-400/50 text-sky-400'
                        : darkMode
                          ? 'bg-[#0A110D] border-[#203327] text-slate-400 hover:text-slate-200'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    {ev.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeDemandItems.length > 0 && (
                  <button
                    type="button"
                    onClick={openSaveModal}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] cursor-pointer"
                  >
                    <BookmarkPlus size={13} />
                    <span>Save Current List</span>
                  </button>
                )}
                {savedDemandLists.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsConfirmClearAllOpen(true)}
                    className={`inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-xl border text-[11px] font-bold cursor-pointer ${
                      darkMode
                        ? 'border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400'
                        : 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600'
                    }`}
                  >
                    <Trash2 size={13} />
                    <span>Reset / Delete All History</span>
                  </button>
                )}
              </div>
            </div>

            {historyRange === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                <label className="text-xs font-bold text-slate-400">Select Date:</label>
                <input
                  type="date"
                  value={historyCustomDate}
                  onChange={(e) => setHistoryCustomDate(e.target.value)}
                  className={`px-3 py-1.5 min-h-[38px] rounded-xl border text-xs font-semibold ${
                    darkMode ? 'bg-[#0A110D] border-[#203327] text-white' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                />
                {historyCustomDate && (
                  <button
                    type="button"
                    onClick={() => setHistoryCustomDate('')}
                    className="text-xs font-bold text-rose-400 hover:underline cursor-pointer"
                  >
                    Clear Date
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Date-Wise Grouped Records List */}
          {groupedHistoryByDate.length === 0 ? (
            <div className={`w-full rounded-2xl sm:rounded-3xl border py-14 px-6 text-center space-y-3 ${cardSurface}`}>
              <div className="w-14 h-14 rounded-2xl bg-violet-500/15 text-violet-400 mx-auto flex items-center justify-center">
                <CalendarDays size={26} />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-black">
                  {savedDemandLists.length === 0
                    ? 'No Downloaded or Reset Demand Records Yet'
                    : 'No Records Match Your Filter'}
                </h4>
                <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                  {savedDemandLists.length === 0
                    ? 'Whenever you download a Demand List as JPG or PNG, or Reset List, every item inside is automatically saved here date-wise.'
                    : 'Try clearing the search query or switching back to "All Dates" and "All Events".'}
                </p>
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('active')}
                  className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-black text-xs cursor-pointer"
                >
                  <ShoppingBasket size={14} />
                  <span>Go to Active Sheet</span>
                </button>
                {(historySearch || historyRange !== 'all' || historyEventFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setHistorySearch('');
                      setHistoryRange('all');
                      setHistoryEventFilter('all');
                      setHistoryCustomDate('');
                    }}
                    className={`px-4 min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer ${
                      darkMode ? 'border-[#263C2E] text-slate-300' : 'border-slate-300 text-slate-700'
                    }`}
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 min-w-0">
              {groupedHistoryByDate.map((group) => (
                <div
                  key={group.dateKey}
                  className={`w-full max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl border overflow-hidden ${cardSurface}`}
                >
                  {/* Date Group Header */}
                  <div className={`px-4 py-3 sm:px-5 sm:py-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    darkMode ? 'bg-[#0E1611] border-[#203327]' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CalendarDays size={15} className="text-[#22C55E] shrink-0" />
                        <span className="text-sm sm:text-base font-black tracking-tight">
                          {group.dateLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#16A34A] dark:text-[#22C55E] text-[11px] font-black tabular-nums">
                          {group.downloads} {group.downloads === 1 ? 'Download' : 'Downloads'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/30 text-amber-500 dark:text-amber-300 text-[11px] font-black tabular-nums">
                          {group.resets} {group.resets === 1 ? 'Reset' : 'Resets'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        Total Records: <strong className="text-slate-800 dark:text-slate-200">{group.total}</strong> ·{' '}
                        Items: <strong className="text-slate-800 dark:text-slate-200">{group.totalItems}</strong> ·{' '}
                        Packs: <strong className="text-slate-800 dark:text-slate-200">{group.totalPacks}</strong> ·{' '}
                        Weight: <strong className="text-[#16A34A] dark:text-[#22C55E]">{group.totalKg} kg</strong>
                        {group.totalPcs > 0 ? ` + ${group.totalPcs} pcs` : ''}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDateKey(group.dateKey)}
                      className={`self-start sm:self-auto inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-xl border text-[11px] font-bold cursor-pointer transition-all shrink-0 ${
                        darkMode
                          ? 'border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400'
                          : 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600'
                      }`}
                      title={`Delete all ${group.total} records from ${group.dateKey}`}
                    >
                      <Trash2 size={12} />
                      <span>Delete Day ({group.total})</span>
                    </button>
                  </div>

                  {/* Records Created on This Date */}
                  <div className={`divide-y ${darkMode ? 'divide-[#1C2C21]' : 'divide-slate-200'}`}>
                    {group.records.map((rec) => {
                      const isExpanded = Boolean(expandedRecordIds[rec.id]);
                      const isRenaming = renamingRecordId === rec.id;
                      const createdTime = rec.createdAt
                        ? new Date(rec.createdAt).toLocaleTimeString('en-PK', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                        : '';
                      const recItems = resolveItemsWithCatalog(rec.items || []);
                      const tType = inferTriggerType(rec);
                      const fmtLabel = (rec.fileFormat || 'jpeg').toUpperCase() === 'PNG' ? 'PNG' : 'JPG';

                      return (
                        <div key={rec.id} className="p-3.5 sm:p-5 space-y-3 min-w-0">
                          {/* Record Top Row */}
                          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-[#22C55E] text-[#051209] text-[11px] font-black tabular-nums shrink-0">
                                  #{rec.daySerial}
                                </span>

                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shrink-0 border ${
                                    tType === 'download'
                                      ? 'bg-sky-500/15 border-sky-400/30 text-sky-400'
                                      : tType === 'reset'
                                        ? 'bg-amber-500/15 border-amber-400/30 text-amber-400'
                                        : 'bg-violet-500/15 border-violet-400/30 text-violet-400'
                                  }`}
                                >
                                  {tType === 'download'
                                    ? `${fmtLabel} Downloaded`
                                    : tType === 'reset'
                                      ? 'Reset Saved'
                                      : 'Manual Save'}
                                </span>

                                {isRenaming ? (
                                  <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                                    <input
                                      type="text"
                                      value={renameText}
                                      onChange={(e) => setRenameText(e.target.value)}
                                      className={`flex-1 min-w-[160px] px-2.5 py-1 min-h-[34px] rounded-lg border text-xs font-bold focus:outline-none focus:border-[#22C55E] ${
                                        darkMode
                                          ? 'bg-[#0A110D] border-[#263C2E] text-white'
                                          : 'bg-white border-slate-300 text-slate-900'
                                      }`}
                                      autoFocus
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveRename(rec.id)}
                                      className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg bg-[#22C55E] text-[#051209] font-black text-xs cursor-pointer"
                                    >
                                      <Check size={13} />
                                      <span>Save</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRenamingRecordId(null);
                                        setRenameText('');
                                      }}
                                      className={`px-2.5 min-h-[34px] rounded-lg border text-xs font-bold cursor-pointer ${
                                        darkMode ? 'border-[#263C2E] text-slate-300' : 'border-slate-300 text-slate-600'
                                      }`}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <h4 className="text-sm sm:text-base font-black tracking-tight break-words">
                                    {rec.title}
                                  </h4>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {createdTime && <span>Time: <strong className="text-slate-800 dark:text-slate-200">{createdTime}</strong></span>}
                                <span>By: <strong className="text-slate-800 dark:text-slate-200">{rec.createdBy || 'Admin'}</strong></span>
                                <span>
                                  <strong className="text-slate-800 dark:text-slate-200">{rec.totalItems || recItems.length}</strong> items ·{' '}
                                  <strong className="text-slate-800 dark:text-slate-200">{rec.totalPacks}</strong> packs ·{' '}
                                  <strong className="text-[#16A34A] dark:text-[#22C55E]">{rec.totalKg} kg</strong>
                                  {rec.totalPcs > 0 ? ` + ${rec.totalPcs} pcs` : ''}
                                </span>
                              </div>

                              {!isExpanded && recItems.length > 0 && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed break-words">
                                  <span className="font-bold text-slate-700 dark:text-slate-300">Items: </span>
                                  {recItems
                                    .slice(0, 6)
                                    .map((it) => `${it.name} (${formatDemandItemTotalLabel(it)})`)
                                    .join(', ')}
                                  {recItems.length > 6 ? ` +${recItems.length - 6} more` : ''}
                                </p>
                              )}
                            </div>

                            {/* Full Action Controls */}
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleExpandRecord(rec.id)}
                                className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                                  isExpanded
                                    ? 'bg-[#22C55E]/15 border-[#22C55E]/50 text-[#22C55E]'
                                    : darkMode
                                      ? 'bg-[#0E1611] border-[#25382B] text-slate-200 hover:border-[#22C55E]/40'
                                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                                }`}
                              >
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                <span>{isExpanded ? 'Hide Items' : `View Items (${recItems.length})`}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleLoadRecordToActive(rec)}
                                className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                                  darkMode
                                    ? 'bg-[#16271C] border-[#264230] text-[#22C55E] hover:bg-[#1E3526]'
                                    : 'bg-emerald-50 border-emerald-200 text-[#15803D] hover:bg-emerald-100'
                                }`}
                                title="Load this saved list into Active Demand Sheet to edit or reuse"
                              >
                                <Upload size={13} />
                                <span>Load / Edit</span>
                              </button>

                              <button
                                type="button"
                                disabled={downloadingRecordKey === `${rec.id}-jpeg`}
                                onClick={() => handleDownloadSavedRecordImage(rec, 'jpeg')}
                                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-60 text-[#051209] font-black text-xs cursor-pointer transition-all"
                                title="Download JPG sheet for this record"
                              >
                                {downloadingRecordKey === `${rec.id}-jpeg` ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <Download size={13} />
                                )}
                                <span>JPG</span>
                              </button>

                              <button
                                type="button"
                                disabled={downloadingRecordKey === `${rec.id}-png`}
                                onClick={() => handleDownloadSavedRecordImage(rec, 'png')}
                                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-black text-xs cursor-pointer transition-all"
                                title="Download PNG sheet for this record"
                              >
                                {downloadingRecordKey === `${rec.id}-png` ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <FileImage size={13} />
                                )}
                                <span>PNG</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCopyRecordText(rec)}
                                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                                  darkMode
                                    ? 'bg-[#0E1611] border-[#25382B] text-slate-300 hover:text-white'
                                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                }`}
                                title="Copy formatted demand list text for WhatsApp"
                              >
                                <Copy size={13} />
                              </button>

                              {!isRenaming && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingRecordId(rec.id);
                                    setRenameText(rec.title);
                                  }}
                                  className={`inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                                    darkMode
                                      ? 'bg-[#0E1611] border-[#25382B] text-slate-300 hover:text-white'
                                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                  }`}
                                  title="Rename saved demand list"
                                >
                                  <Edit3 size={13} />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRecord(rec)}
                                className={`inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                                  darkMode
                                    ? 'border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400'
                                    : 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600'
                                }`}
                                title="Delete this saved demand record"
                              >
                                <Trash2 size={13} />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>

                          {/* Expanded Itemized Details ("Kya Kya Tha") */}
                          {isExpanded && (
                            <div className={`rounded-2xl border overflow-hidden ${
                              darkMode ? 'bg-[#0B120E] border-[#1F3125]' : 'bg-slate-50 border-slate-200'
                            }`}>
                              {recItems.length === 0 ? (
                                <div className="p-4 text-xs text-slate-400 text-center">No items stored in this record.</div>
                              ) : (
                                <div className={`divide-y ${darkMode ? 'divide-[#19281E]' : 'divide-slate-200'}`}>
                                  {recItems.map((it, idx) => (
                                    <div
                                      key={`${rec.id}-${it.id}-${idx}`}
                                      className="p-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="font-mono text-[11px] font-bold text-slate-400 w-5 shrink-0 tabular-nums">
                                          {idx + 1}.
                                        </span>
                                        <div className={`w-10 h-10 rounded-lg overflow-hidden border shrink-0 ${
                                          darkMode ? 'border-white/10 bg-white' : 'border-emerald-200 bg-white'
                                        }`}>
                                          <img
                                            src={resolveProductImage(it)}
                                            alt={it.name}
                                            onError={(e) => handleImageFallback(e, resolveProductFallbackImage(it))}
                                            referrerPolicy="no-referrer"
                                            className="w-full h-full object-cover"
                                          />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="text-xs sm:text-sm font-bold truncate">
                                            {it.name}
                                            {it.urduName ? (
                                              <span className="text-[#22C55E] ml-1.5">{it.urduName}</span>
                                            ) : null}
                                          </div>
                                          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5">
                                            <span>{it.category}</span>
                                            {it.note && <span className="italic text-amber-400">· {it.note}</span>}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 pl-7 sm:pl-0">
                                        <div className="flex flex-wrap items-center gap-1">
                                          {(it.packs || []).map((pv, pi) => (
                                            <span
                                              key={`${rec.id}-${it.id}-p-${pi}`}
                                              className={`px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums ${
                                                darkMode
                                                  ? 'bg-[#121D16] border-[#263C2E] text-slate-200'
                                                  : 'bg-white border-slate-200 text-slate-700'
                                              }`}
                                            >
                                              {formatDemandPackLabel(pv, getPackUnitAt(it.packs || [], it.unitType, it.packUnits, pi))}
                                            </span>
                                          ))}
                                        </div>
                                        <span className="text-xs sm:text-sm font-black text-[#22C55E] tabular-nums whitespace-nowrap ml-1">
                                          = {formatDemandItemTotalLabel(it)}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* ACTIVE DEMAND SHEET WORKSPACE */
        <>
          {/* Emerald Demand Selector Callout Banner */}
          <div className="w-full max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl bg-linear-to-r from-[#12723F] via-[#15803D] to-[#16A34A] p-4 sm:p-5 text-white border border-emerald-400/25 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Zap size={22} className="text-amber-300" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black tracking-tight break-words">
                    Daily Demand Selector (روزانہ ڈیمانڈ لسٹ بنائیں)
                  </h3>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-black/25 text-amber-300 border border-white/15 tabular-nums">
                    CATALOG {catalogCount}+ ITEMS
                  </span>
                </div>
                <p className="text-xs text-emerald-50/90 mt-1 leading-relaxed break-words">
                  ہر ڈاؤن لوڈ (PNG / JPG) اور ری سیٹ خودکار طریقے سے آج اور کل کی ہسٹری میں محفوظ ہوتا ہے
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSelectorOpen(true)}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[42px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm cursor-pointer transition-all shrink-0 whitespace-nowrap shadow-sm"
            >
              <Zap size={16} />
              <span>Open Demand Selector</span>
            </button>
          </div>

          {/* Search, Sort, Save, Reset, Download JPG & Download PNG Controls */}
          <div className={`w-full max-w-full overflow-x-hidden min-w-0 p-3 sm:p-4 rounded-2xl border space-y-2.5 ${cardSurface}`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search vegetable or note..."
                  className={`w-full min-w-0 pl-9 pr-9 py-2 min-h-[40px] rounded-xl border text-sm sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode
                      ? 'bg-[#0A110D] border-[#203327] text-white placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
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

              <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0 shrink-0">
                <span className="text-xs font-bold text-slate-400 flex items-center gap-1 whitespace-nowrap shrink-0">
                  <ArrowUpDown size={13} /> Sort by:
                </span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className={`flex-1 sm:flex-initial min-w-0 max-w-full px-3 py-2 min-h-[40px] rounded-xl border text-xs font-bold focus:outline-none focus:border-[#22C55E] cursor-pointer ${
                    darkMode
                      ? 'bg-[#0A110D] border-[#203327] text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="serial">Serial Number</option>
                  <option value="name">Name (A–Z)</option>
                  <option value="qty_desc">Highest Total Qty</option>
                  <option value="packs_desc">Most Separate Packs</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                disabled={activeDemandItems.length === 0}
                onClick={openSaveModal}
                className={`min-w-0 inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                  darkMode
                    ? 'border-amber-400/40 bg-amber-400/15 hover:bg-amber-400/25 text-amber-300'
                    : 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800'
                }`}
                title="Save manual snapshot to Date-Wise History"
              >
                <BookmarkPlus size={14} className="shrink-0" />
                <span className="truncate">Save Record</span>
              </button>

              <button
                type="button"
                disabled={activeDemandItems.length === 0}
                onClick={() => setIsResetConfirmOpen(true)}
                className={`min-w-0 inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                  darkMode
                    ? 'border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400'
                    : 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600'
                }`}
                title="Reset active list (auto-saves snapshot in history)"
              >
                <RotateCcw size={14} className="shrink-0" />
                <span className="truncate">Reset List</span>
              </button>

              <button
                type="button"
                disabled={downloadingFormat !== null}
                onClick={() => handleDownloadDemandImage('jpeg')}
                className="min-w-0 inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-60 text-[#051209] font-black text-xs cursor-pointer transition-all shadow-xs"
                title="Download JPG & auto-record in Today's History"
              >
                {downloadingFormat === 'jpeg' ? (
                  <Loader2 size={15} className="animate-spin shrink-0" />
                ) : (
                  <Download size={15} className="shrink-0" />
                )}
                <span className="truncate">
                  {downloadingFormat === 'jpeg' ? 'Generating...' : 'Download JPG'}
                </span>
              </button>

              <button
                type="button"
                disabled={downloadingFormat !== null}
                onClick={() => handleDownloadDemandImage('png')}
                className="min-w-0 inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-black text-xs cursor-pointer transition-all shadow-xs"
                title="Download PNG & auto-record in Today's History"
              >
                {downloadingFormat === 'png' ? (
                  <Loader2 size={15} className="animate-spin shrink-0" />
                ) : (
                  <FileImage size={15} className="shrink-0" />
                )}
                <span className="truncate">
                  {downloadingFormat === 'png' ? 'Generating...' : 'Download PNG'}
                </span>
              </button>
            </div>
          </div>

          {/* Mandi Order Sheet Table */}
          <div className={`w-full max-w-full min-w-0 rounded-2xl sm:rounded-3xl border overflow-hidden overflow-x-hidden ${cardSurface}`}>
            {activeDemandItems.length === 0 ? (
              <div className="py-16 px-6 text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-[#22C55E] mx-auto flex items-center justify-center">
                  <ShoppingBasket size={26} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-black">No Mandi Demand Items Added Yet</h4>
                  <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                    Click <strong>Open Demand Selector</strong> above to pick vegetables from the catalog with separate packing weights (e.g. 5, 10, 2 kg).
                  </p>
                </div>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSelectorOpen(true)}
                    className="inline-flex items-center gap-2 px-5 min-h-[42px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-black text-xs cursor-pointer transition-all"
                  >
                    <Zap size={15} />
                    <span>Open Demand Selector</span>
                  </button>
                  {savedDemandLists.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveSubTab('history')}
                      className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer ${
                        darkMode ? 'border-[#25382B] bg-[#142019] text-slate-200' : 'border-slate-200 bg-slate-50 text-slate-800'
                      }`}
                    >
                      <History size={14} className="text-violet-400" />
                      <span>View Date-Wise Records ({savedDemandLists.length})</span>
                    </button>
                  )}
                </div>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <p className="text-sm font-bold text-slate-300">No items match &ldquo;{searchQuery}&rdquo;</p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-4 py-2 rounded-xl bg-[#22C55E] text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Clear Search
                </button>
              </div>
            ) : (
              <>
                {/* Mobile Stacked Cards */}
                <div className={`sm:hidden divide-y max-w-full overflow-x-hidden ${darkMode ? 'divide-[#1B2B20]' : 'divide-slate-200'}`}>
                  {visibleItems.map((item, idx) => {
                    const unitType = item.unitType || 'kg';
                    const quickButtons = getQuickPackOptions(unitType);
                    const primaryQuickButtons = unitType === 'kg' ? quickButtons.filter((a) => a >= 0.25) : quickButtons;

                    return (
                      <div key={item.id} className="w-full max-w-full overflow-x-hidden min-w-0 p-3 space-y-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="relative w-16 h-16 shrink-0">
                            <div className={`w-full h-full rounded-xl overflow-hidden border shadow-2xs ${
                              darkMode ? 'border-white/15 bg-white' : 'border-emerald-200 bg-white'
                            }`}>
                              <img
                                src={resolveProductImage(item)}
                                alt={item.name}
                                onError={(e) => handleImageFallback(e, resolveProductFallbackImage(item))}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <span className="absolute -top-1 -left-1 z-10 px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black tabular-nums leading-none shadow-sm">
                              #{idx + 1}
                            </span>
                          </div>

                          <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[13px] font-black leading-snug truncate">
                                {item.name}
                                {item.urduName ? ` (${item.urduName})` : ''}
                              </div>
                              <div className="text-[11px] font-semibold text-emerald-500/90 mt-0.5">
                                {item.category} · {(item.packs || []).length} packs
                              </div>
                              {item.note && (
                                <div className="text-[11px] italic text-slate-400 mt-0.5 truncate">
                                  {item.note}
                                </div>
                              )}
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-[10px] font-bold uppercase text-slate-400">
                                Total
                              </div>
                              <div className="text-base font-black tabular-nums text-[#22C55E] leading-tight whitespace-nowrap">
                                {formatDemandItemTotalLabel(item)}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Separate Packing (علیحدہ پیکنگ)
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(item.packs || []).map((packVal, pIdx) => (
                              <span
                                key={`${item.id}-m-pack-${pIdx}`}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums ${
                                  darkMode
                                    ? 'bg-[#0C1410] border-[#263C2E] text-slate-200'
                                    : 'bg-slate-100 border-slate-200 text-slate-800'
                                }`}
                              >
                                <span>
                                  {formatDemandPackLabel(packVal, getPackUnitAt(item.packs || [], unitType, item.packUnits, pIdx))}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSinglePack(item.id, pIdx)}
                                  className="text-slate-400 hover:text-rose-400 cursor-pointer ml-0.5"
                                  title="Remove pack"
                                  aria-label="Remove pack"
                                >
                                  <X size={11} />
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div
                            className={`grid gap-1 min-w-0 ${
                              unitType === 'kg'
                                ? 'grid-cols-6'
                                : unitType === 'dana'
                                  ? 'grid-cols-4'
                                  : 'grid-cols-5'
                            }`}
                          >
                            {primaryQuickButtons.map((amt) => (
                              <button
                                key={amt}
                                type="button"
                                onClick={() => handleQuickAddPackToItem(item.id, amt)}
                                className={`min-h-[34px] px-0.5 py-1 rounded-lg border text-[11px] leading-none whitespace-nowrap transition-transform cursor-pointer active:scale-95 text-center tabular-nums font-bold ${
                                  darkMode
                                    ? 'bg-[#16271C] border-[#24402E] text-[#22C55E] hover:border-[#22C55E]/70 active:bg-[#22C55E] active:text-[#051209]'
                                    : 'bg-emerald-50/70 border-emerald-200 text-[#16834A] hover:border-emerald-400 active:bg-emerald-600 active:text-white'
                                }`}
                              >
                                {formatQuickPackCompactLabel(amt, unitType)}
                              </button>
                            ))}
                          </div>
                          {unitType === 'kg' && (
                            <div className="grid grid-cols-4 gap-1 min-w-0">
                              <button
                                type="button"
                                onClick={() => handleQuickAddPackToItem(item.id, 0.001, 'kg')}
                                className={`min-h-[34px] px-1 py-1 rounded-lg border text-[11px] leading-none whitespace-nowrap transition-transform cursor-pointer active:scale-95 text-center tabular-nums font-bold ${
                                  darkMode
                                    ? 'bg-[#16271C] border-[#24402E] text-[#22C55E] hover:border-[#22C55E]/70 active:bg-[#22C55E] active:text-[#051209]'
                                    : 'bg-emerald-50/70 border-emerald-200 text-[#16834A] hover:border-emerald-400 active:bg-emerald-600 active:text-white'
                                }`}
                              >
                                1g
                              </button>
                              {EXTRA_DANA_PRESETS.map((danaAmt) => (
                                <button
                                  key={`m-dana-${danaAmt}`}
                                  type="button"
                                  onClick={() => handleQuickAddPackToItem(item.id, danaAmt, 'dana')}
                                  className={`min-h-[34px] px-1 py-1 rounded-lg border text-[11px] leading-none whitespace-nowrap transition-transform cursor-pointer active:scale-95 text-center tabular-nums font-bold ${
                                    darkMode
                                      ? 'bg-amber-500/10 border-amber-500/35 text-amber-300 hover:border-amber-400 active:bg-amber-400 active:text-slate-950'
                                      : 'bg-amber-50 border-amber-200 text-amber-700 hover:border-amber-400 active:bg-amber-500 active:text-white'
                                  }`}
                                >
                                  {danaAmt} دانہ
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => openQuickQtyEditor(item)}
                            className="flex-1 min-w-0 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1C2C20] hover:bg-[#253D2C] text-[#22C55E] border border-[#2B4031] font-bold text-xs cursor-pointer transition-all"
                          >
                            <Plus size={14} className="shrink-0" />
                            <span className="truncate">Custom / Note</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDemandItem(item)}
                            className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl border font-bold text-xs cursor-pointer transition-all shrink-0 ${
                              darkMode
                                ? 'border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400'
                                : 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600'
                            }`}
                            title={`Delete ${item.name}`}
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 size={14} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tablet & Desktop Full Table (640px+) */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className={`border-b text-[11px] font-black uppercase tracking-wider ${
                        darkMode ? 'bg-[#0D1510] border-[#1F3125] text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}>
                        <th className="py-3.5 px-3 sm:px-4 w-12">SR.</th>
                        <th className="py-3.5 px-3 sm:px-4 min-w-[165px]">VEGETABLE</th>
                        <th className="py-3.5 px-3 sm:px-4 w-24 sm:w-28">PHOTO</th>
                        <th className="py-3.5 px-3 sm:px-4 min-w-[230px]">
                          SEPARATE PACKING (علیحدہ پیکنگ)
                        </th>
                        <th className="py-3.5 px-3 sm:px-4 text-right whitespace-nowrap">
                          FINAL TOTAL (کل وزن)
                        </th>
                        <th className="py-3.5 px-3 sm:px-4 text-right whitespace-nowrap">
                          ACTION
                        </th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${darkMode ? 'divide-[#1B2B20]' : 'divide-slate-100'}`}>
                      {visibleItems.map((item, idx) => (
                        <tr
                          key={item.id}
                          className={`transition-colors ${
                            darkMode ? 'hover:bg-[#16231B]' : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="py-3.5 px-3 sm:px-4 text-xs font-bold text-slate-400 tabular-nums align-middle">
                            {idx + 1}
                          </td>

                          <td className="py-3.5 px-3 sm:px-4 align-middle">
                            <div className="flex flex-wrap items-baseline gap-1.5">
                              <span className="text-sm font-black">{item.name}</span>
                              {item.urduName && (
                                <span className="text-xs font-bold text-[#22C55E]">
                                  {item.urduName}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-semibold text-emerald-500/80">
                              {item.category}
                            </div>
                            {item.note && (
                              <div className="text-[11px] italic text-slate-400 mt-0.5">
                                {item.note}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-3 sm:px-4 align-middle">
                            <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 shrink-0 shadow-md ${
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
                          </td>

                          <td className="py-3.5 px-3 sm:px-4 align-middle space-y-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(item.packs || []).map((packVal, pIdx) => (
                                <span
                                  key={`${item.id}-pack-${pIdx}`}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold tabular-nums ${
                                    darkMode
                                      ? 'bg-[#0C1410] border-[#263C2E] text-slate-200'
                                      : 'bg-slate-100 border-slate-200 text-slate-800'
                                  }`}
                                >
                                  <span>
                                    {formatDemandPackLabel(packVal, getPackUnitAt(item.packs || [], item.unitType, item.packUnits, pIdx))}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSinglePack(item.id, pIdx)}
                                    className="text-slate-400 hover:text-rose-400 cursor-pointer ml-0.5"
                                    title="Remove pack"
                                    aria-label="Remove pack"
                                  >
                                    <X size={11} />
                                  </button>
                                </span>
                              ))}
                            </div>
                            <div className="space-y-1 max-w-[330px]">
                              <div
                                className={`grid gap-1 ${
                                  (item.unitType || 'kg') === 'kg'
                                    ? 'grid-cols-6'
                                    : (item.unitType || 'kg') === 'dana'
                                      ? 'grid-cols-4'
                                      : 'grid-cols-5'
                                }`}
                              >
                                {((item.unitType || 'kg') === 'kg'
                                  ? getQuickPackOptions('kg').filter((a) => a >= 0.25)
                                  : getQuickPackOptions(item.unitType || 'kg')
                                ).map((amt) => (
                                  <button
                                    key={amt}
                                    type="button"
                                    onClick={() => handleQuickAddPackToItem(item.id, amt)}
                                    className={`min-h-[26px] px-1 py-0.5 rounded-md border text-[10px] leading-none whitespace-nowrap transition-all cursor-pointer active:scale-95 text-center tabular-nums ${
                                      darkMode
                                        ? 'bg-[#16271C] border-[#24402E] text-[#22C55E] hover:bg-[#22C55E] hover:text-[#051209] font-bold'
                                        : 'bg-emerald-50/70 border-emerald-200 text-[#16834A] hover:bg-emerald-500 hover:text-white font-bold'
                                    }`}
                                    title={`Add ${formatQuickPackCompactLabel(amt, item.unitType || 'kg')} pack`}
                                  >
                                    {formatQuickPackCompactLabel(amt, item.unitType || 'kg')}
                                  </button>
                                ))}
                              </div>
                              {(item.unitType || 'kg') === 'kg' && (
                                <div className="grid grid-cols-4 gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleQuickAddPackToItem(item.id, 0.001, 'kg')}
                                    className={`min-h-[26px] px-1 py-0.5 rounded-md border text-[10px] leading-none whitespace-nowrap transition-all cursor-pointer active:scale-95 text-center tabular-nums font-bold ${
                                      darkMode
                                        ? 'bg-[#16271C] border-[#24402E] text-[#22C55E] hover:bg-[#22C55E] hover:text-[#051209]'
                                        : 'bg-emerald-50/70 border-emerald-200 text-[#16834A] hover:bg-emerald-500 hover:text-white'
                                    }`}
                                    title="Add 1g pack"
                                  >
                                    1g
                                  </button>
                                  {EXTRA_DANA_PRESETS.map((danaAmt) => (
                                    <button
                                      key={`d-dana-${danaAmt}`}
                                      type="button"
                                      onClick={() => handleQuickAddPackToItem(item.id, danaAmt, 'dana')}
                                      className={`min-h-[26px] px-1 py-0.5 rounded-md border text-[10px] leading-none whitespace-nowrap transition-all cursor-pointer active:scale-95 text-center tabular-nums font-bold ${
                                        darkMode
                                          ? 'bg-amber-500/10 border-amber-500/35 text-amber-300 hover:bg-amber-400 hover:text-slate-950'
                                          : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-500 hover:text-white'
                                      }`}
                                      title={`Add ${danaAmt} دانہ`}
                                    >
                                      {danaAmt} دانہ
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 sm:px-4 text-right align-middle whitespace-nowrap">
                            <span className="text-base sm:text-lg font-black tabular-nums text-[#22C55E]">
                              {formatDemandItemTotalLabel(item)}
                            </span>
                          </td>

                          <td className="py-3.5 px-3 sm:px-4 text-right align-middle whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openQuickQtyEditor(item)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-xs cursor-pointer transition-all whitespace-nowrap"
                              >
                                <Plus size={12} />
                                <span>Add Qty</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDemandItem(item)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold text-xs cursor-pointer transition-all whitespace-nowrap ${
                                  darkMode
                                    ? 'border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400'
                                    : 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600'
                                }`}
                                title={`Delete ${item.name}`}
                                aria-label={`Delete ${item.name}`}
                              >
                                <Trash2 size={12} />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* Daily Demand Order Selector Modal */}
      <DemandSelectorModal
        isOpen={isSelectorOpen}
        onClose={() => setIsSelectorOpen(false)}
        existingItems={activeDemandItems}
        onApplySelection={(selected) => {
          setDemandListItems(selected);
          showToast(`Generated Mandi Order Sheet (${selected.length} items)!`, 'success');
        }}
      />

      {/* Save Demand Record Snapshot Modal */}
      {isSaveModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setIsSaveModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmSaveSnapshot}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-2xl border p-5 pb-safe space-y-4 shadow-2xl ${
              darkMode ? 'bg-[#121D16] border-[#23392B] text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400/15 text-amber-400 flex items-center justify-center shrink-0">
                  <BookmarkPlus size={19} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-base font-black">Save Demand List to History</h4>
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    Today already has {todayStats.total} saved{' '}
                    {todayStats.total === 1 ? 'record' : 'records'}.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSaveModalOpen(false)}
                className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300 block">
                List Title / Name (نام لکھیں)
              </label>
              <input
                type="text"
                value={saveTitleInput}
                onChange={(e) => setSaveTitleInput(e.target.value)}
                placeholder="e.g. Morning Mandi #1, Afternoon Extra #2"
                className={`w-full px-3 py-2.5 rounded-xl border text-sm font-bold focus:outline-none focus:border-[#22C55E] ${
                  darkMode ? 'bg-[#0A110D] border-[#23392B] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <div className="flex flex-wrap gap-1.5">
                {['Morning Mandi', 'Afternoon Extra', 'Evening Demand', 'Hotel Special'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      setSaveTitleInput(`${preset} #${todayStats.total + 1}`)
                    }
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                      darkMode
                        ? 'bg-[#16271C] border-[#24402E] text-[#22C55E] hover:bg-[#22C55E] hover:text-[#051209]'
                        : 'bg-emerald-50 border-emerald-200 text-[#16834A] hover:bg-emerald-500 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className={`p-3 rounded-xl border text-xs tabular-nums flex items-center justify-between ${
              darkMode ? 'bg-[#0A110D] border-[#203327]' : 'bg-slate-50 border-slate-200'
            }`}>
              <span className="text-slate-400">Snapshot Contents:</span>
              <span className="font-black text-[#22C55E]">
                {metrics.totalVegetables} items · {metrics.totalPacks} packs · {metrics.totalKg} kg
                {metrics.totalPcs > 0 ? ` + ${metrics.totalPcs} pcs` : ''}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsSaveModalOpen(false)}
                className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  darkMode ? 'border-[#253B2E] text-slate-300' : 'border-slate-300 text-slate-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingSnapshot}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-60 text-slate-950 font-black text-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                {isSavingSnapshot ? <Loader2 size={14} className="animate-spin" /> : <BookmarkPlus size={14} />}
                <span>Save Record</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick + Add Qty / Edit Packs Modal */}
      {editingQtyItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setEditingQtyItem(null)}
        >
          <form
            onSubmit={handleSaveQuickQtyEditor}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-2xl border p-5 pb-safe space-y-4 shadow-2xl ${
              darkMode ? 'bg-[#121D16] border-[#23392B] text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <h4 className="text-base font-black break-words">
                  Update Packs — {editingQtyItem.name} {editingQtyItem.urduName || ''}
                </h4>
                <p className="text-xs text-slate-400">
                  Separate packs with commas (e.g. 250g, 500g, 1, 2)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingQtyItem(null)}
                className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-300">
                  Separate Packing ({editUnitType})
                </label>
                <select
                  value={editUnitType}
                  onChange={(e) => setEditUnitType(e.target.value as DemandUnitType)}
                  className={`px-2 py-1 rounded-lg border text-xs font-bold ${
                    darkMode ? 'bg-[#0A110D] border-[#23392B] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="kg">kg</option>
                  <option value="pcs">pcs</option>
                  <option value="dana">دانہ (dana)</option>
                  <option value="bundle">bundle</option>
                  <option value="dozen">dozen</option>
                </select>
              </div>
              <input
                type="text"
                value={editPacksText}
                onChange={(e) => setEditPacksText(e.target.value)}
                placeholder={
                  editUnitType === 'kg'
                    ? '1g, 250g, 500g, 1, 50دانہ'
                    : editUnitType === 'dana'
                      ? '50, 60, 80'
                      : '5, 2, 10'
                }
                className={`w-full px-3 py-2.5 rounded-xl border text-base sm:text-sm font-mono font-bold focus:outline-none focus:border-[#22C55E] ${
                  darkMode ? 'bg-[#0A110D] border-[#23392B] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <div className="space-y-1.5">
                <div
                  className={`grid gap-1 sm:gap-1.5 ${
                    editUnitType === 'kg'
                      ? 'grid-cols-6'
                      : editUnitType === 'dana'
                        ? 'grid-cols-4'
                        : 'grid-cols-5'
                  }`}
                >
                  {(editUnitType === 'kg'
                    ? getQuickPackOptions('kg').filter((a) => a >= 0.25)
                    : getQuickPackOptions(editUnitType)
                  ).map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleQuickAddChipInEditor(amt)}
                      className={`min-h-[34px] px-1 py-1 rounded-lg border text-[11px] font-bold cursor-pointer tabular-nums transition-all active:scale-95 text-center ${
                        darkMode
                          ? 'bg-[#16271C] border-[#24402E] text-[#22C55E] hover:bg-[#22C55E] hover:text-[#051209]'
                          : 'bg-emerald-50 border-emerald-200 text-[#16834A] hover:bg-emerald-500 hover:text-white'
                      }`}
                    >
                      {formatQuickPackCompactLabel(amt, editUnitType)}
                    </button>
                  ))}
                </div>
                {editUnitType === 'kg' && (
                  <div className="grid grid-cols-4 gap-1 sm:gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickAddChipInEditor(0.001, 'kg')}
                      className={`min-h-[34px] px-1 py-1 rounded-lg border text-[11px] font-bold cursor-pointer tabular-nums transition-all active:scale-95 text-center ${
                        darkMode
                          ? 'bg-[#16271C] border-[#24402E] text-[#22C55E] hover:bg-[#22C55E] hover:text-[#051209]'
                          : 'bg-emerald-50 border-emerald-200 text-[#16834A] hover:bg-emerald-500 hover:text-white'
                      }`}
                    >
                      1g
                    </button>
                    {EXTRA_DANA_PRESETS.map((danaAmt) => (
                      <button
                        key={`e-dana-${danaAmt}`}
                        type="button"
                        onClick={() => handleQuickAddChipInEditor(danaAmt, 'dana')}
                        className={`min-h-[34px] px-1 py-1 rounded-lg border text-[11px] font-bold cursor-pointer tabular-nums transition-all active:scale-95 text-center ${
                          darkMode
                            ? 'bg-amber-500/10 border-amber-500/35 text-amber-300 hover:bg-amber-400 hover:text-slate-950'
                            : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-500 hover:text-white'
                        }`}
                      >
                        {danaAmt} دانہ
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">
                Quality / Mandi Note
              </label>
              <input
                type="text"
                value={editNoteText}
                onChange={(e) => setEditNoteText(e.target.value)}
                placeholder="e.g. Achi quality, Fresh stock, Medium size"
                className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#22C55E] ${
                  darkMode ? 'bg-[#0A110D] border-[#23392B] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleRemoveInsideEditor}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold text-xs cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Remove Item</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingQtyItem(null)}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    darkMode ? 'border-[#253B2E] text-slate-300' : 'border-slate-300 text-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-black text-xs cursor-pointer"
                >
                  Save Packs
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Reset Demand List Confirmation Modal (Auto-records Reset in History) */}
      {isResetConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setIsResetConfirmOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-2xl border p-5 pb-safe space-y-4 shadow-2xl ${
              darkMode ? 'bg-[#121D16] border-[#23392B] text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <RotateCcw size={18} />
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-black">Reset Daily Demand List?</h4>
                <p className={`text-xs mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  Current list has <strong>{activeDemandItems.length}</strong> items. Resetting will record this snapshot in Today&apos;s History so you always know how many times it was built &amp; reset.
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={isSavingSnapshot}
                onClick={handleSaveAndResetList}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-60 text-slate-950 font-black text-xs cursor-pointer transition-all inline-flex items-center justify-center gap-1.5"
              >
                {isSavingSnapshot ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
                <span>Record Reset &amp; Start Fresh List</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsResetConfirmOpen(false)}
                  className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    darkMode ? 'border-[#253B2E] text-slate-300 hover:bg-[#18281F]' : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmResetWithoutSaving}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer transition-all"
                >
                  Clear Without Recording
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Single Saved Demand Record */}
      {confirmDeleteRecord && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setConfirmDeleteRecord(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-2xl border p-5 pb-safe space-y-4 shadow-2xl ${
              darkMode ? 'bg-[#121D16] border-[#23392B] text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 size={18} />
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-black">Delete Saved Demand Record?</h4>
                <p className={`text-xs mt-1 leading-relaxed break-words ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  Permanently delete <strong>&ldquo;{confirmDeleteRecord.title}&rdquo;</strong> ({confirmDeleteRecord.totalItems} items) from {getRecordDateKey(confirmDeleteRecord)}?
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteRecord(null)}
                className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  darkMode ? 'border-[#253B2E] text-slate-300' : 'border-slate-300 text-slate-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingHistory}
                onClick={handleConfirmDeleteSingleRecord}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white font-black text-xs cursor-pointer"
              >
                {isDeletingHistory ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete All Saved Records for a Date */}
      {confirmDeleteDateKey && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setConfirmDeleteDateKey(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-2xl border p-5 pb-safe space-y-4 shadow-2xl ${
              darkMode ? 'bg-[#121D16] border-[#23392B] text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 size={18} />
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-black">Delete Full Day&apos;s Demand Records?</h4>
                <p className={`text-xs mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  All saved download &amp; reset records for <strong>{confirmDeleteDateKey}</strong> will be permanently deleted from Firestore history.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteDateKey(null)}
                className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  darkMode ? 'border-[#253B2E] text-slate-300' : 'border-slate-300 text-slate-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingHistory}
                onClick={handleConfirmDeleteDateGroup}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white font-black text-xs cursor-pointer"
              >
                {isDeletingHistory ? 'Deleting...' : 'Delete All for Day'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset / Delete All History */}
      {isConfirmClearAllOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setIsConfirmClearAllOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-2xl border p-5 pb-safe space-y-4 shadow-2xl ${
              darkMode ? 'bg-[#121D16] border-[#23392B] text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 size={18} />
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-black">Delete All Demand History?</h4>
                <p className={`text-xs mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  All <strong>{savedDemandLists.length}</strong> saved download &amp; reset records across all dates will be permanently deleted.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsConfirmClearAllOpen(false)}
                className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  darkMode ? 'border-[#253B2E] text-slate-300' : 'border-slate-300 text-slate-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingHistory}
                onClick={handleConfirmClearAllHistory}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white font-black text-xs cursor-pointer"
              >
                {isDeletingHistory ? 'Deleting...' : 'Yes, Delete All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
