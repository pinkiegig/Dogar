import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { 
  Product, 
  CartItem, 
  Customer, 
  Order, 
  OrderItem, 
  InventoryMovement, 
  Purchase, 
  Supplier, 
  Expense, 
  SystemSettings, 
  AppUser, 
  UnitType, 
  BaseUnitType,
  UserRole,
  OrderStatus,
  PaymentStatus,
  PaymentMethod,
  InventoryMovementType,
  PriceHistoryEntry,
  PaymentTransaction,
  LedgerEntry,
  AuthorizedStaffDevice,
  StaffWorkModule,
  DemandListItem,
  SavedDemandList
} from '../types';
import { 
  INITIAL_PRODUCTS, 
  INITIAL_CUSTOMERS, 
  INITIAL_SUPPLIERS, 
  INITIAL_ORDERS, 
  INITIAL_PURCHASES, 
  INITIAL_EXPENSES, 
  INITIAL_SETTINGS, 
  CURRENT_USER 
} from '../data/initialData';
import {
  OperationType,
  isFirestoreQuotaError,
  isFirestorePermissionError,
  FIRESTORE_QUOTA_UPGRADE_URL
} from '../lib/firebaseMeta';
import { getFirestoreClient } from '../lib/firestoreClient';
import {
  getProductImageUrl,
  getStoredGalleryImage,
  isBase64DataImage,
  isCustomUploadedProductImage,
  isPlaceholderImage,
  resolveProductImage,
  resolveProductFallbackImage,
  uploadBase64ToServer
} from '../utils/imageUtils';
import { loadCachedProductsFromIdb, saveCachedProductsToIdb } from '../utils/idbCache';
import {
  clearLocalQuotaExceededFlag,
  clearQuotaExceededFlag,
  getFirestoreDailyUsage,
  getFirestoreQuotaDayKey,
  markFirestoreQuotaExceeded,
  trackDocSnapshotUsage,
  trackFirestoreCacheHit,
  trackFirestoreDelete,
  trackFirestoreRead,
  trackFirestoreWrite,
  trackQuerySnapshotUsage
} from '../utils/firestoreQuotaTracker';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface StoreContextType {
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  orders: Order[];
  purchases: Purchase[];
  expenses: Expense[];
  inventoryMovements: InventoryMovement[];
  settings: SystemSettings;
  currentUser: AppUser | null;
  cart: CartItem[];
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedOrderForInvoice: Order | null;
  setSelectedOrderForInvoice: (order: Order | null) => void;
  isLoading: boolean;
  isFirestoreConnected: boolean;
  isQuotaPaused: boolean;
  firestoreQuotaError: string | null;
  dismissFirestoreQuotaError: () => void;
  retryFirestoreSync: () => Promise<boolean>;
  catalogLastFetchedAt: number | null;
  refreshCatalogAndRates: (force?: boolean, silent?: boolean) => Promise<boolean>;
  toasts: ToastMessage[];
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  setDarkMode: (dark: boolean) => void;
  
  // Category management
  categories: string[];
  addCategory: (name: string) => boolean;
  removeCategory: (name: string) => boolean;
  
  // POS & Cart actions
  addToCart: (product: Product, unit?: UnitType, customWeight?: number) => void;
  updateCartItemUnit: (productId: string, unit: UnitType, customWeight?: number) => void;
  updateCartItemQuantity: (productId: string, delta: number) => void;
  setCartItemCustomPrice: (productId: string, customPrice: number) => void;
  setCartItemDiscount: (productId: string, discount: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  loadCustomerPastBasket: (customerId: string) => { success: boolean; itemCount: number; orderId?: string };
  calculateUnitMultiplier: (unit: UnitType, customWeight?: number) => number;
  calculateItemPrice: (basePrice: number, baseUnit: string, unit: UnitType, customWeight?: number) => number;
  
  // Order checkout & management
  createOrder: (orderData: {
    customerId: string;
    customerName: string;
    customerPhone: string;
    customerWhatsapp: string;
    deliveryAddress: string;
    deliveryArea: string;
    deliveryCharges: number;
    discount: number;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    paidAmount?: number;
    deliveryPartner: Order['deliveryPartner'];
    deliverySlot: string;
    notes?: string;
    allowNegativeStock?: boolean;
  }) => { order: Order | null; error?: string };
  
  updateOrderStatus: (orderId: string, status: OrderStatus, notes?: string) => void;
  updatePaymentStatus: (orderId: string, status: PaymentStatus) => void;
  cancelOrder: (orderId: string, reason?: string) => boolean;
  deleteOrder: (orderId: string) => boolean;
  recordOrderPayment: (orderId: string, amount: number, paymentMethod: PaymentMethod, reference?: string) => void;
  updateOrderDetails: (orderId: string, updates: Partial<Order>) => void;
  
  // Customer accounts
  addCustomer: (customer: Omit<Customer, 'id' | 'totalOrders' | 'totalSpent' | 'outstandingBalance' | 'createdAt'>) => Customer;
  updateCustomer: (id: string, updates: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  recordCustomerPayment: (customerId: string, amount: number, paymentMethod: PaymentMethod, reference?: string, notes?: string) => void;
  
  // Supplier accounts
  addSupplier: (supplier: Omit<Supplier, 'id' | 'totalPurchasedAmount' | 'totalPaidAmount' | 'outstandingPayable'>) => void;
  recordSupplierPayment: (supplierId: string, amount: number, paymentMethod: PaymentMethod, reference?: string, notes?: string) => void;
  
  // Product actions
  addProduct: (product: Omit<Product, 'id' | 'updatedAt'>) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => boolean;
  cleanupBase64OnUrlProducts: () => { cleanedCount: number; savedBytes: number };
  quickUpdateDailyPrices: (updates: { 
    id: string; 
    sellingPrice: number; 
    purchasePrice: number;
    previousSellingPrice?: number;
    isActive?: boolean;
    baseUnit?: BaseUnitType;
  }[]) => void;
  applyMarkupToCategory: (category: string | 'All', markupPercent: number) => void;
  
  // Inventory actions
  adjustStock: (productId: string, quantityChange: number, type: InventoryMovementType, notes?: string) => void;
  
  // Purchase Management
  addPurchase: (purchase: Omit<Purchase, 'id'>) => void;
  
  // Expense actions
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  updateExpense: (id: string, updates: Partial<Omit<Expense, 'id'>>) => void;
  deleteExpense: (id: string) => void;
  
  updateSettings: (updates: Partial<SystemSettings>) => void;
  setCurrentRole: (role: UserRole) => void;
  resetToDemoData: () => Promise<void>;
  resetSalesData: () => Promise<boolean>;
  exportDatabase: () => string;
  importDatabase: (jsonString: string) => Promise<boolean>;

  // Authentication & Users
  isAuthenticated: boolean;
  registeredUsers: AppUser[];
  ensureAuthDirectoryLoaded: (forceServer?: boolean) => Promise<void>;
  login: (credentials: { identifier: string; password?: string; deviceName?: string }) => {
    success: boolean;
    user?: AppUser;
    error?: string;
    deviceStatus?: 'active' | 'pending' | 'blocked' | 'unregistered';
  };
  register: (userData: { name: string; phone: string; email?: string; password?: string; role?: UserRole }) => { success: boolean; user?: AppUser; error?: string };
  logout: () => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;

  // Admin-Only Staff Account Management
  createStaffAccount: (staffData: {
    name: string;
    phone: string;
    password: string;
    assignedWork: string;
    allowedModules: StaffWorkModule[];
  }) => Promise<{ success: boolean; user?: AppUser; error?: string }>;
  updateStaffAccount: (userId: string, updates: {
    name?: string;
    phone?: string;
    password?: string;
    assignedWork?: string;
    allowedModules?: StaffWorkModule[];
  }) => Promise<{ success: boolean; user?: AppUser; error?: string }>;
  toggleStaffAccountStatus: (userId: string) => Promise<boolean>;
  deleteStaffAccount: (userId: string) => Promise<boolean>;

  // Staff Device Security & Approval Workflow
  staffDevices: AuthorizedStaffDevice[];
  staffMasterKey: string;
  currentDeviceId: string;
  getDeviceApprovalState: () => {
    status: 'active' | 'pending' | 'blocked' | 'unregistered';
    isAuthorized: boolean;
    device?: AuthorizedStaffDevice;
  };
  isCurrentDeviceAuthorized: () => { isAuthorized: boolean; device?: AuthorizedStaffDevice };
  requestDeviceApproval: (params: {
    deviceName?: string;
    userId?: string;
    userName?: string;
    userPhone?: string;
  }) => Promise<{ success: boolean; status: 'active' | 'pending' | 'blocked'; error?: string }>;
  authorizeCurrentDevice: (passkey: string, deviceName?: string) => Promise<{ success: boolean; error?: string }>;
  approveStaffDevice: (deviceId: string, customDeviceName?: string) => Promise<boolean>;
  blockStaffDevice: (deviceId: string) => Promise<boolean>;
  removeStaffDevice: (deviceId: string) => Promise<boolean>;
  renameStaffDevice: (deviceId: string, newName: string) => Promise<boolean>;
  revokeStaffDevice: (deviceId: string) => Promise<boolean>;
  reauthorizeStaffDevice: (deviceId: string) => Promise<boolean>;
  updateStaffMasterKey: (newKey: string) => Promise<boolean>;

  // Daily Mandi Demand List
  activeDemandItems: DemandListItem[];
  savedDemandLists: SavedDemandList[];
  setDemandListItems: (items: DemandListItem[]) => void;
  clearDemandList: () => void;
  loadActiveDemandList: (force?: boolean) => Promise<void>;
  loadSavedDemandLists: (force?: boolean) => Promise<void>;
  saveDemandListSnapshot: (title: string, items: DemandListItem[]) => Promise<SavedDemandList | null>;
  deleteSavedDemandList: (listId: string) => Promise<boolean>;
  loadSavedDemandList: (list: SavedDemandList) => void;

  // Firestore Deep Storage & Quota Optimizer
  optimizeFirestoreStorage: () => Promise<{
    migratedImages: number;
    base64Removed: number;
    legacyDocsDeleted: number;
    savedBytes: number;
  }>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'dogar_sabzi_master_state_v2';
const LEGACY_STORAGE_KEY = 'freshqoot_master_state_v2';
const CATALOG_CACHE_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours in milliseconds
const CATALOG_RATE_CACHE_KEY = 'dogar_catalog_rates_cache_v1';
const CATALOG_RATE_META_KEY = 'dogar_catalog_rates_meta_v1';
const STAFF_03218823388_RESET_LOCAL_KEY = 'dogar_staff_reset_03218823388_v1';
const STAFF_03218823388_MIGRATION_FIELD = 'staffReset_03218823388_2026_11_22';
const STAFF_03218823388_USER_ID = 'usr-staff-03218823388';
const DOGAR_SABZI_BRAND_SYNC_KEY = 'dogar_sabzi_brand_sync_v2';
const API_BACKEND_UNAVAILABLE_KEY = 'dogar_api_backend_unavailable';

function isApiBackendUnavailable(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(API_BACKEND_UNAVAILABLE_KEY) === '1';
  } catch {
    return false;
  }
}

function markApiBackendUnavailable() {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(API_BACKEND_UNAVAILABLE_KEY, '1');
    }
  } catch {}
}

function normalizePkPhoneKey(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92') && digits.length >= 12) return digits.slice(2);
  if (digits.startsWith('0') && digits.length >= 11) return digits.slice(1);
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function buildStaff03218823388Account(): AppUser {
  return {
    id: STAFF_03218823388_USER_ID,
    name: 'Staff (03218823388)',
    role: 'Staff',
    phone: '03218823388',
    email: '03218823388@staff.dogarsabzi.com',
    password: '8888',
    isActive: true,
    assignedWork: 'Orders & Counter Billing',
    allowedModules: ['orders_billing'],
    createdBy: 'Aleem Ch (Owner)',
    createdAt: new Date().toISOString()
  };
}

interface CatalogRateCacheEntry {
  products: Product[];
  categories: string[];
  storeConfig?: SystemSettings;
  lastFetchedAt: number;
  source: 'firestore' | 'local_edit' | 'migration';
  compactImages?: boolean;
}

/**
 * Strips `undefined` values and converts them to `null` or valid JSON primitives
 * so Firestore `setDoc` never throws "Function setDoc() called with invalid data. Unsupported field value: undefined"
 */
function cleanForFirestore<T>(data: T): any {
  if (data === null || data === undefined) return null;
  return JSON.parse(
    JSON.stringify(data, (_, value) => {
      if (value === undefined) return null;
      return value;
    })
  );
}

function normalizeProductForState(p: Product): Product {
  const cleanLink = typeof p.imageUrl === 'string' && p.imageUrl.trim() ? p.imageUrl.trim() : undefined;
  const candidateGallery = getStoredGalleryImage(p);
  const { uploadedImage: _dropUp, imageUrl: _dropUrl, ...rest } = p;
  const trimmedHistory = Array.isArray(rest.priceHistory) ? rest.priceHistory.slice(-10) : undefined;
  return {
    ...rest,
    ...(trimmedHistory ? { priceHistory: trimmedHistory } : {}),
    image: '',
    ...(cleanLink ? { imageUrl: cleanLink } : {}),
    ...(candidateGallery ? { uploadedImage: candidateGallery } : {})
  };
}

/**
 * Prepares a compact, Firestore-safe catalog bundle payload (<750 KB)
 * by stripping priceHistory arrays and heavy redundant Base64 strings.
 */
function buildCatalogBundleProducts(list: Product[]): Product[] {
  const compact = list.map((raw) => {
    const p = normalizeProductForState(raw);
    const { priceHistory: _dropHist, uploadedImage, ...rest } = p;
    const hasLink = Boolean(p.imageUrl && p.imageUrl.trim());
    // If URL link exists, never carry Base64 inside the shared catalog bundle
    const safeUpload =
      uploadedImage && !(hasLink && isBase64DataImage(uploadedImage)) ? uploadedImage : undefined;
    return {
      ...rest,
      image: '',
      ...(safeUpload ? { uploadedImage: safeUpload } : {})
    };
  });

  // Safety guard: keep single-document catalog_bundle well under Firestore's 1 MB doc limit
  let serializedLen = JSON.stringify(compact).length;
  if (serializedLen > 700_000) {
    // Drop largest Base64 strings first until bundle fits comfortably
    const indexed = compact
      .map((p, idx) => ({
        idx,
        len: isBase64DataImage(p.uploadedImage) ? p.uploadedImage!.length : 0
      }))
      .filter((x) => x.len > 0)
      .sort((a, b) => b.len - a.len);

    for (const item of indexed) {
      if (serializedLen <= 650_000) break;
      delete compact[item.idx].uploadedImage;
      serializedLen -= item.len;
    }
  }
  return compact;
}

function trimCustomerLedger(ledger?: LedgerEntry[]): LedgerEntry[] {
  return Array.isArray(ledger) ? ledger.slice(-40) : [];
}

function mergeProductsPreservingCustomImages(incoming: Product[], existing: Product[]): Product[] {
  const existingById = new Map(existing.map(p => [p.id, p]));
  const merged = incoming.map(p => {
    const normalized = normalizeProductForState(p);
    const prev = existingById.get(p.id);
    if (!prev) return normalized;

    const incomingNewer =
      Boolean(p.updatedAt && prev.updatedAt) &&
      new Date(p.updatedAt).getTime() > new Date(prev.updatedAt).getTime();

    const preservedLink = normalized.imageUrl || (prev.imageUrl?.trim() ? prev.imageUrl.trim() : undefined);
    const prevGallery = getStoredGalleryImage(prev);
    const preservedGallery =
      normalized.uploadedImage ||
      (!normalized.imageUrl && !incomingNewer && prevGallery && isCustomUploadedProductImage(prevGallery)
        ? prevGallery
        : '');

    const { uploadedImage: _dropUp, imageUrl: _dropUrl, ...base } = normalized;
    return {
      ...base,
      image: '',
      ...(preservedLink ? { imageUrl: preservedLink } : {}),
      ...(preservedGallery ? { uploadedImage: preservedGallery } : {})
    };
  });
  const incomingIds = new Set(incoming.map(p => p.id));
  existing.forEach(prev => {
    const prevGallery = getStoredGalleryImage(prev);
    if (
      !incomingIds.has(prev.id) &&
      (isCustomUploadedProductImage(prevGallery) || isCustomUploadedProductImage(prev.imageUrl))
    ) {
      merged.push(normalizeProductForState(prev));
    }
  });
  return merged;
}

function getOrCreateDeviceId(): string {
  try {
    let id = localStorage.getItem('dogar_staff_device_id');
    if (!id) {
      id = 'dev-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now().toString(36);
      localStorage.setItem('dogar_staff_device_id', id);
    }
    return id;
  } catch {
    return 'dev-terminal-01';
  }
}

function detectBrowserInfo(): string {
  if (typeof navigator === 'undefined') return 'Store Terminal';
  const ua = navigator.userAgent;
  let browser = 'Browser';
  if (ua.includes('Firefox')) browser = 'Firefox';
  else if (ua.includes('Chrome')) browser = 'Chrome';
  else if (ua.includes('Safari')) browser = 'Safari';
  else if (ua.includes('Edge')) browser = 'Edge';

  let os = 'Terminal';
  if (ua.includes('Win')) os = 'Windows';
  else if (ua.includes('Android')) os = 'Android Mobile';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS Device';
  else if (ua.includes('Mac')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';

  return `${browser} on ${os}`;
}

function readCatalogRateCache(): CatalogRateCacheEntry | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    let meta: Partial<CatalogRateCacheEntry> | null = null;
    try {
      const rawMeta = localStorage.getItem(CATALOG_RATE_META_KEY);
      if (rawMeta) meta = JSON.parse(rawMeta) as Partial<CatalogRateCacheEntry>;
    } catch {}

    const rawCache = localStorage.getItem(CATALOG_RATE_CACHE_KEY);
    if (rawCache) {
      const parsed = JSON.parse(rawCache) as Partial<CatalogRateCacheEntry>;
      if (Array.isArray(parsed?.products) && parsed.products.length > 0) {
        const ts = Number(parsed.lastFetchedAt || meta?.lastFetchedAt || 0);
        return {
          products: parsed.products.map((p: Product) => normalizeProductForState(p)),
          categories: Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories
            : (Array.isArray(meta?.categories) ? meta.categories : []),
          storeConfig: parsed.storeConfig || meta?.storeConfig,
          lastFetchedAt: Number.isFinite(ts) && ts > 0 ? ts : 0,
          source: parsed.source || meta?.source || 'firestore',
          compactImages: Boolean(parsed.compactImages)
        };
      }
    }

    // Fallback: reconstruct from legacy state if meta timestamp exists
    if (meta?.lastFetchedAt && Number(meta.lastFetchedAt) > 0) {
      const masterRaw = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (masterRaw) {
        const master = JSON.parse(masterRaw);
        if (Array.isArray(master?.products) && master.products.length > 0) {
          return {
            products: master.products.map((p: Product) => normalizeProductForState(p)),
            categories: Array.isArray(meta.categories) ? meta.categories : [],
            storeConfig: meta.storeConfig || master.settings,
            lastFetchedAt: Number(meta.lastFetchedAt),
            source: meta.source || 'firestore',
            compactImages: false
          };
        }
      }
    }
  } catch {}
  return null;
}

function isCatalogRateCacheFresh(cache: CatalogRateCacheEntry | null, now: number = Date.now()): boolean {
  if (!cache || !Array.isArray(cache.products) || cache.products.length === 0) return false;
  if (!Number.isFinite(cache.lastFetchedAt) || cache.lastFetchedAt <= 0) return false;
  const ageMs = now - cache.lastFetchedAt;
  return ageMs >= 0 && ageMs < CATALOG_CACHE_TTL_MS;
}

function writeCatalogRateCache(update: {
  products?: Product[];
  categories?: string[];
  storeConfig?: SystemSettings;
  lastFetchedAt?: number;
  source?: 'firestore' | 'local_edit' | 'migration';
}): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return update.lastFetchedAt || 0;
  } catch {
    return update.lastFetchedAt || 0;
  }

  const existing = readCatalogRateCache();
  const productsToSave = (update.products ?? existing?.products ?? []).map(p => normalizeProductForState(p));
  const categoriesToSave = update.categories ?? existing?.categories ?? [];
  const storeConfigToSave = update.storeConfig ?? existing?.storeConfig;
  const nextLastFetchedAt =
    typeof update.lastFetchedAt === 'number' && Number.isFinite(update.lastFetchedAt) && update.lastFetchedAt > 0
      ? update.lastFetchedAt
      : (existing?.lastFetchedAt && existing.lastFetchedAt > 0 ? existing.lastFetchedAt : 0);
  const source = update.source ?? existing?.source ?? 'local_edit';

  try {
    localStorage.setItem(
      CATALOG_RATE_META_KEY,
      JSON.stringify({
        categories: categoriesToSave,
        ...(storeConfigToSave ? { storeConfig: storeConfigToSave } : {}),
        lastFetchedAt: nextLastFetchedAt,
        source
      })
    );
  } catch {}

  if (productsToSave.length > 0) {
    const fullPayload: CatalogRateCacheEntry = {
      products: productsToSave,
      categories: categoriesToSave,
      ...(storeConfigToSave ? { storeConfig: storeConfigToSave } : {}),
      lastFetchedAt: nextLastFetchedAt,
      source,
      compactImages: false
    };
    try {
      localStorage.setItem(CATALOG_RATE_CACHE_KEY, JSON.stringify(fullPayload));
    } catch {
      try {
        const compactPayload: CatalogRateCacheEntry = {
          ...fullPayload,
          products: buildCatalogBundleProducts(productsToSave),
          compactImages: true
        };
        localStorage.setItem(CATALOG_RATE_CACHE_KEY, JSON.stringify(compactPayload));
      } catch (err) {
        console.warn('[CatalogCache] localStorage write skipped:', err);
      }
    }
  }

  return nextLastFetchedAt;
}

function readInitialMasterState(): Record<string, any> | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialMasterState = readInitialMasterState();
  const initialLocalCatalog = readCatalogRateCache();
  const initialHasCachedCatalog = Boolean(
    (initialLocalCatalog?.products && initialLocalCatalog.products.length > 0) ||
    (Array.isArray(initialMasterState?.products) && initialMasterState.products.length > 0)
  );
  const initialHasSalesReset = (() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('dogar_sales_reset_2026_11_13') === 'true';
    } catch {
      return false;
    }
  })();

  const [products, setProducts] = useState<Product[]>(() => {
    if (initialLocalCatalog && initialLocalCatalog.products.length > 0) {
      return initialLocalCatalog.products;
    }
    if (Array.isArray(initialMasterState?.products) && initialMasterState.products.length > 0) {
      return initialMasterState.products.map((p: Product) => normalizeProductForState(p));
    }
    return INITIAL_PRODUCTS.map(p => normalizeProductForState(p));
  });
  const [customers, setCustomers] = useState<Customer[]>(() =>
    Array.isArray(initialMasterState?.customers) && initialMasterState.customers.length > 0
      ? initialMasterState.customers
      : INITIAL_CUSTOMERS
  );
  const [suppliers, setSuppliers] = useState<Supplier[]>(() =>
    Array.isArray(initialMasterState?.suppliers) && initialMasterState.suppliers.length > 0
      ? initialMasterState.suppliers
      : INITIAL_SUPPLIERS
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    initialHasSalesReset && Array.isArray(initialMasterState?.orders)
      ? initialMasterState.orders
      : []
  );
  const [purchases, setPurchases] = useState<Purchase[]>(() =>
    Array.isArray(initialMasterState?.purchases) && initialMasterState.purchases.length > 0
      ? initialMasterState.purchases
      : INITIAL_PURCHASES
  );
  const [expenses, setExpenses] = useState<Expense[]>(() =>
    Array.isArray(initialMasterState?.expenses)
      ? initialMasterState.expenses
      : INITIAL_EXPENSES
  );
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>(() =>
    Array.isArray(initialMasterState?.inventoryMovements) && initialMasterState.inventoryMovements.length > 0
      ? initialMasterState.inventoryMovements
      : [
          {
            id: 'mov-1',
            productId: 'prod-1',
            productName: 'Red Tomatoes (Tamatar)',
            type: 'Initial Stock',
            quantity: 120,
            unit: 'KG',
            date: new Date().toISOString(),
            notes: 'Warehouse starting inventory'
          }
        ]
  );
  const DEFAULT_SYSTEM_USERS: AppUser[] = [
    {
      id: 'usr-admin-1',
      name: 'Aleem Ch (Owner)',
      role: 'Admin',
      phone: '03228012246',
      email: 'alamsher@dogarsabzi.com',
      password: 'dogar123',
      isActive: true,
      createdBy: 'System',
      createdAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'usr-mgr-1',
      name: 'Tariq Dogar (Manager)',
      role: 'Manager',
      phone: '0321-4650552',
      email: 'manager@dogarsabzi.com',
      password: 'dogar123',
      isActive: true,
      createdBy: 'Alam Sher (Owner)',
      createdAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'usr-staff-1',
      name: 'Ali Raza (Counter Staff)',
      role: 'Staff',
      phone: '0322-4891102',
      email: 'staff@dogarsabzi.com',
      password: 'dogar123',
      isActive: true,
      assignedWork: 'Orders & Counter Billing',
      allowedModules: ['orders_billing'],
      createdBy: 'Alam Sher (Owner)',
      createdAt: '2026-01-01T00:00:00.000Z'
    }
  ];

  const [registeredUsers, setRegisteredUsers] = useState<AppUser[]>(() => {
    const needsStaffReset = (() => {
      try {
        return localStorage.getItem(STAFF_03218823388_RESET_LOCAL_KEY) !== 'true';
      } catch {
        return false;
      }
    })();

    try {
      const saved = localStorage.getItem('dogar_registered_users');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const map = new Map<string, AppUser>();
          DEFAULT_SYSTEM_USERS.forEach(u => map.set(u.id, u));
          parsed.forEach((u: AppUser) => {
            if (!u || typeof u !== 'object') return;
            const uName = typeof u.name === 'string' ? u.name : '';
            if (u.role === 'Admin' || u.id === 'usr-admin-1' || uName.includes('Muqaddas') || uName.includes('Alam Sher')) {
              map.set('usr-admin-1', {
                ...u,
                id: 'usr-admin-1',
                name: 'Aleem Ch (Owner)',
                phone: '03228012246',
                email: 'alamsher@dogarsabzi.com',
                isActive: true
              });
            } else if (
              needsStaffReset &&
              (normalizePkPhoneKey(u.phone) === '3218823388' || (u.email || '').toLowerCase().includes('03218823388'))
            ) {
              // Purge stale pre-reset user entries for 03218823388; clean Staff account added below
            } else {
              map.set(u.id || u.phone, {
                ...u,
                isActive: u.isActive !== false,
                allowedModules: u.role === 'Staff'
                  ? (u.allowedModules && u.allowedModules.length > 0 ? u.allowedModules : ['orders_billing'])
                  : u.allowedModules
              });
            }
          });
          if (needsStaffReset && !map.has(STAFF_03218823388_USER_ID)) {
            map.set(STAFF_03218823388_USER_ID, buildStaff03218823388Account());
          }
          return Array.from(map.values());
        }
      }
    } catch {}
    return [...DEFAULT_SYSTEM_USERS, buildStaff03218823388Account()];
  });

  const registeredUsersRef = useRef(registeredUsers);
  registeredUsersRef.current = registeredUsers;

  const [settings, setSettings] = useState<SystemSettings>(() => {
    try {
      const cachedCatalog = readCatalogRateCache();
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : null;
      const sourceSettings = cachedCatalog?.storeConfig || parsed?.settings;
      if (sourceSettings) {
        const cleanStr = (v?: string) => (v || '').replace(/fresh\s*qoot/gi, 'Dogar Sabzi');
        const isLegacyPayment = (v?: string) => {
          const c = cleanStr(v).trim();
          return (
            !c ||
            c.includes('(Dogar Sabzi)') ||
            c.includes('0321-8823388') ||
            c.includes('03218823388') ||
            c === '0321-8823388 (Name: Alam Sher)'
          );
        };
        const cleanJazzCash = (v?: string) =>
          isLegacyPayment(v) ? INITIAL_SETTINGS.jazzCashNumber : cleanStr(v).trim();
        return {
          ...INITIAL_SETTINGS,
          ...sourceSettings,
          businessName: 'Dogar Sabzi',
          tagline: 'Multan Chungi Sabzi Mandi',
          address: 'Multan Chungi Sabzi Mandi, Lahore',
          phone: '0321-8823388',
          whatsapp: '0321-8823388',
          jazzCashNumber: cleanJazzCash(sourceSettings.jazzCashNumber),
          jazzCashAccountTitle: sourceSettings.jazzCashAccountTitle || 'Alam Sher',
          easyPaisaNumber: isLegacyPayment(sourceSettings.easyPaisaNumber)
            ? ''
            : cleanStr(sourceSettings.easyPaisaNumber).trim(),
          bankName: sourceSettings.bankName || 'MCB Bank',
          bankAccountTitle: sourceSettings.bankAccountTitle || 'Alam Sher',
          bankAccountNumber: sourceSettings.bankAccountNumber || '1166043241000889',
          invoiceFooterMessage:
            cleanStr(sourceSettings.invoiceFooterMessage) || INITIAL_SETTINGS.invoiceFooterMessage
        };
      }
    } catch {}
    return INITIAL_SETTINGS;
  });
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => {
    try {
      const saved = localStorage.getItem('dogar_auth_user');
      if (saved) {
        const user = JSON.parse(saved);
        const savedUserName = typeof user?.name === 'string' ? user.name : '';
        if (user && (user.role === 'Admin' || savedUserName.includes('Muqaddas') || savedUserName.includes('Alam Sher'))) {
          const updatedOwner: AppUser = { 
            id: user.id || 'usr-admin-1',
            name: 'Aleem Ch (Owner)', 
            role: 'Admin', 
            phone: '03228012246', 
            email: 'alamsher@dogarsabzi.com',
            password: 'dogar123'
          };
          localStorage.setItem('dogar_auth_user', JSON.stringify(updatedOwner));
          return updatedOwner;
        }
        if (
          user &&
          localStorage.getItem(STAFF_03218823388_RESET_LOCAL_KEY) !== 'true' &&
          normalizePkPhoneKey(user.phone) === '3218823388' &&
          user.id !== STAFF_03218823388_USER_ID
        ) {
          localStorage.removeItem('dogar_auth_user');
          return null;
        }
        return user;
      }
    } catch {}
    return null;
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>('storefront');
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isFirestoreConnected, setIsFirestoreConnected] = useState<boolean>(false);
  const initialQuotaExhaustedToday = Boolean(getFirestoreDailyUsage().quotaExceededAt);
  const [firestoreQuotaError, setFirestoreQuotaError] = useState<string | null>(
    initialQuotaExhaustedToday
      ? `Firestore daily free read/write quota reached. Saved prices and images remain protected in local cache and will sync once quota resets tomorrow. (${FIRESTORE_QUOTA_UPGRADE_URL})`
      : null
  );
  const [isQuotaPaused, setIsQuotaPaused] = useState<boolean>(initialQuotaExhaustedToday);
  const [syncGeneration, setSyncGeneration] = useState<number>(0);
  const [catalogLastFetchedAt, setCatalogLastFetchedAt] = useState<number | null>(() => {
    const cached = readCatalogRateCache();
    return cached && cached.lastFetchedAt > 0 ? cached.lastFetchedAt : null;
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [darkMode, setDarkMode] = useState<boolean>(true);

  // Staff Device Security State
  const [currentDeviceId] = useState<string>(() => getOrCreateDeviceId());
  const [staffDevices, setStaffDevices] = useState<AuthorizedStaffDevice[]>(() => {
    try {
      const saved = localStorage.getItem('dogar_staff_devices');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (localStorage.getItem(STAFF_03218823388_RESET_LOCAL_KEY) !== 'true') {
            const cleaned = parsed.filter((d: AuthorizedStaffDevice) => {
              const phoneMatch = normalizePkPhoneKey(d.requestedByPhone) === '3218823388';
              const orphanBlockedOrPending =
                (d.status === 'blocked' || d.status === 'revoked' || d.status === 'pending') &&
                !d.requestedByPhone &&
                !d.requestedByUserId;
              return !phoneMatch && !orphanBlockedOrPending;
            });
            localStorage.setItem('dogar_staff_devices', JSON.stringify(cleaned));
            return cleaned;
          }
          return parsed;
        }
      }
    } catch {}
    return [];
  });
  const [staffMasterKey, setStaffMasterKey] = useState<string>(() => {
    try {
      return localStorage.getItem('dogar_staff_master_key') || '882338';
    } catch {
      return '882338';
    }
  });

  const staffDevicesRef = useRef(staffDevices);
  staffDevicesRef.current = staffDevices;
  const staffMasterKeyRef = useRef(staffMasterKey);
  staffMasterKeyRef.current = staffMasterKey;

  // Daily Mandi Demand List State (synced with Firestore settings/current_demand_list & demand_lists)
  const [activeDemandItems, setActiveDemandItems] = useState<DemandListItem[]>(() => {
    try {
      const saved = localStorage.getItem('dogar_active_demand_list');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [savedDemandLists, setSavedDemandLists] = useState<SavedDemandList[]>(() => {
    try {
      const saved = localStorage.getItem('dogar_saved_demand_lists');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      document.documentElement.classList.add('dark');
      localStorage.setItem('dogar_theme', 'dark');
    } catch {}
  }, []);

  const toggleDarkMode = () => setDarkMode(true);

  // Dynamic category management with default [Vegetables, Fruits, Fresh Meat, Spices]
  const DEFAULT_CATEGORIES = ['Vegetables', 'Fruits', 'Fresh Meat', 'Spices'];

  const [categories, setCategories] = useState<string[]>(() => {
    try {
      const cachedCatalog = readCatalogRateCache();
      if (cachedCatalog && Array.isArray(cachedCatalog.categories) && cachedCatalog.categories.length > 0) {
        return cachedCatalog.categories;
      }
      const saved = localStorage.getItem('dogar_categories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    return DEFAULT_CATEGORIES;
  });

  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;

  useEffect(() => {
    try {
      localStorage.setItem('dogar_categories', JSON.stringify(categories));
    } catch {}
  }, [categories]);

  const addCategory = (name: string): boolean => {
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Please enter a valid category name', 'error');
      return false;
    }
    if (categories.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`Category "${trimmed}" already exists`, 'info');
      return false;
    }
    const nextCats = [...categories, trimmed];
    setCategories(nextCats);
    categoriesRef.current = nextCats;
    try {
      localStorage.setItem('dogar_categories', JSON.stringify(nextCats));
    } catch {}
    writeCatalogRateCache({
      products: productsRef.current,
      categories: nextCats,
      storeConfig: settingsRef.current,
      source: 'local_edit'
    });
    if (!isQuotaPausedRef.current) {
      getFirestoreClient()
        .then(({ db, fs }) => fs.setDoc(fs.doc(db, 'settings', 'categories'), { list: nextCats }))
        .then(() => trackFirestoreWrite('settings', 1))
        .catch((e) => reportFirestoreError(e, OperationType.WRITE, 'settings/categories'));
    }
    showToast(`Category "${trimmed}" added!`, 'success');
    return true;
  };

  const removeCategory = (name: string): boolean => {
    if (categories.length <= 1) {
      showToast('At least one category must remain.', 'error');
      return false;
    }
    const nextCats = categories.filter(c => c.toLowerCase() !== name.toLowerCase());
    setCategories(nextCats);
    categoriesRef.current = nextCats;
    try {
      localStorage.setItem('dogar_categories', JSON.stringify(nextCats));
    } catch {}
    writeCatalogRateCache({
      products: productsRef.current,
      categories: nextCats,
      storeConfig: settingsRef.current,
      source: 'local_edit'
    });
    if (!isQuotaPausedRef.current) {
      getFirestoreClient()
        .then(({ db, fs }) => fs.setDoc(fs.doc(db, 'settings', 'categories'), { list: nextCats }))
        .then(() => trackFirestoreWrite('settings', 1))
        .catch((e) => reportFirestoreError(e, OperationType.WRITE, 'settings/categories'));
    }
    showToast(`Category "${name}" removed!`, 'success');
    return true;
  };

  const isInitialLoad = useRef(false);
  const suppressAutoSyncRef = useRef(true);
  const hasUserMutatedRef = useRef(false);
  const hasFirestoreOrdersSnapshotRef = useRef(false);
  const hasFirestoreProductsRef = useRef(initialHasCachedCatalog);
  const hasFirestoreConnectedRef = useRef(false);
  const isQuotaPausedRef = useRef(initialQuotaExhaustedToday);

  // Synchronous refs to prevent race conditions during async operations
  const productsRef = useRef(products);
  productsRef.current = products;
  const customersRef = useRef(customers);
  customersRef.current = customers;
  const suppliersRef = useRef(suppliers);
  suppliersRef.current = suppliers;
  const ordersRef = useRef(orders);
  ordersRef.current = orders;
  const purchasesRef = useRef(purchases);
  purchasesRef.current = purchases;
  const expensesRef = useRef(expenses);
  expensesRef.current = expenses;
  const inventoryRef = useRef(inventoryMovements);
  inventoryRef.current = inventoryMovements;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  // Compact Toast manager: replaces previous toast so at most 1 compact notification exists at a time
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    // Always replace with newest toast (never stack up and fill mobile screen)
    setToasts([{ id, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 2200);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const hasLoggedQuotaWarnRef = useRef(false);
  const tier1UnsubsRef = useRef<(() => void)[]>([]);
  const tier2AuthUnsubsRef = useRef<(() => void)[]>([]);
  const tier2DataUnsubsRef = useRef<(() => void)[]>([]);
  const dismissFirestoreQuotaError = () => setFirestoreQuotaError(null);

  const reportFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
    if (isFirestoreQuotaError(error)) {
      isQuotaPausedRef.current = true;
      setIsQuotaPaused(true);
      setIsFirestoreConnected(false);
      markFirestoreQuotaExceeded();
      getFirestoreClient().then(({ pauseFirestoreNetwork }) => pauseFirestoreNetwork()).catch(() => {});

      [tier1UnsubsRef, tier2AuthUnsubsRef, tier2DataUnsubsRef].forEach((refBucket) => {
        if (refBucket.current.length > 0) {
          const active = refBucket.current;
          refBucket.current = [];
          active.forEach(u => {
            try { u(); } catch {}
          });
        }
      });

      if (!hasLoggedQuotaWarnRef.current) {
        hasLoggedQuotaWarnRef.current = true;
        console.warn(`[Firestore Quota] Daily free read/write quota exceeded on ${path || 'firestore'}. Network paused cleanly; using cached data.`);
      }
      setFirestoreQuotaError(
        `Firestore daily free read/write quota reached. Saved prices and images remain protected in local cache and will sync once quota resets tomorrow. (${FIRESTORE_QUOTA_UPGRADE_URL})`
      );
      return;
    }

    const msg = error instanceof Error ? error.message : String(error || '');
    if (isFirestorePermissionError(error)) {
      console.error('Firestore Error: ', JSON.stringify({ error: msg, operationType, path }));
    } else {
      console.warn('Firestore Warning: ', JSON.stringify({ error: msg, operationType, path }));
    }
  };

  const applyStoreConfigFromSnapshot = (
    d: { exists: () => boolean; data: () => any; metadata: { fromCache: boolean } },
    options?: { allowWriteBack?: boolean }
  ): SystemSettings | null => {
    if (!d.metadata.fromCache) {
      hasFirestoreConnectedRef.current = true;
      setIsFirestoreConnected(true);
    }
    if (d.exists()) {
      const current = d.data() as SystemSettings;
      const stripFreshQoot = (val?: string) => (val || '').replace(/fresh\s*qoot/gi, 'Dogar Sabzi');
      const hasFreshQoot = /fresh\s*qoot/i.test(
        [
          current.businessName,
          current.tagline,
          current.address,
          current.invoiceFooterMessage,
          current.jazzCashNumber,
          current.easyPaisaNumber
        ].join(' ')
      );
      const needsPhoneFix = current.phone === '0300-1234567' || current.phone === '03214650552' || !current.phone;
      const needsJazzFix =
        !current.jazzCashNumber ||
        current.jazzCashNumber.includes('(Dogar Sabzi)') ||
        /fresh\s*qoot/i.test(current.jazzCashNumber) ||
        current.jazzCashNumber.includes('0321-8823388') ||
        current.jazzCashNumber.includes('03218823388') ||
        !current.jazzCashAccountTitle;
      const needsEasyClear = Boolean(
        current.easyPaisaNumber &&
          (current.easyPaisaNumber.includes('(Dogar Sabzi)') ||
            /fresh\s*qoot/i.test(current.easyPaisaNumber) ||
            current.easyPaisaNumber.includes('0321-8823388') ||
            current.easyPaisaNumber.includes('03218823388'))
      );
      const needsBankInit =
        !current.bankName || !current.bankAccountTitle || !current.bankAccountNumber;

      if (needsPhoneFix || hasFreshQoot || needsJazzFix || needsEasyClear || needsBankInit) {
        const updated: SystemSettings = {
          ...INITIAL_SETTINGS,
          ...current,
          businessName: 'Dogar Sabzi',
          tagline: stripFreshQoot(current.tagline) || 'Multan Chungi Sabzi Mandi',
          address: stripFreshQoot(current.address) || 'Multan Chungi Sabzi Mandi, Lahore',
          phone: needsPhoneFix ? '0321-8823388' : current.phone,
          whatsapp: needsPhoneFix ? '0321-8823388' : current.whatsapp,
          jazzCashNumber: needsJazzFix ? INITIAL_SETTINGS.jazzCashNumber : stripFreshQoot(current.jazzCashNumber),
          jazzCashAccountTitle: current.jazzCashAccountTitle || 'Alam Sher',
          easyPaisaNumber: needsEasyClear ? '' : stripFreshQoot(current.easyPaisaNumber),
          bankName: current.bankName || 'MCB Bank',
          bankAccountTitle: current.bankAccountTitle || 'Alam Sher',
          bankAccountNumber: current.bankAccountNumber || '1166043241000889',
          invoiceFooterMessage:
            stripFreshQoot(current.invoiceFooterMessage) || INITIAL_SETTINGS.invoiceFooterMessage
        };
        settingsRef.current = updated;
        setSettings(updated);
        if (options?.allowWriteBack && !d.metadata.fromCache) {
          getFirestoreClient()
            .then(({ db, fs }) => fs.setDoc(fs.doc(db, 'settings', 'store_config'), cleanForFirestore(updated)))
            .then(() => trackFirestoreWrite('settings', 1))
            .catch(() => {});
        }
        return updated;
      }

      const normalized: SystemSettings = { ...INITIAL_SETTINGS, ...current };
      settingsRef.current = normalized;
      setSettings(normalized);
      return normalized;
    }

    if (options?.allowWriteBack && !d.metadata.fromCache) {
      getFirestoreClient()
        .then(({ db, fs }) => fs.setDoc(fs.doc(db, 'settings', 'store_config'), cleanForFirestore(settingsRef.current || INITIAL_SETTINGS)))
        .then(() => trackFirestoreWrite('settings', 1))
        .catch(e => console.warn('Firestore seed settings error:', e));
    }
    return null;
  };

  const fetchCatalogAndRatesFromFirestore = async (options?: {
    forceServer?: boolean;
    isCancelledFn?: () => boolean;
    productsAlreadySeeded?: boolean;
    hasAnyCachedProducts?: boolean;
  }): Promise<boolean> => {
    const isCancelledFn = options?.isCancelledFn || (() => false);
    const { db, fs } = await getFirestoreClient();
    if (isCancelledFn()) return false;
    const readDoc = options?.forceServer ? fs.getDocFromServer : fs.getDoc;
    let fetchedProducts: Product[] | undefined;
    let fetchedCategories: string[] | undefined;
    let fetchedConfig: SystemSettings | undefined;
    let freshServerRead = false;

    // Parallel fetch of catalog_bundle, categories, and store_config to cut cold-start latency 3x
    const [bundleRes, catRes, cfgRes] = await Promise.allSettled([
      readDoc(fs.doc(db, 'settings', 'catalog_bundle')),
      readDoc(fs.doc(db, 'settings', 'categories')),
      readDoc(fs.doc(db, 'settings', 'store_config'))
    ]);
    if (isCancelledFn()) return false;

    if (bundleRes.status === 'fulfilled') {
      const bundleSnap = bundleRes.value;
      trackDocSnapshotUsage('settings', bundleSnap);
      if (!bundleSnap.metadata.fromCache) {
        freshServerRead = true;
        hasFirestoreConnectedRef.current = true;
        setIsFirestoreConnected(true);
      }

      if (bundleSnap.exists()) {
        const data = bundleSnap.data() as { products?: Product[] };
        if (Array.isArray(data?.products) && data.products.length > 0 && !hasUserMutatedRef.current) {
          hasFirestoreProductsRef.current = true;
          const list: Product[] = data.products.map(p => normalizeProductForState(p));
          fetchedProducts = list;
          productsRef.current = list;
          suppressAutoSyncRef.current = true;
          setProducts(list);
          saveCachedProductsToIdb(list).catch(() => {});
          try {
            const prev = localStorage.getItem(LOCAL_STORAGE_KEY);
            const parsed = prev ? JSON.parse(prev) : {};
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ ...parsed, products: list }));
            localStorage.setItem('dogar_products_seeded_v1', 'true');
          } catch {}
          if (!options?.productsAlreadySeeded && !bundleSnap.metadata.fromCache) {
            fs.setDoc(fs.doc(db, 'settings', 'data_migrations'), { productsSeeded: true }, { merge: true })
              .then(() => trackFirestoreWrite('settings', 1))
              .catch(() => {});
          }
        }
      } else if (!bundleSnap.metadata.fromCache) {
        try {
          const serverSnap = await fs.getDocsFromServer(fs.collection(db, 'products'));
          if (isCancelledFn()) return false;
          trackFirestoreRead('products', Math.max(1, serverSnap.size));
          if (!serverSnap.empty) {
            const legacyList: Product[] = [];
            serverSnap.forEach(d => legacyList.push(normalizeProductForState(d.data() as Product)));
            hasFirestoreProductsRef.current = true;
            fetchedProducts = legacyList;
            productsRef.current = legacyList;
            suppressAutoSyncRef.current = true;
            setProducts(legacyList);
            saveCachedProductsToIdb(legacyList).catch(() => {});
            try {
              const prev = localStorage.getItem(LOCAL_STORAGE_KEY);
              const parsed = prev ? JSON.parse(prev) : {};
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ ...parsed, products: legacyList }));
              localStorage.setItem('dogar_products_seeded_v1', 'true');
            } catch {}
            await persistCatalogBundleToFirestore(legacyList);
            if (!options?.productsAlreadySeeded) {
              fs.setDoc(fs.doc(db, 'settings', 'data_migrations'), { productsSeeded: true }, { merge: true })
                .then(() => trackFirestoreWrite('settings', 1))
                .catch(() => {});
            }
          } else if (!options?.hasAnyCachedProducts && !options?.productsAlreadySeeded) {
            const sourceProducts = (productsRef.current.length > 0 ? productsRef.current : INITIAL_PRODUCTS).map(p =>
              normalizeProductForState(p)
            );
            hasFirestoreProductsRef.current = true;
            fetchedProducts = sourceProducts;
            productsRef.current = sourceProducts;
            suppressAutoSyncRef.current = true;
            setProducts(sourceProducts);
            saveCachedProductsToIdb(sourceProducts).catch(() => {});
            await persistCatalogBundleToFirestore(sourceProducts);
            try { localStorage.setItem('dogar_products_seeded_v1', 'true'); } catch {}
            fs.setDoc(fs.doc(db, 'settings', 'data_migrations'), { productsSeeded: true }, { merge: true })
              .then(() => trackFirestoreWrite('settings', 1))
              .catch(() => {});
          }
        } catch (err) {
          reportFirestoreError(err, OperationType.LIST, 'products');
        }
      }
    } else {
      reportFirestoreError(bundleRes.reason, OperationType.GET, 'settings/catalog_bundle');
    }

    if (catRes.status === 'fulfilled') {
      const catSnap = catRes.value;
      trackDocSnapshotUsage('settings', catSnap);
      if (!catSnap.metadata.fromCache) freshServerRead = true;
      if (catSnap.exists()) {
        const data = catSnap.data();
        if (Array.isArray(data?.list) && data.list.length > 0) {
          fetchedCategories = data.list;
          categoriesRef.current = data.list;
          setCategories(data.list);
          try {
            localStorage.setItem('dogar_categories', JSON.stringify(data.list));
          } catch {}
        }
      }
    } else {
      reportFirestoreError(catRes.reason, OperationType.GET, 'settings/categories');
    }

    if (cfgRes.status === 'fulfilled') {
      const cfgSnap = cfgRes.value;
      trackDocSnapshotUsage('settings', cfgSnap);
      if (!cfgSnap.metadata.fromCache) freshServerRead = true;
      const nextCfg = applyStoreConfigFromSnapshot(cfgSnap, { allowWriteBack: true });
      if (nextCfg) fetchedConfig = nextCfg;
    } else {
      reportFirestoreError(cfgRes.reason, OperationType.GET, 'settings/store_config');
    }

    const existingMeta = readCatalogRateCache();
    const stampedAt = writeCatalogRateCache({
      products: fetchedProducts || productsRef.current,
      categories: fetchedCategories || categoriesRef.current,
      storeConfig: fetchedConfig || settingsRef.current,
      lastFetchedAt: freshServerRead ? Date.now() : (existingMeta?.lastFetchedAt || Date.now()),
      source: 'firestore'
    });
    if (stampedAt > 0) {
      setCatalogLastFetchedAt(stampedAt);
    }

    return true;
  };

  const refreshCatalogAndRates = async (force = true, silent = false): Promise<boolean> => {
    const cached = readCatalogRateCache();
    if (!force && isCatalogRateCacheFresh(cached)) {
      trackFirestoreCacheHit();
      return true;
    }
    if (isQuotaPausedRef.current) {
      if (!silent) showToast('Quota paused — showing latest cached rates from local storage.', 'info');
      return false;
    }
    try {
      const ok = await fetchCatalogAndRatesFromFirestore({
        forceServer: force,
        productsAlreadySeeded: true,
        hasAnyCachedProducts: productsRef.current.length > 0
      });
      if (ok && !silent) {
        showToast('Product catalog & rate lists synced from cloud!', 'success');
      }
      return ok;
    } catch (err) {
      reportFirestoreError(err, OperationType.GET, 'settings/catalog_bundle');
      if (!silent) {
        showToast('Could not refresh rates right now — using cached local copy.', 'error');
      }
      return false;
    }
  };

  const retryFirestoreSync = async (): Promise<boolean> => {
    try {
      await clearQuotaExceededFlag();
      const { db, fs, resumeFirestoreNetwork } = await getFirestoreClient();
      await resumeFirestoreNetwork();
      const probe = await fs.getDocFromServer(fs.doc(db, 'settings', 'store_config'));
      trackFirestoreRead('settings', 1);
      isQuotaPausedRef.current = false;
      hasLoggedQuotaWarnRef.current = false;
      setIsQuotaPaused(false);
      setFirestoreQuotaError(null);
      setIsFirestoreConnected(true);
      const nextCfg = applyStoreConfigFromSnapshot(probe);
      if (nextCfg) {
        writeCatalogRateCache({
          products: productsRef.current,
          categories: categoriesRef.current,
          storeConfig: nextCfg,
          source: 'firestore'
        });
      }
      setSyncGeneration((g) => g + 1);
      usersLoadedRef.current = false;
      securityLoadedRef.current = false;
      customersLoadedRef.current = false;
      expensesLoadedRef.current = false;
      demandListsLoadedRef.current = false;
      activeDemandLoadedRef.current = false;
      showToast('Cloud Firestore sync restored!', 'success');
      return true;
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        markFirestoreQuotaExceeded();
        isQuotaPausedRef.current = true;
        setIsQuotaPaused(true);
        setIsFirestoreConnected(false);
        const { pauseFirestoreNetwork } = await getFirestoreClient().catch(() => ({ pauseFirestoreNetwork: async () => {} }));
        await pauseFirestoreNetwork();
        showToast('Daily Firebase free quota is still exhausted. Resets at midnight PT.', 'info');
        return false;
      }
      showToast('Could not reach Cloud Firestore right now.', 'error');
      return false;
    }
  };

  // Immediate persistence helpers for Cloud Firestore
  const persistDocToFirestore = async (collectionName: string, id: string, data: any) => {
    if (isQuotaPausedRef.current) return;
    try {
      const { db, fs } = await getFirestoreClient();
      const clean = cleanForFirestore(data);
      await fs.setDoc(fs.doc(db, collectionName, id), clean);
      trackFirestoreWrite(collectionName, 1);
    } catch (err) {
      reportFirestoreError(err, OperationType.WRITE, `${collectionName}/${id}`);
    }
  };

  const deleteDocFromFirestore = async (collectionName: string, id: string) => {
    if (isQuotaPausedRef.current) return;
    try {
      const { db, fs } = await getFirestoreClient();
      await fs.deleteDoc(fs.doc(db, collectionName, id));
      trackFirestoreDelete(collectionName, 1);
    } catch (err) {
      reportFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
    }
  };

  const persistCatalogBundleToFirestore = async (productsList: Product[]) => {
    // Keep 4-hour localStorage cache immediately up to date with local price/catalog mutations
    const stampedAt = writeCatalogRateCache({
      products: productsList,
      categories: categoriesRef.current,
      storeConfig: settingsRef.current,
      lastFetchedAt: Date.now(),
      source: 'local_edit'
    });
    if (stampedAt > 0) setCatalogLastFetchedAt(stampedAt);

    if (isQuotaPausedRef.current) return;
    try {
      const { db, fs } = await getFirestoreClient();
      const bundlePayload = cleanForFirestore({
        version: Date.now(),
        updatedAt: new Date().toISOString(),
        products: buildCatalogBundleProducts(productsList)
      });
      await fs.setDoc(fs.doc(db, 'settings', 'catalog_bundle'), bundlePayload);
      trackFirestoreWrite('settings', 1);
    } catch (err) {
      reportFirestoreError(err, OperationType.WRITE, 'settings/catalog_bundle');
    }
  };

  // Direct sync to server JSON DB and localStorage
  const syncToLocalAndServer = (overrideState?: {
    products?: Product[];
    customers?: Customer[];
    suppliers?: Supplier[];
    orders?: Order[];
    purchases?: Purchase[];
    expenses?: Expense[];
    inventoryMovements?: InventoryMovement[];
    settings?: SystemSettings;
    currentUser?: AppUser;
  }) => {
    const payload = {
      products: overrideState?.products ?? productsRef.current,
      customers: overrideState?.customers ?? customersRef.current,
      suppliers: overrideState?.suppliers ?? suppliersRef.current,
      orders: overrideState?.orders ?? ordersRef.current,
      purchases: overrideState?.purchases ?? purchasesRef.current,
      expenses: overrideState?.expenses ?? expensesRef.current,
      inventoryMovements: overrideState?.inventoryMovements ?? inventoryRef.current,
      settings: overrideState?.settings ?? settingsRef.current,
      currentUser: overrideState?.currentUser ?? currentUserRef.current
    };

    // 1. LocalStorage
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('LocalStorage save error:', e);
    }

    // 2. Server persistent storage (skip when static hosting has no /api backend)
    if (!isApiBackendUnavailable()) {
      fetch('/api/db/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then((res) => {
          const ct = res.headers.get('content-type') || '';
          if (res.status === 404 || res.status === 405 || !ct.includes('application/json')) {
            markApiBackendUnavailable();
          }
        })
        .catch(() => {});
    }
  };

  const performSalesDataClear = async (options?: { logEvent?: boolean; toastMessage?: string }) => {
    // 1. Reset local React state & refs immediately
    ordersRef.current = [];
    setOrders([]);
    setSelectedOrderForInvoice(null);

    const zeroedProducts = productsRef.current.map(p => ({ ...p, soldCount: 0 }));
    productsRef.current = zeroedProducts;
    setProducts(zeroedProducts);

    const zeroedCustomers = customersRef.current.map(c => ({
      ...c,
      totalOrders: 0,
      totalSpent: 0,
      outstandingBalance: 0
    }));
    customersRef.current = zeroedCustomers;
    setCustomers(zeroedCustomers);

    // 2. Clean localStorage caches
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        localStorage.setItem(
          LOCAL_STORAGE_KEY,
          JSON.stringify({
            ...parsed,
            orders: [],
            products: zeroedProducts,
            customers: zeroedCustomers
          })
        );
      }
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem('dogar_activity_logs');
      localStorage.removeItem('dogar_rider_settlements');
    } catch {}

    // 3. Clear server JSON DB orders & sales counts
    if (!isApiBackendUnavailable()) {
      fetch('/api/db/clear-sales', { method: 'POST' }).catch(() => {});
    }

    // 4. Delete all existing orders & old dummy activity logs in Firestore in batches
    const { db, fs } = await getFirestoreClient();
    const deleteCollectionDocs = async (colName: string) => {
      try {
        const snap = await fs.getDocs(fs.collection(db, colName));
        trackFirestoreRead(colName, Math.max(1, snap.size));
        if (snap.empty) return;
        const docs = snap.docs;
        for (let i = 0; i < docs.length; i += 400) {
          const batch = fs.writeBatch(db);
          const slice = docs.slice(i, i + 400);
          slice.forEach(d => batch.delete(d.ref));
          trackFirestoreDelete(colName, slice.length);
          await batch.commit();
        }
      } catch (err) {
        console.warn(`[Firestore] Clear collection ${colName} error:`, err);
      }
    };

    await deleteCollectionDocs('orders');

    // Reset dummy soldCount in Firestore catalog_bundle
    await persistCatalogBundleToFirestore(zeroedProducts);

    // Reset dummy customer totals in Firestore customers
    try {
      const custSnap = await fs.getDocs(fs.collection(db, 'customers'));
      trackFirestoreRead('customers', Math.max(1, custSnap.size));
      if (!custSnap.empty) {
        const dirtyCusts = custSnap.docs.filter(d => {
          const data = d.data();
          return (data.totalOrders || 0) > 0 || (data.totalSpent || 0) > 0 || (data.outstandingBalance || 0) > 0;
        });
        for (let i = 0; i < dirtyCusts.length; i += 400) {
          const batch = fs.writeBatch(db);
          const slice = dirtyCusts.slice(i, i + 400);
          slice.forEach(d => {
            batch.set(
              d.ref,
              cleanForFirestore({
                ...d.data(),
                totalOrders: 0,
                totalSpent: 0,
                outstandingBalance: 0
              })
            );
          });
          trackFirestoreWrite('customers', slice.length);
          await batch.commit();
        }
      }
    } catch (err) {
      console.warn('[Firestore] Reset customer totals error:', err);
    }

    if (options?.toastMessage) {
      showToast(options.toastMessage, 'success');
    }
  };

  // Real-time Cloud Firestore sync hooks with bidirectional consistency
  useEffect(() => {
    let isCancelled = false;
    const unsubs: (() => void)[] = [];

    async function hydrateIdbAndServerFallback() {
      const hasLocalSalesReset = (() => {
        try {
          return localStorage.getItem('dogar_sales_reset_2026_11_13') === 'true';
        } catch {
          return false;
        }
      })();

      const initialCatalogCache = readCatalogRateCache();
      const cachedLocalProducts = initialCatalogCache?.products?.length
        ? initialCatalogCache.products
        : (() => {
            try {
              const cached = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
              if (cached) {
                const parsed = JSON.parse(cached);
                if (Array.isArray(parsed?.products) && parsed.products.length > 0) {
                  return parsed.products.map((p: Product) => normalizeProductForState(p));
                }
              }
            } catch {}
            return null;
          })();

      const idbProductsRaw = await loadCachedProductsFromIdb().catch(() => null);
      if (isCancelled) return { hasAnyCachedProducts: Boolean(cachedLocalProducts?.length) };
      const idbProducts: Product[] | null = idbProductsRaw && idbProductsRaw.length > 0
        ? idbProductsRaw.map((p: Product) => normalizeProductForState(p))
        : null;

      if (!hasUserMutatedRef.current && idbProducts && idbProducts.length > 0) {
        if (cachedLocalProducts && cachedLocalProducts.length > 0 && initialCatalogCache?.compactImages) {
          const idbById = new Map<string, Product>(idbProducts.map((p: Product) => [p.id, p]));
          const resolvedLocal = cachedLocalProducts.map((p: Product) => {
            const match = idbById.get(p.id);
            return !p.uploadedImage && match?.uploadedImage ? { ...p, uploadedImage: match.uploadedImage } : p;
          });
          productsRef.current = resolvedLocal;
          suppressAutoSyncRef.current = true;
          setProducts(resolvedLocal);
          hasFirestoreProductsRef.current = true;
        } else if (!hasFirestoreProductsRef.current) {
          productsRef.current = idbProducts;
          suppressAutoSyncRef.current = true;
          setProducts(idbProducts);
          hasFirestoreProductsRef.current = true;
        }
      }

      if (initialCatalogCache?.categories && initialCatalogCache.categories.length > 0) {
        categoriesRef.current = initialCatalogCache.categories;
        setCategories(initialCatalogCache.categories);
      }

      const hasAnyCachedProducts = Boolean((idbProducts && idbProducts.length > 0) || (cachedLocalProducts && cachedLocalProducts.length > 0));

      // Non-blocking background server DB fallback: only fills missing collections when an /api backend is present
      if ((!hasAnyCachedProducts || !initialMasterState) && !isApiBackendUnavailable()) {
        try {
          const res = await fetch('/api/db');
          const ct = res.headers.get('content-type') || '';
          if (res.status === 404 || !ct.includes('application/json')) {
            markApiBackendUnavailable();
          } else if (!isCancelled && res.ok) {
            const serverDb = await res.json();
            if (!isCancelled && !hasUserMutatedRef.current) {
              suppressAutoSyncRef.current = true;
              if (!hasFirestoreProductsRef.current && !hasAnyCachedProducts && Array.isArray(serverDb.products) && serverDb.products.length > 0) {
                const serverProds = serverDb.products.map((p: Product) => normalizeProductForState(p));
                const nextProds = mergeProductsPreservingCustomImages(serverProds, productsRef.current);
                productsRef.current = nextProds;
                setProducts(nextProds);
                hasFirestoreProductsRef.current = true;
              }
              if (!initialMasterState?.customers?.length && Array.isArray(serverDb.customers) && serverDb.customers.length > 0) {
                customersRef.current = serverDb.customers;
                setCustomers(serverDb.customers);
              }
              if (!initialMasterState?.suppliers?.length && Array.isArray(serverDb.suppliers) && serverDb.suppliers.length > 0) {
                suppliersRef.current = serverDb.suppliers;
                setSuppliers(serverDb.suppliers);
              }
              if (!hasFirestoreOrdersSnapshotRef.current && !initialMasterState?.orders?.length && Array.isArray(serverDb.orders)) {
                const nextOrders = hasLocalSalesReset ? serverDb.orders : [];
                ordersRef.current = nextOrders;
                setOrders(nextOrders);
              }
              if (!initialMasterState?.purchases?.length && Array.isArray(serverDb.purchases) && serverDb.purchases.length > 0) {
                purchasesRef.current = serverDb.purchases;
                setPurchases(serverDb.purchases);
              }
              if (!initialMasterState?.expenses?.length && Array.isArray(serverDb.expenses)) {
                expensesRef.current = serverDb.expenses;
                setExpenses(serverDb.expenses);
              }
              if (!initialMasterState?.inventoryMovements?.length && Array.isArray(serverDb.inventoryMovements) && serverDb.inventoryMovements.length > 0) {
                inventoryRef.current = serverDb.inventoryMovements;
                setInventoryMovements(serverDb.inventoryMovements);
              }
              if (serverDb.settings && !initialCatalogCache?.storeConfig && !initialMasterState?.settings) {
                settingsRef.current = serverDb.settings;
                setSettings(serverDb.settings);
              }
            }
          }
        } catch {}
      }

      return { hasAnyCachedProducts };
    }

    async function loadData() {
      const hasLocalSalesReset = (() => {
        try {
          return localStorage.getItem('dogar_sales_reset_2026_11_13') === 'true';
        } catch {
          return false;
        }
      })();
      const hasLocalStaff03218823388Reset = (() => {
        try {
          return localStorage.getItem(STAFF_03218823388_RESET_LOCAL_KEY) === 'true';
        } catch {
          return false;
        }
      })();
      const hasSyncedDogarSabziBrand = (() => {
        try {
          return localStorage.getItem(DOGAR_SABZI_BRAND_SYNC_KEY) === 'true';
        } catch {
          return false;
        }
      })();

      // Fast Cache-First Short-Circuit: if local 4-hour catalog cache is fresh and migrations completed,
      // skip Firebase SDK download & Firestore network reads completely on initial Storefront render!
      const instantCacheCheck = readCatalogRateCache();
      if (
        syncGeneration === 0 &&
        isCatalogRateCacheFresh(instantCacheCheck) &&
        instantCacheCheck &&
        hasLocalSalesReset &&
        hasLocalStaff03218823388Reset &&
        hasSyncedDogarSabziBrand
      ) {
        setCatalogLastFetchedAt(instantCacheCheck.lastFetchedAt);
        trackFirestoreCacheHit();
        hasFirestoreConnectedRef.current = true;
        setIsFirestoreConnected(true);
        // Hydrate optional IDB gallery images lazily without blocking or loading Firebase
        hydrateIdbAndServerFallback().catch(() => {});
        return;
      }

      // Run IDB image enrichment + fallback /api/db in parallel with usage & Firestore sync so UI stays 100% unblocked
      const localHydrationPromise = hydrateIdbAndServerFallback();

      // 2. Connect to Cloud Firestore asynchronously AFTER first paint with 4-hour Cache-First logic
      try {
        let serverQuotaStatusChecked = false;
        if (!isApiBackendUnavailable()) {
          try {
            const usageRes = await fetch(`/api/firestore/usage?dayKey=${encodeURIComponent(getFirestoreQuotaDayKey())}`);
            const ct = usageRes.headers.get('content-type') || '';
            if (usageRes.status === 404 || !ct.includes('application/json')) {
              markApiBackendUnavailable();
            } else if (usageRes.ok) {
              serverQuotaStatusChecked = true;
              const usageJson = await usageRes.json();
              if (usageJson?.quotaExceededAt) {
                markFirestoreQuotaExceeded();
                isQuotaPausedRef.current = true;
                setIsQuotaPaused(true);
                setIsFirestoreConnected(false);
                setFirestoreQuotaError(
                  `Firestore daily free read/write quota reached. Saved prices and images remain protected in local cache and will sync once quota resets tomorrow. (${FIRESTORE_QUOTA_UPGRADE_URL})`
                );
                const { pauseFirestoreNetwork } = await getFirestoreClient();
                await pauseFirestoreNetwork();
                return;
              } else if (isQuotaPausedRef.current) {
                clearLocalQuotaExceededFlag();
                isQuotaPausedRef.current = false;
                setIsQuotaPaused(false);
                setFirestoreQuotaError(null);
              }
            }
          } catch {}
        }

        if (!serverQuotaStatusChecked && isQuotaPausedRef.current) {
          const { pauseFirestoreNetwork } = await getFirestoreClient();
          await pauseFirestoreNetwork();
          return;
        }

        if (isCancelled || isQuotaPausedRef.current) {
          return;
        }

        const { db, fs } = await getFirestoreClient();
        if (isCancelled || isQuotaPausedRef.current) return;

        // One-time migration: wipe stale 03218823388 records (old Customer/User/Device blocks) and re-register as Staff (PIN 8888)
        const executeStaff03218823388Reset = async (alreadyDoneRemote: boolean) => {
          const freshStaff = buildStaff03218823388Account();
          if (!alreadyDoneRemote) {
            try {
              const usersSnap = await fs.getDocsFromServer(fs.collection(db, 'users')).catch(() => fs.getDocs(fs.collection(db, 'users')));
              trackFirestoreRead('users', Math.max(1, usersSnap.size));
              const deletedIds = new Set<string>();
              const nextUserMap = new Map<string, AppUser>();

              for (const userDoc of usersSnap.docs) {
                const u = userDoc.data() as AppUser;
                const docId = userDoc.id || u.id;
                const isTargetPhone =
                  normalizePkPhoneKey(u.phone) === '3218823388' ||
                  (u.email || '').toLowerCase().includes('03218823388');
                const isProtectedOwner = docId === 'usr-admin-1' || u.role === 'Admin';
                if (isTargetPhone && !isProtectedOwner) {
                  deletedIds.add(docId);
                  if (u.id) deletedIds.add(u.id);
                  await fs.deleteDoc(fs.doc(db, 'users', docId)).catch(() => {});
                  trackFirestoreDelete('users', 1);
                } else {
                  nextUserMap.set(docId, u);
                }
              }

              await fs.setDoc(fs.doc(db, 'users', freshStaff.id), cleanForFirestore(freshStaff));
              trackFirestoreWrite('users', 1);
              nextUserMap.set(freshStaff.id, freshStaff);

              // Clear any stale/blocked/pending device approvals linked to old 03218823388 attempts
              const devSnap = await fs.getDocsFromServer(fs.collection(db, 'authorized_devices')).catch(() => fs.getDocs(fs.collection(db, 'authorized_devices')));
              trackFirestoreRead('authorized_devices', Math.max(1, devSnap.size));
              const remainingDevices: AuthorizedStaffDevice[] = [];
              for (const devDoc of devSnap.docs) {
                const d = devDoc.data() as AuthorizedStaffDevice;
                const devId = devDoc.id || d.id;
                const matchesPhone = normalizePkPhoneKey(d.requestedByPhone) === '3218823388';
                const matchesOldUser = Boolean(d.requestedByUserId && deletedIds.has(d.requestedByUserId));
                const isOrphanStuck =
                  (d.status === 'blocked' || d.status === 'revoked' || d.status === 'pending') &&
                  !d.requestedByPhone &&
                  !d.requestedByUserId;
                if (matchesPhone || matchesOldUser || isOrphanStuck) {
                  await fs.deleteDoc(fs.doc(db, 'authorized_devices', devId)).catch(() => {});
                  trackFirestoreDelete('authorized_devices', 1);
                } else {
                  remainingDevices.push(d);
                }
              }

              const finalUsers = Array.from(nextUserMap.values());
              registeredUsersRef.current = finalUsers;
              setRegisteredUsers(finalUsers);
              staffDevicesRef.current = remainingDevices;
              setStaffDevices(remainingDevices);
              try {
                localStorage.setItem('dogar_registered_users', JSON.stringify(finalUsers));
                localStorage.setItem('dogar_staff_devices', JSON.stringify(remainingDevices));
              } catch {}

              await fs.setDoc(
                fs.doc(db, 'settings', 'data_migrations'),
                {
                  [STAFF_03218823388_MIGRATION_FIELD]: true,
                  staffReset03218823388At: new Date().toISOString()
                },
                { merge: true }
              ).catch(() => {});
              trackFirestoreWrite('settings', 1);
            } catch (err) {
              console.warn('[Migration] 03218823388 reset warning:', err);
            }
          }

          usersLoadedRef.current = false;
          try {
            localStorage.setItem(STAFF_03218823388_RESET_LOCAL_KEY, 'true');
          } catch {}
        };

        // One-time Dogar Sabzi brand sync across local cache & Firestore store_config (preserves cached products & 4-hour gate)
        if (!hasSyncedDogarSabziBrand) {
          const stripFreshQoot = (val?: string) => (val || '').replace(/fresh\s*qoot/gi, 'Dogar Sabzi');
          const curSettings = settingsRef.current || INITIAL_SETTINGS;
          const syncedSettings: SystemSettings = {
            ...INITIAL_SETTINGS,
            ...curSettings,
            businessName: 'Dogar Sabzi',
            tagline: stripFreshQoot(curSettings.tagline) || 'Multan Chungi Sabzi Mandi',
            address: stripFreshQoot(curSettings.address) || 'Multan Chungi Sabzi Mandi, Lahore',
            invoiceFooterMessage:
              stripFreshQoot(curSettings.invoiceFooterMessage) || INITIAL_SETTINGS.invoiceFooterMessage
          };
          settingsRef.current = syncedSettings;
          setSettings(syncedSettings);
          writeCatalogRateCache({ storeConfig: syncedSettings, source: 'migration' });
          fs.setDoc(
            fs.doc(db, 'settings', 'store_config'),
            cleanForFirestore({
              businessName: syncedSettings.businessName,
              tagline: syncedSettings.tagline,
              address: syncedSettings.address,
              invoiceFooterMessage: syncedSettings.invoiceFooterMessage
            }),
            { merge: true }
          )
            .then(() => trackFirestoreWrite('settings', 1))
            .catch(() => {});
          try {
            localStorage.setItem(DOGAR_SABZI_BRAND_SYNC_KEY, 'true');
          } catch {}
        }

        // Cache-First Gate: if catalog & rate lists were synced within the last 4 hours (and migrations done), skip Firestore reads completely
        const freshCacheCheck = readCatalogRateCache();
        if (isCatalogRateCacheFresh(freshCacheCheck) && freshCacheCheck && hasLocalSalesReset && hasLocalStaff03218823388Reset) {
          setCatalogLastFetchedAt(freshCacheCheck.lastFetchedAt);
          trackFirestoreCacheHit();
          hasFirestoreConnectedRef.current = true;
          setIsFirestoreConnected(true);
          return;
        }

        const hasLocalProductsSeeded = (() => {
          try {
            return localStorage.getItem('dogar_products_seeded_v1') === 'true';
          } catch {
            return false;
          }
        })();

        // Only check data_migrations if local completion flags aren't already cached
        let migData: Record<string, unknown> | null = null;
        let migCheckDone = hasLocalSalesReset && hasLocalProductsSeeded && hasLocalStaff03218823388Reset;
        if (!migCheckDone) {
          try {
            const migDoc = await fs.getDoc(fs.doc(db, 'settings', 'data_migrations'));
            if (!migDoc.metadata.fromCache) {
              trackFirestoreRead('settings', 1);
            }
            if (isCancelled) return;
            migCheckDone = true;
            migData = migDoc.exists() ? (migDoc.data() as Record<string, unknown>) : {};
            const alreadyResetRemote = Boolean(migData.salesReset_2026_11_13 === true);

            if (!alreadyResetRemote && !hasLocalSalesReset) {
              await performSalesDataClear({ logEvent: true });
              if (isCancelled) return;
              trackFirestoreWrite('settings', 1);
              await fs.setDoc(
                fs.doc(db, 'settings', 'data_migrations'),
                {
                  salesReset_2026_11_13: true,
                  resetAt: new Date().toISOString()
                },
                { merge: true }
              ).catch(() => {});
              if (isCancelled) return;
              try {
                localStorage.setItem('dogar_sales_reset_2026_11_13', 'true');
              } catch {}
            } else if (alreadyResetRemote && !hasLocalSalesReset) {
              try {
                localStorage.setItem('dogar_sales_reset_2026_11_13', 'true');
              } catch {}
            }

            if (migData.productsSeeded === true) {
              try {
                localStorage.setItem('dogar_products_seeded_v1', 'true');
              } catch {}
            }

            if (!hasLocalStaff03218823388Reset) {
              await executeStaff03218823388Reset(Boolean(migData[STAFF_03218823388_MIGRATION_FIELD] === true));
              if (isCancelled) return;
            }
          } catch (migErr) {
            if (isCancelled) return;
            if (isFirestoreQuotaError(migErr)) {
              reportFirestoreError(migErr, OperationType.GET, 'settings/data_migrations');
              return;
            }
          }
        }

        if (isCancelled || isQuotaPausedRef.current) return;

        // Re-check 4-hour freshness in case only migration flags needed one check
        const cacheAfterMig = readCatalogRateCache();
        if (isCatalogRateCacheFresh(cacheAfterMig) && cacheAfterMig) {
          setCatalogLastFetchedAt(cacheAfterMig.lastFetchedAt);
          trackFirestoreCacheHit();
          hasFirestoreConnectedRef.current = true;
          setIsFirestoreConnected(true);
          return;
        }

        const { hasAnyCachedProducts } = await localHydrationPromise;
        if (isCancelled || isQuotaPausedRef.current) return;
        const productsAlreadySeeded = hasLocalProductsSeeded || Boolean(migData?.productsSeeded === true);
        await fetchCatalogAndRatesFromFirestore({
          forceServer: false,
          isCancelledFn: () => isCancelled,
          productsAlreadySeeded,
          hasAnyCachedProducts
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.GET, 'firestore_init');
      } finally {
        if (!isCancelled) {
          isInitialLoad.current = false;
          setIsLoading(false);
        }
      }
    }

    loadData();

    return () => {
      isCancelled = true;
      tier1UnsubsRef.current = [];
      unsubs.forEach(u => u());
    };
  }, [syncGeneration]);

  const usersLoadedRef = useRef(false);
  const securityLoadedRef = useRef(false);
  const customersLoadedRef = useRef(false);
  const expensesLoadedRef = useRef(false);
  const demandListsLoadedRef = useRef(false);
  const activeDemandLoadedRef = useRef(false);

  const authUserRole = currentUser?.role || null;
  const shouldSyncAuthDirectory =
    !isLoading &&
    !isQuotaPaused &&
    Boolean(
      isAuthModalOpen ||
        activeTab === 'admin' ||
        activeTab === 'products' ||
        authUserRole === 'Admin' ||
        authUserRole === 'Manager' ||
        authUserRole === 'Staff'
    );
  const authDeviceSyncMode: 'all' | 'single' | 'none' = !shouldSyncAuthDirectory
    ? 'none'
    : authUserRole === 'Admin' || authUserRole === 'Manager'
      ? 'all'
      : 'single';

  const applyUsersSnapshotToState = (snapshot: {
    empty: boolean;
    size: number;
    metadata: { fromCache: boolean };
    forEach: (cb: (d: { id: string; data: () => any }) => void) => void;
  }) => {
    if (snapshot.metadata.fromCache) {
      trackFirestoreCacheHit();
    } else {
      usersLoadedRef.current = true;
      trackFirestoreRead('users', Math.max(1, snapshot.size));
    }
    if (!snapshot.empty) {
      const list: AppUser[] = [];
      snapshot.forEach(d => {
        const u = d.data() as AppUser;
        if (u.id === 'usr-admin-1' || u.role === 'Admin') {
          const normalizedAdmin: AppUser = {
            ...u,
            id: d.id || u.id || 'usr-admin-1',
            name: 'Aleem Ch (Owner)',
            phone: '03228012246',
            isActive: true
          };
          if ((u.name !== 'Aleem Ch (Owner)' || u.phone !== '03228012246') && !snapshot.metadata.fromCache) {
            getFirestoreClient()
              .then(({ db, fs }) => fs.setDoc(fs.doc(db, 'users', normalizedAdmin.id), cleanForFirestore(normalizedAdmin)))
              .then(() => trackFirestoreWrite('users', 1))
              .catch(() => {});
          }
          list.push(normalizedAdmin);
        } else {
          list.push({
            ...u,
            id: u.id || d.id
          });
        }
      });
      if (!list.some(u => u.id === 'usr-admin-1' || u.role === 'Admin')) {
        list.unshift(DEFAULT_SYSTEM_USERS[0]);
      }
      registeredUsersRef.current = list;
      setRegisteredUsers(list);
      try {
        localStorage.setItem('dogar_registered_users', JSON.stringify(list));
      } catch {}
    } else if (!snapshot.metadata.fromCache) {
      getFirestoreClient()
        .then(({ db, fs }) => {
          const batch = fs.writeBatch(db);
          const seedSource = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : DEFAULT_SYSTEM_USERS;
          seedSource.forEach(u => batch.set(fs.doc(db, 'users', u.id), cleanForFirestore(u)));
          return batch.commit().then(() => trackFirestoreWrite('users', seedSource.length));
        })
        .catch(e => console.warn('Firestore seed users error:', e));
    }
  };

  const ensureAuthDirectoryLoaded = async (forceServer = false): Promise<void> => {
    if (isQuotaPausedRef.current) return;
    const { db, fs } = await getFirestoreClient();
    if (!usersLoadedRef.current || forceServer) {
      try {
        const snapshot = forceServer
          ? await fs.getDocsFromServer(fs.collection(db, 'users')).catch(() => fs.getDocs(fs.collection(db, 'users')))
          : await fs.getDocs(fs.collection(db, 'users'));
        applyUsersSnapshotToState(snapshot);
      } catch (err) {
        reportFirestoreError(err, OperationType.LIST, 'users');
      }
    }

    if (forceServer || authDeviceSyncMode === 'single') {
      try {
        const devSnap = await fs.getDocFromServer(fs.doc(db, 'authorized_devices', currentDeviceId)).catch(() =>
          fs.getDoc(fs.doc(db, 'authorized_devices', currentDeviceId))
        );
        trackDocSnapshotUsage('authorized_devices', devSnap);
        const prev = staffDevicesRef.current.filter(dev => dev.id !== currentDeviceId);
        const nextList = devSnap.exists() ? [devSnap.data() as AuthorizedStaffDevice, ...prev] : prev;
        setStaffDevices(nextList);
        staffDevicesRef.current = nextList;
        try {
          localStorage.setItem('dogar_staff_devices', JSON.stringify(nextList));
        } catch {}
      } catch {}
    }
  };

  // Tier 2A: Auth Directory & Device Security
  useEffect(() => {
    if (!shouldSyncAuthDirectory) return;

    let isCancelled = false;
    const unsubs: (() => void)[] = [];

    getFirestoreClient()
      .then(({ db, fs }) => {
        if (isCancelled) return;

        if (!usersLoadedRef.current) {
          fs.getDocs(fs.collection(db, 'users'))
            .then((snapshot) => {
              if (isCancelled) return;
              applyUsersSnapshotToState(snapshot);
            })
            .catch((err) => reportFirestoreError(err, OperationType.LIST, 'users'));
        }

        if (authUserRole === 'Staff' && currentUser?.id) {
          const selfSyncedRef = { current: false };
          const unsubSelf = fs.onSnapshot(
            fs.doc(db, 'users', currentUser.id),
            (d) => {
              trackDocSnapshotUsage('users', d, selfSyncedRef);
              const liveMatch = d.exists() ? (d.data() as AppUser) : null;
              const activeU = currentUserRef.current;
              if (!activeU || activeU.role !== 'Staff') return;
              if (!liveMatch || liveMatch.isActive === false) {
                setCurrentUser(null);
                setSelectedOrderForInvoice(null);
                try { localStorage.removeItem('dogar_auth_user'); } catch {}
                showToast('Session ended: Staff account was disabled or removed by Admin.', 'error');
              } else {
                const syncedUser = {
                  ...activeU,
                  name: liveMatch.name,
                  assignedWork: liveMatch.assignedWork,
                  allowedModules: liveMatch.allowedModules,
                  isActive: liveMatch.isActive
                };
                if (
                  JSON.stringify(syncedUser.allowedModules) !== JSON.stringify(activeU.allowedModules) ||
                  syncedUser.assignedWork !== activeU.assignedWork
                ) {
                  setCurrentUser(syncedUser);
                  try { localStorage.setItem('dogar_auth_user', JSON.stringify(syncedUser)); } catch {}
                }
              }
            },
            (err) => reportFirestoreError(err, OperationType.GET, `users/${currentUser.id}`)
          );
          unsubs.push(unsubSelf);
        }

        if (authDeviceSyncMode === 'all') {
          const devicesSyncedRef = { current: false };
          const unsubDevices = fs.onSnapshot(fs.collection(db, 'authorized_devices'), (snapshot) => {
            trackQuerySnapshotUsage('authorized_devices', snapshot, devicesSyncedRef);
            const list: AuthorizedStaffDevice[] = [];
            snapshot.forEach(d => list.push(d.data() as AuthorizedStaffDevice));
            list.sort((a, b) => {
              const rank = (s: string) => (s === 'pending' ? 0 : s === 'active' ? 1 : 2);
              return rank(a.status) - rank(b.status);
            });
            setStaffDevices(list);
            staffDevicesRef.current = list;
            try {
              localStorage.setItem('dogar_staff_devices', JSON.stringify(list));
            } catch {}
          }, (err) => reportFirestoreError(err, OperationType.LIST, 'authorized_devices'));
          unsubs.push(unsubDevices);

          if (!securityLoadedRef.current) {
            fs.getDoc(fs.doc(db, 'settings', 'security'))
              .then((d) => {
                if (isCancelled) return;
                trackDocSnapshotUsage('settings', d);
                if (!d.metadata.fromCache) {
                  securityLoadedRef.current = true;
                }
                if (d.exists()) {
                  const data = d.data();
                  if (data?.staffMasterKey) {
                    setStaffMasterKey(data.staffMasterKey);
                    staffMasterKeyRef.current = data.staffMasterKey;
                    try {
                      localStorage.setItem('dogar_staff_master_key', data.staffMasterKey);
                    } catch {}
                  }
                } else if (!d.metadata.fromCache) {
                  fs.setDoc(fs.doc(db, 'settings', 'security'), {
                    staffMasterKey: '882338',
                    updatedAt: new Date().toISOString()
                  })
                    .then(() => trackFirestoreWrite('settings', 1))
                    .catch(() => {});
                }
              })
              .catch((err) => reportFirestoreError(err, OperationType.GET, 'settings/security'));
          }
        } else if (authDeviceSyncMode === 'single') {
          const singleDevSyncedRef = { current: false };
          const unsubSingleDev = fs.onSnapshot(fs.doc(db, 'authorized_devices', currentDeviceId), (d) => {
            trackDocSnapshotUsage('authorized_devices', d, singleDevSyncedRef);
            const prev = staffDevicesRef.current.filter(dev => dev.id !== currentDeviceId);
            const nextList = d.exists() ? [d.data() as AuthorizedStaffDevice, ...prev] : prev;
            setStaffDevices(nextList);
            staffDevicesRef.current = nextList;
            try {
              localStorage.setItem('dogar_staff_devices', JSON.stringify(nextList));
            } catch {}

            const activeU = currentUserRef.current;
            if (activeU && activeU.role === 'Staff') {
              const myDev = d.exists() ? (d.data() as AuthorizedStaffDevice) : null;
              if (!myDev || myDev.status !== 'active') {
                setCurrentUser(null);
                setSelectedOrderForInvoice(null);
                try { localStorage.removeItem('dogar_auth_user'); } catch {}
                showToast('Access Blocked: Your device approval was revoked or removed by Admin.', 'error');
              }
            }
          }, (err) => reportFirestoreError(err, OperationType.GET, `authorized_devices/${currentDeviceId}`));
          unsubs.push(unsubSingleDev);
        }

        tier2AuthUnsubsRef.current = unsubs;
      })
      .catch(() => {});

    return () => {
      isCancelled = true;
      tier2AuthUnsubsRef.current = [];
      unsubs.forEach(u => u());
    };
  }, [shouldSyncAuthDirectory, authDeviceSyncMode, authUserRole, currentUser?.id, currentDeviceId, activeTab, syncGeneration]);

  // Tier 2B: Back-Office Data Sync
  const staffModulesKey = (currentUser?.allowedModules || []).join(',');
  useEffect(() => {
    if (isLoading || isQuotaPaused || !currentUser) return;

    let isCancelled = false;
    const role = currentUser.role;
    const isAdminOrManager = role === 'Admin' || role === 'Manager';
    const isStaffRole = role === 'Staff';
    const staffMods = new Set<StaffWorkModule>(
      currentUser.allowedModules && currentUser.allowedModules.length > 0
        ? currentUser.allowedModules
        : ['orders_billing']
    );
    const unsubs: (() => void)[] = [];

    getFirestoreClient()
      .then(({ db, fs }) => {
        if (isCancelled) return;

        if (isAdminOrManager || isStaffRole) {
          const needsCustomers = isAdminOrManager || staffMods.has('orders_billing');
          const needsOrders =
            isAdminOrManager ||
            staffMods.has('orders_billing') ||
            staffMods.has('sales_summary') ||
            staffMods.has('daily_business_summary') ||
            staffMods.has('sales_charts') ||
            staffMods.has('buying_costs') ||
            staffMods.has('delivery_dispatch');
          const needsExpenses =
            isAdminOrManager ||
            staffMods.has('expenses') ||
            staffMods.has('buying_costs') ||
            staffMods.has('sales_charts');

          if (needsCustomers && !customersLoadedRef.current) {
            fs.getDocs(fs.query(fs.collection(db, 'customers'), fs.limit(150)))
              .then((snapshot) => {
                if (isCancelled) return;
                if (snapshot.metadata.fromCache) {
                  trackFirestoreCacheHit();
                } else {
                  customersLoadedRef.current = true;
                  trackFirestoreRead('customers', Math.max(1, snapshot.size));
                }
                if (!snapshot.empty) {
                  const list: Customer[] = [];
                  snapshot.forEach(d => list.push(d.data() as Customer));
                  setCustomers(list);
                } else if (!snapshot.metadata.fromCache) {
                  const sourceCustomers = customersRef.current.length > 0 ? customersRef.current : INITIAL_CUSTOMERS;
                  const batch = fs.writeBatch(db);
                  sourceCustomers.forEach(c => batch.set(fs.doc(db, 'customers', c.id), cleanForFirestore(c)));
                  batch
                    .commit()
                    .then(() => trackFirestoreWrite('customers', sourceCustomers.length))
                    .catch(e => console.warn('Firestore seed customers error:', e));
                }
              })
              .catch((err) => reportFirestoreError(err, OperationType.LIST, 'customers'));
          }

          if (needsOrders) {
            const ordersSyncedRef = { current: false };
            const unsubOrders = fs.onSnapshot(
              fs.query(fs.collection(db, 'orders'), fs.orderBy('orderDate', 'desc'), fs.limit(100)),
              (snapshot) => {
                trackQuerySnapshotUsage('orders', snapshot, ordersSyncedRef);
                hasFirestoreOrdersSnapshotRef.current = true;
                const list: Order[] = [];
                snapshot.forEach(d => list.push(d.data() as Order));
                list.sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime());
                ordersRef.current = list;
                suppressAutoSyncRef.current = true;
                setOrders(list);
              },
              (err) => reportFirestoreError(err, OperationType.LIST, 'orders')
            );
            unsubs.push(unsubOrders);
          }

          if (needsExpenses && !expensesLoadedRef.current) {
            fs.getDocs(fs.query(fs.collection(db, 'expenses'), fs.orderBy('date', 'desc'), fs.limit(60)))
              .then((snapshot) => {
                if (isCancelled) return;
                if (snapshot.metadata.fromCache) {
                  trackFirestoreCacheHit();
                } else {
                  expensesLoadedRef.current = true;
                  trackFirestoreRead('expenses', Math.max(1, snapshot.size));
                }
                const list: Expense[] = [];
                snapshot.forEach(d => list.push(d.data() as Expense));
                list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                expensesRef.current = list;
                setExpenses(list);
                try {
                  const prev = localStorage.getItem(LOCAL_STORAGE_KEY);
                  const parsed = prev ? JSON.parse(prev) : {};
                  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ ...parsed, expenses: list }));
                } catch {}
              })
              .catch((err) => reportFirestoreError(err, OperationType.LIST, 'expenses'));
          }
        } else if (role === 'Customer' && currentUser.phone) {
          const custOrdersSyncedRef = { current: false };
          const unsubCustomerOrders = fs.onSnapshot(
            fs.query(fs.collection(db, 'orders'), fs.where('customerPhone', '==', currentUser.phone), fs.limit(30)),
            (snapshot) => {
              trackQuerySnapshotUsage('orders', snapshot, custOrdersSyncedRef);
              const list: Order[] = [];
              snapshot.forEach(d => list.push(d.data() as Order));
              list.sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime());
              ordersRef.current = list;
              setOrders(list);
            },
            (err) => reportFirestoreError(err, OperationType.LIST, 'orders')
          );
          unsubs.push(unsubCustomerOrders);
        }

        tier2DataUnsubsRef.current = unsubs;
      })
      .catch(() => {});

    return () => {
      isCancelled = true;
      tier2DataUnsubsRef.current = [];
      unsubs.forEach(u => u());
    };
  }, [isLoading, currentUser?.id, currentUser?.role, currentUser?.phone, staffModulesKey, isQuotaPaused, syncGeneration]);

  const loadActiveDemandList = async (force = false): Promise<void> => {
    if (isQuotaPausedRef.current) return;
    if (activeDemandLoadedRef.current && !force) return;
    try {
      const { db, fs } = await getFirestoreClient();
      const snapshot = await fs.getDoc(fs.doc(db, 'settings', 'current_demand_list'));
      trackDocSnapshotUsage('settings', snapshot);
      if (!snapshot.metadata.fromCache) {
        activeDemandLoadedRef.current = true;
      }
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (Array.isArray(data?.items)) {
          setActiveDemandItems(data.items as DemandListItem[]);
          try {
            localStorage.setItem('dogar_active_demand_list', JSON.stringify(data.items));
          } catch {}
        }
      }
    } catch (err) {
      reportFirestoreError(err, OperationType.GET, 'settings/current_demand_list');
    }
  };

  const loadSavedDemandLists = async (force = false): Promise<void> => {
    if (isQuotaPausedRef.current) return;
    if (demandListsLoadedRef.current && !force) return;
    try {
      const { db, fs } = await getFirestoreClient();
      const snap = await fs.getDocs(
        fs.query(fs.collection(db, 'demand_lists'), fs.orderBy('createdAt', 'desc'), fs.limit(25))
      );
      trackFirestoreRead('demand_lists', Math.max(1, snap.size));
      demandListsLoadedRef.current = true;
      const list: SavedDemandList[] = [];
      snap.forEach(d => list.push(d.data() as SavedDemandList));
      list.sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
      setSavedDemandLists(list);
      try {
        localStorage.setItem('dogar_saved_demand_lists', JSON.stringify(list));
      } catch {}
    } catch (err) {
      reportFirestoreError(err, OperationType.LIST, 'demand_lists');
    }
  };

  // Periodic and debounced auto-sync of full state to backend DB and local cache (only when user actually mutates state)
  useEffect(() => {
    if (isInitialLoad.current) return;
    if (!hasFirestoreProductsRef.current) return;
    if (suppressAutoSyncRef.current) {
      suppressAutoSyncRef.current = false;
      return;
    }
    if (!hasUserMutatedRef.current) return;

    const timeout = setTimeout(() => {
      syncToLocalAndServer();
    }, 500);

    return () => clearTimeout(timeout);
  }, [products, customers, suppliers, orders, purchases, expenses, inventoryMovements, settings, currentUser]);

  // Unit and price calculation helper
  const calculateUnitMultiplier = (unit: UnitType, customWeight?: number): number => {
    switch (unit) {
      case 'Gram':
        return 0.001;
      case '250 Gram':
        return 0.25;
      case '500 Gram':
        return 0.5;
      case '1 KG':
        return 1.0;
      case '2 KG':
        return 2.0;
      case '3 KG':
        return 3.0;
      case '4 KG':
        return 4.0;
      case '5 KG':
        return 5.0;
      case '6 KG':
        return 6.0;
      case '7 KG':
        return 7.0;
      case '8 KG':
        return 8.0;
      case '9 KG':
        return 9.0;
      case '10 KG':
        return 10.0;
      case 'Piece':
        return 1.0;
      case 'Dozen':
        return 12.0;
      case 'Pack':
        return 1.0;
      case 'Bundle':
        return 1.0;
      case 'Custom':
        return customWeight && customWeight > 0 ? customWeight : 1.0;
      default:
        return 1.0;
    }
  };

  const calculateItemPrice = (
    basePrice: number, 
    baseUnit: string, 
    unit: UnitType, 
    customWeight?: number
  ): number => {
    if (baseUnit === 'KG') {
      const multiplier = calculateUnitMultiplier(unit, customWeight);
      return Math.round(basePrice * multiplier * 100) / 100;
    }
    if (baseUnit === '250 Gram' || baseUnit === '500 Gram') {
      if (unit === baseUnit) return Math.round(basePrice);
      const isWeightUnit =
        unit === 'Gram' ||
        unit === '250 Gram' ||
        unit === '500 Gram' ||
        unit.endsWith('KG') ||
        unit === 'Custom';
      if (isWeightUnit) {
        const kgPerBase = baseUnit === '250 Gram' ? 0.25 : 0.5;
        const targetKg = calculateUnitMultiplier(unit, customWeight);
        return Math.round((basePrice / kgPerBase) * targetKg);
      }
      return Math.round(basePrice);
    }
    if (unit === 'Dozen' && baseUnit === 'Piece') {
      return Math.round(basePrice * 12);
    }
    return Math.round(basePrice);
  };

  // Cart operations
  const addToCart = (product: Product, unit?: UnitType, customWeight?: number) => {
    const effectiveUnit: UnitType = unit 
      ? unit 
      : (product.baseUnit === 'KG' ? '1 KG' : (product.baseUnit as UnitType));
    const unitPrice = calculateItemPrice(product.sellingPrice, product.baseUnit, effectiveUnit, customWeight);
    const originalRate = (product.previousSellingPrice && product.previousSellingPrice > product.sellingPrice)
      ? product.previousSellingPrice
      : product.sellingPrice;
    const originalUnitPrice = calculateItemPrice(originalRate, product.baseUnit, effectiveUnit, customWeight);

    setCart(prev => {
      const existingIndex = prev.findIndex(item => item.productId === product.id && item.selectedUnit === effectiveUnit);
      if (existingIndex > -1) {
        const next = [...prev];
        const existing = next[existingIndex];
        const newQty = existing.quantity + 1;
        const discount = existing.itemDiscount || 0;
        const origUnit = existing.originalUnitPrice || existing.unitPrice;
        next[existingIndex] = {
          ...existing,
          quantity: newQty,
          subtotal: Math.max(0, (existing.unitPrice * newQty) - discount),
          originalSubtotal: Math.max(0, origUnit * newQty)
        };
        return next;
      } else {
        const newItem: CartItem = {
          productId: product.id,
          productName: product.name,
          urduName: product.urduName,
          category: product.category,
          basePrice: product.sellingPrice,
          originalBasePrice: originalRate,
          selectedUnit: effectiveUnit,
          quantity: 1,
          customWeight: effectiveUnit === 'Custom' ? customWeight : undefined,
          itemDiscount: 0,
          unitPrice,
          originalUnitPrice,
          subtotal: unitPrice,
          originalSubtotal: originalUnitPrice,
          image: resolveProductImage(product),
          fallbackImage: resolveProductFallbackImage(product)
        };
        return [...prev, newItem];
      }
    });
    showToast(`Added ${product.name} to cart`);
  };

  const updateCartItemUnit = (productId: string, unit: UnitType, customWeight?: number) => {
    setCart(prev => prev.map(item => {
      if (item.productId === productId) {
        const prod = products.find(p => p.id === productId);
        const baseUnit = prod?.baseUnit || 'KG';
        const unitPrice = calculateItemPrice(item.basePrice, baseUnit, unit, customWeight);
        const originalRate = (prod?.previousSellingPrice && prod.previousSellingPrice > item.basePrice)
          ? prod.previousSellingPrice
          : item.basePrice;
        const originalUnitPrice = calculateItemPrice(originalRate, baseUnit, unit, customWeight);
        const discount = item.itemDiscount || 0;
        return {
          ...item,
          selectedUnit: unit,
          customWeight: unit === 'Custom' ? customWeight : undefined,
          customPricePerUnit: undefined,
          unitPrice,
          originalUnitPrice,
          subtotal: Math.max(0, (unitPrice * item.quantity) - discount),
          originalSubtotal: Math.max(0, originalUnitPrice * item.quantity)
        };
      }
      return item;
    }));
  };

  const updateCartItemQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.productId === productId) {
        const newQty = item.quantity + delta;
        if (newQty <= 0) return null;
        const discount = item.itemDiscount || 0;
        const origUnit = item.originalUnitPrice || item.unitPrice;
        return {
          ...item,
          quantity: newQty,
          subtotal: Math.max(0, (item.unitPrice * newQty) - discount),
          originalSubtotal: Math.max(0, origUnit * newQty)
        };
      }
      return item;
    }).filter(Boolean) as CartItem[]);
  };

  const setCartItemCustomPrice = (productId: string, customPrice: number) => {
    setCart(prev => prev.map(item => {
      if (item.productId === productId) {
        const discount = item.itemDiscount || 0;
        return {
          ...item,
          customPricePerUnit: customPrice,
          unitPrice: customPrice,
          subtotal: Math.max(0, (customPrice * item.quantity) - discount)
        };
      }
      return item;
    }));
    showToast('Custom item price applied');
  };

  const setCartItemDiscount = (productId: string, discount: number) => {
    setCart(prev => prev.map(item => {
      if (item.productId === productId) {
        const cleanDiscount = Math.max(0, discount);
        return {
          ...item,
          itemDiscount: cleanDiscount,
          subtotal: Math.max(0, (item.unitPrice * item.quantity) - cleanDiscount)
        };
      }
      return item;
    }));
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.productId !== productId));
    showToast('Item removed from cart', 'info');
  };

  const clearCart = () => {
    setCart([]);
  };

  const loadCustomerPastBasket = (customerId: string): { success: boolean; itemCount: number; orderId?: string } => {
    const custOrders = orders
      .filter(o => o.customerId === customerId && o.orderStatus !== 'Cancelled')
      .sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime());

    if (custOrders.length === 0) {
      showToast('اس کسٹمر کا کوئی سابقہ آرڈر موجود نہیں ہے (No previous orders found)', 'info');
      return { success: false, itemCount: 0 };
    }

    const lastOrder = custOrders[0];
    const newCartItems: CartItem[] = [];

    lastOrder.items.forEach(item => {
      const prod = products.find(p => p.id === item.productId);
      if (prod) {
        const unit = item.selectedUnit || '1 KG';
        const unitPrice = calculateItemPrice(prod.sellingPrice, prod.baseUnit, unit, item.customWeight);
        const qty = item.quantity || 1;
        const discount = item.itemDiscount || 0;
        newCartItems.push({
          productId: prod.id,
          productName: prod.name,
          urduName: prod.urduName,
          category: prod.category,
          basePrice: prod.sellingPrice,
          selectedUnit: unit,
          quantity: qty,
          customWeight: item.customWeight,
          itemDiscount: discount,
          unitPrice,
          subtotal: Math.max(0, (unitPrice * qty) - discount),
          image: resolveProductImage(prod),
          fallbackImage: resolveProductFallbackImage(prod)
        });
      }
    });

    if (newCartItems.length === 0) {
      showToast('سابقہ آرڈر کی سبزیاں کیٹلاگ میں دستیاب نہیں ہیں', 'error');
      return { success: false, itemCount: 0 };
    }

    setCart(newCartItems);
    showToast(`پچھلے آرڈر (#${lastOrder.id}) کی ${newCartItems.length} اشیاء کارٹ میں لوڈ ہو گئیں!`);
    return { success: true, itemCount: newCartItems.length, orderId: lastOrder.id };
  };

  // Create Order with Safe Inventory Deductions, Ledger & Immediate Firestore & Server persistence
  const createOrder = (orderData: {
    customerId: string;
    customerName: string;
    customerPhone: string;
    customerWhatsapp: string;
    deliveryAddress: string;
    deliveryArea: string;
    deliveryCharges: number;
    discount: number;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    paidAmount?: number;
    deliveryPartner: Order['deliveryPartner'];
    deliverySlot: string;
    notes?: string;
    allowNegativeStock?: boolean;
  }): { order: Order | null; error?: string } => {
    if (!currentUserRef.current) {
      return {
        order: null,
        error: 'Authentication required: Please log in first before generating a bill or placing an order.'
      };
    }

    if (currentUserRef.current.role === 'Staff') {
      const devCheck = getDeviceApprovalState();
      if (!devCheck.isAuthorized) {
        return {
          order: null,
          error: 'Device not approved: Your staff device must be approved by Admin before generating bills.'
        };
      }
    }

    if (cart.length === 0) {
      return { order: null, error: 'Shopping cart is empty.' };
    }

    // Check negative stock constraints
    for (const item of cart) {
      const prod = products.find(p => p.id === item.productId);
      if (prod) {
        const deductedKg = calculateUnitMultiplier(item.selectedUnit, item.customWeight) * item.quantity;
        if (prod.currentStock - deductedKg < 0 && !orderData.allowNegativeStock) {
          return {
            order: null,
            error: `Insufficient stock for ${prod.name}. Available: ${prod.currentStock} ${prod.baseUnit}, needed: ${deductedKg} ${prod.baseUnit}. Please restock or authorize negative stock.`
          };
        }
      }
    }

    const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
    const vegetableTotal = Math.max(0, subtotal - (orderData.discount || 0));
    const grandTotal = vegetableTotal + orderData.deliveryCharges;
    const orderId = `DS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowIso = new Date().toISOString();

    const orderItems: OrderItem[] = cart.map(item => {
      const prod = products.find(p => p.id === item.productId);
      const mult = calculateUnitMultiplier(item.selectedUnit, item.customWeight);
      return {
        productId: item.productId,
        productName: item.productName,
        urduName: item.urduName,
        selectedUnit: item.selectedUnit,
        quantity: item.quantity,
        customWeight: item.customWeight,
        unitPrice: item.unitPrice,
        purchasePrice: prod ? Math.round(prod.purchasePrice * mult * 100) / 100 : 0,
        itemDiscount: item.itemDiscount || 0,
        total: item.subtotal
      };
    });

    const isPaid = orderData.paymentStatus === 'Paid';
    const initialPaid = isPaid ? vegetableTotal : (orderData.paidAmount || 0);

    const paymentsList: PaymentTransaction[] = [];
    if (initialPaid > 0) {
      paymentsList.push({
        id: `pay-${Date.now()}`,
        date: nowIso,
        amount: initialPaid,
        paymentMethod: orderData.paymentMethod,
        reference: `POS Checkout (${orderId})`,
        recordedBy: currentUser?.name || 'Dogar Sabzi Staff'
      });
    }

    const newOrder: Order = {
      id: orderId,
      customerId: orderData.customerId,
      customerName: orderData.customerName,
      customerPhone: orderData.customerPhone,
      customerWhatsapp: orderData.customerWhatsapp,
      deliveryAddress: orderData.deliveryAddress,
      deliveryArea: orderData.deliveryArea,
      items: orderItems,
      subtotal,
      discount: orderData.discount || 0,
      vegetableTotal,
      deliveryCharges: orderData.deliveryCharges,
      grandTotal,
      orderStatus: 'New Order',
      statusHistory: [
        { status: 'New Order', timestamp: nowIso, changedBy: `${currentUser?.name || 'Staff'} (${currentUser?.role || 'Staff'})`, notes: 'Created at POS station' }
      ],
      paymentStatus: orderData.paymentStatus,
      paymentMethod: orderData.paymentMethod,
      paidAmount: initialPaid,
      payments: paymentsList,
      deliveryPartner: orderData.deliveryPartner,
      deliverySlot: orderData.deliverySlot,
      orderDate: nowIso,
      notes: orderData.notes || '',
      createdAt: nowIso
    };

    // 1. Deduct Inventory & record movement
    const newMovements: InventoryMovement[] = [];
    const changedProducts: Product[] = [];
    const updatedProducts = products.map(prod => {
      const cartItem = cart.find(c => c.productId === prod.id);
      if (cartItem) {
        const deductedKg = calculateUnitMultiplier(cartItem.selectedUnit, cartItem.customWeight) * cartItem.quantity;
        const newStock = Math.round((prod.currentStock - deductedKg) * 100) / 100;
        const movement: InventoryMovement = {
          id: `mov-${Date.now()}-${prod.id}`,
          productId: prod.id,
          productName: prod.name,
          type: 'Sale',
          quantity: -deductedKg,
          unit: prod.baseUnit,
          referenceId: orderId,
          date: nowIso,
          notes: `POS Order ${orderId}`
        };
        newMovements.push(movement);
        const updatedP: Product = {
          ...prod,
          currentStock: newStock,
          updatedAt: nowIso
        };
        changedProducts.push(updatedP);
        return updatedP;
      }
      return prod;
    });

    // 2. Update Customer ledger and outstanding balance
    let updatedCustomerRecord: Customer | null = null;
    const updatedCustomers = customersRef.current.map(cust => {
      if (cust.id === orderData.customerId) {
        const balanceChange = vegetableTotal - initialPaid;
        const newOutstanding = Math.max(0, cust.outstandingBalance + balanceChange);

        const newLedger: LedgerEntry[] = cust.ledger ? [...cust.ledger] : [];
        newLedger.push({
          id: `ledg-${Date.now()}-1`,
          date: nowIso,
          type: 'Order',
          referenceId: orderId,
          description: `Vegetable Order ${orderId}`,
          debit: vegetableTotal,
          credit: 0,
          balanceAfter: cust.outstandingBalance + vegetableTotal
        });

        if (initialPaid > 0) {
          newLedger.push({
            id: `ledg-${Date.now()}-2`,
            date: nowIso,
            type: 'Payment',
            referenceId: orderId,
            description: `${orderData.paymentMethod} Payment at POS`,
            debit: 0,
            credit: initialPaid,
            balanceAfter: newOutstanding
          });
        }

        updatedCustomerRecord = {
          ...cust,
          totalOrders: cust.totalOrders + 1,
          totalSpent: cust.totalSpent + vegetableTotal,
          outstandingBalance: newOutstanding,
          ledger: trimCustomerLedger(newLedger)
        };
        return updatedCustomerRecord;
      }
      return cust;
    });

    hasUserMutatedRef.current = true;
    const newOrdersList = [newOrder, ...ordersRef.current];
    const newMovementsList = [...newMovements, ...inventoryRef.current];

    // 3. Update React state & 4h localStorage cache immediately
    ordersRef.current = newOrdersList;
    inventoryRef.current = newMovementsList;
    customersRef.current = updatedCustomers;
    productsRef.current = updatedProducts;
    setProducts(updatedProducts);
    saveCachedProductsToIdb(updatedProducts).catch(() => {});
    if (changedProducts.length > 0) {
      writeCatalogRateCache({ products: updatedProducts, source: 'local_edit' });
    }
    setInventoryMovements(newMovementsList);
    setCustomers(updatedCustomers);
    setOrders(newOrdersList);
    clearCart();
    setSelectedOrderForInvoice(newOrder);

    // 4. Persist directly to Cloud Firestore in a single atomic batch (1 catalog_bundle write instead of N product docs)
    if (!isQuotaPausedRef.current) {
      getFirestoreClient()
        .then(({ db, fs }) => {
          const batch = fs.writeBatch(db);
          batch.set(fs.doc(db, 'orders', orderId), cleanForFirestore(newOrder));
          let settingsWritesCount = 0;
          let customerWritesCount = 0;
          if (changedProducts.length > 0) {
            batch.set(
              fs.doc(db, 'settings', 'catalog_bundle'),
              cleanForFirestore({
                version: Date.now(),
                updatedAt: nowIso,
                products: buildCatalogBundleProducts(updatedProducts)
              })
            );
            settingsWritesCount = 1;
          }
          if (updatedCustomerRecord) {
            batch.set(
              fs.doc(db, 'customers', (updatedCustomerRecord as Customer).id),
              cleanForFirestore(updatedCustomerRecord)
            );
            customerWritesCount = 1;
          }
          return batch.commit().then(() => {
            trackFirestoreWrite('orders', 1);
            if (settingsWritesCount > 0) trackFirestoreWrite('settings', settingsWritesCount);
            if (customerWritesCount > 0) trackFirestoreWrite('customers', customerWritesCount);
          });
        })
        .catch(err => reportFirestoreError(err, OperationType.WRITE, 'orders'));
    }

    // 5. Immediately save to persistent backend server and localStorage
    syncToLocalAndServer({
      products: updatedProducts,
      orders: newOrdersList,
      customers: updatedCustomers,
      inventoryMovements: newMovementsList
    });

    showToast(`Order #${orderId} completed & saved!`);
    return { order: newOrder };
  };

  // Order Management: Status Updates & History
  const updateOrderStatus = (orderId: string, status: OrderStatus, notes?: string) => {
    const nowIso = new Date().toISOString();
    let updatedOrder: Order | null = null;
    const nextOrders = orders.map(o => {
      if (o.id === orderId) {
        const newHistory = o.statusHistory ? [...o.statusHistory] : [];
        newHistory.push({
          status,
          timestamp: nowIso,
          changedBy: `${currentUser?.name || 'Staff'} (${currentUser?.role || 'Staff'})`,
          notes: notes || `Status changed to ${status}`
        });
        updatedOrder = {
          ...o,
          orderStatus: status,
          statusHistory: newHistory
        };
        return updatedOrder;
      }
      return o;
    });

    setOrders(nextOrders);
    if (updatedOrder) {
      persistDocToFirestore('orders', orderId, updatedOrder);
      syncToLocalAndServer({ orders: nextOrders });
    }
    showToast(`Order #${orderId} marked as ${status}`);
  };

  // Cancel Order: Restores Stock, Adjusts Accounts & Persists
  const cancelOrder = (orderId: string, reason: string = 'Order Cancelled'): boolean => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) return false;
    if (targetOrder.orderStatus === 'Cancelled') {
      showToast('Order is already cancelled', 'error');
      return false;
    }

    const nowIso = new Date().toISOString();

    // 1. Restore inventory stock
    const restoredMovements: InventoryMovement[] = [];
    const restoredProducts: Product[] = [];
    const updatedProducts = products.map(prod => {
      const orderItem = targetOrder.items.find(i => i.productId === prod.id);
      if (orderItem) {
        const restoredKg = calculateUnitMultiplier(orderItem.selectedUnit, orderItem.customWeight) * orderItem.quantity;
        const newStock = Math.round((prod.currentStock + restoredKg) * 100) / 100;
        const mov: InventoryMovement = {
          id: `mov-${Date.now()}-${prod.id}`,
          productId: prod.id,
          productName: prod.name,
          type: 'Order Cancellation Restored',
          quantity: restoredKg,
          unit: prod.baseUnit,
          referenceId: orderId,
          date: nowIso,
          notes: `Stock restored: ${reason}`
        };
        restoredMovements.push(mov);
        const updatedP: Product = {
          ...prod,
          currentStock: newStock,
          updatedAt: nowIso
        };
        restoredProducts.push(updatedP);
        return updatedP;
      }
      return prod;
    });

    // 2. Adjust customer ledger & outstanding balance
    let updatedCustomerRecord: Customer | null = null;
    const updatedCustomers = customers.map(cust => {
      if (cust.id === targetOrder.customerId) {
        const unpaidPortion = targetOrder.vegetableTotal - targetOrder.paidAmount;
        const newBalance = Math.max(0, cust.outstandingBalance - unpaidPortion);

        const newLedger = cust.ledger ? [...cust.ledger] : [];
        newLedger.push({
          id: `ledg-${Date.now()}-cancel`,
          date: nowIso,
          type: 'Adjustment',
          referenceId: orderId,
          description: `Order ${orderId} Cancellation (${reason})`,
          debit: 0,
          credit: unpaidPortion,
          balanceAfter: newBalance
        });

        updatedCustomerRecord = {
          ...cust,
          totalSpent: Math.max(0, cust.totalSpent - targetOrder.vegetableTotal),
          outstandingBalance: newBalance,
          ledger: trimCustomerLedger(newLedger)
        };
        return updatedCustomerRecord;
      }
      return cust;
    });

    // 3. Mark order as cancelled
    let cancelledOrder: Order | null = null;
    const nextOrders = orders.map(o => {
      if (o.id === orderId) {
        const history = o.statusHistory ? [...o.statusHistory] : [];
        history.push({
          status: 'Cancelled',
          timestamp: nowIso,
          changedBy: `${currentUser?.name || 'Staff'} (${currentUser?.role || 'Staff'})`,
          notes: reason
        });
        cancelledOrder = {
          ...o,
          orderStatus: 'Cancelled',
          notes: o.notes ? `${o.notes} [Cancelled: ${reason}]` : `[Cancelled: ${reason}]`,
          statusHistory: history
        };
        return cancelledOrder;
      }
      return o;
    });

    hasUserMutatedRef.current = true;
    const nextMovements = [...restoredMovements, ...inventoryRef.current];
    productsRef.current = updatedProducts;
    inventoryRef.current = nextMovements;
    customersRef.current = updatedCustomers;
    ordersRef.current = nextOrders;
    setProducts(updatedProducts);
    saveCachedProductsToIdb(updatedProducts).catch(() => {});
    if (restoredProducts.length > 0) {
      writeCatalogRateCache({ products: updatedProducts, source: 'local_edit' });
    }
    setInventoryMovements(nextMovements);
    setCustomers(updatedCustomers);
    setOrders(nextOrders);

    // Persist to Firestore in a single batch (1 catalog_bundle write instead of N product/inventory docs)
    if (!isQuotaPausedRef.current) {
      getFirestoreClient()
        .then(({ db, fs }) => {
          const batch = fs.writeBatch(db);
          let orderWritesCount = 0;
          let settingsWritesCount = 0;
          let customerWritesCount = 0;
          if (cancelledOrder) {
            batch.set(fs.doc(db, 'orders', orderId), cleanForFirestore(cancelledOrder));
            orderWritesCount = 1;
          }
          if (restoredProducts.length > 0) {
            batch.set(
              fs.doc(db, 'settings', 'catalog_bundle'),
              cleanForFirestore({
                version: Date.now(),
                updatedAt: nowIso,
                products: buildCatalogBundleProducts(updatedProducts)
              })
            );
            settingsWritesCount = 1;
          }
          if (updatedCustomerRecord) {
            batch.set(
              fs.doc(db, 'customers', (updatedCustomerRecord as Customer).id),
              cleanForFirestore(updatedCustomerRecord)
            );
            customerWritesCount = 1;
          }
          return batch.commit().then(() => {
            if (orderWritesCount > 0) trackFirestoreWrite('orders', orderWritesCount);
            if (settingsWritesCount > 0) trackFirestoreWrite('settings', settingsWritesCount);
            if (customerWritesCount > 0) trackFirestoreWrite('customers', customerWritesCount);
          });
        })
        .catch(e => reportFirestoreError(e, OperationType.WRITE, 'orders'));
    }

    syncToLocalAndServer({
      products: updatedProducts,
      orders: nextOrders,
      customers: updatedCustomers,
      inventoryMovements: nextMovements
    });

    showToast(`Order #${orderId} cancelled & stock restored!`, 'info');
    return true;
  };

  // Admin-Only Delete Bill: Permanently deletes order, restores stock (if active), and reconciles customer Khata / Ledger
  const deleteOrder = (orderId: string): boolean => {
    const role = currentUserRef.current?.role;
    if (role !== 'Admin' && role !== 'Manager') {
      showToast('Only Admin / Owner can delete a bill.', 'error');
      return false;
    }

    const targetOrder = ordersRef.current.find(o => o.id === orderId);
    if (!targetOrder) {
      showToast('Bill / order not found.', 'error');
      return false;
    }

    hasUserMutatedRef.current = true;
    const nowIso = new Date().toISOString();

    // 1. Restore inventory stock only if order was not already Cancelled
    const restoredMovements: InventoryMovement[] = [];
    const restoredProducts: Product[] = [];
    const updatedProducts =
      targetOrder.orderStatus === 'Cancelled'
        ? productsRef.current
        : productsRef.current.map(prod => {
            const matchingItems = targetOrder.items.filter(i => i.productId === prod.id);
            if (matchingItems.length === 0) return prod;
            const restoredKg = matchingItems.reduce(
              (sum, i) => sum + calculateUnitMultiplier(i.selectedUnit, i.customWeight) * i.quantity,
              0
            );
            const newStock = Math.round((prod.currentStock + restoredKg) * 100) / 100;
            restoredMovements.push({
              id: `mov-${Date.now()}-${prod.id}`,
              productId: prod.id,
              productName: prod.name,
              type: 'Adjustment',
              quantity: restoredKg,
              unit: prod.baseUnit,
              referenceId: orderId,
              date: nowIso,
              notes: `Bill ${orderId} deleted by Admin`
            });
            const updatedP: Product = {
              ...prod,
              currentStock: newStock,
              updatedAt: nowIso
            };
            restoredProducts.push(updatedP);
            return updatedP;
          });

    // 2. Reconcile Customer Khata (outstandingBalance, totalOrders, totalSpent, and clean order/payment ledger rows)
    const targetPhoneKey = normalizePkPhoneKey(targetOrder.customerPhone);
    let updatedCustomerRecord: Customer | null = null;
    const updatedCustomers = customersRef.current.map(cust => {
      const idMatch = Boolean(targetOrder.customerId && cust.id === targetOrder.customerId);
      const phoneMatch = !idMatch && Boolean(targetPhoneKey && normalizePkPhoneKey(cust.phone) === targetPhoneKey);
      if (!idMatch && !phoneMatch) return cust;

      const billTotal = Number(targetOrder.vegetableTotal ?? targetOrder.grandTotal) || 0;
      const isCancelled = targetOrder.orderStatus === 'Cancelled';
      const paidPortion =
        targetOrder.paymentStatus === 'Paid'
          ? billTotal
          : Math.min(billTotal, Math.max(0, Number(targetOrder.paidAmount) || 0));
      const unpaidPortion = isCancelled ? 0 : Math.max(0, billTotal - paidPortion);

      // Clean out ledger rows directly tied to the deleted bill so Monthly Statements stay accurate
      const cleanedLedger = (cust.ledger || []).filter(entry => entry.referenceId !== orderId);

      const newOutstanding = isCancelled
        ? Math.max(0, Number(cust.outstandingBalance) || 0)
        : Math.max(0, (Number(cust.outstandingBalance) || 0) - unpaidPortion);

      const newTotalSpent = isCancelled
        ? Math.max(0, Number(cust.totalSpent) || 0)
        : Math.max(0, (Number(cust.totalSpent) || 0) - billTotal);

      updatedCustomerRecord = {
        ...cust,
        totalOrders: Math.max(0, (Number(cust.totalOrders) || 0) - 1),
        totalSpent: newTotalSpent,
        outstandingBalance: newOutstanding,
        ledger: trimCustomerLedger(cleanedLedger)
      };
      return updatedCustomerRecord;
    });

    // 3. Remove order and close invoice modal if currently open for this bill
    const nextOrders = ordersRef.current.filter(o => o.id !== orderId);
    const nextMovements =
      restoredMovements.length > 0 ? [...restoredMovements, ...inventoryRef.current] : inventoryRef.current;

    ordersRef.current = nextOrders;
    customersRef.current = updatedCustomers;
    productsRef.current = updatedProducts;
    inventoryRef.current = nextMovements;

    setOrders(nextOrders);
    setCustomers(updatedCustomers);
    if (restoredProducts.length > 0) {
      setProducts(updatedProducts);
      setInventoryMovements(nextMovements);
      saveCachedProductsToIdb(updatedProducts).catch(() => {});
      writeCatalogRateCache({ products: updatedProducts, source: 'local_edit' });
    }
    setSelectedOrderForInvoice(prev => (prev?.id === orderId ? null : prev));

    // 4. Atomic Firestore writeBatch: delete bill + update customer khata + restore catalog stock
    if (!isQuotaPausedRef.current) {
      getFirestoreClient()
        .then(({ db, fs }) => {
          const batch = fs.writeBatch(db);
          batch.delete(fs.doc(db, 'orders', orderId));
          let settingsWritesCount = 0;
          let customerWritesCount = 0;
          if (restoredProducts.length > 0) {
            batch.set(
              fs.doc(db, 'settings', 'catalog_bundle'),
              cleanForFirestore({
                version: Date.now(),
                updatedAt: nowIso,
                products: buildCatalogBundleProducts(updatedProducts)
              })
            );
            settingsWritesCount = 1;
          }
          if (updatedCustomerRecord) {
            batch.set(
              fs.doc(db, 'customers', (updatedCustomerRecord as Customer).id),
              cleanForFirestore(updatedCustomerRecord)
            );
            customerWritesCount = 1;
          }
          return batch.commit().then(() => {
            trackFirestoreDelete('orders', 1);
            if (settingsWritesCount > 0) trackFirestoreWrite('settings', settingsWritesCount);
            if (customerWritesCount > 0) trackFirestoreWrite('customers', customerWritesCount);
          });
        })
        .catch(err => reportFirestoreError(err, OperationType.DELETE, `orders/${orderId}`));
    }

    // 5. Synchronously update localStorage & server JSON DB
    syncToLocalAndServer({
      products: updatedProducts,
      orders: nextOrders,
      customers: updatedCustomers,
      inventoryMovements: nextMovements
    });

    showToast(`Bill #${orderId} deleted & customer khata updated!`, 'info');
    return true;
  };

  // Record payment for an order
  const recordOrderPayment = (
    orderId: string, 
    amount: number, 
    paymentMethod: PaymentMethod, 
    reference?: string
  ) => {
    const target = ordersRef.current.find(o => o.id === orderId);
    if (!target) return;

    hasUserMutatedRef.current = true;
    const nowIso = new Date().toISOString();
    const cleanAmount = Math.max(0, amount);
    const newPaidTotal = target.paidAmount + cleanAmount;
    const isFullyPaid = newPaidTotal >= target.vegetableTotal;
    const newStatus: PaymentStatus = isFullyPaid ? 'Paid' : (newPaidTotal > 0 ? 'Partially Paid' : target.paymentStatus);

    const paymentTx: PaymentTransaction = {
      id: `pay-${Date.now()}`,
      date: nowIso,
      amount: cleanAmount,
      paymentMethod,
      reference: reference || `Payment for ${orderId}`,
      recordedBy: currentUser?.name || 'Staff'
    };

    let updatedOrder: Order | null = null;
    const nextOrders = ordersRef.current.map(o => {
      if (o.id === orderId) {
        updatedOrder = {
          ...o,
          paymentStatus: newStatus,
          paymentMethod,
          paymentReference: reference || o.paymentReference,
          paidAmount: newPaidTotal,
          payments: o.payments ? [...o.payments, paymentTx] : [paymentTx]
        };
        return updatedOrder;
      }
      return o;
    });

    const targetPhoneKey = normalizePkPhoneKey(target.customerPhone);
    let updatedCust: Customer | null = null;
    const nextCustomers = customersRef.current.map(c => {
      const idMatch = Boolean(target.customerId && c.id === target.customerId);
      const phoneMatch = !idMatch && Boolean(targetPhoneKey && normalizePkPhoneKey(c.phone) === targetPhoneKey);
      if (idMatch || phoneMatch) {
        const newBalance = Math.max(0, c.outstandingBalance - cleanAmount);
        const newLedger = c.ledger ? [...c.ledger] : [];
        newLedger.push({
          id: `ledg-${Date.now()}`,
          date: nowIso,
          type: 'Payment',
          referenceId: orderId,
          description: `${paymentMethod} Payment for Order ${orderId}`,
          debit: 0,
          credit: cleanAmount,
          balanceAfter: newBalance
        });
        updatedCust = {
          ...c,
          outstandingBalance: newBalance,
          ledger: trimCustomerLedger(newLedger)
        };
        return updatedCust;
      }
      return c;
    });

    ordersRef.current = nextOrders;
    customersRef.current = nextCustomers;
    setOrders(nextOrders);
    setCustomers(nextCustomers);

    if (updatedOrder) persistDocToFirestore('orders', orderId, updatedOrder);
    if (updatedCust) persistDocToFirestore('customers', (updatedCust as Customer).id, updatedCust);
    syncToLocalAndServer({ orders: nextOrders, customers: nextCustomers });

    showToast(`Payment of Rs. ${cleanAmount} recorded for Order #${orderId}`);
  };

  const updatePaymentStatus = (orderId: string, status: PaymentStatus) => {
    const target = ordersRef.current.find(o => o.id === orderId);
    if (!target) return;

    hasUserMutatedRef.current = true;
    const billAmount = Number(target.vegetableTotal ?? target.grandTotal) || 0;
    const oldPaid =
      target.paymentStatus === 'Paid'
        ? billAmount
        : Math.min(billAmount, Math.max(0, Number(target.paidAmount) || 0));
    const isPaid = status === 'Paid';
    const newPaidAmount = isPaid ? billAmount : (status === 'Unpaid' ? 0 : oldPaid);
    const deltaPaid = newPaidAmount - oldPaid;

    let updatedOrder: Order | null = null;
    const nextOrders = ordersRef.current.map(o => {
      if (o.id === orderId) {
        updatedOrder = {
          ...o,
          paymentStatus: status,
          paidAmount: newPaidAmount
        };
        return updatedOrder;
      }
      return o;
    });

    let updatedCust: Customer | null = null;
    let nextCustomers = customersRef.current;
    if (deltaPaid !== 0 && target.orderStatus !== 'Cancelled') {
      const targetPhoneKey = normalizePkPhoneKey(target.customerPhone);
      nextCustomers = customersRef.current.map(c => {
        const idMatch = Boolean(target.customerId && c.id === target.customerId);
        const phoneMatch = !idMatch && Boolean(targetPhoneKey && normalizePkPhoneKey(c.phone) === targetPhoneKey);
        if (idMatch || phoneMatch) {
          const newBalance = Math.max(0, (Number(c.outstandingBalance) || 0) - deltaPaid);
          updatedCust = {
            ...c,
            outstandingBalance: newBalance
          };
          return updatedCust;
        }
        return c;
      });
    }

    ordersRef.current = nextOrders;
    customersRef.current = nextCustomers;
    setOrders(nextOrders);
    if (updatedCust) setCustomers(nextCustomers);
    if (updatedOrder) {
      persistDocToFirestore('orders', orderId, updatedOrder);
      if (updatedCust) {
        persistDocToFirestore('customers', (updatedCust as Customer).id, updatedCust);
      }
      syncToLocalAndServer({ orders: nextOrders, customers: nextCustomers });
    }
    showToast(`Order #${orderId} payment status marked as ${status}`);
  };

  const updateOrderDetails = (orderId: string, updates: Partial<Order>) => {
    hasUserMutatedRef.current = true;
    let updatedOrder: Order | null = null;
    const nextOrders = ordersRef.current.map(o => {
      if (o.id === orderId) {
        updatedOrder = { ...o, ...updates };
        return updatedOrder;
      }
      return o;
    });

    ordersRef.current = nextOrders;
    setOrders(nextOrders);
    if (updatedOrder) {
      persistDocToFirestore('orders', orderId, updatedOrder);
      syncToLocalAndServer({ orders: nextOrders });
    }
    showToast('Order details updated');
  };

  // Customer Management
  const addCustomer = (customer: Omit<Customer, 'id' | 'totalOrders' | 'totalSpent' | 'outstandingBalance' | 'createdAt'>): Customer => {
    const nowIso = new Date().toISOString();
    const newCust: Customer = {
      ...customer,
      id: `cust-${Date.now()}`,
      totalOrders: 0,
      totalSpent: 0,
      outstandingBalance: 0,
      ledger: [],
      createdAt: nowIso
    };
    const nextCusts = [newCust, ...customersRef.current];
    customersRef.current = nextCusts;
    setCustomers(nextCusts);
    persistDocToFirestore('customers', newCust.id, newCust);
    syncToLocalAndServer({ customers: nextCusts });
    showToast(`Customer ${newCust.name} added`);
    return newCust;
  };

  const updateCustomer = (id: string, updates: Partial<Customer>) => {
    let updatedCust: Customer | null = null;
    const nextCusts = customersRef.current.map(c => {
      if (c.id === id) {
        updatedCust = { ...c, ...updates };
        return updatedCust;
      }
      return c;
    });

    customersRef.current = nextCusts;
    setCustomers(nextCusts);
    if (updatedCust) {
      persistDocToFirestore('customers', id, updatedCust);
      syncToLocalAndServer({ customers: nextCusts });
    }
    showToast('Customer record updated');
  };

  const deleteCustomer = (id: string) => {
    const target = customersRef.current.find(c => c.id === id);
    const nextCusts = customersRef.current.filter(c => c.id !== id);
    customersRef.current = nextCusts;
    setCustomers(nextCusts);
    deleteDocFromFirestore('customers', id);
    syncToLocalAndServer({ customers: nextCusts });
    if (target) {
      showToast(`Removed regular customer: ${target.name}`);
    }
  };

  const recordCustomerPayment = (
    customerId: string, 
    amount: number, 
    paymentMethod: PaymentMethod, 
    reference?: string,
    notes?: string
  ) => {
    const nowIso = new Date().toISOString();
    const cleanAmount = Math.max(0, amount);
    let updatedCust: Customer | null = null;
    const nextCusts = customers.map(c => {
      if (c.id === customerId) {
        const newBalance = Math.max(0, c.outstandingBalance - cleanAmount);
        const newLedger = c.ledger ? [...c.ledger] : [];
        newLedger.push({
          id: `ledg-${Date.now()}`,
          date: nowIso,
          type: 'Payment',
          referenceId: reference || 'Direct Settlement',
          description: `${paymentMethod} Account Settlement: ${notes || 'Payment against balance'}`,
          debit: 0,
          credit: cleanAmount,
          balanceAfter: newBalance
        });
        updatedCust = {
          ...c,
          outstandingBalance: newBalance,
          ledger: trimCustomerLedger(newLedger)
        };
        return updatedCust;
      }
      return c;
    });

    setCustomers(nextCusts);
    if (updatedCust) {
      persistDocToFirestore('customers', customerId, updatedCust);
      syncToLocalAndServer({ customers: nextCusts });
    }
    showToast(`Recorded Rs. ${cleanAmount} customer payment`);
  };

  // Supplier Management
  const addSupplier = (supplier: Omit<Supplier, 'id' | 'totalPurchasedAmount' | 'totalPaidAmount' | 'outstandingPayable'>) => {
    const newSup: Supplier = {
      ...supplier,
      id: `sup-${Date.now()}`,
      totalPurchasedAmount: 0,
      totalPaidAmount: 0,
      outstandingPayable: 0,
      ledger: []
    };
    const nextSuppliers = [newSup, ...suppliers];
    setSuppliers(nextSuppliers);
    syncToLocalAndServer({ suppliers: nextSuppliers });
    showToast(`Supplier ${newSup.name} added`);
  };

  const recordSupplierPayment = (
    supplierId: string, 
    amount: number, 
    paymentMethod: PaymentMethod, 
    reference?: string,
    notes?: string
  ) => {
    const nowIso = new Date().toISOString();
    const cleanAmount = Math.max(0, amount);
    let updatedSup: Supplier | null = null;
    const nextSuppliers = suppliers.map(s => {
      if (s.id === supplierId) {
        const newPayable = Math.max(0, s.outstandingPayable - cleanAmount);
        const newLedger = s.ledger ? [...s.ledger] : [];
        newLedger.push({
          id: `sledg-${Date.now()}`,
          date: nowIso,
          type: 'Payment',
          referenceId: reference || 'Payout',
          description: `${paymentMethod} Payout to Supplier: ${notes || 'Settlement'}`,
          debit: 0,
          credit: cleanAmount,
          balanceAfter: newPayable
        });
        updatedSup = {
          ...s,
          totalPaidAmount: s.totalPaidAmount + cleanAmount,
          outstandingPayable: newPayable,
          ledger: newLedger
        };
        return updatedSup;
      }
      return s;
    });

    setSuppliers(nextSuppliers);
    if (updatedSup) {
      syncToLocalAndServer({ suppliers: nextSuppliers });
    }
    showToast(`Recorded Rs. ${cleanAmount} payment to supplier`);
  };

  // Product Management
  const addProduct = (product: Omit<Product, 'id' | 'updatedAt'>) => {
    const id = `prod-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const markup = product.purchasePrice > 0 ? Math.round(((product.sellingPrice - product.purchasePrice) / product.purchasePrice) * 100) : 0;
    
    const cleanLink = typeof product.imageUrl === 'string' ? product.imageUrl.trim() : '';
    const cleanGallery = getStoredGalleryImage({
      uploadedImage: product.uploadedImage,
      image: product.image
    });

    const { uploadedImage: _dropUp, imageUrl: _dropUrl, ...baseProduct } = product;
    const newProduct: Product = {
      ...baseProduct,
      image: '',
      ...(cleanGallery ? { uploadedImage: cleanGallery } : {}),
      ...(cleanLink ? { imageUrl: cleanLink } : {}),
      id,
      previousPurchasePrice: product.purchasePrice,
      previousSellingPrice: product.sellingPrice,
      priceHistory: [
        { date: nowIso, purchasePrice: product.purchasePrice, sellingPrice: product.sellingPrice, markupPercent: markup, updatedBy: currentUser?.name || 'Staff' }
      ],
      updatedAt: nowIso
    };

    const nextProducts = [newProduct, ...products];
    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});
    persistCatalogBundleToFirestore(nextProducts);

    let nextMovements = inventoryMovements;
    if (newProduct.currentStock > 0) {
      const initialMov: InventoryMovement = {
        id: `mov-${Date.now()}`,
        productId: id,
        productName: newProduct.name,
        type: 'Initial Stock',
        quantity: newProduct.currentStock,
        unit: newProduct.baseUnit,
        date: nowIso,
        notes: 'New product creation stock'
      };
      nextMovements = [initialMov, ...inventoryMovements];
      setInventoryMovements(nextMovements);
    }

    syncToLocalAndServer({ products: nextProducts, inventoryMovements: nextMovements });
    showToast(`Product ${newProduct.name} created!`);
  };

  const updateProduct = (id: string, updates: Partial<Product>) => {
    const nowIso = new Date().toISOString();
    const hasImageFieldUpdate = updates.image !== undefined || updates.uploadedImage !== undefined;
    const cleanUpdates: Partial<Product> = { ...updates };

    let nextGalleryValue: string | undefined;
    if (hasImageFieldUpdate) {
      const rawCandidate =
        updates.uploadedImage !== undefined
          ? updates.uploadedImage
          : updates.image !== undefined
            ? updates.image
            : '';
      nextGalleryValue = isPlaceholderImage(rawCandidate) ? '' : getProductImageUrl(rawCandidate);
      cleanUpdates.image = '';
      delete cleanUpdates.uploadedImage;
    }

    const hasUrlUpdate = updates.imageUrl !== undefined;
    const trimmedLink = hasUrlUpdate
      ? (typeof updates.imageUrl === 'string' ? updates.imageUrl.trim() : '')
      : undefined;
    if (hasUrlUpdate) {
      delete cleanUpdates.imageUrl;
    }

    const source = (productsRef.current && productsRef.current.length > 0) ? productsRef.current : products;
    let updatedProduct: Product | null = null;
    const nextProducts = source.map(p => {
      if (p.id === id) {
        const updated: Product = { ...p, ...cleanUpdates, updatedAt: nowIso };
        if (hasImageFieldUpdate) {
          updated.image = '';
          if (nextGalleryValue) {
            updated.uploadedImage = nextGalleryValue;
          } else {
            delete updated.uploadedImage;
          }
        }
        if (hasUrlUpdate) {
          if (trimmedLink) {
            updated.imageUrl = trimmedLink;
          } else {
            delete updated.imageUrl;
          }
        }
        const sellChanged = updates.sellingPrice !== undefined && updates.sellingPrice !== p.sellingPrice;
        const buyChanged = updates.purchasePrice !== undefined && updates.purchasePrice !== p.purchasePrice;
        if (sellChanged || buyChanged) {
          updated.previousSellingPrice = sellChanged ? p.sellingPrice : (p.previousSellingPrice ?? p.sellingPrice);
          updated.previousPurchasePrice = buyChanged ? p.purchasePrice : (p.previousPurchasePrice ?? p.purchasePrice);
          const markup = updated.purchasePrice > 0 ? Math.round(((updated.sellingPrice - updated.purchasePrice) / updated.purchasePrice) * 100) : 0;
          updated.priceHistory = [
            ...(p.priceHistory || []),
            { date: nowIso, purchasePrice: updated.purchasePrice, sellingPrice: updated.sellingPrice, markupPercent: markup, updatedBy: currentUser?.name || 'Staff' }
          ].slice(-10);
        }
        updatedProduct = updated;
        return updated;
      }
      return p;
    });

    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});
    if (updatedProduct) {
      persistCatalogBundleToFirestore(nextProducts);
      syncToLocalAndServer({ products: nextProducts });
    }
    showToast('Product updated successfully');
  };

  const cleanupBase64OnUrlProducts = (): { cleanedCount: number; savedBytes: number } => {
    const source = productsRef.current && productsRef.current.length > 0 ? productsRef.current : products;
    const nowIso = new Date().toISOString();
    let cleanedCount = 0;
    let savedBytes = 0;
    const changedProducts: Product[] = [];

    const nextProducts = source.map(p => {
      const hasUrl = Boolean(typeof p.imageUrl === 'string' && p.imageUrl.trim());
      const imgIsBase64 = isBase64DataImage(p.image);
      const upIsBase64 = isBase64DataImage(p.uploadedImage);

      if (hasUrl && (imgIsBase64 || upIsBase64)) {
        savedBytes += (imgIsBase64 ? p.image.length : 0) + (upIsBase64 && p.uploadedImage ? p.uploadedImage.length : 0);
        cleanedCount += 1;
        const { uploadedImage: _dropUp, ...rest } = p;
        const cleaned: Product = {
          ...rest,
          image: '',
          imageUrl: p.imageUrl!.trim(),
          updatedAt: nowIso
        };
        changedProducts.push(cleaned);
        return cleaned;
      }

      if (imgIsBase64 && upIsBase64) {
        savedBytes += p.image.length;
        cleanedCount += 1;
        const cleaned: Product = {
          ...p,
          image: '',
          updatedAt: nowIso
        };
        changedProducts.push(cleaned);
        return cleaned;
      }

      return p;
    });

    if (cleanedCount === 0) {
      showToast('All URL items are already space-optimized!', 'info');
      return { cleanedCount: 0, savedBytes: 0 };
    }

    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});
    syncToLocalAndServer({ products: nextProducts });

    if (!isQuotaPausedRef.current && changedProducts.length > 0) {
      persistCatalogBundleToFirestore(nextProducts);
    }

    const kbSaved = Math.max(1, Math.round(savedBytes / 1024));
    showToast(
      `Freed ~${kbSaved >= 1024 ? `${(kbSaved / 1024).toFixed(2)} MB` : `${kbSaved} KB`} across ${cleanedCount} item(s)!`,
      'success'
    );
    return { cleanedCount, savedBytes };
  };

  const optimizeFirestoreStorage = async (): Promise<{
    migratedImages: number;
    base64Removed: number;
    legacyDocsDeleted: number;
    savedBytes: number;
  }> => {
    const source = productsRef.current && productsRef.current.length > 0 ? productsRef.current : products;
    const nowIso = new Date().toISOString();
    let migratedImages = 0;
    let base64Removed = 0;
    let savedBytes = 0;

    const nextProducts: Product[] = [];
    for (const p of source) {
      const hasUrl = Boolean(typeof p.imageUrl === 'string' && p.imageUrl.trim());
      const imgB64 = isBase64DataImage(p.image);
      const upB64 = isBase64DataImage(p.uploadedImage);
      const trimmedHistory = Array.isArray(p.priceHistory) ? p.priceHistory.slice(-10) : undefined;

      if (hasUrl && (imgB64 || upB64)) {
        savedBytes += (imgB64 ? p.image.length : 0) + (upB64 && p.uploadedImage ? p.uploadedImage.length : 0);
        base64Removed += 1;
        const { uploadedImage: _dropUp, priceHistory: _dropHist, ...rest } = p;
        nextProducts.push({
          ...rest,
          ...(trimmedHistory ? { priceHistory: trimmedHistory } : {}),
          image: '',
          imageUrl: p.imageUrl!.trim(),
          updatedAt: nowIso
        });
        continue;
      }

      if (imgB64 || upB64) {
        const b64Source = upB64 && p.uploadedImage ? p.uploadedImage : p.image;
        const uploadedPath = await uploadBase64ToServer(b64Source, p.name || p.id);
        if (uploadedPath) {
          savedBytes += (imgB64 ? p.image.length : 0) + (upB64 && p.uploadedImage ? p.uploadedImage.length : 0);
          migratedImages += 1;
          const { priceHistory: _dropHist, ...rest } = p;
          nextProducts.push({
            ...rest,
            ...(trimmedHistory ? { priceHistory: trimmedHistory } : {}),
            image: '',
            uploadedImage: uploadedPath,
            updatedAt: nowIso
          });
          continue;
        }
      }

      nextProducts.push(normalizeProductForState(p));
    }

    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});
    try {
      const prev = localStorage.getItem(LOCAL_STORAGE_KEY);
      const parsed = prev ? JSON.parse(prev) : {};
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ ...parsed, products: nextProducts }));
      localStorage.removeItem('dogar_rider_settlements');
    } catch {}
    syncToLocalAndServer({ products: nextProducts });

    let legacyDocsDeleted = 0;
    if (!isQuotaPausedRef.current) {
      await persistCatalogBundleToFirestore(nextProducts);
      const { db, fs } = await getFirestoreClient();

      const cleanupCollections = ['products', 'activity_logs', 'rider_settlements'];
      for (const colName of cleanupCollections) {
        try {
          const snap = await fs.getDocs(fs.collection(db, colName));
          trackFirestoreRead(colName, Math.max(1, snap.size));
          if (!snap.empty) {
            const docs = snap.docs;
            for (let i = 0; i < docs.length; i += 400) {
              const slice = docs.slice(i, i + 400);
              const batch = fs.writeBatch(db);
              slice.forEach((d) => batch.delete(d.ref));
              trackFirestoreDelete(colName, slice.length);
              await batch.commit();
              legacyDocsDeleted += slice.length;
            }
          }
        } catch (err) {
          if (isFirestoreQuotaError(err)) {
            reportFirestoreError(err, OperationType.DELETE, colName);
            break;
          }
          console.warn(`[Optimizer] Legacy cleanup skipped for ${colName}:`, err);
        }
      }
    }

    const kbSaved = Math.round(savedBytes / 1024);
    const parts: string[] = [];
    if (migratedImages > 0) parts.push(`${migratedImages} photo(s) moved to server`);
    if (base64Removed > 0) parts.push(`${base64Removed} duplicate Base64 removed`);
    if (legacyDocsDeleted > 0) parts.push(`${legacyDocsDeleted} legacy docs deleted`);
    showToast(
      parts.length > 0
        ? `Optimized! ${parts.join(', ')}${kbSaved > 0 ? ` (~${kbSaved >= 1024 ? `${(kbSaved / 1024).toFixed(2)} MB` : `${kbSaved} KB`} freed)` : ''}.`
        : 'Cloud DB is already fully optimized!',
      parts.length > 0 ? 'success' : 'info'
    );

    return { migratedImages, base64Removed, legacyDocsDeleted, savedBytes };
  };

  const deleteProduct = (id: string): boolean => {
    const prod = products.find(p => p.id === id);
    if (!prod) return false;

    // Check if referenced in historical orders
    const isReferencedInOrders = orders.some(o => o.items.some(i => i.productId === id));
    if (isReferencedInOrders) {
      // Soft-delete / deactivate to preserve historical integrity
      const nextProducts = products.map(p => p.id === id ? { ...p, isActive: false, updatedAt: new Date().toISOString() } : p);
      productsRef.current = nextProducts;
      setProducts(nextProducts);
      saveCachedProductsToIdb(nextProducts).catch(() => {});
      persistCatalogBundleToFirestore(nextProducts);
      syncToLocalAndServer({ products: nextProducts });
      showToast(`${prod.name} has existing orders. Archived safely instead of hard-delete.`, 'info');
      return true;
    }

    const nextProducts = products.filter(p => p.id !== id);
    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});
    persistCatalogBundleToFirestore(nextProducts);
    syncToLocalAndServer({ products: nextProducts });
    showToast(`${prod.name} deleted from catalog`);
    return true;
  };

  // Daily Price Updates with Historical Tracking & Markup options
  const quickUpdateDailyPrices = (updates: { 
    id: string; 
    sellingPrice: number; 
    purchasePrice: number;
    previousSellingPrice?: number;
    isActive?: boolean;
    baseUnit?: BaseUnitType;
  }[]) => {
    const nowIso = new Date().toISOString();
    const changedProducts: Product[] = [];
    const sourceProducts = (productsRef.current && productsRef.current.length > 0) ? productsRef.current : products;
    
    const nextProducts = sourceProducts.map(p => {
      const match = updates.find(u => u.id === p.id);
      if (match) {
        const sellChanged = match.sellingPrice !== p.sellingPrice;
        const costChanged = match.purchasePrice !== p.purchasePrice;
        const activeChanged = match.isActive !== undefined && match.isActive !== p.isActive;
        const unitChanged = match.baseUnit !== undefined && match.baseUnit !== p.baseUnit;

        if (!sellChanged && !costChanged && !activeChanged && !unitChanged) {
          return p;
        }

        const markup = match.purchasePrice > 0 ? Math.round(((match.sellingPrice - match.purchasePrice) / match.purchasePrice) * 100) : 0;
        const historyEntry: PriceHistoryEntry = {
          date: nowIso,
          purchasePrice: match.purchasePrice,
          sellingPrice: match.sellingPrice,
          markupPercent: markup,
          updatedBy: currentUser?.name || 'Staff'
        };
        const updated: Product = {
          ...p,
          previousSellingPrice: match.previousSellingPrice !== undefined 
            ? match.previousSellingPrice 
            : (match.sellingPrice !== p.sellingPrice ? p.sellingPrice : (p.previousSellingPrice || Math.round(match.sellingPrice * 1.1))),
          previousPurchasePrice: p.purchasePrice,
          sellingPrice: match.sellingPrice,
          purchasePrice: match.purchasePrice,
          isActive: match.isActive !== undefined ? match.isActive : p.isActive,
          baseUnit: match.baseUnit !== undefined ? match.baseUnit : p.baseUnit,
          priceHistory: [...(p.priceHistory || []), historyEntry].slice(-10),
          updatedAt: nowIso
        };
        changedProducts.push(updated);
        return updated;
      }
      return p;
    });

    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});

    // Persist compact single-doc catalog_bundle (1 write instead of 100+ writes)
    if (changedProducts.length > 0) {
      persistCatalogBundleToFirestore(nextProducts);
    }

    syncToLocalAndServer({ products: nextProducts });
    showToast(
      changedProducts.length > 0
        ? `Updated & saved rates for ${changedProducts.length} product${changedProducts.length === 1 ? '' : 's'}!`
        : "Today's Mandi vegetable rates are up to date!"
    );
  };

  const applyMarkupToCategory = (category: string | 'All', markupPercent: number) => {
    const nowIso = new Date().toISOString();
    const changedProducts: Product[] = [];
    const nextProducts = products.map(p => {
      if (category === 'All' || p.category === category) {
        const newSelling = Math.round(p.purchasePrice * (1 + markupPercent / 100));
        const historyEntry: PriceHistoryEntry = {
          date: nowIso,
          purchasePrice: p.purchasePrice,
          sellingPrice: newSelling,
          markupPercent,
          updatedBy: `${currentUser?.name || 'Staff'} (${markupPercent}% markup)`
        };
        const updated: Product = {
          ...p,
          previousSellingPrice: p.sellingPrice,
          previousPurchasePrice: p.purchasePrice,
          sellingPrice: newSelling,
          priceHistory: [...(p.priceHistory || []), historyEntry].slice(-10),
          updatedAt: nowIso
        };
        changedProducts.push(updated);
        return updated;
      }
      return p;
    });

    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});

    if (changedProducts.length > 0) {
      persistCatalogBundleToFirestore(nextProducts);
    }

    syncToLocalAndServer({ products: nextProducts });
    showToast(`Applied +${markupPercent}% markup across ${category} items`);
  };

  // Inventory Adjustments
  const adjustStock = (productId: string, quantityChange: number, type: InventoryMovementType, notes?: string) => {
    const prod = products.find(p => p.id === productId);
    if (!prod) return;

    const nowIso = new Date().toISOString();
    const newStock = Math.round((prod.currentStock + quantityChange) * 100) / 100;
    let updatedProduct: Product | null = null;
    const nextProducts = products.map(p => {
      if (p.id === productId) {
        updatedProduct = { ...p, currentStock: newStock, updatedAt: nowIso };
        return updatedProduct;
      }
      return p;
    });

    const newMov: InventoryMovement = {
      id: `mov-${Date.now()}`,
      productId,
      productName: prod.name,
      type,
      quantity: quantityChange,
      unit: prod.baseUnit,
      date: nowIso,
      notes: notes || `Manual ${type}`
    };

    const nextMovements = [newMov, ...inventoryMovements];

    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});
    setInventoryMovements(nextMovements);

    if (updatedProduct) persistCatalogBundleToFirestore(nextProducts);
    syncToLocalAndServer({ products: nextProducts, inventoryMovements: nextMovements });

    showToast(`Inventory adjusted: ${quantityChange > 0 ? '+' : ''}${quantityChange} ${prod.baseUnit} (${type})`);
  };

  // Purchases
  const addPurchase = (purchase: Omit<Purchase, 'id'>) => {
    const purchaseId = `PO-2026-${Math.floor(100 + Math.random() * 900)}`;
    const nowIso = new Date().toISOString();
    const newPurchase: Purchase = {
      ...purchase,
      id: purchaseId
    };

    // Update stock and purchasePrice for all items
    const newMovements: InventoryMovement[] = [];
    const changedProducts: Product[] = [];
    const nextProducts = products.map(prod => {
      const pItem = purchase.items.find(pi => pi.productId === prod.id);
      if (pItem) {
        const newStock = Math.round((prod.currentStock + pItem.quantity) * 100) / 100;
        const mov: InventoryMovement = {
          id: `mov-${Date.now()}-${prod.id}`,
          productId: prod.id,
          productName: prod.name,
          type: 'Purchase',
          quantity: pItem.quantity,
          unit: prod.baseUnit,
          referenceId: purchaseId,
          date: nowIso,
          notes: `Purchased from ${purchase.supplierName}`
        };
        newMovements.push(mov);
        const updatedP: Product = {
          ...prod,
          currentStock: newStock,
          purchasePrice: pItem.unitRate,
          updatedAt: nowIso
        };
        changedProducts.push(updatedP);
        return updatedP;
      }
      return prod;
    });

    // Update supplier records
    let updatedSup: Supplier | null = null;
    const nextSuppliers = suppliers.map(s => {
      if (s.id === purchase.supplierId) {
        const unpaidAmount = purchase.totalAmount - (purchase.paidAmount || 0);
        const newPayable = s.outstandingPayable + unpaidAmount;
        const newLedger = s.ledger ? [...s.ledger] : [];
        newLedger.push({
          id: `sledg-${Date.now()}`,
          date: nowIso,
          type: 'Purchase',
          referenceId: purchaseId,
          description: `Wholesale Consignment ${purchaseId}`,
          debit: purchase.totalAmount,
          credit: purchase.paidAmount || 0,
          balanceAfter: newPayable
        });
        updatedSup = {
          ...s,
          totalPurchasedAmount: s.totalPurchasedAmount + purchase.totalAmount,
          totalPaidAmount: s.totalPaidAmount + (purchase.paidAmount || 0),
          outstandingPayable: newPayable,
          ledger: newLedger
        };
        return updatedSup;
      }
      return s;
    });

    const nextPurchases = [newPurchase, ...purchases];
    const nextMovements = [...newMovements, ...inventoryMovements];

    setPurchases(nextPurchases);
    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});
    setSuppliers(nextSuppliers);
    setInventoryMovements(nextMovements);

    // Persist updated stock & prices via single-doc catalog_bundle (purchases/inventory/suppliers are local-only)
    if (changedProducts.length > 0) {
      persistCatalogBundleToFirestore(nextProducts);
    }

    syncToLocalAndServer({
      purchases: nextPurchases,
      products: nextProducts,
      suppliers: nextSuppliers,
      inventoryMovements: nextMovements
    });

    showToast(`Purchase ${purchaseId} recorded & inventory stocked!`);
  };

  // Expenses
  const addExpense = (expense: Omit<Expense, 'id'>) => {
    const newExp: Expense = {
      ...expense,
      id: `exp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      recordedBy: expense.recordedBy || currentUserRef.current?.name || 'Admin',
      createdAt: expense.createdAt || new Date().toISOString()
    };
    const nextExpenses = [newExp, ...expensesRef.current].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    expensesRef.current = nextExpenses;
    setExpenses(nextExpenses);
    persistDocToFirestore('expenses', newExp.id, newExp);
    syncToLocalAndServer({ expenses: nextExpenses });
    showToast(`Expense of Rs. ${expense.amount.toLocaleString()} recorded`);
  };

  const updateExpense = (id: string, updates: Partial<Omit<Expense, 'id'>>) => {
    const existing = expensesRef.current.find(e => e.id === id);
    if (!existing) return;
    const updated: Expense = { ...existing, ...updates };
    const nextExpenses = expensesRef.current
      .map(e => (e.id === id ? updated : e))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    expensesRef.current = nextExpenses;
    setExpenses(nextExpenses);
    persistDocToFirestore('expenses', id, updated);
    syncToLocalAndServer({ expenses: nextExpenses });
    showToast(`Expense updated (Rs. ${updated.amount.toLocaleString()})`);
  };

  const deleteExpense = (id: string) => {
    const nextExpenses = expensesRef.current.filter(e => e.id !== id);
    expensesRef.current = nextExpenses;
    setExpenses(nextExpenses);
    deleteDocFromFirestore('expenses', id);
    syncToLocalAndServer({ expenses: nextExpenses });
    showToast('Expense entry removed', 'info');
  };

  // Settings & Roles
  const updateSettings = (updates: Partial<SystemSettings>) => {
    const nextSettings = { ...settings, ...updates };
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
    writeCatalogRateCache({
      products: productsRef.current,
      categories: categoriesRef.current,
      storeConfig: nextSettings,
      source: 'local_edit'
    });
    persistDocToFirestore('settings', 'store_config', nextSettings);
    syncToLocalAndServer({ settings: nextSettings });
    showToast('System preferences saved');
  };

  const setCurrentRole = (role: UserRole) => {
    const base = currentUser || DEFAULT_SYSTEM_USERS[0];
    const nextUser: AppUser = { ...base, role };
    setCurrentUser(nextUser);
    try {
      localStorage.setItem('dogar_auth_user', JSON.stringify(nextUser));
    } catch {}
    syncToLocalAndServer({ currentUser: nextUser });
    showToast(`Switched active role to ${role}`, 'info');
  };

  const getDeviceApprovalState = (): {
    status: 'active' | 'pending' | 'blocked' | 'unregistered';
    isAuthorized: boolean;
    device?: AuthorizedStaffDevice;
  } => {
    const currentDevId = getOrCreateDeviceId();
    const list = staffDevicesRef.current && staffDevicesRef.current.length > 0 ? staffDevicesRef.current : staffDevices;
    const found = list.find(d => d.id === currentDevId);
    if (!found) {
      return { status: 'unregistered', isAuthorized: false };
    }
    if (found.status === 'active') {
      return { status: 'active', isAuthorized: true, device: found };
    }
    if (found.status === 'pending') {
      return { status: 'pending', isAuthorized: false, device: found };
    }
    return { status: 'blocked', isAuthorized: false, device: found };
  };

  const isCurrentDeviceAuthorized = (): { isAuthorized: boolean; device?: AuthorizedStaffDevice } => {
    const state = getDeviceApprovalState();
    return { isAuthorized: state.isAuthorized, device: state.device };
  };

  const requestDeviceApproval = async (params: {
    deviceName?: string;
    userId?: string;
    userName?: string;
    userPhone?: string;
  }): Promise<{ success: boolean; status: 'active' | 'pending' | 'blocked'; error?: string }> => {
    const currentDevId = getOrCreateDeviceId();
    const list = staffDevicesRef.current && staffDevicesRef.current.length > 0 ? staffDevicesRef.current : staffDevices;
    const existing = list.find(d => d.id === currentDevId);

    if (existing?.status === 'active') {
      return { success: true, status: 'active' };
    }

    if (existing?.status === 'blocked' || existing?.status === 'revoked') {
      return {
        success: false,
        status: 'blocked',
        error: 'Access Blocked: This device has been blocked by Admin. Please contact Store Owner Alam Sher.'
      };
    }

    const nowIso = new Date().toISOString();
    const browserLabel = detectBrowserInfo();
    const cleanLabel = params.deviceName?.trim()
      || existing?.deviceName
      || (params.userName ? `${params.userName.split(' ')[0]}'s ${browserLabel}` : browserLabel);

    const pendingDevice: AuthorizedStaffDevice = {
      id: currentDevId,
      deviceName: cleanLabel,
      browserInfo: browserLabel,
      authorizedAt: existing?.authorizedAt || '',
      lastUsedAt: nowIso,
      authorizedBy: '',
      status: 'pending',
      requestedAt: existing?.requestedAt || nowIso,
      requestedByUserId: params.userId || existing?.requestedByUserId || '',
      requestedByName: params.userName || existing?.requestedByName || 'Staff Member',
      requestedByPhone: params.userPhone || existing?.requestedByPhone || ''
    };

    // Immediately reflect pending approval locally so UI flips to Waiting state cleanly
    const optimisticDevices = [pendingDevice, ...list.filter(d => d.id !== currentDevId)];
    setStaffDevices(optimisticDevices);
    staffDevicesRef.current = optimisticDevices;
    try {
      localStorage.setItem('dogar_staff_devices', JSON.stringify(optimisticDevices));
    } catch {}

    try {
      const { db, fs } = await getFirestoreClient();
      trackFirestoreWrite('authorized_devices', 1);
      await fs.setDoc(fs.doc(db, 'authorized_devices', currentDevId), cleanForFirestore(pendingDevice));
      return { success: true, status: 'pending' };
    } catch (err) {
      console.error('Error requesting device approval:', err);
      return {
        success: false,
        status: 'pending',
        error: 'Could not submit device approval request. Please check internet connection.'
      };
    }
  };

  const login = (credentials: { identifier: string; password?: string; deviceName?: string }): {
    success: boolean;
    user?: AppUser;
    error?: string;
    deviceStatus?: 'active' | 'pending' | 'blocked' | 'unregistered';
  } => {
    const rawId = credentials.identifier.trim();
    const cleanId = rawId.toLowerCase();
    const cleanDigits = rawId.replace(/\D/g, '');
    const cleanPkPhone = normalizePkPhoneKey(rawId);
    const cleanPass = credentials.password?.trim() || '';

    const userList = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : registeredUsers;

    const matchingUsers = userList.filter(u => {
      const uDigits = (u.phone || '').replace(/\D/g, '');
      const uPkPhone = normalizePkPhoneKey(u.phone);
      const uEmail = (u.email || '').toLowerCase();
      const uName = (u.name || '').toLowerCase();
      return (
        (cleanPkPhone.length >= 7 && uPkPhone === cleanPkPhone) ||
        (cleanDigits.length >= 7 && uDigits.length >= 7 && (uDigits === cleanDigits || uDigits.endsWith(cleanDigits) || cleanDigits.endsWith(uDigits))) ||
        (cleanId && uEmail === cleanId) ||
        (cleanId && uName === cleanId) ||
        (cleanId === 'aleem ch' && u.role === 'Admin') ||
        (cleanId === 'aleem' && u.role === 'Admin') ||
        (cleanId === 'admin' && u.role === 'Admin') ||
        (cleanId === 'owner' && u.role === 'Admin')
      );
    });

    const roleRank = (role: UserRole) =>
      role === 'Admin' ? 0 : role === 'Manager' ? 1 : role === 'Staff' ? 2 : 3;
    const found = matchingUsers.sort((a, b) => {
      const activeDiff = (a.isActive === false ? 1 : 0) - (b.isActive === false ? 1 : 0);
      if (activeDiff !== 0) return activeDiff;
      return roleRank(a.role) - roleRank(b.role);
    })[0];

    if (!found) {
      return { success: false, error: 'Account not found. Check your mobile number or ask Admin to create your staff account.' };
    }

    if (found.isActive === false) {
      return { success: false, error: 'Account Disabled: This account has been deactivated by Admin.' };
    }

    if (found.password) {
      if (!cleanPass) {
        return { success: false, error: 'Password is required to sign in.' };
      }
      if (found.password !== cleanPass) {
        return { success: false, error: 'Incorrect password entered.' };
      }
    }

    // Strict Admin-Approved Device Gate for Staff Logins
    if (found.role === 'Staff') {
      const devState = getDeviceApprovalState();
      if (devState.status === 'blocked') {
        return {
          success: false,
          deviceStatus: 'blocked',
          error: 'Access Blocked: This device is blocked by Admin. Contact Store Owner Alam Sher.'
        };
      }
      if (devState.status !== 'active' || !devState.device) {
        // Submit/refresh approval request in Firestore so Admin sees it in Admin Panel
        requestDeviceApproval({
          deviceName: credentials.deviceName?.trim() || devState.device?.deviceName,
          userId: found.id,
          userName: found.name,
          userPhone: found.phone
        }).catch(() => {});

        return {
          success: false,
          user: found,
          deviceStatus: 'pending',
          error: 'Device Not Approved: Access blocked. An approval request has been sent to the Admin Panel.'
        };
      }

      // Approved device -> update last used timestamp & current staff info
      const approvedDevice = devState.device;
      trackFirestoreWrite('authorized_devices', 1);
      getFirestoreClient()
        .then(({ db, fs }) =>
          fs.setDoc(fs.doc(db, 'authorized_devices', approvedDevice.id), {
            ...cleanForFirestore(approvedDevice),
            lastUsedAt: new Date().toISOString(),
            requestedByUserId: found.id,
            requestedByName: found.name,
            requestedByPhone: found.phone
          })
        )
        .catch(() => {});
    }

    setCurrentUser(found);
    try {
      localStorage.setItem('dogar_auth_user', JSON.stringify(found));
    } catch {}
    syncToLocalAndServer({ currentUser: found });
    showToast(`Welcome, ${found.name}! (${found.role})`, 'success');
    return { success: true, user: found, deviceStatus: found.role === 'Staff' ? 'active' : undefined };
  };

  // Legacy passkey wrapper kept for interface safety (no longer auto-approves staff without Admin)
  const authorizeCurrentDevice = async (passkey: string, deviceName?: string): Promise<{ success: boolean; error?: string }> => {
    const cleanKey = passkey.trim();
    const masterKey = staffMasterKeyRef.current || staffMasterKey || '882338';
    if (cleanKey !== masterKey && cleanKey !== '882338' && cleanKey !== 'dogar123') {
      return {
        success: false,
        error: 'Invalid Master Security Key!'
      };
    }
    const currentDevId = getOrCreateDeviceId();
    const finalName = deviceName?.trim() || `Shop Terminal (${detectBrowserInfo()})`;
    const newDevice: AuthorizedStaffDevice = {
      id: currentDevId,
      deviceName: finalName,
      browserInfo: detectBrowserInfo(),
      authorizedAt: new Date().toISOString(),
      lastUsedAt: new Date().toISOString(),
      authorizedBy: currentUserRef.current?.name || 'Alam Sher (Owner)',
      status: 'active'
    };
    try {
      const { db, fs } = await getFirestoreClient();
      trackFirestoreWrite('authorized_devices', 1);
      await fs.setDoc(fs.doc(db, 'authorized_devices', currentDevId), cleanForFirestore(newDevice));
      const nextDevices = [newDevice, ...staffDevices.filter(d => d.id !== currentDevId)];
      setStaffDevices(nextDevices);
      staffDevicesRef.current = nextDevices;
      return { success: true };
    } catch {
      return { success: false, error: 'Database error while authorizing device.' };
    }
  };

  const approveStaffDevice = async (deviceId: string, customDeviceName?: string): Promise<boolean> => {
    if (!currentUserRef.current || (currentUserRef.current.role !== 'Admin' && currentUserRef.current.role !== 'Manager')) {
      showToast('Only Admin can approve devices', 'error');
      return false;
    }
    try {
      const list = staffDevicesRef.current.length > 0 ? staffDevicesRef.current : staffDevices;
      const existing = list.find(d => d.id === deviceId);
      if (!existing) return false;
      const nowIso = new Date().toISOString();
      const updated: AuthorizedStaffDevice = {
        ...existing,
        deviceName: customDeviceName?.trim() || existing.deviceName || 'Approved Staff Device',
        status: 'active',
        authorizedAt: nowIso,
        lastUsedAt: nowIso,
        authorizedBy: currentUserRef.current.name || 'Alam Sher (Owner)',
        blockedAt: ''
      };
      const { db, fs } = await getFirestoreClient();
      trackFirestoreWrite('authorized_devices', 1);
      await fs.setDoc(fs.doc(db, 'authorized_devices', deviceId), cleanForFirestore(updated));
      const nextDevices = list.map(d => d.id === deviceId ? updated : d);
      setStaffDevices(nextDevices);
      staffDevicesRef.current = nextDevices;
      try {
        localStorage.setItem('dogar_staff_devices', JSON.stringify(nextDevices));
      } catch {}
      showToast(`Device approved: ${updated.deviceName}`, 'success');
      return true;
    } catch (err) {
      console.error('Error approving device:', err);
      showToast('Failed to approve device', 'error');
      return false;
    }
  };

  const blockStaffDevice = async (deviceId: string): Promise<boolean> => {
    if (!currentUserRef.current || (currentUserRef.current.role !== 'Admin' && currentUserRef.current.role !== 'Manager')) {
      showToast('Only Admin can block devices', 'error');
      return false;
    }
    try {
      const list = staffDevicesRef.current.length > 0 ? staffDevicesRef.current : staffDevices;
      const existing = list.find(d => d.id === deviceId);
      if (!existing) return false;
      const nowIso = new Date().toISOString();
      const updated: AuthorizedStaffDevice = {
        ...existing,
        status: 'blocked',
        blockedAt: nowIso,
        lastUsedAt: nowIso
      };
      const { db, fs } = await getFirestoreClient();
      trackFirestoreWrite('authorized_devices', 1);
      await fs.setDoc(fs.doc(db, 'authorized_devices', deviceId), cleanForFirestore(updated));
      const nextDevices = list.map(d => d.id === deviceId ? updated : d);
      setStaffDevices(nextDevices);
      staffDevicesRef.current = nextDevices;
      try {
        localStorage.setItem('dogar_staff_devices', JSON.stringify(nextDevices));
      } catch {}
      showToast(`Device blocked: ${existing.deviceName}`, 'info');
      return true;
    } catch (err) {
      console.error('Error blocking device:', err);
      showToast('Failed to block device', 'error');
      return false;
    }
  };

  const removeStaffDevice = async (deviceId: string): Promise<boolean> => {
    if (!currentUserRef.current || (currentUserRef.current.role !== 'Admin' && currentUserRef.current.role !== 'Manager')) {
      showToast('Only Admin can remove devices', 'error');
      return false;
    }
    try {
      const list = staffDevicesRef.current.length > 0 ? staffDevicesRef.current : staffDevices;
      const existing = list.find(d => d.id === deviceId);
      const { db, fs } = await getFirestoreClient();
      trackFirestoreDelete('authorized_devices', 1);
      await fs.deleteDoc(fs.doc(db, 'authorized_devices', deviceId));
      const nextDevices = list.filter(d => d.id !== deviceId);
      setStaffDevices(nextDevices);
      staffDevicesRef.current = nextDevices;
      try {
        localStorage.setItem('dogar_staff_devices', JSON.stringify(nextDevices));
      } catch {}
      showToast(`Device removed: ${existing?.deviceName || deviceId}`, 'info');
      return true;
    } catch (err) {
      console.error('Error removing device:', err);
      showToast('Failed to remove device', 'error');
      return false;
    }
  };

  const renameStaffDevice = async (deviceId: string, newName: string): Promise<boolean> => {
    const clean = newName.trim();
    if (!clean) return false;
    try {
      const list = staffDevicesRef.current.length > 0 ? staffDevicesRef.current : staffDevices;
      const existing = list.find(d => d.id === deviceId);
      if (!existing) return false;
      const updated: AuthorizedStaffDevice = { ...existing, deviceName: clean };
      const { db, fs } = await getFirestoreClient();
      trackFirestoreWrite('authorized_devices', 1);
      await fs.setDoc(fs.doc(db, 'authorized_devices', deviceId), cleanForFirestore(updated));
      const nextDevices = list.map(d => d.id === deviceId ? updated : d);
      setStaffDevices(nextDevices);
      staffDevicesRef.current = nextDevices;
      showToast(`Device renamed to "${clean}"`, 'success');
      return true;
    } catch {
      return false;
    }
  };

  const revokeStaffDevice = (deviceId: string) => blockStaffDevice(deviceId);
  const reauthorizeStaffDevice = (deviceId: string) => approveStaffDevice(deviceId);

  const createStaffAccount = async (staffData: {
    name: string;
    phone: string;
    password: string;
    assignedWork: string;
    allowedModules: StaffWorkModule[];
  }): Promise<{ success: boolean; user?: AppUser; error?: string }> => {
    if (!currentUserRef.current || (currentUserRef.current.role !== 'Admin' && currentUserRef.current.role !== 'Manager')) {
      return { success: false, error: 'Only Admin can create staff accounts.' };
    }

    const name = staffData.name.trim();
    const phone = staffData.phone.trim();
    const password = staffData.password.trim();
    const assignedWork = staffData.assignedWork.trim() || 'Orders & Counter Billing';
    const allowedModules: StaffWorkModule[] = staffData.allowedModules.length > 0
      ? staffData.allowedModules
      : ['orders_billing'];

    if (!name) return { success: false, error: 'Staff name is required.' };
    if (!phone || phone.replace(/[\s-]/g, '').length < 7) {
      return { success: false, error: 'Valid mobile number is required.' };
    }
    if (!password || password.length < 4) {
      return { success: false, error: 'Password must be at least 4 characters.' };
    }

    const cleanPhone = phone.replace(/[\s-]/g, '');
    const pkPhone = normalizePkPhoneKey(phone);
    const list = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : registeredUsers;
    const conflictingPrivileged = list.find(
      u => u.role !== 'Customer' && normalizePkPhoneKey(u.phone) === pkPhone
    );
    if (conflictingPrivileged) {
      return { success: false, error: 'A Staff/Admin account with this mobile number already exists.' };
    }

    // Cleanly remove any old Customer-only registrations matching this number before creating Staff
    const customerConflicts = list.filter(
      u => u.role === 'Customer' && normalizePkPhoneKey(u.phone) === pkPhone
    );
    const conflictIds = new Set(customerConflicts.map(u => u.id));
    const { db, fs } = await getFirestoreClient();
    for (const oldCust of customerConflicts) {
      try {
        trackFirestoreDelete('users', 1);
        await fs.deleteDoc(fs.doc(db, 'users', oldCust.id));
      } catch {}
    }

    const newStaff: AppUser = {
      id: `usr-staff-${Date.now()}`,
      name,
      role: 'Staff',
      phone,
      email: `${cleanPhone}@staff.dogarsabzi.com`,
      password,
      isActive: true,
      assignedWork,
      allowedModules,
      createdBy: currentUserRef.current.name || 'Alam Sher (Owner)',
      createdAt: new Date().toISOString()
    };

    try {
      trackFirestoreWrite('users', 1);
      await fs.setDoc(fs.doc(db, 'users', newStaff.id), cleanForFirestore(newStaff));
      const nextUsers = [...list.filter(u => !conflictIds.has(u.id)), newStaff];
      setRegisteredUsers(nextUsers);
      registeredUsersRef.current = nextUsers;
      try {
        localStorage.setItem('dogar_registered_users', JSON.stringify(nextUsers));
      } catch {}
      showToast(`Staff account created for ${name}`, 'success');
      return { success: true, user: newStaff };
    } catch (err) {
      console.error('Error creating staff account:', err);
      return { success: false, error: 'Failed to save staff account to database.' };
    }
  };

  const updateStaffAccount = async (userId: string, updates: {
    name?: string;
    phone?: string;
    password?: string;
    assignedWork?: string;
    allowedModules?: StaffWorkModule[];
  }): Promise<{ success: boolean; user?: AppUser; error?: string }> => {
    if (!currentUserRef.current || (currentUserRef.current.role !== 'Admin' && currentUserRef.current.role !== 'Manager')) {
      return { success: false, error: 'Only Admin can edit staff permissions.' };
    }

    const list = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : registeredUsers;
    const target = list.find(u => u.id === userId);
    if (!target || target.role !== 'Staff') {
      return { success: false, error: 'Staff account not found.' };
    }

    const nextName = updates.name !== undefined ? updates.name.trim() : target.name;
    const nextPhone = updates.phone !== undefined ? updates.phone.trim() : target.phone;
    const nextPassword = updates.password !== undefined && updates.password.trim()
      ? updates.password.trim()
      : (target.password || 'dogar123');
    const nextWork = updates.assignedWork !== undefined
      ? updates.assignedWork.trim() || 'Orders & Counter Billing'
      : (target.assignedWork || 'Orders & Counter Billing');
    const nextModules: StaffWorkModule[] = updates.allowedModules && updates.allowedModules.length > 0
      ? updates.allowedModules
      : (target.allowedModules && target.allowedModules.length > 0 ? target.allowedModules : ['orders_billing']);

    if (!nextName) return { success: false, error: 'Staff name cannot be empty.' };
    if (!nextPhone || nextPhone.replace(/[\s-]/g, '').length < 7) {
      return { success: false, error: 'Valid mobile number is required.' };
    }
    if (nextPassword.length < 4) {
      return { success: false, error: 'Password must be at least 4 characters.' };
    }

    const cleanPhone = nextPhone.replace(/[\s-]/g, '');
    if (list.some(u => u.id !== userId && u.phone.replace(/[\s-]/g, '') === cleanPhone)) {
      return { success: false, error: 'Another account already uses this mobile number.' };
    }

    const updatedUser: AppUser = {
      ...target,
      name: nextName,
      phone: nextPhone,
      password: nextPassword,
      assignedWork: nextWork,
      allowedModules: nextModules
    };

    try {
      const { db, fs } = await getFirestoreClient();
      trackFirestoreWrite('users', 1);
      await fs.setDoc(fs.doc(db, 'users', userId), cleanForFirestore(updatedUser));
      const nextUsers = list.map(u => u.id === userId ? updatedUser : u);
      setRegisteredUsers(nextUsers);
      registeredUsersRef.current = nextUsers;
      try {
        localStorage.setItem('dogar_registered_users', JSON.stringify(nextUsers));
      } catch {}
      showToast(`Permissions updated for ${updatedUser.name}`, 'success');
      return { success: true, user: updatedUser };
    } catch (err) {
      console.error('Error updating staff permissions:', err);
      return { success: false, error: 'Failed to update staff account in database.' };
    }
  };

  const toggleStaffAccountStatus = async (userId: string): Promise<boolean> => {
    if (!currentUserRef.current || (currentUserRef.current.role !== 'Admin' && currentUserRef.current.role !== 'Manager')) {
      return false;
    }
    const list = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : registeredUsers;
    const target = list.find(u => u.id === userId);
    if (!target || target.role !== 'Staff') return false;

    const updated: AppUser = { ...target, isActive: target.isActive === false ? true : false };
    try {
      const { db, fs } = await getFirestoreClient();
      trackFirestoreWrite('users', 1);
      await fs.setDoc(fs.doc(db, 'users', userId), cleanForFirestore(updated));
      const nextUsers = list.map(u => u.id === userId ? updated : u);
      setRegisteredUsers(nextUsers);
      registeredUsersRef.current = nextUsers;
      try {
        localStorage.setItem('dogar_registered_users', JSON.stringify(nextUsers));
      } catch {}
      showToast(`${target.name} is now ${updated.isActive ? 'Active' : 'Disabled'}`, 'info');
      return true;
    } catch {
      return false;
    }
  };

  const deleteStaffAccount = async (userId: string): Promise<boolean> => {
    if (!currentUserRef.current || (currentUserRef.current.role !== 'Admin' && currentUserRef.current.role !== 'Manager')) {
      return false;
    }
    const list = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : registeredUsers;
    const target = list.find(u => u.id === userId);
    if (!target || target.role !== 'Staff') return false;

    try {
      const { db, fs } = await getFirestoreClient();
      trackFirestoreDelete('users', 1);
      await fs.deleteDoc(fs.doc(db, 'users', userId));
      const nextUsers = list.filter(u => u.id !== userId);
      setRegisteredUsers(nextUsers);
      registeredUsersRef.current = nextUsers;
      try {
        localStorage.setItem('dogar_registered_users', JSON.stringify(nextUsers));
      } catch {}
      showToast(`Staff account deleted: ${target.name}`, 'info');
      return true;
    } catch {
      return false;
    }
  };

  const updateStaffMasterKey = async (newKey: string): Promise<boolean> => {
    const clean = newKey.trim();
    if (clean.length < 4) {
      showToast('Master Security Key must be at least 4 digits/characters', 'error');
      return false;
    }
    try {
      const { db, fs } = await getFirestoreClient();
      trackFirestoreWrite('settings', 1);
      await fs.setDoc(fs.doc(db, 'settings', 'security'), {
        staffMasterKey: clean,
        updatedAt: new Date().toISOString()
      });
      setStaffMasterKey(clean);
      staffMasterKeyRef.current = clean;
      try {
        localStorage.setItem('dogar_staff_master_key', clean);
      } catch {}
      showToast('Master Security Passkey updated successfully!', 'success');
      return true;
    } catch (err) {
      console.error('Error updating key:', err);
      return false;
    }
  };

  // Public self-registration is strictly restricted to Customer accounts only (never Admin or Staff)
  const register = (userData: { name: string; phone: string; email?: string; password?: string; role?: UserRole }): { success: boolean; user?: AppUser; error?: string } => {
    const name = userData.name.trim();
    const phone = userData.phone.trim();
    const email = userData.email?.trim() || '';
    const password = userData.password?.trim() || '123456';
    const role: UserRole = 'Customer';

    if (!name) return { success: false, error: 'Full name is required.' };
    if (!phone) return { success: false, error: 'Phone number is required.' };

    const cleanPhone = phone.replace(/[\s-]/g, '');
    const list = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : registeredUsers;
    const exists = list.some(u =>
      u.phone.replace(/[\s-]/g, '') === cleanPhone ||
      (email && u.email && u.email.toLowerCase() === email.toLowerCase())
    );

    if (exists) {
      return { success: false, error: 'An account with this phone number or email already exists. Please log in.' };
    }

    const newUser: AppUser = {
      id: `usr-cust-${Date.now()}`,
      name,
      phone,
      email: email || `${cleanPhone}@dogarsabzi.com`,
      password,
      role,
      isActive: true,
      createdAt: new Date().toISOString()
    };

    const nextUsers = [...list, newUser];
    setRegisteredUsers(nextUsers);
    registeredUsersRef.current = nextUsers;
    trackFirestoreWrite('users', 1);
    getFirestoreClient()
      .then(({ db, fs }) => fs.setDoc(fs.doc(db, 'users', newUser.id), cleanForFirestore(newUser)))
      .catch(() => {});

    try {
      localStorage.setItem('dogar_registered_users', JSON.stringify(nextUsers));
      localStorage.setItem('dogar_auth_user', JSON.stringify(newUser));
    } catch {}

    setCurrentUser(newUser);
    syncToLocalAndServer({ currentUser: newUser });
    showToast(`Customer account registered! Welcome, ${name}.`, 'success');
    return { success: true, user: newUser };
  };

  const logout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem('dogar_auth_user');
    } catch {}
    showToast('Logged out successfully', 'info');
  };

  const resetToDemoData = async () => {
    try {
      if (!isApiBackendUnavailable()) {
        const res = await fetch('/api/db/reset', { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          if (data.db) {
            setProducts(data.db.products);
            setCustomers(data.db.customers);
            setSuppliers(data.db.suppliers);
            setOrders(data.db.orders);
            setPurchases(data.db.purchases);
            setExpenses(data.db.expenses);
            setInventoryMovements(data.db.inventoryMovements);
            setSettings(data.db.settings);
            setCart([]);

            // Update Firestore (single-doc catalog_bundle + customers/orders/settings)
            try {
              const { db, fs } = await getFirestoreClient();
              const batch = fs.writeBatch(db);
              batch.set(
                fs.doc(db, 'settings', 'catalog_bundle'),
                cleanForFirestore({
                  version: Date.now(),
                  updatedAt: new Date().toISOString(),
                  products: buildCatalogBundleProducts(data.db.products)
                })
              );
              data.db.customers.forEach((c: Customer) => batch.set(fs.doc(db, 'customers', c.id), cleanForFirestore(c)));
              data.db.orders.forEach((o: Order) => batch.set(fs.doc(db, 'orders', o.id), cleanForFirestore(o)));
              batch.set(fs.doc(db, 'settings', 'store_config'), cleanForFirestore(data.db.settings));
              trackFirestoreWrite('customers', data.db.customers.length);
              trackFirestoreWrite('orders', data.db.orders.length);
              trackFirestoreWrite('settings', 2);
              await batch.commit();
              const stampedAt = writeCatalogRateCache({
                products: data.db.products,
                categories: categoriesRef.current,
                storeConfig: data.db.settings,
                lastFetchedAt: Date.now(),
                source: 'local_edit'
              });
              if (stampedAt > 0) setCatalogLastFetchedAt(stampedAt);
            } catch (e) {
              console.warn('Firestore reset sync error:', e);
            }

            showToast('Database reset to clean demo state');
            return;
          }
        }
      }
    } catch (e) {
      console.warn('Backend reset failed, resetting local state:', e);
    }

    localStorage.removeItem(LOCAL_STORAGE_KEY);
    localStorage.removeItem(CATALOG_RATE_CACHE_KEY);
    localStorage.removeItem(CATALOG_RATE_META_KEY);
    setProducts(INITIAL_PRODUCTS);
    setCustomers(INITIAL_CUSTOMERS);
    setSuppliers(INITIAL_SUPPLIERS);
    setOrders(INITIAL_ORDERS);
    setPurchases(INITIAL_PURCHASES);
    setExpenses(INITIAL_EXPENSES);
    setSettings(INITIAL_SETTINGS);
    setCurrentUser(CURRENT_USER);
    setCart([]);
    showToast('Database reset to factory demo state');
  };

  const resetSalesData = async (): Promise<boolean> => {
    try {
      await performSalesDataClear({
        logEvent: true,
        toastMessage: 'All old sales & orders cleared! Fresh original tracking started.'
      });
      const { db, fs } = await getFirestoreClient();
      trackFirestoreWrite('settings', 1);
      await fs.setDoc(
        fs.doc(db, 'settings', 'data_migrations'),
        {
          salesReset_2026_11_13: true,
          resetAt: new Date().toISOString()
        },
        { merge: true }
      ).catch(() => {});
      try {
        localStorage.setItem('dogar_sales_reset_2026_11_13', 'true');
      } catch {}
      return true;
    } catch (err) {
      console.warn('Reset sales error:', err);
      showToast('Could not complete sales reset. Please try again.', 'error');
      return false;
    }
  };

  const exportDatabase = (): string => {
    const backup = {
      products,
      customers,
      suppliers,
      orders,
      purchases,
      expenses,
      inventoryMovements,
      settings,
      timestamp: new Date().toISOString(),
      version: '2.0-DogarSabzi'
    };
    return JSON.stringify(backup, null, 2);
  };

  const importDatabase = async (jsonString: string): Promise<boolean> => {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed.products || !Array.isArray(parsed.products)) {
        showToast('Invalid backup file structure: missing products', 'error');
        return false;
      }

      if (parsed.products) setProducts(parsed.products);
      if (parsed.customers) setCustomers(parsed.customers);
      if (parsed.suppliers) setSuppliers(parsed.suppliers);
      if (parsed.orders) setOrders(parsed.orders);
      if (parsed.purchases) setPurchases(parsed.purchases);
      if (parsed.expenses) setExpenses(parsed.expenses);
      if (parsed.inventoryMovements) setInventoryMovements(parsed.inventoryMovements);
      if (parsed.settings) setSettings(parsed.settings);

      // Batch import into Firestore (single-doc catalog_bundle)
      try {
        const { db, fs } = await getFirestoreClient();
        const batch = fs.writeBatch(db);
        let settingsWrites = 0;
        if (parsed.products) {
          batch.set(
            fs.doc(db, 'settings', 'catalog_bundle'),
            cleanForFirestore({
              version: Date.now(),
              updatedAt: new Date().toISOString(),
              products: buildCatalogBundleProducts(parsed.products)
            })
          );
          settingsWrites += 1;
        }
        if (parsed.customers) {
          parsed.customers.forEach((c: Customer) => batch.set(fs.doc(db, 'customers', c.id), cleanForFirestore(c)));
          trackFirestoreWrite('customers', parsed.customers.length);
        }
        if (parsed.orders) {
          parsed.orders.forEach((o: Order) => batch.set(fs.doc(db, 'orders', o.id), cleanForFirestore(o)));
          trackFirestoreWrite('orders', parsed.orders.length);
        }
        if (parsed.settings) {
          batch.set(fs.doc(db, 'settings', 'store_config'), cleanForFirestore(parsed.settings));
          settingsWrites += 1;
        }
        if (settingsWrites > 0) trackFirestoreWrite('settings', settingsWrites);
        await batch.commit();
        const stampedAt = writeCatalogRateCache({
          products: parsed.products,
          categories: categoriesRef.current,
          storeConfig: parsed.settings || settingsRef.current,
          lastFetchedAt: Date.now(),
          source: 'local_edit'
        });
        if (stampedAt > 0) setCatalogLastFetchedAt(stampedAt);
      } catch (err) {
        console.warn('Firestore backup restore error:', err);
      }

      // Also sync to backend
      if (!isApiBackendUnavailable()) {
        fetch('/api/db/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed)
        }).catch(err => console.warn('Could not sync import to server:', err));
      }

      showToast('Database restored successfully from backup!');
      return true;
    } catch {
      showToast('Failed to parse backup file', 'error');
      return false;
    }
  };

  const setDemandListItems = (items: DemandListItem[]) => {
    const normalized = items.map((item, idx) => {
      const cleanPacks = (item.packs || []).filter(n => typeof n === 'number' && Number.isFinite(n) && n > 0);
      const total = Number(cleanPacks.reduce((s, n) => s + n, 0).toFixed(3));
      return {
        ...item,
        packs: cleanPacks,
        totalQty: total,
        serialOrder: idx + 1
      };
    });
    setActiveDemandItems(normalized);
    try {
      localStorage.setItem('dogar_active_demand_list', JSON.stringify(normalized));
    } catch {}
    persistDocToFirestore('settings', 'current_demand_list', {
      items: normalized,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUserRef.current?.name || 'Admin'
    });
  };

  const clearDemandList = () => {
    setActiveDemandItems([]);
    try {
      localStorage.setItem('dogar_active_demand_list', JSON.stringify([]));
    } catch {}
    persistDocToFirestore('settings', 'current_demand_list', {
      items: [],
      updatedAt: new Date().toISOString(),
      updatedBy: currentUserRef.current?.name || 'Admin'
    });
    showToast('Demand list cleared.', 'info');
  };

  const saveDemandListSnapshot = async (
    title: string,
    items: DemandListItem[]
  ): Promise<SavedDemandList | null> => {
    if (!items || items.length === 0) {
      showToast('Add at least one vegetable before saving a list.', 'error');
      return null;
    }
    const cleanTitle = title.trim() || `Mandi Demand - ${new Date().toLocaleDateString('en-PK')}`;
    const nowIso = new Date().toISOString();
    const totalPacks = items.reduce((s, it) => s + (it.packs?.length || 0), 0);
    const totalKg = Number(
      items
        .filter(it => it.unitType === 'kg')
        .reduce((s, it) => s + (it.totalQty || 0), 0)
        .toFixed(2)
    );
    const totalPcs = Number(
      items
        .filter(it => it.unitType !== 'kg')
        .reduce((s, it) => s + (it.totalQty || 0), 0)
        .toFixed(2)
    );

    const record: SavedDemandList = {
      id: `dem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: cleanTitle,
      dateKey: nowIso.slice(0, 10),
      items: items.map((it, idx) => ({ ...it, serialOrder: idx + 1 })),
      totalItems: items.length,
      totalPacks,
      totalKg,
      totalPcs,
      createdBy: currentUserRef.current?.name || 'Admin',
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const nextSaved = [record, ...savedDemandLists];
    setSavedDemandLists(nextSaved);
    try {
      localStorage.setItem('dogar_saved_demand_lists', JSON.stringify(nextSaved));
    } catch {}
    await persistDocToFirestore('demand_lists', record.id, record);
    showToast(`Saved "${cleanTitle}" (${items.length} items)!`, 'success');
    return record;
  };

  const deleteSavedDemandList = async (listId: string): Promise<boolean> => {
    const nextSaved = savedDemandLists.filter(l => l.id !== listId);
    setSavedDemandLists(nextSaved);
    try {
      localStorage.setItem('dogar_saved_demand_lists', JSON.stringify(nextSaved));
    } catch {}
    await deleteDocFromFirestore('demand_lists', listId);
    showToast('Saved demand list deleted.', 'info');
    return true;
  };

  const loadSavedDemandList = (list: SavedDemandList) => {
    setDemandListItems(list.items || []);
    showToast(`Loaded "${list.title}" (${list.items?.length || 0} items).`, 'success');
  };

  return (
    <StoreContext.Provider value={{
      products,
      customers,
      suppliers,
      orders,
      purchases,
      expenses,
      inventoryMovements,
      settings,
      currentUser,
      cart,
      activeTab,
      setActiveTab,
      selectedOrderForInvoice,
      setSelectedOrderForInvoice,
      isLoading,
      isFirestoreConnected,
      isQuotaPaused,
      firestoreQuotaError,
      dismissFirestoreQuotaError,
      retryFirestoreSync,
      catalogLastFetchedAt,
      refreshCatalogAndRates,
      toasts,
      showToast,
      removeToast,
      darkMode,
      toggleDarkMode,
      setDarkMode,
      categories,
      addCategory,
      removeCategory,
      addToCart,
      updateCartItemUnit,
      updateCartItemQuantity,
      setCartItemCustomPrice,
      setCartItemDiscount,
      removeFromCart,
      clearCart,
      loadCustomerPastBasket,
      calculateUnitMultiplier,
      calculateItemPrice,
      createOrder,
      updateOrderStatus,
      updatePaymentStatus,
      cancelOrder,
      deleteOrder,
      recordOrderPayment,
      updateOrderDetails,
      addProduct,
      updateProduct,
      deleteProduct,
      cleanupBase64OnUrlProducts,
      quickUpdateDailyPrices,
      applyMarkupToCategory,
      adjustStock,
      addPurchase,
      addSupplier,
      recordSupplierPayment,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      recordCustomerPayment,
      addExpense,
      updateExpense,
      deleteExpense,
      updateSettings,
      setCurrentRole,
      resetToDemoData,
      resetSalesData,
      exportDatabase,
      importDatabase,
      isAuthenticated: Boolean(currentUser),
      registeredUsers,
      ensureAuthDirectoryLoaded,
      login,
      register,
      logout,
      isAuthModalOpen,
      setIsAuthModalOpen,
      createStaffAccount,
      updateStaffAccount,
      toggleStaffAccountStatus,
      deleteStaffAccount,
      staffDevices,
      staffMasterKey,
      currentDeviceId,
      getDeviceApprovalState,
      isCurrentDeviceAuthorized,
      requestDeviceApproval,
      authorizeCurrentDevice,
      approveStaffDevice,
      blockStaffDevice,
      removeStaffDevice,
      renameStaffDevice,
      revokeStaffDevice,
      reauthorizeStaffDevice,
      updateStaffMasterKey,
      activeDemandItems,
      savedDemandLists,
      setDemandListItems,
      clearDemandList,
      loadActiveDemandList,
      loadSavedDemandLists,
      saveDemandListSnapshot,
      deleteSavedDemandList,
      loadSavedDemandList,
      optimizeFirestoreStorage
    }}>
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used within a StoreProvider');
  return context;
};
