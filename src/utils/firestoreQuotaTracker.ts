import type { DocumentSnapshot, QuerySnapshot } from 'firebase/firestore';

export const FIRESTORE_FREE_TIER_LIMITS = {
  readsPerDay: 50_000,
  writesPerDay: 20_000,
  deletesPerDay: 20_000,
  storageBytesLimit: 1024 * 1024 * 1024 // 1 GiB Spark free tier
} as const;

export interface FirestoreCollectionBreakdown {
  reads: number;
  writes: number;
  deletes: number;
}

export interface FirestoreDeviceSummary {
  deviceId: string;
  deviceLabel: string;
  reads: number;
  writes: number;
  deletes: number;
  cacheHits: number;
  lastUpdatedAt: string;
}

export interface FirestoreDailyUsage {
  dayKey: string;
  reads: number;
  writes: number;
  deletes: number;
  cacheHits: number;
  quotaExceededAt: string | null;
  lastUpdatedAt: string;
  byCollection: Record<string, FirestoreCollectionBreakdown>;
}

export interface FirestoreUsageMetrics extends FirestoreDailyUsage {
  activeDevicesCount: number;
  devices: FirestoreDeviceSummary[];
  fetchedAt: string;
  source: 'server' | 'local';
  serverReachable: boolean;
}

export function formatExactQuotaPct(used: number, limit: number): { pct: number; label: string } {
  if (!Number.isFinite(used) || used <= 0 || !Number.isFinite(limit) || limit <= 0) {
    return { pct: 0, label: '0%' };
  }
  const rawPct = Math.min(100, (used / limit) * 100);
  if (rawPct >= 100) return { pct: 100, label: '100%' };
  if (rawPct < 0.01) {
    const p4 = Number(rawPct.toFixed(4));
    return { pct: p4, label: `${rawPct.toFixed(3)}%` };
  }
  const p2 = Number(rawPct.toFixed(2));
  return { pct: p2, label: `${p2}%` };
}

const STORAGE_KEY = 'dogar_firestore_daily_usage_v1';

/**
 * Firebase Spark daily quotas reset at 00:00 Pacific Time (America/Los_Angeles).
 */
export function getFirestoreQuotaDayKey(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const y = parts.find(p => p.type === 'year')?.value || '2026';
    const m = parts.find(p => p.type === 'month')?.value || '01';
    const d = parts.find(p => p.type === 'day')?.value || '01';
    return `${y}-${m}-${d}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getTimeUntilQuotaReset(now: Date = new Date()): { hours: number; minutes: number; label: string } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit'
    }).formatToParts(now);
    const hour = Number(parts.find(p => p.type === 'hour')?.value || 0) % 24;
    const minute = Number(parts.find(p => p.type === 'minute')?.value || 0);
    const remainingMinutes = Math.max(1, 24 * 60 - (hour * 60 + minute));
    const hours = Math.floor(remainingMinutes / 60);
    const minutes = remainingMinutes % 60;
    return {
      hours,
      minutes,
      label: `${hours}h ${minutes}m (12:00 AM PT)`
    };
  } catch {
    return { hours: 12, minutes: 0, label: 'Midnight PT' };
  }
}

function createEmptyUsage(dayKey: string = getFirestoreQuotaDayKey()): FirestoreDailyUsage {
  return {
    dayKey,
    reads: 0,
    writes: 0,
    deletes: 0,
    cacheHits: 0,
    quotaExceededAt: null,
    lastUpdatedAt: new Date().toISOString(),
    byCollection: {}
  };
}

function loadInitialUsage(): FirestoreDailyUsage {
  const todayKey = getFirestoreQuotaDayKey();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createEmptyUsage(todayKey);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyUsage(todayKey);
    const parsed = JSON.parse(raw) as Partial<FirestoreDailyUsage>;
    if (parsed.dayKey !== todayKey) {
      return createEmptyUsage(todayKey);
    }
    return {
      dayKey: todayKey,
      reads: Number(parsed.reads) || 0,
      writes: Number(parsed.writes) || 0,
      deletes: Number(parsed.deletes) || 0,
      cacheHits: Number(parsed.cacheHits) || 0,
      quotaExceededAt: parsed.quotaExceededAt || null,
      lastUpdatedAt: parsed.lastUpdatedAt || new Date().toISOString(),
      byCollection: parsed.byCollection && typeof parsed.byCollection === 'object' ? parsed.byCollection : {}
    };
  } catch {
    return createEmptyUsage(todayKey);
  }
}

let usageState: FirestoreDailyUsage = loadInitialUsage();
const listeners = new Set<(usage: FirestoreUsageMetrics) => void>();
let persistTimer: number | null = null;
let notifyTimer: number | null = null;

function ensureTodayUsage() {
  const todayKey = getFirestoreQuotaDayKey();
  if (usageState.dayKey !== todayKey) {
    usageState = createEmptyUsage(todayKey);
    lastServerMetrics = null;
    lastReportedSnapshot = null;
  }
}

const DEVICE_ID_STORAGE_KEY = 'dogar_device_id';
let serverSyncTimer: number | null = null;
let lastServerMetrics: FirestoreUsageMetrics | null = null;
let lastReportedSnapshot: {
  dayKey: string;
  reads: number;
  writes: number;
  deletes: number;
  cacheHits: number;
  byCollection: Record<string, FirestoreCollectionBreakdown>;
} | null = null;

function cloneCollections(
  source: Record<string, FirestoreCollectionBreakdown>
): Record<string, FirestoreCollectionBreakdown> {
  const out: Record<string, FirestoreCollectionBreakdown> = {};
  for (const [k, v] of Object.entries(source || {})) {
    out[k] = {
      reads: Number(v?.reads) || 0,
      writes: Number(v?.writes) || 0,
      deletes: Number(v?.deletes) || 0
    };
  }
  return out;
}

/**
 * Returns the exact merged metrics (server multi-device base + any unreported local deltas),
 * guaranteeing reads/writes/deletes and byCollection always stay 100% consistent with the backend.
 */
export function getSynchronizedUsageMetrics(): FirestoreUsageMetrics {
  ensureTodayUsage();
  const base = lastServerMetrics;
  if (!base || base.dayKey !== usageState.dayKey) {
    return {
      ...usageState,
      byCollection: cloneCollections(usageState.byCollection),
      activeDevicesCount: 1,
      devices: [],
      fetchedAt: new Date().toISOString(),
      source: 'local',
      serverReachable: false
    };
  }

  const snap =
    lastReportedSnapshot && lastReportedSnapshot.dayKey === usageState.dayKey
      ? lastReportedSnapshot
      : { dayKey: usageState.dayKey, reads: 0, writes: 0, deletes: 0, cacheHits: 0, byCollection: {} };

  const deltaReads = Math.max(0, usageState.reads - snap.reads);
  const deltaWrites = Math.max(0, usageState.writes - snap.writes);
  const deltaDeletes = Math.max(0, usageState.deletes - snap.deletes);
  const deltaCacheHits = Math.max(0, usageState.cacheHits - snap.cacheHits);

  const mergedByCollection = cloneCollections(base.byCollection);
  for (const [col, stats] of Object.entries(usageState.byCollection)) {
    const reportedCol = snap.byCollection[col] || { reads: 0, writes: 0, deletes: 0 };
    const dR = Math.max(0, stats.reads - reportedCol.reads);
    const dW = Math.max(0, stats.writes - reportedCol.writes);
    const dD = Math.max(0, stats.deletes - reportedCol.deletes);
    if (dR > 0 || dW > 0 || dD > 0) {
      const existing = mergedByCollection[col] || { reads: 0, writes: 0, deletes: 0 };
      mergedByCollection[col] = {
        reads: existing.reads + dR,
        writes: existing.writes + dW,
        deletes: existing.deletes + dD
      };
    }
  }

  return {
    dayKey: usageState.dayKey,
    reads: Math.max(usageState.reads, base.reads + deltaReads),
    writes: Math.max(usageState.writes, base.writes + deltaWrites),
    deletes: Math.max(usageState.deletes, base.deletes + deltaDeletes),
    cacheHits: Math.max(usageState.cacheHits, base.cacheHits + deltaCacheHits),
    quotaExceededAt: base.quotaExceededAt || usageState.quotaExceededAt || null,
    lastUpdatedAt:
      usageState.lastUpdatedAt > base.lastUpdatedAt ? usageState.lastUpdatedAt : base.lastUpdatedAt,
    byCollection: mergedByCollection,
    activeDevicesCount: base.activeDevicesCount,
    devices: base.devices || [],
    fetchedAt: base.fetchedAt,
    source: base.source,
    serverReachable: base.serverReachable
  };
}

function notifyAllSubscribers() {
  const snapshot = getSynchronizedUsageMetrics();
  listeners.forEach(fn => {
    try {
      fn(snapshot);
    } catch {}
  });
}

function getQuotaDeviceId(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'web-ssr';
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim()) return existing.trim();
    const created = `dev-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return 'browser-session';
  }
}

function getQuotaDeviceLabel(): string {
  try {
    if (typeof navigator === 'undefined') return 'Browser';
    const ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) return 'Android Terminal';
    if (/iPhone|iPad/i.test(ua)) return 'iOS Terminal';
    if (/Windows/i.test(ua)) return 'Windows Terminal';
    if (/Mac/i.test(ua)) return 'Mac Terminal';
    return 'Web Terminal';
  } catch {
    return 'Web Terminal';
  }
}

const API_UNAVAILABLE_SESSION_KEY = 'dogar_api_backend_unavailable';

function isApiBackendKnownUnavailable(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(API_UNAVAILABLE_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markApiBackendUnavailable() {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(API_UNAVAILABLE_SESSION_KEY, '1');
    }
  } catch {}
}

export async function reportUsageToServer(keepalive = false): Promise<FirestoreUsageMetrics | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  if (isApiBackendKnownUnavailable()) return null;
  ensureTodayUsage();
  const sentSnapshot = {
    dayKey: usageState.dayKey,
    reads: usageState.reads,
    writes: usageState.writes,
    deletes: usageState.deletes,
    cacheHits: usageState.cacheHits,
    byCollection: cloneCollections(usageState.byCollection)
  };
  try {
    const res = await fetch('/api/firestore/usage/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive,
      body: JSON.stringify({
        dayKey: sentSnapshot.dayKey,
        deviceId: getQuotaDeviceId(),
        deviceLabel: getQuotaDeviceLabel(),
        reads: sentSnapshot.reads,
        writes: sentSnapshot.writes,
        deletes: sentSnapshot.deletes,
        cacheHits: sentSnapshot.cacheHits,
        quotaExceededAt: usageState.quotaExceededAt,
        byCollection: sentSnapshot.byCollection
      })
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      if (res.status === 404 || res.status === 405 || !contentType.includes('application/json')) {
        markApiBackendUnavailable();
      }
      return null;
    }
    const payload = await res.json();
    if (payload?.usage) {
      lastReportedSnapshot = sentSnapshot;
      const merged: FirestoreUsageMetrics = {
        dayKey: payload.usage.dayKey || usageState.dayKey,
        reads: Math.max(usageState.reads, Number(payload.usage.reads) || 0),
        writes: Math.max(usageState.writes, Number(payload.usage.writes) || 0),
        deletes: Math.max(usageState.deletes, Number(payload.usage.deletes) || 0),
        cacheHits: Math.max(usageState.cacheHits, Number(payload.usage.cacheHits) || 0),
        quotaExceededAt: payload.usage.quotaExceededAt || null,
        lastUpdatedAt: payload.usage.lastUpdatedAt || usageState.lastUpdatedAt,
        byCollection: cloneCollections(payload.usage.byCollection || usageState.byCollection),
        activeDevicesCount: Math.max(1, Number(payload.usage.activeDevicesCount) || 1),
        devices: Array.isArray(payload.usage.devices) ? payload.usage.devices : [],
        fetchedAt: payload.usage.fetchedAt || new Date().toISOString(),
        source: 'server',
        serverReachable: true
      };
      lastServerMetrics = merged;
      notifyAllSubscribers();
      return getSynchronizedUsageMetrics();
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchFirestoreUsageMetrics(): Promise<FirestoreUsageMetrics> {
  ensureTodayUsage();
  const reported = await reportUsageToServer();
  if (reported) return reported;

  if (typeof window !== 'undefined' && typeof fetch !== 'undefined' && !isApiBackendKnownUnavailable()) {
    try {
      const res = await fetch(`/api/firestore/usage?dayKey=${encodeURIComponent(usageState.dayKey)}`);
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        if (res.status === 404 || !contentType.includes('application/json')) {
          markApiBackendUnavailable();
        }
      } else {
        const data = await res.json();
        const metrics: FirestoreUsageMetrics = {
          dayKey: data.dayKey || usageState.dayKey,
          reads: Math.max(usageState.reads, Number(data.reads) || 0),
          writes: Math.max(usageState.writes, Number(data.writes) || 0),
          deletes: Math.max(usageState.deletes, Number(data.deletes) || 0),
          cacheHits: Math.max(usageState.cacheHits, Number(data.cacheHits) || 0),
          quotaExceededAt: data.quotaExceededAt || null,
          lastUpdatedAt: data.lastUpdatedAt || usageState.lastUpdatedAt,
          byCollection: cloneCollections(data.byCollection || usageState.byCollection),
          activeDevicesCount: Math.max(1, Number(data.activeDevicesCount) || 1),
          devices: Array.isArray(data.devices) ? data.devices : [],
          fetchedAt: data.fetchedAt || new Date().toISOString(),
          source: 'server',
          serverReachable: true
        };
        lastServerMetrics = metrics;
        notifyAllSubscribers();
        return getSynchronizedUsageMetrics();
      }
    } catch {}
  }

  return getSynchronizedUsageMetrics();
}

export function getLastFetchedServerMetrics(): FirestoreUsageMetrics | null {
  return lastServerMetrics;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const flushTelemetryOnLeave = () => {
    reportUsageToServer(true).catch(() => {});
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushTelemetryOnLeave();
  });
  window.addEventListener('pagehide', flushTelemetryOnLeave);
}

function scheduleServerSync() {
  if (typeof window === 'undefined') return;
  if (serverSyncTimer !== null) return;
  serverSyncTimer = window.setTimeout(() => {
    serverSyncTimer = null;
    reportUsageToServer().catch(() => {});
  }, 700);
}

function schedulePersistAndNotify() {
  if (typeof window === 'undefined') return;

  if (notifyTimer === null) {
    notifyTimer = window.setTimeout(() => {
      notifyTimer = null;
      notifyAllSubscribers();
    }, 150);
  }

  if (persistTimer === null) {
    persistTimer = window.setTimeout(() => {
      persistTimer = null;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(usageState));
      } catch {}
    }, 300);
  }

  scheduleServerSync();
}

function recordOp(collectionName: string, type: 'reads' | 'writes' | 'deletes', count: number) {
  if (count <= 0 || !Number.isFinite(count)) return;
  ensureTodayUsage();
  usageState[type] += count;
  usageState.lastUpdatedAt = new Date().toISOString();

  const existing = usageState.byCollection[collectionName] || { reads: 0, writes: 0, deletes: 0 };
  usageState.byCollection[collectionName] = {
    ...existing,
    [type]: existing[type] + count
  };

  schedulePersistAndNotify();
}

export function trackFirestoreRead(collectionName: string, count = 1) {
  recordOp(collectionName, 'reads', count);
}

export function trackFirestoreWrite(collectionName: string, count = 1) {
  recordOp(collectionName, 'writes', count);
}

export function trackFirestoreDelete(collectionName: string, count = 1) {
  recordOp(collectionName, 'deletes', count);
}

export function trackFirestoreCacheHit() {
  ensureTodayUsage();
  usageState.cacheHits += 1;
  usageState.lastUpdatedAt = new Date().toISOString();
  schedulePersistAndNotify();
}

export function trackQuerySnapshotUsage(
  collectionName: string,
  snapshot: QuerySnapshot<any>,
  hasServerSyncedRef: { current: boolean }
) {
  if (snapshot.metadata.fromCache) {
    trackFirestoreCacheHit();
    return;
  }

  if (!hasServerSyncedRef.current) {
    hasServerSyncedRef.current = true;
    // Initial server query bills 1 read per returned doc (minimum 1 read for query execution if empty)
    trackFirestoreRead(collectionName, Math.max(1, snapshot.size));
    return;
  }

  const changedCount = snapshot
    .docChanges()
    .filter(c => c.type === 'added' || c.type === 'modified').length;

  if (changedCount > 0) {
    trackFirestoreRead(collectionName, changedCount);
  }
}

export function trackDocSnapshotUsage(
  collectionName: string,
  docSnap: DocumentSnapshot<any>,
  hasServerSyncedRef?: { current: boolean }
) {
  if (docSnap.metadata.fromCache) {
    trackFirestoreCacheHit();
    return;
  }

  if (hasServerSyncedRef && !hasServerSyncedRef.current) {
    hasServerSyncedRef.current = true;
    trackFirestoreRead(collectionName, 1);
    return;
  }

  trackFirestoreRead(collectionName, 1);
}

export function markFirestoreQuotaExceeded() {
  ensureTodayUsage();
  if (!usageState.quotaExceededAt) {
    usageState.quotaExceededAt = new Date().toISOString();
  }
  usageState.lastUpdatedAt = new Date().toISOString();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(usageState));
    }
  } catch {}
  reportUsageToServer(true).catch(() => {});
  schedulePersistAndNotify();
}

export function clearLocalQuotaExceededFlag() {
  ensureTodayUsage();
  usageState.quotaExceededAt = null;
  if (lastServerMetrics) {
    lastServerMetrics = { ...lastServerMetrics, quotaExceededAt: null };
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(usageState));
    }
  } catch {}
  notifyAllSubscribers();
}

export async function clearQuotaExceededFlag() {
  clearLocalQuotaExceededFlag();
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    await fetch('/api/firestore/usage/clear-quota', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dayKey: usageState.dayKey })
    }).catch(() => {});
  }
}

export function resetTodayUsageCounter() {
  usageState = createEmptyUsage(getFirestoreQuotaDayKey());
  lastServerMetrics = null;
  lastReportedSnapshot = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(usageState));
    }
  } catch {}
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    fetch('/api/firestore/usage/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dayKey: usageState.dayKey,
        deviceId: getQuotaDeviceId()
      })
    }).catch(() => {});
  }
  notifyAllSubscribers();
}

export function getFirestoreDailyUsage(): FirestoreDailyUsage {
  ensureTodayUsage();
  return {
    ...usageState,
    byCollection: cloneCollections(usageState.byCollection)
  };
}

export function subscribeFirestoreUsage(listener: (usage: FirestoreUsageMetrics) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function estimateUtf8Bytes(data: unknown): number {
  try {
    const json = JSON.stringify(data);
    if (!json) return 0;
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(json).length;
    }
    return json.length;
  } catch {
    return 0;
  }
}
