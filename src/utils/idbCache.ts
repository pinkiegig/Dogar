import { Product } from '../types';

const IDB_NAME = 'dogar_sabzi_cache_db';
const IDB_VERSION = 1;
const STORE_NAME = 'kv';
const PRODUCTS_KEY = 'products_v1';

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(db);
    };
    const timer = window.setTimeout(() => finish(null), 1500);
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => finish(req.result);
      req.onerror = () => finish(null);
      req.onblocked = () => finish(null);
    } catch {
      finish(null);
    }
  });
}

export async function saveCachedProductsToIdb(products: Product[]): Promise<void> {
  if (!Array.isArray(products) || products.length === 0) return;
  const db = await openCacheDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 1500);
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(products, PRODUCTS_KEY);
      tx.oncomplete = () => {
        window.clearTimeout(timer);
        resolve();
      };
      tx.onerror = () => {
        window.clearTimeout(timer);
        resolve();
      };
    });
  } catch {
    // Ignore IDB write failures cleanly
  } finally {
    db.close();
  }
}

export async function loadCachedProductsFromIdb(): Promise<Product[] | null> {
  const db = await openCacheDb();
  if (!db) return null;
  try {
    return await new Promise<Product[] | null>((resolve) => {
      const timer = window.setTimeout(() => resolve(null), 1500);
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(PRODUCTS_KEY);
      req.onsuccess = () => {
        window.clearTimeout(timer);
        const val = req.result;
        resolve(Array.isArray(val) && val.length > 0 ? (val as Product[]) : null);
      };
      req.onerror = () => {
        window.clearTimeout(timer);
        resolve(null);
      };
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}
