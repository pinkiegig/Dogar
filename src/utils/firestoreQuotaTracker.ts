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
const listeners = new Set<(usage: FirestoreDailyUsage) => void>();
let persistTimer: number | null = null;
let notifyTimer: number | null = null;

function ensureTodayUsage() {
  const todayKey = getFirestoreQuotaDayKey();
  if (usageState.dayKey !== todayKey) {
    usageState = createEmptyUsage(todayKey);
  }
}

export interface FirestoreUsageMetrics extends FirestoreDailyUsage {
  activeDevicesCount: number;
  fetchedAt: string;
  source: 'server' | 'local';
  serverReachable: boolean;
}

const DEVICE_ID_STORAGE_KEY = 'dogar_device_id';
let serverSyncTimer: number | null = null;
let lastServerMetrics: FirestoreUsageMetrics | null = null;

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

export async function reportUsageToServer(keepalive = false): Promise<FirestoreUsageMetrics | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  ensureTodayUsage();
  try {
    const res = await fetch('/api/firestore/usage/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive,
      body: JSON.stringify({
        dayKey: usageState.dayKey,
        deviceId: getQuotaDeviceId(),
        deviceLabel: getQuotaDeviceLabel(),
        reads: usageState.reads,
        writes: usageState.writes,
        deletes: usageState.deletes,
        cacheHits: usageState.cacheHits,
        quotaExceededAt: usageState.quotaExceededAt,
        byCollection: usageState.byCollection
      })
    });
    if (!res.ok) return null;
    const payload = await res.json();
    if (payload?.usage) {
      const merged: FirestoreUsageMetrics = {
        dayKey: payload.usage.dayKey || usageState.dayKey,
        reads: Math.max(usageState.reads, Number(payload.usage.reads) || 0),
        writes: Math.max(usageState.writes, Number(payload.usage.writes) || 0),
        deletes: Math.max(usageState.deletes, Number(payload.usage.deletes) || 0),
        cacheHits: Math.max(usageState.cacheHits, Number(payload.usage.cacheHits) || 0),
        quotaExceededAt: payload.usage.quotaExceededAt || usageState.quotaExceededAt || null,
        lastUpdatedAt: payload.usage.lastUpdatedAt || usageState.lastUpdatedAt,
        byCollection: payload.usage.byCollection || { ...usageState.byCollection },
        activeDevicesCount: Math.max(1, Number(payload.usage.activeDevicesCount) || 1),
        fetchedAt: payload.usage.fetchedAt || new Date().toISOString(),
        source: 'server',
        serverReachable: true
      };
      lastServerMetrics = merged;
      return merged;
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

  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch(`/api/firestore/usage?dayKey=${encodeURIComponent(usageState.dayKey)}`);
      if (res.ok) {
        const data = await res.json();
        const metrics: FirestoreUsageMetrics = {
          dayKey: data.dayKey || usageState.dayKey,
          reads: Math.max(usageState.reads, Number(data.reads) || 0),
          writes: Math.max(usageState.writes, Number(data.writes) || 0),
          deletes: Math.max(usageState.deletes, Number(data.deletes) || 0),
          cacheHits: Math.max(usageState.cacheHits, Number(data.cacheHits) || 0),
          quotaExceededAt: data.quotaExceededAt || usageState.quotaExceededAt || null,
          lastUpdatedAt: data.lastUpdatedAt || usageState.lastUpdatedAt,
          byCollection: data.byCollection || { ...usageState.byCollection },
          activeDevicesCount: Math.max(1, Number(data.activeDevicesCount) || 1),
          fetchedAt: data.fetchedAt || new Date().toISOString(),
          source: 'server',
          serverReachable: true
        };
        lastServerMetrics = metrics;
        return metrics;
      }
    } catch {}
  }

  return {
    ...usageState,
    byCollection: { ...usageState.byCollection },
    activeDevicesCount: 1,
    fetchedAt: new Date().toISOString(),
    source: 'local',
    serverReachable: false
  };
}

export function getLastFetchedServerMetrics(): FirestoreUsageMetrics | null {
  return lastServerMetrics;
}

function scheduleServerSync() {
  if (typeof window === 'undefined') return;
  if (serverSyncTimer !== null) return;
  serverSyncTimer = window.setTimeout(() => {
    serverSyncTimer = null;
    reportUsageToServer().catch(() => {});
  }, 2200);
}

function schedulePersistAndNotify() {
  if (typeof window === 'undefined') return;

  if (notifyTimer === null) {
    notifyTimer = window.setTimeout(() => {
      notifyTimer = null;
      const snapshot = {
        ...usageState,
        byCollection: { ...usageState.byCollection }
      };
      listeners.forEach(fn => {
        try {
          fn(snapshot);
        } catch {}
      });
    }, 180);
  }

  if (persistTimer === null) {
    persistTimer = window.setTimeout(() => {
      persistTimer = null;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(usageState));
      } catch {}
    }, 450);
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

export async function clearQuotaExceededFlag() {
  ensureTodayUsage();
  usageState.quotaExceededAt = null;
  usageState.lastUpdatedAt = new Date().toISOString();
  if (lastServerMetrics) {
    lastServerMetrics = { ...lastServerMetrics, quotaExceededAt: null };
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(usageState));
    }
  } catch {}
  listeners.forEach(fn => {
    try {
      fn({ ...usageState, byCollection: { ...usageState.byCollection } });
    } catch {}
  });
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
  listeners.forEach(fn => {
    try {
      fn({ ...usageState, byCollection: {} });
    } catch {}
  });
}

export function getFirestoreDailyUsage(): FirestoreDailyUsage {
  ensureTodayUsage();
  return {
    ...usageState,
    byCollection: { ...usageState.byCollection }
  };
}

export function subscribeFirestoreUsage(listener: (usage: FirestoreDailyUsage) => void): () => void {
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
