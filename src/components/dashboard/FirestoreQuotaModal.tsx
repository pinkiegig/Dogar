import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Database,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
  ArrowDownUp,
  Trash2,
  Zap,
  Clock
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { FIRESTORE_QUOTA_UPGRADE_URL, FIRESTORE_USAGE_CONSOLE_URL } from '../../lib/firebase';
import {
  FIRESTORE_FREE_TIER_LIMITS,
  FirestoreDailyUsage,
  estimateUtf8Bytes,
  fetchFirestoreUsageMetrics,
  formatBytesCompact,
  getFirestoreDailyUsage,
  getTimeUntilQuotaReset,
  resetTodayUsageCounter,
  subscribeFirestoreUsage
} from '../../utils/firestoreQuotaTracker';

interface FirestoreQuotaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FirestoreQuotaModal: React.FC<FirestoreQuotaModalProps> = ({ isOpen, onClose }) => {
  const {
    products,
    orders,
    customers,
    suppliers,
    purchases,
    expenses,
    inventoryMovements,
    registeredUsers,
    savedDemandLists,
    staffDevices,
    settings,
    isFirestoreConnected,
    isQuotaPaused,
    retryFirestoreSync,
    optimizeFirestoreStorage,
    darkMode,
    showToast
  } = useStore();

  const [usage, setUsage] = useState<FirestoreDailyUsage>(() => getFirestoreDailyUsage());
  const [resetCountdown, setResetCountdown] = useState(() => getTimeUntilQuotaReset());
  const [isRetryingSync, setIsRetryingSync] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setUsage(getFirestoreDailyUsage());
    setResetCountdown(getTimeUntilQuotaReset());

    fetchFirestoreUsageMetrics()
      .then((serverMetrics) => {
        setUsage(serverMetrics);
      })
      .catch(() => {});

    const unsub = subscribeFirestoreUsage((next) => {
      const wasExplicitReset =
        next.reads === 0 &&
        next.writes === 0 &&
        next.deletes === 0 &&
        next.cacheHits === 0 &&
        next.quotaExceededAt === null;

      if (wasExplicitReset) {
        setUsage(next);
        return;
      }

      setUsage((prev) => ({
        ...prev,
        dayKey: next.dayKey,
        reads: Math.max(prev.reads, next.reads),
        writes: Math.max(prev.writes, next.writes),
        deletes: Math.max(prev.deletes, next.deletes),
        cacheHits: Math.max(prev.cacheHits, next.cacheHits),
        quotaExceededAt: prev.quotaExceededAt || next.quotaExceededAt,
        lastUpdatedAt: next.lastUpdatedAt,
        byCollection: next.byCollection
      }));
    });
    const timer = window.setInterval(() => {
      setResetCountdown(getTimeUntilQuotaReset());
    }, 60_000);

    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [isOpen]);

  const collectionStats = useMemo(() => {
    const defs = [
      { key: 'products', label: 'Catalog Bundle (1 Cloud Doc · Local Sync)', count: products.length, data: products },
      { key: 'orders', label: 'Orders & Bills (Latest 100 Cloud)', count: orders.length, data: orders },
      { key: 'customers', label: 'Customers & Khata (Max 150 Cloud)', count: customers.length, data: customers },
      { key: 'demand_lists', label: 'Mandi Demand Lists (Lazy Load)', count: savedDemandLists.length, data: savedDemandLists },
      { key: 'purchases', label: 'Mandi Purchases (Local-Only · 0 Reads)', count: purchases.length, data: purchases },
      { key: 'expenses', label: 'Expenses (Latest 60 Cloud)', count: expenses.length, data: expenses },
      { key: 'inventory', label: 'Inventory Logs (Local-Only · 0 Reads)', count: inventoryMovements.length, data: inventoryMovements },
      { key: 'suppliers', label: 'Suppliers (Local-Only · 0 Reads)', count: suppliers.length, data: suppliers },
      { key: 'users', label: 'Users & Staff (On Auth/Admin)', count: registeredUsers.length, data: registeredUsers },
      { key: 'authorized_devices', label: 'Staff Devices', count: staffDevices.length, data: staffDevices },
      { key: 'settings', label: 'Store Settings & Catalog Bundle', count: 1, data: settings }
    ];

    return defs.map((item) => {
      const bytes = estimateUtf8Bytes(item.data);
      const ops = usage.byCollection[item.key] || { reads: 0, writes: 0, deletes: 0 };
      return {
        ...item,
        bytes,
        reads: ops.reads,
        writes: ops.writes,
        deletes: ops.deletes
      };
    });
  }, [
    products,
    orders,
    customers,
    savedDemandLists,
    purchases,
    expenses,
    inventoryMovements,
    suppliers,
    registeredUsers,
    staffDevices,
    settings,
    usage.byCollection
  ]);

  const totalStorageBytes = useMemo(
    () => collectionStats.reduce((sum, c) => sum + c.bytes, 0),
    [collectionStats]
  );

  if (!isOpen) return null;

  const isExhausted = isQuotaPaused || Boolean(usage.quotaExceededAt);

  const readPct = Math.min(100, Math.round((usage.reads / FIRESTORE_FREE_TIER_LIMITS.readsPerDay) * 100));
  const writePct = Math.min(100, Math.round((usage.writes / FIRESTORE_FREE_TIER_LIMITS.writesPerDay) * 100));
  const deletePct = Math.min(100, Math.round((usage.deletes / FIRESTORE_FREE_TIER_LIMITS.deletesPerDay) * 100));
  const storagePct = Math.min(
    100,
    Math.max(
      totalStorageBytes > 0 ? 0.1 : 0,
      Number(((totalStorageBytes / FIRESTORE_FREE_TIER_LIMITS.storageBytesLimit) * 100).toFixed(2))
    )
  );

  const readsRemaining = isExhausted ? 0 : Math.max(0, FIRESTORE_FREE_TIER_LIMITS.readsPerDay - usage.reads);
  const writesRemaining = isExhausted ? 0 : Math.max(0, FIRESTORE_FREE_TIER_LIMITS.writesPerDay - usage.writes);
  const deletesRemaining = isExhausted ? 0 : Math.max(0, FIRESTORE_FREE_TIER_LIMITS.deletesPerDay - usage.deletes);

  const getBarColor = (pct: number) => {
    if (isExhausted || pct >= 90) return 'bg-rose-500';
    if (pct >= 65) return 'bg-amber-500';
    return 'bg-[#22C55E]';
  };

  const handleResetLocal = () => {
    resetTodayUsageCounter();
    setUsage(getFirestoreDailyUsage());
    showToast('Today’s local device quota counter reset to 0.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-3xl min-w-0 overflow-x-hidden max-h-[93vh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden flex flex-col ${
          darkMode ? 'bg-[#101A14] border-[#1F3325] text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Header */}
        <div
          className={`p-4 sm:p-5 border-b flex items-center justify-between gap-3 shrink-0 ${
            darkMode ? 'border-[#1F3325] bg-[#142219]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isExhausted
                  ? 'bg-rose-500/15 text-rose-400'
                  : isFirestoreConnected
                    ? 'bg-emerald-500/15 text-[#22C55E]'
                    : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              <Database size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black tracking-tight truncate">
                Firebase &amp; Firestore Quota Monitor
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Daily Spark Free Tier Credits · Quota Day: {usage.dayKey} (PT) · Resets in {resetCountdown.label}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer shrink-0 ${
              darkMode
                ? 'border-white/10 text-slate-400 hover:text-white'
                : 'border-slate-200 text-slate-500 hover:text-slate-800'
            }`}
            aria-label="Close quota monitor"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 p-4 sm:p-5 space-y-4">
          {/* Status Banner */}
          <div
            className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isExhausted
                ? darkMode
                  ? 'bg-rose-950/35 border-rose-500/40 text-rose-100'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
                : isFirestoreConnected
                  ? darkMode
                    ? 'bg-emerald-950/30 border-emerald-500/35 text-emerald-100'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : darkMode
                    ? 'bg-amber-950/30 border-amber-500/35 text-amber-100'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {isExhausted ? (
                <AlertTriangle size={18} className="text-rose-400 shrink-0 mt-0.5" />
              ) : isFirestoreConnected ? (
                <CheckCircle2 size={18} className="text-[#22C55E] shrink-0 mt-0.5" />
              ) : (
                <Clock size={18} className="text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="text-xs min-w-0">
                <div className="font-black">
                  {isExhausted
                    ? 'Daily Free Quota Reached — Cloud Sync Paused'
                    : isFirestoreConnected
                      ? 'Firestore Cloud Sync Healthy (Free Tier Active)'
                      : 'Running on Local Cache (Waiting for Cloud Connection)'}
                </div>
                <p className={`text-[11px] mt-0.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {isExhausted
                    ? `Project quota limit hit today. All data stays safe in local cache & resets in ${resetCountdown.label}.`
                    : `Local cache hits today: ${usage.cacheHits.toLocaleString()} (0 Firestore reads spent). Next reset in ${resetCountdown.label}.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isExhausted && (
                <button
                  type="button"
                  disabled={isRetryingSync}
                  onClick={async () => {
                    setIsRetryingSync(true);
                    await retryFirestoreSync();
                    fetchFirestoreUsageMetrics().then((m) => setUsage(m)).catch(() => {});
                    setIsRetryingSync(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <RefreshCw size={13} className={isRetryingSync ? 'animate-spin shrink-0' : 'shrink-0'} />
                  <span>{isRetryingSync ? 'Checking...' : 'Retry Sync'}</span>
                </button>
              )}

              <a
                href={FIRESTORE_USAGE_CONSOLE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <span>Firebase Usage</span>
                <ExternalLink size={13} />
              </a>
            </div>
          </div>

          {/* 4 Main Daily Quota Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Card 1: Reads */}
            <div
              className={`rounded-2xl border p-4 space-y-2.5 min-w-0 ${
                darkMode ? 'bg-[#142219] border-[#213629]' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <ArrowDownUp size={15} className="text-[#22C55E]" />
                  <span>Daily Document Reads</span>
                </div>
                <span className="text-xs font-black tabular-nums">
                  {isExhausted ? '100%' : `${readPct}%`}
                </span>
              </div>

              <div className="w-full h-2.5 rounded-lg bg-slate-700/25 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${getBarColor(readPct)}`}
                  style={{ width: `${isExhausted ? 100 : Math.max(usage.reads > 0 ? 2 : 0, readPct)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className={darkMode ? 'text-slate-300' : 'text-slate-700'}>
                  Used: <strong className="font-black">{usage.reads.toLocaleString()}</strong> / 50,000
                </span>
                <span className="font-bold text-[#22C55E]">
                  Left: {readsRemaining.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Card 2: Writes */}
            <div
              className={`rounded-2xl border p-4 space-y-2.5 min-w-0 ${
                darkMode ? 'bg-[#142219] border-[#213629]' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Zap size={15} className="text-sky-400" />
                  <span>Daily Document Writes</span>
                </div>
                <span className="text-xs font-black tabular-nums">
                  {isExhausted ? '100%' : `${writePct}%`}
                </span>
              </div>

              <div className="w-full h-2.5 rounded-lg bg-slate-700/25 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${getBarColor(writePct)}`}
                  style={{ width: `${isExhausted ? 100 : Math.max(usage.writes > 0 ? 2 : 0, writePct)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className={darkMode ? 'text-slate-300' : 'text-slate-700'}>
                  Used: <strong className="font-black">{usage.writes.toLocaleString()}</strong> / 20,000
                </span>
                <span className="font-bold text-sky-400">
                  Left: {writesRemaining.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Card 3: Deletes */}
            <div
              className={`rounded-2xl border p-4 space-y-2.5 min-w-0 ${
                darkMode ? 'bg-[#142219] border-[#213629]' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Trash2 size={15} className="text-amber-400" />
                  <span>Daily Document Deletes</span>
                </div>
                <span className="text-xs font-black tabular-nums">{deletePct}%</span>
              </div>

              <div className="w-full h-2.5 rounded-lg bg-slate-700/25 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${getBarColor(deletePct)}`}
                  style={{ width: `${Math.max(usage.deletes > 0 ? 2 : 0, deletePct)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className={darkMode ? 'text-slate-300' : 'text-slate-700'}>
                  Used: <strong className="font-black">{usage.deletes.toLocaleString()}</strong> / 20,000
                </span>
                <span className="font-bold text-amber-400">
                  Left: {deletesRemaining.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Card 4: Active Database Storage Footprint */}
            <div
              className={`rounded-2xl border p-4 space-y-2.5 min-w-0 ${
                darkMode ? 'bg-[#142219] border-[#213629]' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <HardDrive size={15} className="text-violet-400" />
                  <span>Stored Database Size</span>
                </div>
                <span className="text-xs font-black tabular-nums">{storagePct}%</span>
              </div>

              <div className="w-full h-2.5 rounded-lg bg-slate-700/25 overflow-hidden">
                <div
                  className="h-full bg-violet-500 transition-all duration-300"
                  style={{ width: `${Math.max(totalStorageBytes > 0 ? 2 : 0, storagePct)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className={darkMode ? 'text-slate-300' : 'text-slate-700'}>
                  Size: <strong className="font-black">{formatBytesCompact(totalStorageBytes)}</strong> / 1,024 MB
                </span>
                <span className="font-bold text-violet-400">
                  Free: {formatBytesCompact(Math.max(0, FIRESTORE_FREE_TIER_LIMITS.storageBytesLimit - totalStorageBytes))}
                </span>
              </div>
            </div>
          </div>

          {/* Collection-wise Breakdown */}
          <div
            className={`rounded-2xl border overflow-hidden ${
              darkMode ? 'bg-[#131F17] border-[#203327]' : 'bg-white border-slate-200'
            }`}
          >
            <div
              className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
                darkMode ? 'border-white/10 bg-[#17261D]' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <h4 className="text-xs font-black uppercase tracking-wide">
                Collection-Wise Storage &amp; Today&apos;s Usage (This Device)
              </h4>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {collectionStats.reduce((s, c) => s + c.count, 0)} docs loaded
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr
                    className={`border-b text-[10px] uppercase font-bold ${
                      darkMode
                        ? 'border-white/10 text-slate-400 bg-[#101914]'
                        : 'border-slate-200 text-slate-500 bg-slate-50/70'
                    }`}
                  >
                    <th className="py-2.5 px-3">Collection</th>
                    <th className="py-2.5 px-2 text-right">Docs</th>
                    <th className="py-2.5 px-2 text-right">Data Size</th>
                    <th className="py-2.5 px-2 text-right">Reads</th>
                    <th className="py-2.5 px-2 text-right">Writes</th>
                    <th className="py-2.5 px-3 text-right">Deletes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/5 tabular-nums">
                  {collectionStats.map((col) => (
                    <tr key={col.key} className="hover:bg-white/5 transition-colors">
                      <td className="py-2 px-3 font-bold">
                        <div>{col.label}</div>
                        <div className="text-[10px] font-mono text-slate-400">{col.key}</div>
                      </td>
                      <td className="py-2 px-2 text-right font-semibold">{col.count}</td>
                      <td className="py-2 px-2 text-right font-semibold text-violet-400">
                        {formatBytesCompact(col.bytes)}
                      </td>
                      <td className="py-2 px-2 text-right font-bold text-[#22C55E]">
                        {col.reads.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 text-right font-bold text-sky-400">
                        {col.writes.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-amber-400">
                        {col.deletes.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Transparent Explanation Note */}
          <div
            className={`rounded-2xl border p-3.5 text-[11px] leading-relaxed space-y-1 ${
              darkMode
                ? 'bg-[#121D16] border-[#1E3125] text-slate-300'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <div className="font-bold text-[#22C55E]">Note (Quota Tracking Details):</div>
            <p>
              • Ye meter is device/browser par aaj (Pacific Time day) hone wale har Firestore server read, write aur delete ko live count karta hai. Local cache reads par <strong>0</strong> quota kharch hota hai.
            </p>
            <p>
              • Agar ek hi waqt par customers ya staff ke multiple phones app khole hue hain, to poore Firebase project ka combined live graph aur exact billing usage dekhne ke liye{' '}
              <a
                href={FIRESTORE_USAGE_CONSOLE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-bold text-[#22C55E]"
              >
                Firebase Console Usage
              </a>{' '}
              ya{' '}
              <a
                href={FIRESTORE_QUOTA_UPGRADE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-bold text-sky-400"
              >
                Plan &amp; Limits
              </a>{' '}
              open karein.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`p-4 pb-safe border-t flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            darkMode ? 'border-[#1F3325] bg-[#142017]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isOptimizing}
              onClick={async () => {
                setIsOptimizing(true);
                try {
                  await optimizeFirestoreStorage();
                  fetchFirestoreUsageMetrics().then((m) => setUsage(m)).catch(() => {});
                } finally {
                  setIsOptimizing(false);
                }
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Zap size={14} className={isOptimizing ? 'animate-pulse' : ''} />
              <span>{isOptimizing ? 'Optimizing...' : 'Optimize Cloud DB'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetLocal}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                darkMode
                  ? 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
              }`}
            >
              <RefreshCw size={14} />
              <span>Reset This Device Counter</span>
            </button>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <a
              href={FIRESTORE_USAGE_CONSOLE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
            >
              <span>Open Firebase Console</span>
              <ExternalLink size={14} />
            </a>
            <button
              type="button"
              onClick={onClose}
              className={`min-h-[40px] px-4 rounded-xl border font-bold text-xs cursor-pointer ${
                darkMode
                  ? 'border-white/15 bg-white/5 hover:bg-white/10 text-white'
                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
              }`}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
