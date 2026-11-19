import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  CheckCircle2,
  Database,
  ExternalLink,
  HardDrive,
  RefreshCw,
  Trash2,
  Zap
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { FIRESTORE_USAGE_CONSOLE_URL } from '../../lib/firebase';
import {
  FIRESTORE_FREE_TIER_LIMITS,
  FirestoreUsageMetrics,
  estimateUtf8Bytes,
  fetchFirestoreUsageMetrics,
  formatBytesCompact,
  getFirestoreDailyUsage,
  getTimeUntilQuotaReset,
  subscribeFirestoreUsage
} from '../../utils/firestoreQuotaTracker';

interface DatabaseStatusProps {
  onOpenDetails: () => void;
}

export const DatabaseStatus: React.FC<DatabaseStatusProps> = ({ onOpenDetails }) => {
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
    darkMode
  } = useStore();

  const [metrics, setMetrics] = useState<FirestoreUsageMetrics>(() => {
    const local = getFirestoreDailyUsage();
    return {
      ...local,
      activeDevicesCount: 1,
      fetchedAt: new Date().toISOString(),
      source: 'local',
      serverReachable: false
    };
  });
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRetryingCloud, setIsRetryingCloud] = useState(false);
  const [isOptimizingCloud, setIsOptimizingCloud] = useState(false);
  const [fetchWarning, setFetchWarning] = useState<string | null>(null);
  const [resetCountdown, setResetCountdown] = useState(() => getTimeUntilQuotaReset());

  const loadMetrics = useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);
    setFetchWarning(null);
    try {
      const next = await fetchFirestoreUsageMetrics();
      setMetrics(next);
      if (!next.serverReachable) {
        setFetchWarning('Telemetry server offline — displaying local device metrics.');
      }
    } catch {
      setFetchWarning('Unable to fetch remote usage metrics — displaying local device count.');
    } finally {
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics(false);

    const unsub = subscribeFirestoreUsage((localUsage) => {
      const wasExplicitReset =
        localUsage.reads === 0 &&
        localUsage.writes === 0 &&
        localUsage.deletes === 0 &&
        localUsage.cacheHits === 0 &&
        localUsage.quotaExceededAt === null;

      if (wasExplicitReset) {
        loadMetrics(false);
        return;
      }

      setMetrics((prev) => ({
        ...prev,
        dayKey: localUsage.dayKey,
        reads: Math.max(prev.reads, localUsage.reads),
        writes: Math.max(prev.writes, localUsage.writes),
        deletes: Math.max(prev.deletes, localUsage.deletes),
        cacheHits: Math.max(prev.cacheHits, localUsage.cacheHits),
        quotaExceededAt: prev.quotaExceededAt || localUsage.quotaExceededAt,
        lastUpdatedAt: localUsage.lastUpdatedAt
      }));
    });

    const timer = window.setInterval(() => {
      setResetCountdown(getTimeUntilQuotaReset());
    }, 60_000);

    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [loadMetrics]);

  const totalStorageBytes = useMemo(() => {
    return estimateUtf8Bytes([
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
      settings
    ]);
  }, [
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
    settings
  ]);

  const isExhausted = isQuotaPaused || Boolean(metrics.quotaExceededAt);

  const readRatio = (metrics.reads / FIRESTORE_FREE_TIER_LIMITS.readsPerDay) * 100;
  const writeRatio = (metrics.writes / FIRESTORE_FREE_TIER_LIMITS.writesPerDay) * 100;
  const deleteRatio = (metrics.deletes / FIRESTORE_FREE_TIER_LIMITS.deletesPerDay) * 100;

  const readPct = Math.min(100, Math.round(readRatio));
  const writePct = Math.min(100, Math.round(writeRatio));
  const deletePct = Math.min(100, Math.round(deleteRatio));
  const storagePct = Math.min(
    100,
    Number(((totalStorageBytes / FIRESTORE_FREE_TIER_LIMITS.storageBytesLimit) * 100).toFixed(2))
  );

  const overallDailyPct = isExhausted
    ? 100
    : Math.min(100, Number(Math.max(readRatio, writeRatio, deleteRatio).toFixed(1)));

  const peakMetricLabel = useMemo(() => {
    if (isExhausted) return 'Free tier daily limit reached';
    if (writeRatio >= readRatio && writeRatio >= deleteRatio && metrics.writes > 0) {
      return `Driven by writes (${metrics.writes.toLocaleString()} / 20,000)`;
    }
    if (deleteRatio > readRatio && deleteRatio > writeRatio && metrics.deletes > 0) {
      return `Driven by deletes (${metrics.deletes.toLocaleString()} / 20,000)`;
    }
    return `Driven by reads (${metrics.reads.toLocaleString()} / 50,000)`;
  }, [isExhausted, readRatio, writeRatio, deleteRatio, metrics.reads, metrics.writes, metrics.deletes]);

  const readsRemaining = isExhausted ? 0 : Math.max(0, FIRESTORE_FREE_TIER_LIMITS.readsPerDay - metrics.reads);
  const writesRemaining = isExhausted ? 0 : Math.max(0, FIRESTORE_FREE_TIER_LIMITS.writesPerDay - metrics.writes);
  const deletesRemaining = isExhausted ? 0 : Math.max(0, FIRESTORE_FREE_TIER_LIMITS.deletesPerDay - metrics.deletes);

  const getSemanticTone = (pct: number) => {
    if (isExhausted || pct >= 90) {
      return {
        bar: 'bg-rose-600 dark:bg-rose-500',
        text: 'text-rose-600 dark:text-rose-400',
        label: isExhausted ? 'Quota Reached' : 'Critical Usage'
      };
    }
    if (pct >= 65) {
      return {
        bar: 'bg-amber-600 dark:bg-amber-500',
        text: 'text-amber-600 dark:text-amber-400',
        label: 'High Usage'
      };
    }
    return {
      bar: 'bg-[#16A34A] dark:bg-[#22C55E]',
      text: 'text-[#16A34A] dark:text-[#22C55E]',
      label: isFirestoreConnected ? 'Healthy' : 'Local Cache'
    };
  };

  const overallTone = getSemanticTone(overallDailyPct);

  const lastSyncedLabel = useMemo(() => {
    try {
      return new Date(metrics.fetchedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return 'Just now';
    }
  }, [metrics.fetchedAt]);

  return (
    <section
      aria-label="Database Status"
      className={`max-w-full overflow-x-hidden rounded-2xl sm:rounded-3xl border overflow-hidden transition-all ${
        darkMode
          ? 'bg-[#121B15] border-[#223328] text-white'
          : 'bg-white border-slate-200 text-slate-900 shadow-xs'
      }`}
    >
      {/* Header Row */}
      <div
        className={`px-4 py-3.5 sm:px-6 sm:py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          darkMode ? 'border-white/10' : 'border-slate-200/80'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Database size={16} className={overallTone.text} />
            <h3 className="text-sm sm:text-base font-black tracking-tight">
              Database Status
            </h3>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className={`inline-flex items-center gap-1 text-xs font-bold ${overallTone.text}`}>
              {isExhausted ? (
                <AlertTriangle size={13} className="shrink-0" />
              ) : (
                <CheckCircle2 size={13} className="shrink-0" />
              )}
              <span>
                {isExhausted
                  ? 'Daily Quota Exhausted'
                  : isFirestoreConnected
                    ? 'Firestore Connected'
                    : 'Local Cache Active'}
              </span>
            </span>
          </div>

          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Spark Free Tier · Quota Day: {metrics.dayKey} (PT) · Resets in {resetCountdown.label}
            {metrics.activeDevicesCount > 1 ? ` · ${metrics.activeDevicesCount} devices active` : ''}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isExhausted && (
            <button
              type="button"
              disabled={isRetryingCloud}
              onClick={async () => {
                setIsRetryingCloud(true);
                await retryFirestoreSync();
                await loadMetrics(true);
                setIsRetryingCloud(false);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw size={13} className={isRetryingCloud ? 'animate-spin shrink-0' : 'shrink-0'} />
              <span>{isRetryingCloud ? 'Checking...' : 'Retry Cloud Sync'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isOptimizingCloud}
            onClick={async () => {
              setIsOptimizingCloud(true);
              try {
                await optimizeFirestoreStorage();
                await loadMetrics(true);
              } finally {
                setIsOptimizingCloud(false);
              }
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${
              darkMode
                ? 'border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300'
                : 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800'
            }`}
            title="Migrate Base64 photos to server uploads and delete legacy duplicate docs"
          >
            <Zap size={13} className={isOptimizingCloud ? 'animate-pulse shrink-0' : 'shrink-0'} />
            <span>{isOptimizingCloud ? 'Optimizing...' : 'Optimize Cloud DB'}</span>
          </button>

          <button
            type="button"
            onClick={() => loadMetrics(true)}
            disabled={isRefreshing}
            className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${
              darkMode
                ? 'border-[#25382B] bg-[#17231B] hover:bg-[#1E2E24] text-slate-200'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
            }`}
            title="Fetch latest Firestore usage metrics"
          >
            <RefreshCw size={13} className={isRefreshing ? 'animate-spin shrink-0' : 'shrink-0'} />
            <span>{isRefreshing ? 'Fetching...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenDetails}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
              darkMode
                ? 'border-[#22C55E]/40 bg-[#22C55E]/12 hover:bg-[#22C55E]/22 text-[#22C55E]'
                : 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#15803D]'
            }`}
          >
            <span>Detailed Breakdown</span>
          </button>
        </div>
      </div>

      {/* Loading Skeleton State */}
      {isInitialLoading ? (
        <div className="p-4 sm:p-6 space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between">
              <div className="h-4 w-48 rounded bg-slate-200 dark:bg-white/10" />
              <div className="h-4 w-20 rounded bg-slate-200 dark:bg-white/10" />
            </div>
            <div className="h-3 w-full rounded-lg bg-slate-200 dark:bg-white/10" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            {[0, 1, 2, 3].map((slot) => (
              <div key={slot} className="space-y-2">
                <div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-white/10" />
                <div className="h-5 w-32 rounded bg-slate-200 dark:bg-white/10" />
                <div className="h-2 w-full rounded bg-slate-200 dark:bg-white/10" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Optional Telemetry Fetch Fallback Notice */}
          {fetchWarning && (
            <div
              className={`px-4 sm:px-6 py-2.5 border-b flex items-center justify-between gap-2 text-[11px] ${
                darkMode
                  ? 'bg-amber-950/25 border-amber-500/25 text-amber-200'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <span>{fetchWarning}</span>
              <button
                type="button"
                onClick={() => loadMetrics(true)}
                className="underline font-bold cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* Primary Daily Free Quota Consumption Progress Bar */}
          <div
            className={`p-4 sm:px-6 sm:py-5 border-b space-y-2.5 ${
              darkMode ? 'border-white/10' : 'border-slate-200/80'
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black tracking-tight">
                  Daily Free Quota Consumed Today
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  {peakMetricLabel} · Updated {lastSyncedLabel}
                </div>
              </div>

              <div className="flex items-baseline gap-2 shrink-0 tabular-nums">
                <span className={`text-xl sm:text-2xl font-black tracking-tight ${overallTone.text}`}>
                  {overallDailyPct}%
                </span>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {overallTone.label}
                </span>
              </div>
            </div>

            <div
              role="progressbar"
              aria-label="Daily Firestore free quota consumed today"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(overallDailyPct)}
              className={`w-full h-3 rounded-lg overflow-hidden ${
                darkMode ? 'bg-[#1B2B21]' : 'bg-slate-100'
              }`}
            >
              <div
                className={`h-full rounded-lg transition-all duration-300 ${overallTone.bar}`}
                style={{
                  width: `${isExhausted ? 100 : Math.max(overallDailyPct > 0 ? 2 : 0, overallDailyPct)}%`
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                Local cache hits saved today:{' '}
                <strong className="text-slate-900 dark:text-white">{metrics.cacheHits.toLocaleString()}</strong>{' '}
                (0 reads billed)
              </span>
              <a
                href={FIRESTORE_USAGE_CONSOLE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#16A34A] dark:text-[#22C55E] hover:underline"
              >
                <span>Open Firebase Usage Console</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>

          {/* 4-Column Hairline-Divided Metric Breakdown */}
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 divide-y min-[420px]:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-white/10">
            {/* 1. Reads */}
            <div className="p-4 sm:p-5 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-500 dark:text-slate-400">
                  <ArrowDownUp size={13} className="text-[#22C55E] shrink-0" />
                  <span>Document Reads</span>
                </span>
                <span className="font-black tabular-nums">{isExhausted ? '100%' : `${readPct}%`}</span>
              </div>
              <div className="text-sm sm:text-base font-black tabular-nums">
                {metrics.reads.toLocaleString()}{' '}
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">/ 50,000</span>
              </div>
              <div className={`w-full h-1.5 rounded-md overflow-hidden ${darkMode ? 'bg-[#1B2B21]' : 'bg-slate-100'}`}>
                <div
                  className={`h-full transition-all duration-300 ${getSemanticTone(readPct).bar}`}
                  style={{ width: `${isExhausted ? 100 : Math.max(metrics.reads > 0 ? 2 : 0, readPct)}%` }}
                />
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                Remaining: <span className="text-[#16A34A] dark:text-[#22C55E]">{readsRemaining.toLocaleString()}</span>
              </div>
            </div>

            {/* 2. Writes */}
            <div className="p-4 sm:p-5 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-500 dark:text-slate-400">
                  <Zap size={13} className="text-sky-500 shrink-0" />
                  <span>Document Writes</span>
                </span>
                <span className="font-black tabular-nums">{isExhausted ? '100%' : `${writePct}%`}</span>
              </div>
              <div className="text-sm sm:text-base font-black tabular-nums">
                {metrics.writes.toLocaleString()}{' '}
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">/ 20,000</span>
              </div>
              <div className={`w-full h-1.5 rounded-md overflow-hidden ${darkMode ? 'bg-[#1B2B21]' : 'bg-slate-100'}`}>
                <div
                  className={`h-full transition-all duration-300 ${getSemanticTone(writePct).bar}`}
                  style={{ width: `${isExhausted ? 100 : Math.max(metrics.writes > 0 ? 2 : 0, writePct)}%` }}
                />
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                Remaining: <span className="text-sky-600 dark:text-sky-400">{writesRemaining.toLocaleString()}</span>
              </div>
            </div>

            {/* 3. Deletes */}
            <div className="p-4 sm:p-5 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-500 dark:text-slate-400">
                  <Trash2 size={13} className="text-amber-500 shrink-0" />
                  <span>Document Deletes</span>
                </span>
                <span className="font-black tabular-nums">{deletePct}%</span>
              </div>
              <div className="text-sm sm:text-base font-black tabular-nums">
                {metrics.deletes.toLocaleString()}{' '}
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">/ 20,000</span>
              </div>
              <div className={`w-full h-1.5 rounded-md overflow-hidden ${darkMode ? 'bg-[#1B2B21]' : 'bg-slate-100'}`}>
                <div
                  className={`h-full transition-all duration-300 ${getSemanticTone(deletePct).bar}`}
                  style={{ width: `${Math.max(metrics.deletes > 0 ? 2 : 0, deletePct)}%` }}
                />
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                Remaining: <span className="text-amber-600 dark:text-amber-400">{deletesRemaining.toLocaleString()}</span>
              </div>
            </div>

            {/* 4. Stored Database Size */}
            <div className="p-4 sm:p-5 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-500 dark:text-slate-400">
                  <HardDrive size={13} className="text-violet-500 shrink-0" />
                  <span>Stored Size</span>
                </span>
                <span className="font-black tabular-nums">{storagePct}%</span>
              </div>
              <div className="text-sm sm:text-base font-black tabular-nums">
                {formatBytesCompact(totalStorageBytes)}{' '}
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">/ 1,024 MB</span>
              </div>
              <div className={`w-full h-1.5 rounded-md overflow-hidden ${darkMode ? 'bg-[#1B2B21]' : 'bg-slate-100'}`}>
                <div
                  className="h-full bg-violet-500 transition-all duration-300"
                  style={{ width: `${Math.max(totalStorageBytes > 0 ? 2 : 0, storagePct)}%` }}
                />
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                Free:{' '}
                <span className="text-violet-600 dark:text-violet-400">
                  {formatBytesCompact(Math.max(0, FIRESTORE_FREE_TIER_LIMITS.storageBytesLimit - totalStorageBytes))}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
