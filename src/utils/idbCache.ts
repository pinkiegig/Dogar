const LEGACY_IDB_NAME = 'dogar_sabzi_cache_db';

/**
 * Deletes the legacy IndexedDB product cache database if present so stale
 * product rates/catalog items are never retained on the user's device.
 */
export function clearLegacyProductIdbCache(): void {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') return;
  try {
    const req = indexedDB.deleteDatabase(LEGACY_IDB_NAME);
    req.onerror = () => {};
    req.onblocked = () => {};
  } catch {
    // Ignore IDB deletion failures cleanly
  }
}
