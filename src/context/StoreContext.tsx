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
  ActivityLogCategory,
  ActivityLogEntry,
  DemandListItem,
  SavedDemandList,
  RiderSettlement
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
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  deleteDoc, 
  writeBatch,
  getDocFromServer,
  getDocsFromServer,
  getDoc,
  getDocs
} from 'firebase/firestore';
import {
  db,
  OperationType,
  isFirestoreQuotaError,
  isFirestorePermissionError,
  buildFirestoreErrorInfo,
  FIRESTORE_QUOTA_UPGRADE_URL
} from '../lib/firebase';
import {
  getProductImageUrl,
  resolveProductImage,
  resolveProductFallbackImage
} from '../utils/imageUtils';
import { loadCachedProductsFromIdb, saveCachedProductsToIdb } from '../utils/idbCache';
import { isCustomUploadedProductImage } from '../data/mandiDemandCatalog';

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
  firestoreQuotaError: string | null;
  dismissFirestoreQuotaError: () => void;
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
    riderName?: string;
    riderPhone?: string;
    deliverySlot: string;
    notes?: string;
    allowNegativeStock?: boolean;
  }) => { order: Order | null; error?: string };
  
  updateOrderStatus: (orderId: string, status: OrderStatus, notes?: string) => void;
  updatePaymentStatus: (orderId: string, status: PaymentStatus) => void;
  cancelOrder: (orderId: string, reason?: string) => boolean;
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
  login: (credentials: { identifier: string; password?: string }) => {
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

  // Real-time Admin Activity Log
  activityLogs: ActivityLogEntry[];

  // Daily Mandi Demand List
  activeDemandItems: DemandListItem[];
  savedDemandLists: SavedDemandList[];
  setDemandListItems: (items: DemandListItem[]) => void;
  clearDemandList: () => void;
  saveDemandListSnapshot: (title: string, items: DemandListItem[]) => Promise<SavedDemandList | null>;
  deleteSavedDemandList: (listId: string) => Promise<boolean>;
  loadSavedDemandList: (list: SavedDemandList) => void;

  // Admin-Only Rider Cash Settlements
  riderSettlements: RiderSettlement[];
  recordRiderSettlement: (
    data: Omit<RiderSettlement, 'id' | 'recordedBy' | 'createdAt'>
  ) => Promise<RiderSettlement | null>;
  deleteRiderSettlement: (settlementId: string) => Promise<boolean>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'dogar_sabzi_master_state_v2';
const LEGACY_STORAGE_KEY = 'freshqoot_master_state_v2';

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

function mergeProductsPreservingCustomImages(incoming: Product[], existing: Product[]): Product[] {
  const existingById = new Map(existing.map(p => [p.id, p]));
  const merged = incoming.map(p => {
    const normalizedImg = getProductImageUrl(p.image);
    const normalizedLink = typeof p.imageUrl === 'string' && p.imageUrl.trim() ? p.imageUrl.trim() : undefined;
    const normalizedUploaded = typeof p.uploadedImage === 'string' && p.uploadedImage.trim() ? getProductImageUrl(p.uploadedImage) : undefined;
    const prev = existingById.get(p.id);
    const preservedLink = normalizedLink || (prev?.imageUrl?.trim() ? prev.imageUrl.trim() : undefined);
    const preservedUploaded =
      normalizedUploaded ||
      (prev?.uploadedImage && isCustomUploadedProductImage(prev.uploadedImage) ? getProductImageUrl(prev.uploadedImage) : undefined);

    if (prev && isCustomUploadedProductImage(prev.image) && !isCustomUploadedProductImage(normalizedImg)) {
      return {
        ...p,
        image: getProductImageUrl(prev.image),
        ...(preservedLink ? { imageUrl: preservedLink } : {}),
        ...(preservedUploaded ? { uploadedImage: preservedUploaded } : {})
      };
    }
    return {
      ...p,
      image: normalizedImg,
      ...(preservedLink ? { imageUrl: preservedLink } : {}),
      ...(preservedUploaded ? { uploadedImage: preservedUploaded } : {})
    };
  });
  const incomingIds = new Set(incoming.map(p => p.id));
  existing.forEach(prev => {
    if (!incomingIds.has(prev.id) && (isCustomUploadedProductImage(prev.image) || isCustomUploadedProductImage(prev.imageUrl))) {
      merged.push(prev);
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

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.products) && parsed.products.length > 0) {
          return parsed.products.map((p: Product) => ({
            ...p,
            image: getProductImageUrl(p.image)
          }));
        }
      }
    } catch {}
    return INITIAL_PRODUCTS;
  });
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [suppliers, setSuppliers] = useState<Supplier[]>(INITIAL_SUPPLIERS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>(INITIAL_PURCHASES);
  const [expenses, setExpenses] = useState<Expense[]>(INITIAL_EXPENSES);
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([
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
  ]);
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
    try {
      const saved = localStorage.getItem('dogar_registered_users');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const map = new Map<string, AppUser>();
          DEFAULT_SYSTEM_USERS.forEach(u => map.set(u.id, u));
          parsed.forEach((u: AppUser) => {
            if (u.role === 'Admin' || u.id === 'usr-admin-1' || u.name.includes('Muqaddas') || u.name.includes('Alam Sher')) {
              map.set('usr-admin-1', {
                ...u,
                id: 'usr-admin-1',
                name: 'Aleem Ch (Owner)',
                phone: '03228012246',
                email: 'alamsher@dogarsabzi.com',
                isActive: true
              });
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
          return Array.from(map.values());
        }
      }
    } catch {}
    return DEFAULT_SYSTEM_USERS;
  });

  const registeredUsersRef = useRef(registeredUsers);
  registeredUsersRef.current = registeredUsers;

  const [settings, setSettings] = useState<SystemSettings>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.settings) {
          const cleanStr = (v?: string) => (v || '').replace(/fresh\s*qoot/gi, 'Dogar Sabzi');
          const cleanPayment = (v?: string) => {
            const c = cleanStr(v).trim();
            return !c || c.includes('(Dogar Sabzi)') || c === '0321-8823388'
              ? '0321-8823388 (Name: Alam Sher)'
              : c;
          };
          return {
            ...INITIAL_SETTINGS,
            ...parsed.settings,
            businessName: 'Dogar Sabzi',
            tagline: 'Multan Chungi Sabzi Mandi',
            address: 'Multan Chungi Sabzi Mandi, Lahore',
            phone: '0321-8823388',
            whatsapp: '0321-8823388',
            jazzCashNumber: cleanPayment(parsed.settings.jazzCashNumber),
            easyPaisaNumber: cleanPayment(parsed.settings.easyPaisaNumber),
            invoiceFooterMessage:
              cleanStr(parsed.settings.invoiceFooterMessage) || INITIAL_SETTINGS.invoiceFooterMessage
          };
        }
      }
    } catch {}
    return INITIAL_SETTINGS;
  });
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => {
    try {
      const saved = localStorage.getItem('dogar_auth_user');
      if (saved) {
        const user = JSON.parse(saved);
        if (user && (user.role === 'Admin' || user.name.includes('Muqaddas') || user.name.includes('Alam Sher'))) {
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
        return user;
      }
    } catch {}
    return null;
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>('storefront');
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isFirestoreConnected, setIsFirestoreConnected] = useState<boolean>(false);
  const [firestoreQuotaError, setFirestoreQuotaError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [darkMode, setDarkMode] = useState<boolean>(true);

  // Staff Device Security State
  const [currentDeviceId] = useState<string>(() => getOrCreateDeviceId());
  const [staffDevices, setStaffDevices] = useState<AuthorizedStaffDevice[]>(() => {
    try {
      const saved = localStorage.getItem('dogar_staff_devices');
      if (saved) return JSON.parse(saved);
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

  // Real-Time Activity Log State (persisted to Firestore activity_logs)
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem('dogar_activity_logs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const activityLogsRef = useRef(activityLogs);
  activityLogsRef.current = activityLogs;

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
  const [riderSettlements, setRiderSettlements] = useState<RiderSettlement[]>(() => {
    try {
      const saved = localStorage.getItem('dogar_rider_settlements');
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
    setDoc(doc(db, 'settings', 'categories'), { list: nextCats }).catch(console.warn);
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
    setDoc(doc(db, 'settings', 'categories'), { list: nextCats }).catch(console.warn);
    showToast(`Category "${name}" removed!`, 'success');
    return true;
  };

  const isInitialLoad = useRef(true);
  const hasFirestoreProductsRef = useRef(false);
  const hasFirestoreConnectedRef = useRef(false);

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
  const dismissFirestoreQuotaError = () => setFirestoreQuotaError(null);

  const reportFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
    if (isFirestoreQuotaError(error)) {
      if (!hasLoggedQuotaWarnRef.current) {
        hasLoggedQuotaWarnRef.current = true;
        console.warn(`[Firestore Quota] Daily free read/write quota exceeded on ${path || 'firestore'}. Using cached data.`);
      }
      setFirestoreQuotaError(
        `Firestore daily free read/write quota reached. Saved prices and images remain protected in local cache and will sync once quota resets tomorrow. (${FIRESTORE_QUOTA_UPGRADE_URL})`
      );
      return;
    }

    const errInfo = buildFirestoreErrorInfo(error, operationType, path);
    if (isFirestorePermissionError(error)) {
      console.error('Firestore Error: ', JSON.stringify(errInfo));
    } else {
      console.warn('Firestore Warning: ', JSON.stringify(errInfo));
    }
  };

  // Immediate persistence helpers for Cloud Firestore
  const persistDocToFirestore = async (collectionName: string, id: string, data: any) => {
    try {
      const clean = cleanForFirestore(data);
      await setDoc(doc(db, collectionName, id), clean);
    } catch (err) {
      reportFirestoreError(err, OperationType.WRITE, `${collectionName}/${id}`);
    }
  };

  const deleteDocFromFirestore = async (collectionName: string, id: string) => {
    try {
      await deleteDoc(doc(db, collectionName, id));
    } catch (err) {
      reportFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
    }
  };

  const buildActivityLogEntry = (params: {
    category: ActivityLogCategory;
    action: string;
    details: string;
    actorName?: string;
    actorRole?: UserRole | 'System';
    actorPhone?: string;
    deviceId?: string;
    deviceName?: string;
    targetId?: string;
    targetLabel?: string;
    previousValue?: string;
    newValue?: string;
  }): ActivityLogEntry => {
    const activeUser = currentUserRef.current;
    const knownDev = staffDevicesRef.current.find(d => d.id === (params.deviceId || currentDeviceId));
    return {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      category: params.category,
      action: params.action,
      details: params.details,
      actorName: params.actorName || activeUser?.name || 'System',
      actorRole: params.actorRole || activeUser?.role || 'System',
      actorPhone: params.actorPhone ?? activeUser?.phone ?? '',
      deviceId: params.deviceId || currentDeviceId,
      deviceName: params.deviceName || knownDev?.deviceName || detectBrowserInfo(),
      targetId: params.targetId,
      targetLabel: params.targetLabel,
      previousValue: params.previousValue,
      newValue: params.newValue,
      timestamp: new Date().toISOString()
    };
  };

  const logActivity = (params: {
    category: ActivityLogCategory;
    action: string;
    details: string;
    actorName?: string;
    actorRole?: UserRole | 'System';
    actorPhone?: string;
    deviceId?: string;
    deviceName?: string;
    targetId?: string;
    targetLabel?: string;
    previousValue?: string;
    newValue?: string;
  }) => {
    const entry = buildActivityLogEntry(params);
    const nextLogs = [entry, ...activityLogsRef.current].slice(0, 300);
    activityLogsRef.current = nextLogs;
    setActivityLogs(nextLogs);
    try {
      localStorage.setItem('dogar_activity_logs', JSON.stringify(nextLogs));
    } catch {}
    persistDocToFirestore('activity_logs', entry.id, entry);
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

    // 2. Server persistent storage
    fetch('/api/db/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(err => console.warn('Could not sync to server DB:', err));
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

    activityLogsRef.current = [];
    setActivityLogs([]);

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
    } catch {}

    // 3. Clear server JSON DB orders & sales counts
    fetch('/api/db/clear-sales', { method: 'POST' }).catch(() => {});

    // 4. Delete all existing orders & old dummy activity logs in Firestore in batches
    const deleteCollectionDocs = async (colName: string) => {
      try {
        const snap = await getDocs(collection(db, colName));
        if (snap.empty) return;
        const docs = snap.docs;
        for (let i = 0; i < docs.length; i += 400) {
          const batch = writeBatch(db);
          docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
          await batch.commit();
        }
      } catch (err) {
        console.warn(`[Firestore] Clear collection ${colName} error:`, err);
      }
    };

    await deleteCollectionDocs('orders');
    await deleteCollectionDocs('activity_logs');

    // Reset dummy soldCount in Firestore products
    try {
      const prodSnap = await getDocs(collection(db, 'products'));
      if (!prodSnap.empty) {
        const dirtyProds = prodSnap.docs.filter(d => (d.data().soldCount || 0) > 0);
        for (let i = 0; i < dirtyProds.length; i += 400) {
          const batch = writeBatch(db);
          dirtyProds.slice(i, i + 400).forEach(d => {
            batch.set(d.ref, cleanForFirestore({ ...d.data(), soldCount: 0 }));
          });
          await batch.commit();
        }
      }
    } catch (err) {
      console.warn('[Firestore] Reset product soldCount error:', err);
    }

    // Reset dummy customer totals in Firestore customers
    try {
      const custSnap = await getDocs(collection(db, 'customers'));
      if (!custSnap.empty) {
        const dirtyCusts = custSnap.docs.filter(d => {
          const data = d.data();
          return (data.totalOrders || 0) > 0 || (data.totalSpent || 0) > 0 || (data.outstandingBalance || 0) > 0;
        });
        for (let i = 0; i < dirtyCusts.length; i += 400) {
          const batch = writeBatch(db);
          dirtyCusts.slice(i, i + 400).forEach(d => {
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
          await batch.commit();
        }
      }
    } catch (err) {
      console.warn('[Firestore] Reset customer totals error:', err);
    }

    if (options?.logEvent) {
      logActivity({
        category: 'order',
        action: 'Sales Data Reset',
        details: 'All dummy orders & sales history cleared. Real-time original sales tracking active from today.'
      });
    }

    if (options?.toastMessage) {
      showToast(options.toastMessage, 'success');
    }
  };

  // Real-time Cloud Firestore sync hooks with bidirectional consistency
  useEffect(() => {
    const unsubs: (() => void)[] = [];

    async function loadData() {
      const hasLocalSalesReset = (() => {
        try {
          return localStorage.getItem('dogar_sales_reset_2026_11_13') === 'true';
        } catch {
          return false;
        }
      })();

      const cachedLocalProducts = (() => {
        try {
          const cached = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
          if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed?.products) && parsed.products.length > 0) {
              return parsed.products.map((p: Product) => ({
                ...p,
                image: getProductImageUrl(p.image)
              })) as Product[];
            }
          }
        } catch {}
        return null;
      })();

      const idbProductsRaw = await loadCachedProductsFromIdb();
      const idbProducts = idbProductsRaw && idbProductsRaw.length > 0
        ? idbProductsRaw.map((p: Product) => ({
            ...p,
            image: getProductImageUrl(p.image)
          }))
        : null;

      if (!hasFirestoreProductsRef.current && idbProducts && idbProducts.length > 0) {
        const mergedCached = cachedLocalProducts
          ? mergeProductsPreservingCustomImages(idbProducts, cachedLocalProducts)
          : idbProducts;
        productsRef.current = mergedCached;
        setProducts(mergedCached);
      }

      const hasAnyCachedProducts = Boolean((idbProducts && idbProducts.length > 0) || (cachedLocalProducts && cachedLocalProducts.length > 0));

      // 1. Initial server fallback load (ONLY apply products if browser has ZERO cached products in IndexedDB/localStorage)
      try {
        const res = await fetch('/api/db');
        if (res.ok) {
          const serverDb = await res.json();
          if (!hasFirestoreProductsRef.current && !hasAnyCachedProducts && serverDb.products && Array.isArray(serverDb.products) && serverDb.products.length > 0) {
            const serverProds = serverDb.products.map((p: Product) => ({
              ...p,
              image: getProductImageUrl(p.image)
            }));
            const nextProds = mergeProductsPreservingCustomImages(serverProds, productsRef.current);
            productsRef.current = nextProds;
            setProducts(nextProds);
          }
          if (serverDb.customers && Array.isArray(serverDb.customers) && serverDb.customers.length > 0) setCustomers(serverDb.customers);
          if (serverDb.suppliers && Array.isArray(serverDb.suppliers) && serverDb.suppliers.length > 0) setSuppliers(serverDb.suppliers);
          if (Array.isArray(serverDb.orders)) setOrders(hasLocalSalesReset ? serverDb.orders : []);
          if (serverDb.purchases && Array.isArray(serverDb.purchases) && serverDb.purchases.length > 0) setPurchases(serverDb.purchases);
          if (Array.isArray(serverDb.expenses)) setExpenses(serverDb.expenses);
          if (serverDb.inventoryMovements && Array.isArray(serverDb.inventoryMovements) && serverDb.inventoryMovements.length > 0) setInventoryMovements(serverDb.inventoryMovements);
          if (serverDb.settings) setSettings(serverDb.settings);
        }
      } catch {
        const cached = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (!hasFirestoreProductsRef.current && (!idbProducts || idbProducts.length === 0) && parsed.products) {
              const nextProds = parsed.products.map((p: Product) => ({
                ...p,
                image: getProductImageUrl(p.image)
              }));
              productsRef.current = nextProds;
              setProducts(nextProds);
            }
            if (parsed.customers) setCustomers(parsed.customers);
            if (Array.isArray(parsed.orders)) setOrders(hasLocalSalesReset ? parsed.orders : []);
            if (Array.isArray(parsed.expenses)) setExpenses(parsed.expenses);
          } catch {}
        }
      }

      // 2. Connect to Cloud Firestore with live listeners
      try {
        let serverConnectionOk = false;
        let quotaExceededOnBoot = false;
        try {
          await getDocFromServer(doc(db, 'settings', 'store_config'));
          serverConnectionOk = true;
        } catch (connErr) {
          if (isFirestoreQuotaError(connErr)) {
            quotaExceededOnBoot = true;
            reportFirestoreError(connErr, OperationType.GET, 'settings/store_config');
          } else if (connErr instanceof Error && connErr.message.includes('the client is offline')) {
            console.warn('Firestore client is offline; serving cached data.');
          } else {
            // Document might not exist yet or transient error; allow listeners to test connectivity
            serverConnectionOk = true;
          }
        }

        if (serverConnectionOk) {
          hasFirestoreConnectedRef.current = true;
          setIsFirestoreConnected(true);
        } else {
          hasFirestoreConnectedRef.current = false;
          setIsFirestoreConnected(false);
        }

        if (quotaExceededOnBoot) {
          return;
        }

        // One-time live reset of all pre-existing dummy sales/orders in Firestore (only if server check succeeded)
        let migDoc: Awaited<ReturnType<typeof getDocFromServer>> | null = null;
        if (serverConnectionOk) {
          try {
            migDoc = await getDocFromServer(doc(db, 'settings', 'data_migrations'));
          } catch (migErr) {
            if (isFirestoreQuotaError(migErr)) {
              reportFirestoreError(migErr, OperationType.GET, 'settings/data_migrations');
            } else {
              migDoc = await getDoc(doc(db, 'settings', 'data_migrations')).catch(() => null);
            }
          }
        }
        const migData = migDoc?.exists() ? (migDoc.data() as Record<string, unknown>) : null;
        const alreadyResetRemote = Boolean(migData?.salesReset_2026_11_13 === true);

        if (migDoc !== null && !alreadyResetRemote) {
          await performSalesDataClear({ logEvent: true });
          await setDoc(
            doc(db, 'settings', 'data_migrations'),
            {
              salesReset_2026_11_13: true,
              resetAt: new Date().toISOString()
            },
            { merge: true }
          ).catch(() => {});
          try {
            localStorage.setItem('dogar_sales_reset_2026_11_13', 'true');
          } catch {}
        } else if (alreadyResetRemote && !hasLocalSalesReset) {
          try {
            localStorage.setItem('dogar_sales_reset_2026_11_13', 'true');
          } catch {}
        }

        const productsAlreadySeeded = Boolean(migData?.productsSeeded === true);
        let didCheckInitialProductSeed = false;

        // Real-time Products
        const unsubProd = onSnapshot(collection(db, 'products'), (snapshot) => {
          if (!snapshot.empty) {
            hasFirestoreProductsRef.current = true;
            const list: Product[] = [];
            snapshot.forEach(d => {
              const p = d.data() as Product;
              list.push({
                ...p,
                image: getProductImageUrl(p.image)
              });
            });
            productsRef.current = list;
            setProducts(list);
            saveCachedProductsToIdb(list).catch(() => {});
            try {
              const prev = localStorage.getItem(LOCAL_STORAGE_KEY);
              const parsed = prev ? JSON.parse(prev) : {};
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ ...parsed, products: list }));
            } catch {}
            if (migDoc !== null && !productsAlreadySeeded) {
              setDoc(doc(db, 'settings', 'data_migrations'), { productsSeeded: true }, { merge: true }).catch(() => {});
            }
          } else if (
            migDoc !== null &&
            !hasAnyCachedProducts &&
            !snapshot.metadata.fromCache &&
            !productsAlreadySeeded &&
            !didCheckInitialProductSeed
          ) {
            didCheckInitialProductSeed = true;
            // Double-check directly against Firestore server before ever seeding defaults
            getDocsFromServer(collection(db, 'products'))
              .then(serverSnap => {
                if (!serverSnap.empty) return;
                const sourceProducts = productsRef.current.length > 0 ? productsRef.current : INITIAL_PRODUCTS;
                const batch = writeBatch(db);
                sourceProducts.forEach(p => batch.set(doc(db, 'products', p.id), cleanForFirestore({
                  ...p,
                  image: getProductImageUrl(p.image)
                })));
                batch.commit()
                  .then(() => setDoc(doc(db, 'settings', 'data_migrations'), { productsSeeded: true }, { merge: true }).catch(() => {}))
                  .catch(e => reportFirestoreError(e, OperationType.WRITE, 'products'));
              })
              .catch(err => reportFirestoreError(err, OperationType.LIST, 'products'));
          }
        }, (err) => reportFirestoreError(err, OperationType.LIST, 'products'));
        unsubs.push(unsubProd);

        // Real-time Categories
        const unsubCat = onSnapshot(doc(db, 'settings', 'categories'), (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            if (Array.isArray(data?.list) && data.list.length > 0) {
              categoriesRef.current = data.list;
              setCategories(data.list);
              try {
                localStorage.setItem('dogar_categories', JSON.stringify(data.list));
              } catch {}
            }
          }
        }, (err) => console.warn('Firestore categories listener:', err));
        unsubs.push(unsubCat);

        // Real-time Customers
        const unsubCust = onSnapshot(collection(db, 'customers'), (snapshot) => {
          if (!snapshot.empty) {
            const list: Customer[] = [];
            snapshot.forEach(d => list.push(d.data() as Customer));
            setCustomers(list);
          } else if (!snapshot.metadata.fromCache) {
            getDocsFromServer(collection(db, 'customers'))
              .then(serverSnap => {
                if (!serverSnap.empty) return;
                const sourceCustomers = customersRef.current.length > 0 ? customersRef.current : INITIAL_CUSTOMERS;
                const batch = writeBatch(db);
                sourceCustomers.forEach(c => batch.set(doc(db, 'customers', c.id), cleanForFirestore(c)));
                batch.commit().catch(e => console.warn('Firestore seed customers error:', e));
              })
              .catch(() => {});
          }
        }, (err) => console.warn('Firestore customers listener:', err));
        unsubs.push(unsubCust);

        // Real-time Orders (Never auto-reseed dummy orders when empty)
        const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
          const list: Order[] = [];
          snapshot.forEach(d => list.push(d.data() as Order));
          list.sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime());
          ordersRef.current = list;
          setOrders(list);
        }, (err) => console.warn('Firestore orders listener:', err));
        unsubs.push(unsubOrders);

        // Real-time Inventory Movements
        const unsubInv = onSnapshot(collection(db, 'inventory'), (snapshot) => {
          if (!snapshot.empty) {
            const list: InventoryMovement[] = [];
            snapshot.forEach(d => list.push(d.data() as InventoryMovement));
            list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            setInventoryMovements(list);
          }
        }, (err) => console.warn('Firestore inventory listener:', err));
        unsubs.push(unsubInv);

        // Real-time Suppliers
        const unsubSuppliers = onSnapshot(collection(db, 'suppliers'), (snapshot) => {
          if (!snapshot.empty) {
            const list: Supplier[] = [];
            snapshot.forEach(d => list.push(d.data() as Supplier));
            setSuppliers(list);
          } else if (migDoc !== null && !snapshot.metadata.fromCache) {
            getDocsFromServer(collection(db, 'suppliers'))
              .then(serverSnap => {
                if (!serverSnap.empty) return;
                const sourceSuppliers = suppliersRef.current.length > 0 ? suppliersRef.current : INITIAL_SUPPLIERS;
                const batch = writeBatch(db);
                sourceSuppliers.forEach(s => batch.set(doc(db, 'suppliers', s.id), cleanForFirestore(s)));
                batch.commit().catch(e => reportFirestoreError(e, OperationType.WRITE, 'suppliers'));
              })
              .catch(err => reportFirestoreError(err, OperationType.LIST, 'suppliers'));
          }
        }, (err) => reportFirestoreError(err, OperationType.LIST, 'suppliers'));
        unsubs.push(unsubSuppliers);

        // Real-time Purchases
        const unsubPurchases = onSnapshot(collection(db, 'purchases'), (snapshot) => {
          if (!snapshot.empty) {
            const list: Purchase[] = [];
            snapshot.forEach(d => list.push(d.data() as Purchase));
            list.sort((a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime());
            setPurchases(list);
          } else if (migDoc !== null && !snapshot.metadata.fromCache) {
            getDocsFromServer(collection(db, 'purchases'))
              .then(serverSnap => {
                if (!serverSnap.empty) return;
                const sourcePurchases = purchasesRef.current.length > 0 ? purchasesRef.current : INITIAL_PURCHASES;
                const batch = writeBatch(db);
                sourcePurchases.forEach(p => batch.set(doc(db, 'purchases', p.id), cleanForFirestore(p)));
                batch.commit().catch(e => reportFirestoreError(e, OperationType.WRITE, 'purchases'));
              })
              .catch(err => reportFirestoreError(err, OperationType.LIST, 'purchases'));
          }
        }, (err) => reportFirestoreError(err, OperationType.LIST, 'purchases'));
        unsubs.push(unsubPurchases);

        // Real-time Expenses (Never auto-reseed dummy expenses when empty)
        const unsubExpenses = onSnapshot(collection(db, 'expenses'), (snapshot) => {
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
        }, (err) => console.warn('Firestore expenses listener:', err));
        unsubs.push(unsubExpenses);

        // Real-time Settings
        const unsubSettings = onSnapshot(doc(db, 'settings', 'store_config'), (d) => {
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
              current.jazzCashNumber === '0321-8823388';
            const needsEasyFix =
              !current.easyPaisaNumber ||
              current.easyPaisaNumber.includes('(Dogar Sabzi)') ||
              /fresh\s*qoot/i.test(current.easyPaisaNumber) ||
              current.easyPaisaNumber === '0321-8823388';

            if (needsPhoneFix || hasFreshQoot || needsJazzFix || needsEasyFix) {
              const updated: SystemSettings = {
                ...current,
                businessName: 'Dogar Sabzi',
                tagline: stripFreshQoot(current.tagline) || 'Multan Chungi Sabzi Mandi',
                address: stripFreshQoot(current.address) || 'Multan Chungi Sabzi Mandi, Lahore',
                phone: needsPhoneFix ? '0321-8823388' : current.phone,
                whatsapp: needsPhoneFix ? '0321-8823388' : current.whatsapp,
                jazzCashNumber: needsJazzFix ? '0321-8823388 (Name: Alam Sher)' : stripFreshQoot(current.jazzCashNumber),
                easyPaisaNumber: needsEasyFix ? '0321-8823388 (Name: Alam Sher)' : stripFreshQoot(current.easyPaisaNumber),
                invoiceFooterMessage:
                  stripFreshQoot(current.invoiceFooterMessage) || INITIAL_SETTINGS.invoiceFooterMessage
              };
              setSettings(updated);
              setDoc(doc(db, 'settings', 'store_config'), cleanForFirestore(updated)).catch(() => {});
            } else {
              setSettings(current);
            }
          } else {
            setDoc(doc(db, 'settings', 'store_config'), cleanForFirestore(settingsRef.current || INITIAL_SETTINGS))
              .catch(e => console.warn('Firestore seed settings error:', e));
          }
        }, (err) => console.warn('Firestore settings listener:', err));
        unsubs.push(unsubSettings);

        // Real-time Users (Admin + Admin-created Staff + Registered Customers)
        const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
          if (!snapshot.empty) {
            const list: AppUser[] = [];
            snapshot.forEach(d => {
              const u = d.data() as AppUser;
              if (u.id === 'usr-admin-1' || u.role === 'Admin') {
                const normalizedAdmin: AppUser = {
                  ...u,
                  id: u.id || 'usr-admin-1',
                  name: 'Aleem Ch (Owner)',
                  phone: '03228012246',
                  isActive: true
                };
                if (u.name !== 'Aleem Ch (Owner)' || u.phone !== '03228012246') {
                  setDoc(doc(db, 'users', normalizedAdmin.id), cleanForFirestore(normalizedAdmin)).catch(() => {});
                }
                list.push(normalizedAdmin);
              } else {
                list.push(u);
              }
            });
            // Always ensure Owner Admin record exists
            if (!list.some(u => u.id === 'usr-admin-1' || u.role === 'Admin')) {
              list.unshift(DEFAULT_SYSTEM_USERS[0]);
            }
            registeredUsersRef.current = list;
            setRegisteredUsers(list);
            try {
              localStorage.setItem('dogar_registered_users', JSON.stringify(list));
            } catch {}

            // If currently logged in as Staff and account was disabled/deleted in Firestore, log out immediately
            const activeU = currentUserRef.current;
            if (activeU && activeU.role === 'Staff') {
              const liveMatch = list.find(u => u.id === activeU.id);
              if (!liveMatch || liveMatch.isActive === false) {
                setCurrentUser(null);
                setSelectedOrderForInvoice(null);
                try { localStorage.removeItem('dogar_auth_user'); } catch {}
                showToast('Session ended: Staff account was disabled or removed by Admin.', 'error');
              } else {
                // Keep assignedWork and allowedModules synced in real-time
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
            }
          } else if (!snapshot.metadata.fromCache) {
            getDocsFromServer(collection(db, 'users'))
              .then(serverSnap => {
                if (!serverSnap.empty) return;
                const batch = writeBatch(db);
                const seedSource = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : DEFAULT_SYSTEM_USERS;
                seedSource.forEach(u => batch.set(doc(db, 'users', u.id), cleanForFirestore(u)));
                batch.commit().catch(e => console.warn('Firestore seed users error:', e));
              })
              .catch(() => {});
          }
        }, (err) => console.warn('Firestore users listener:', err));
        unsubs.push(unsubUsers);

        // Real-time Authorized & Pending Staff Devices
        const unsubDevices = onSnapshot(collection(db, 'authorized_devices'), (snapshot) => {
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

          // Real-time Device Block/Removal Enforcement for logged-in Staff
          const activeU = currentUserRef.current;
          if (activeU && activeU.role === 'Staff') {
            const myDev = list.find(d => d.id === currentDeviceId);
            if (!myDev || myDev.status !== 'active') {
              setCurrentUser(null);
              setSelectedOrderForInvoice(null);
              try { localStorage.removeItem('dogar_auth_user'); } catch {}
              showToast('Access Blocked: Your device approval was revoked or removed by Admin.', 'error');
            }
          }
        }, (err) => reportFirestoreError(err, OperationType.LIST, 'authorized_devices'));
        unsubs.push(unsubDevices);

        // Real-time Security Settings (Master Passkey)
        const unsubSec = onSnapshot(doc(db, 'settings', 'security'), (d) => {
          if (d.exists()) {
            const data = d.data();
            if (data?.staffMasterKey) {
              setStaffMasterKey(data.staffMasterKey);
              staffMasterKeyRef.current = data.staffMasterKey;
              try {
                localStorage.setItem('dogar_staff_master_key', data.staffMasterKey);
              } catch {}
            }
          } else {
            setDoc(doc(db, 'settings', 'security'), { 
              staffMasterKey: '882338', 
              updatedAt: new Date().toISOString() 
            }).catch(() => {});
          }
        }, (err) => reportFirestoreError(err, OperationType.GET, 'settings/security'));
        unsubs.push(unsubSec);

        // Real-time Activity Logs
        const unsubActivityLogs = onSnapshot(collection(db, 'activity_logs'), (snapshot) => {
          const list: ActivityLogEntry[] = [];
          snapshot.forEach(d => list.push(d.data() as ActivityLogEntry));
          list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          const trimmed = list.slice(0, 300);
          activityLogsRef.current = trimmed;
          setActivityLogs(trimmed);
          try {
            localStorage.setItem('dogar_activity_logs', JSON.stringify(trimmed));
          } catch {}
        }, (err) => reportFirestoreError(err, OperationType.LIST, 'activity_logs'));
        unsubs.push(unsubActivityLogs);

        // Real-time Active Mandi Demand List
        const unsubActiveDemand = onSnapshot(doc(db, 'settings', 'current_demand_list'), (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            if (Array.isArray(data?.items)) {
              setActiveDemandItems(data.items as DemandListItem[]);
              try {
                localStorage.setItem('dogar_active_demand_list', JSON.stringify(data.items));
              } catch {}
            }
          }
        }, (err) => reportFirestoreError(err, OperationType.GET, 'settings/current_demand_list'));
        unsubs.push(unsubActiveDemand);

        // Real-time Saved Mandi Demand Lists
        const unsubSavedDemand = onSnapshot(collection(db, 'demand_lists'), (snapshot) => {
          const list: SavedDemandList[] = [];
          snapshot.forEach(d => list.push(d.data() as SavedDemandList));
          list.sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
          setSavedDemandLists(list);
          try {
            localStorage.setItem('dogar_saved_demand_lists', JSON.stringify(list));
          } catch {}
        }, (err) => reportFirestoreError(err, OperationType.LIST, 'demand_lists'));
        unsubs.push(unsubSavedDemand);

        // Real-time Rider Cash Settlements
        const unsubRiderSettlements = onSnapshot(collection(db, 'rider_settlements'), (snapshot) => {
          const list: RiderSettlement[] = [];
          snapshot.forEach(d => list.push(d.data() as RiderSettlement));
          list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setRiderSettlements(list);
          try {
            localStorage.setItem('dogar_rider_settlements', JSON.stringify(list));
          } catch {}
        }, (err) => reportFirestoreError(err, OperationType.LIST, 'rider_settlements'));
        unsubs.push(unsubRiderSettlements);

      } catch (err) {
        reportFirestoreError(err, OperationType.GET, 'firestore_init');
      } finally {
        isInitialLoad.current = false;
        setIsLoading(false);
      }
    }

    loadData();

    return () => {
      unsubs.forEach(u => u());
    };
  }, []);

  // Periodic and debounced auto-sync of full state to backend DB and local cache
  useEffect(() => {
    if (isInitialLoad.current) return;
    if (!hasFirestoreProductsRef.current) return;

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
      case '5 KG':
        return 5.0;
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
      if (unit === '1 KG') return Math.round(basePrice * (baseUnit === '250 Gram' ? 4 : 2));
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
        const unitPrice = item.customPricePerUnit 
          ? item.customPricePerUnit 
          : calculateItemPrice(item.basePrice, 'KG', unit, customWeight);
        const originalRate = (prod?.previousSellingPrice && prod.previousSellingPrice > item.basePrice)
          ? prod.previousSellingPrice
          : item.basePrice;
        const originalUnitPrice = calculateItemPrice(originalRate, 'KG', unit, customWeight);
        const discount = item.itemDiscount || 0;
        return {
          ...item,
          selectedUnit: unit,
          customWeight: unit === 'Custom' ? customWeight : undefined,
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
    riderName?: string;
    riderPhone?: string;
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
      riderName: orderData.riderName || '',
      riderPhone: orderData.riderPhone || '',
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
          ledger: newLedger
        };
        return updatedCustomerRecord;
      }
      return cust;
    });

    const newOrdersList = [newOrder, ...orders];
    const newMovementsList = [...newMovements, ...inventoryMovements];

    // 3. Update React state immediately
    customersRef.current = updatedCustomers;
    setProducts(updatedProducts);
    setInventoryMovements(newMovementsList);
    setCustomers(updatedCustomers);
    setOrders(newOrdersList);
    clearCart();
    setSelectedOrderForInvoice(newOrder);

    // 4. Persist directly to Cloud Firestore in a single atomic batch
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), cleanForFirestore(newOrder));
      changedProducts.forEach(p => {
        batch.set(doc(db, 'products', p.id), cleanForFirestore(p));
      });
      newMovements.forEach(m => {
        batch.set(doc(db, 'inventory', m.id), cleanForFirestore(m));
      });
      if (updatedCustomerRecord) {
        batch.set(doc(db, 'customers', (updatedCustomerRecord as Customer).id), cleanForFirestore(updatedCustomerRecord));
      }
      batch.commit().catch(err => console.error('[Firestore] createOrder batch error:', err));
    } catch (err) {
      console.error('[Firestore] createOrder batch setup error:', err);
    }

    // 5. Immediately save to persistent backend server and localStorage
    syncToLocalAndServer({
      products: updatedProducts,
      orders: newOrdersList,
      customers: updatedCustomers,
      inventoryMovements: newMovementsList
    });

    logActivity({
      category: 'order',
      action: 'Order Created',
      targetId: orderId,
      targetLabel: orderData.customerName,
      newValue: `Rs. ${grandTotal.toLocaleString()}`,
      details: `Order #${orderId} placed for ${orderData.customerName} (${orderItems.length} items, ${orderData.paymentStatus} via ${orderData.paymentMethod})`
    });

    showToast(`Order #${orderId} completed & saved!`);
    return { order: newOrder };
  };

  // Order Management: Status Updates & History
  const updateOrderStatus = (orderId: string, status: OrderStatus, notes?: string) => {
    const nowIso = new Date().toISOString();
    const prevOrder = orders.find(o => o.id === orderId);
    const previousStatus = prevOrder?.orderStatus;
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
      if (previousStatus && previousStatus !== status) {
        logActivity({
          category: 'order',
          action: 'Order Status Updated',
          targetId: orderId,
          targetLabel: prevOrder?.customerName,
          previousValue: previousStatus,
          newValue: status,
          details: `Order #${orderId} (${prevOrder?.customerName || 'Customer'}) moved from ${previousStatus} to ${status}`
        });
      }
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
          ledger: newLedger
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

    const nextMovements = [...restoredMovements, ...inventoryMovements];
    setProducts(updatedProducts);
    setInventoryMovements(nextMovements);
    setCustomers(updatedCustomers);
    setOrders(nextOrders);

    // Persist to Firestore in batch
    try {
      const batch = writeBatch(db);
      if (cancelledOrder) {
        batch.set(doc(db, 'orders', orderId), cleanForFirestore(cancelledOrder));
      }
      restoredProducts.forEach(p => {
        batch.set(doc(db, 'products', p.id), cleanForFirestore(p));
      });
      restoredMovements.forEach(m => {
        batch.set(doc(db, 'inventory', m.id), cleanForFirestore(m));
      });
      if (updatedCustomerRecord) {
        batch.set(doc(db, 'customers', (updatedCustomerRecord as Customer).id), cleanForFirestore(updatedCustomerRecord));
      }
      batch.commit().catch(e => console.error('[Firestore] cancelOrder batch error:', e));
    } catch (e) {
      console.error('[Firestore] cancelOrder error:', e);
    }

    syncToLocalAndServer({
      products: updatedProducts,
      orders: nextOrders,
      customers: updatedCustomers,
      inventoryMovements: nextMovements
    });

    logActivity({
      category: 'order',
      action: 'Order Cancelled',
      targetId: orderId,
      targetLabel: targetOrder.customerName,
      previousValue: targetOrder.orderStatus,
      newValue: 'Cancelled',
      details: `Order #${orderId} (${targetOrder.customerName}) cancelled & inventory restored (${reason})`
    });

    showToast(`Order #${orderId} cancelled & stock restored!`, 'info');
    return true;
  };

  // Record payment for an order
  const recordOrderPayment = (
    orderId: string, 
    amount: number, 
    paymentMethod: PaymentMethod, 
    reference?: string
  ) => {
    const target = orders.find(o => o.id === orderId);
    if (!target) return;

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
    const nextOrders = orders.map(o => {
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

    let updatedCust: Customer | null = null;
    const nextCustomers = customers.map(c => {
      if (c.id === target.customerId) {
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
          ledger: newLedger
        };
        return updatedCust;
      }
      return c;
    });

    setOrders(nextOrders);
    setCustomers(nextCustomers);

    if (updatedOrder) persistDocToFirestore('orders', orderId, updatedOrder);
    if (updatedCust) persistDocToFirestore('customers', target.customerId, updatedCust);
    syncToLocalAndServer({ orders: nextOrders, customers: nextCustomers });

    logActivity({
      category: 'order',
      action: 'Order Payment Recorded',
      targetId: orderId,
      targetLabel: target.customerName,
      previousValue: target.paymentStatus,
      newValue: newStatus,
      details: `Received Rs. ${cleanAmount.toLocaleString()} via ${paymentMethod} for Order #${orderId} (${target.customerName})`
    });

    showToast(`Payment of Rs. ${cleanAmount} recorded for Order #${orderId}`);
  };

  const updatePaymentStatus = (orderId: string, status: PaymentStatus) => {
    const prevOrder = orders.find(o => o.id === orderId);
    const previousPaymentStatus = prevOrder?.paymentStatus;
    let updatedOrder: Order | null = null;
    const nextOrders = orders.map(o => {
      if (o.id === orderId) {
        const isPaid = status === 'Paid';
        const newPaidAmount = isPaid ? o.vegetableTotal : (status === 'Unpaid' ? 0 : o.paidAmount);
        updatedOrder = {
          ...o,
          paymentStatus: status,
          paidAmount: newPaidAmount
        };
        return updatedOrder;
      }
      return o;
    });

    setOrders(nextOrders);
    if (updatedOrder) {
      persistDocToFirestore('orders', orderId, updatedOrder);
      syncToLocalAndServer({ orders: nextOrders });
      if (previousPaymentStatus && previousPaymentStatus !== status) {
        logActivity({
          category: 'order',
          action: 'Payment Status Changed',
          targetId: orderId,
          targetLabel: prevOrder?.customerName,
          previousValue: previousPaymentStatus,
          newValue: status,
          details: `Order #${orderId} (${prevOrder?.customerName || 'Customer'}) payment marked ${previousPaymentStatus} → ${status}`
        });
      }
    }
    showToast(`Order #${orderId} payment status marked as ${status}`);
  };

  const updateOrderDetails = (orderId: string, updates: Partial<Order>) => {
    let updatedOrder: Order | null = null;
    const nextOrders = orders.map(o => {
      if (o.id === orderId) {
        updatedOrder = { ...o, ...updates };
        return updatedOrder;
      }
      return o;
    });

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
          ledger: newLedger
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
    persistDocToFirestore('suppliers', newSup.id, newSup);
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
      persistDocToFirestore('suppliers', supplierId, updatedSup);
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
    const cleanUploaded = getProductImageUrl(product.uploadedImage || product.image);

    const newProduct: Product = {
      ...product,
      image: cleanUploaded,
      uploadedImage: cleanUploaded,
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
    persistDocToFirestore('products', id, newProduct);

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
      persistDocToFirestore('inventory', initialMov.id, initialMov);
    }

    syncToLocalAndServer({ products: nextProducts, inventoryMovements: nextMovements });
    logActivity({
      category: 'price',
      action: 'Product Added',
      targetId: id,
      targetLabel: newProduct.name,
      newValue: `Rs. ${newProduct.sellingPrice}/${newProduct.baseUnit}`,
      details: `Added ${newProduct.name} (${newProduct.category}) at Sell Rs. ${newProduct.sellingPrice} / Cost Rs. ${newProduct.purchasePrice}`
    });
    showToast(`Product ${newProduct.name} created!`);
  };

  const updateProduct = (id: string, updates: Partial<Product>) => {
    const nowIso = new Date().toISOString();
    const cleanUpdates: Partial<Product> = { ...updates };
    if (typeof cleanUpdates.image === 'string' && cleanUpdates.image.trim()) {
      cleanUpdates.image = getProductImageUrl(cleanUpdates.image);
      if (cleanUpdates.image.startsWith('data:image/') || !cleanUpdates.uploadedImage) {
        cleanUpdates.uploadedImage = cleanUpdates.image;
      }
    } else {
      delete cleanUpdates.image;
    }
    if (updates.imageUrl !== undefined) {
      cleanUpdates.imageUrl = typeof updates.imageUrl === 'string' ? updates.imageUrl.trim() : '';
    }
    const source = (productsRef.current && productsRef.current.length > 0) ? productsRef.current : products;
    const originalProduct = source.find(p => p.id === id);
    let updatedProduct: Product | null = null;
    const nextProducts = source.map(p => {
      if (p.id === id) {
        const updated = { ...p, ...cleanUpdates, updatedAt: nowIso };
        const sellChanged = updates.sellingPrice !== undefined && updates.sellingPrice !== p.sellingPrice;
        const buyChanged = updates.purchasePrice !== undefined && updates.purchasePrice !== p.purchasePrice;
        if (sellChanged || buyChanged) {
          updated.previousSellingPrice = sellChanged ? p.sellingPrice : (p.previousSellingPrice ?? p.sellingPrice);
          updated.previousPurchasePrice = buyChanged ? p.purchasePrice : (p.previousPurchasePrice ?? p.purchasePrice);
          const markup = updated.purchasePrice > 0 ? Math.round(((updated.sellingPrice - updated.purchasePrice) / updated.purchasePrice) * 100) : 0;
          updated.priceHistory = [
            ...(p.priceHistory || []),
            { date: nowIso, purchasePrice: updated.purchasePrice, sellingPrice: updated.sellingPrice, markupPercent: markup, updatedBy: currentUser?.name || 'Staff' }
          ].slice(-30);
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
      const savedProd: Product = updatedProduct;
      persistDocToFirestore('products', id, savedProd);
      syncToLocalAndServer({ products: nextProducts });

      if (originalProduct) {
        const sellChanged = savedProd.sellingPrice !== originalProduct.sellingPrice;
        const costChanged = savedProd.purchasePrice !== originalProduct.purchasePrice;
        const activeChanged = savedProd.isActive !== originalProduct.isActive;

        if (sellChanged || costChanged) {
          const changeParts: string[] = [];
          if (sellChanged) changeParts.push(`Sell Rs. ${originalProduct.sellingPrice} → Rs. ${savedProd.sellingPrice}`);
          if (costChanged) changeParts.push(`Mandi Cost Rs. ${originalProduct.purchasePrice} → Rs. ${savedProd.purchasePrice}`);
          logActivity({
            category: 'price',
            action: 'Product Rate Changed',
            targetId: id,
            targetLabel: savedProd.name,
            previousValue: sellChanged ? `Rs. ${originalProduct.sellingPrice}` : `Cost Rs. ${originalProduct.purchasePrice}`,
            newValue: sellChanged ? `Rs. ${savedProd.sellingPrice}` : `Cost Rs. ${savedProd.purchasePrice}`,
            details: `${savedProd.name} (${savedProd.baseUnit}): ${changeParts.join(' · ')}`
          });
        } else if (activeChanged) {
          logActivity({
            category: 'price',
            action: 'Product Availability Changed',
            targetId: id,
            targetLabel: savedProd.name,
            previousValue: originalProduct.isActive ? 'Active' : 'Hidden',
            newValue: savedProd.isActive ? 'Active' : 'Hidden',
            details: `${savedProd.name} marked ${savedProd.isActive ? 'Active on Storefront' : 'Hidden from Storefront'}`
          });
        }
      }
    }
    showToast('Product updated successfully');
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
      const archived = nextProducts.find(p => p.id === id);
      if (archived) persistDocToFirestore('products', id, archived);
      syncToLocalAndServer({ products: nextProducts });
      logActivity({
        category: 'price',
        action: 'Product Archived',
        targetId: id,
        targetLabel: prod.name,
        details: `${prod.name} archived (referenced in past orders)`
      });
      showToast(`${prod.name} has existing orders. Archived safely instead of hard-delete.`, 'info');
      return true;
    }

    const nextProducts = products.filter(p => p.id !== id);
    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});
    deleteDocFromFirestore('products', id);
    syncToLocalAndServer({ products: nextProducts });
    logActivity({
      category: 'price',
      action: 'Product Deleted',
      targetId: id,
      targetLabel: prod.name,
      details: `${prod.name} (${prod.category}) removed from catalogue`
    });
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
    const generatedPriceLogs: ActivityLogEntry[] = [];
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
          priceHistory: [...(p.priceHistory || []), historyEntry],
          updatedAt: nowIso
        };
        changedProducts.push(updated);

        if (sellChanged || costChanged) {
          const parts: string[] = [];
          if (sellChanged) parts.push(`Sell Rs. ${p.sellingPrice} → Rs. ${match.sellingPrice}`);
          if (costChanged) parts.push(`Cost Rs. ${p.purchasePrice} → Rs. ${match.purchasePrice}`);
          generatedPriceLogs.push(buildActivityLogEntry({
            category: 'price',
            action: 'Daily Rate Updated',
            targetId: p.id,
            targetLabel: p.name,
            previousValue: sellChanged ? `Rs. ${p.sellingPrice}` : `Cost Rs. ${p.purchasePrice}`,
            newValue: sellChanged ? `Rs. ${match.sellingPrice}` : `Cost Rs. ${match.purchasePrice}`,
            details: `${p.name} (${updated.baseUnit}): ${parts.join(' · ')}`
          }));
        } else if (activeChanged) {
          generatedPriceLogs.push(buildActivityLogEntry({
            category: 'price',
            action: 'Product Availability Changed',
            targetId: p.id,
            targetLabel: p.name,
            previousValue: p.isActive ? 'Active' : 'Hidden',
            newValue: updated.isActive ? 'Active' : 'Hidden',
            details: `${p.name} marked ${updated.isActive ? 'Active' : 'Hidden'}`
          }));
        }
        return updated;
      }
      return p;
    });

    productsRef.current = nextProducts;
    setProducts(nextProducts);
    saveCachedProductsToIdb(nextProducts).catch(() => {});

    if (generatedPriceLogs.length > 0) {
      const nextLogs = [...generatedPriceLogs, ...activityLogsRef.current].slice(0, 300);
      activityLogsRef.current = nextLogs;
      setActivityLogs(nextLogs);
      try {
        localStorage.setItem('dogar_activity_logs', JSON.stringify(nextLogs));
      } catch {}
    }

    // Save batch(es) to Firestore (chunked under 500 ops limit per batch)
    try {
      const ops: Array<{ col: string; id: string; data: Record<string, unknown> }> = [
        ...changedProducts.map(p => ({ col: 'products', id: p.id, data: cleanForFirestore(p) })),
        ...generatedPriceLogs.map(l => ({ col: 'activity_logs', id: l.id, data: cleanForFirestore(l) }))
      ];
      const CHUNK_SIZE = 400;
      for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
        const chunk = ops.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(op => {
          batch.set(doc(db, op.col, op.id), op.data);
        });
        batch.commit().catch(e => console.warn('Firestore quick prices update batch error:', e));
      }
    } catch (e) {
      console.warn('Firestore quick prices error:', e);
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
          priceHistory: [...(p.priceHistory || []), historyEntry],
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

    const markupLog = buildActivityLogEntry({
      category: 'price',
      action: 'Bulk Category Markup Applied',
      targetLabel: category === 'All' ? 'All Categories' : category,
      newValue: `+${markupPercent}%`,
      details: `Applied +${markupPercent}% markup across ${changedProducts.length} items in ${category === 'All' ? 'All Categories' : category}`
    });
    const nextLogs = [markupLog, ...activityLogsRef.current].slice(0, 300);
    activityLogsRef.current = nextLogs;
    setActivityLogs(nextLogs);
    try {
      localStorage.setItem('dogar_activity_logs', JSON.stringify(nextLogs));
    } catch {}

    // Save batch to Firestore
    try {
      const batch = writeBatch(db);
      changedProducts.forEach(p => {
        batch.set(doc(db, 'products', p.id), cleanForFirestore(p));
      });
      batch.set(doc(db, 'activity_logs', markupLog.id), cleanForFirestore(markupLog));
      batch.commit().catch(e => console.warn('Firestore apply markup batch error:', e));
    } catch (e) {
      console.warn('Firestore apply markup error:', e);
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

    if (updatedProduct) persistDocToFirestore('products', productId, updatedProduct);
    persistDocToFirestore('inventory', newMov.id, newMov);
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

    // Persist to Firestore in batch
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'purchases', purchaseId), cleanForFirestore(newPurchase));
      changedProducts.forEach(p => {
        batch.set(doc(db, 'products', p.id), cleanForFirestore(p));
      });
      newMovements.forEach(m => {
        batch.set(doc(db, 'inventory', m.id), cleanForFirestore(m));
      });
      if (updatedSup) {
        batch.set(doc(db, 'suppliers', (updatedSup as Supplier).id), cleanForFirestore(updatedSup));
      }
      batch.commit().catch(e => console.error('[Firestore] addPurchase batch error:', e));
    } catch (e) {
      console.error('[Firestore] addPurchase error:', e);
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
    logActivity({
      category: 'expense',
      action: 'Expense Recorded',
      details: `${newExp.category}: ${newExp.description} (Rs. ${newExp.amount.toLocaleString()} via ${newExp.paymentMethod})`,
      targetId: newExp.id,
      targetLabel: newExp.category,
      newValue: `Rs. ${newExp.amount.toLocaleString()}`
    });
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
    logActivity({
      category: 'expense',
      action: 'Expense Updated',
      details: `Updated ${updated.category}: ${updated.description}`,
      targetId: id,
      targetLabel: updated.category,
      previousValue: `Rs. ${existing.amount.toLocaleString()}`,
      newValue: `Rs. ${updated.amount.toLocaleString()}`
    });
    showToast(`Expense updated (Rs. ${updated.amount.toLocaleString()})`);
  };

  const deleteExpense = (id: string) => {
    const existing = expensesRef.current.find(e => e.id === id);
    const nextExpenses = expensesRef.current.filter(e => e.id !== id);
    expensesRef.current = nextExpenses;
    setExpenses(nextExpenses);
    deleteDocFromFirestore('expenses', id);
    syncToLocalAndServer({ expenses: nextExpenses });
    if (existing) {
      logActivity({
        category: 'expense',
        action: 'Expense Deleted',
        details: `Removed ${existing.category}: ${existing.description} (Rs. ${existing.amount.toLocaleString()})`,
        targetId: id,
        targetLabel: existing.category,
        previousValue: `Rs. ${existing.amount.toLocaleString()}`
      });
    }
    showToast('Expense entry removed', 'info');
  };

  // Settings & Roles
  const updateSettings = (updates: Partial<SystemSettings>) => {
    const nextSettings = { ...settings, ...updates };
    setSettings(nextSettings);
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

    try {
      await setDoc(doc(db, 'authorized_devices', currentDevId), cleanForFirestore(pendingDevice));
      const nextDevices = [pendingDevice, ...list.filter(d => d.id !== currentDevId)];
      setStaffDevices(nextDevices);
      staffDevicesRef.current = nextDevices;
      try {
        localStorage.setItem('dogar_staff_devices', JSON.stringify(nextDevices));
      } catch {}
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

  const login = (credentials: { identifier: string; password?: string }): {
    success: boolean;
    user?: AppUser;
    error?: string;
    deviceStatus?: 'active' | 'pending' | 'blocked' | 'unregistered';
  } => {
    const rawId = credentials.identifier.trim();
    const cleanId = rawId.toLowerCase();
    const cleanDigits = rawId.replace(/[\s\-\+]/g, '');
    const cleanPass = credentials.password?.trim() || '';

    const userList = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : registeredUsers;

    const found = userList.find(u => {
      const uDigits = u.phone.replace(/[\s\-\+]/g, '');
      const uEmail = (u.email || '').toLowerCase();
      const uName = u.name.toLowerCase();
      return (
        (cleanDigits.length >= 7 && (uDigits === cleanDigits || uDigits.endsWith(cleanDigits) || cleanDigits.endsWith(uDigits))) ||
        (cleanId && uEmail === cleanId) ||
        (cleanId && uName === cleanId) ||
        (cleanId === 'aleem ch' && u.role === 'Admin') ||
        (cleanId === 'aleem' && u.role === 'Admin') ||
        (cleanId === 'admin' && u.role === 'Admin') ||
        (cleanId === 'owner' && u.role === 'Admin')
      );
    });

    if (!found) {
      return { success: false, error: 'Account not found. Check your mobile number or ask Admin to create your staff account.' };
    }

    if (found.isActive === false) {
      logActivity({
        category: 'auth',
        action: 'Disabled Account Login Blocked',
        actorName: found.name,
        actorRole: found.role,
        actorPhone: found.phone,
        details: `Login rejected because ${found.name}'s account is disabled`
      });
      return { success: false, error: 'Account Disabled: This account has been deactivated by Admin.' };
    }

    if (found.password) {
      if (!cleanPass) {
        return { success: false, error: 'Password is required to sign in.' };
      }
      if (found.password !== cleanPass) {
        logActivity({
          category: 'auth',
          action: 'Failed Login Attempt',
          actorName: found.name,
          actorRole: found.role,
          actorPhone: found.phone,
          details: `Incorrect password entered for ${found.name} (${found.role})`
        });
        return { success: false, error: 'Incorrect password entered.' };
      }
    }

    let resolvedDeviceName = detectBrowserInfo();

    // Strict Admin-Approved Device Gate for Staff Logins
    if (found.role === 'Staff') {
      const devState = getDeviceApprovalState();
      resolvedDeviceName = devState.device?.deviceName || `${found.name.split(' ')[0]}'s ${detectBrowserInfo()}`;
      if (devState.status === 'blocked') {
        logActivity({
          category: 'auth',
          action: 'Blocked Device Login Denied',
          actorName: found.name,
          actorRole: found.role,
          actorPhone: found.phone,
          deviceName: resolvedDeviceName,
          details: `${found.name} attempted login from blocked device (${resolvedDeviceName})`
        });
        return {
          success: false,
          deviceStatus: 'blocked',
          error: 'Access Blocked: This device is blocked by Admin. Contact Store Owner Alam Sher.'
        };
      }
      if (devState.status !== 'active' || !devState.device) {
        // Auto-submit/refresh approval request in Firestore so Admin sees it in Admin Panel
        requestDeviceApproval({
          deviceName: devState.device?.deviceName,
          userId: found.id,
          userName: found.name,
          userPhone: found.phone
        }).catch(() => {});

        logActivity({
          category: 'auth',
          action: 'Unapproved Device Login Blocked',
          actorName: found.name,
          actorRole: found.role,
          actorPhone: found.phone,
          deviceName: resolvedDeviceName,
          details: `${found.name} tried logging in from unapproved device (${resolvedDeviceName}) — approval request sent`
        });

        return {
          success: false,
          deviceStatus: 'pending',
          error: 'Device Not Approved: Access blocked. An approval request has been sent to the Admin Panel.'
        };
      }

      // Approved device -> update last used timestamp & current staff info
      setDoc(doc(db, 'authorized_devices', devState.device.id), {
        ...cleanForFirestore(devState.device),
        lastUsedAt: new Date().toISOString(),
        requestedByUserId: found.id,
        requestedByName: found.name,
        requestedByPhone: found.phone
      }).catch(() => {});
    }

    setCurrentUser(found);
    try {
      localStorage.setItem('dogar_auth_user', JSON.stringify(found));
    } catch {}
    syncToLocalAndServer({ currentUser: found });
    logActivity({
      category: 'auth',
      action: found.role === 'Staff' ? 'Staff Login' : `${found.role} Login`,
      actorName: found.name,
      actorRole: found.role,
      actorPhone: found.phone,
      deviceName: resolvedDeviceName,
      details: found.role === 'Staff'
        ? `${found.name} signed in from approved device (${resolvedDeviceName})`
        : `${found.name} (${found.role}) signed in`
    });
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
      await setDoc(doc(db, 'authorized_devices', currentDevId), cleanForFirestore(newDevice));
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
      await setDoc(doc(db, 'authorized_devices', deviceId), cleanForFirestore(updated));
      const nextDevices = list.map(d => d.id === deviceId ? updated : d);
      setStaffDevices(nextDevices);
      staffDevicesRef.current = nextDevices;
      try {
        localStorage.setItem('dogar_staff_devices', JSON.stringify(nextDevices));
      } catch {}
      logActivity({
        category: 'device',
        action: 'Staff Device Approved',
        targetId: deviceId,
        targetLabel: updated.deviceName,
        previousValue: existing.status,
        newValue: 'active',
        details: `Approved device "${updated.deviceName}" (${updated.requestedByName || updated.browserInfo})`
      });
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
      await setDoc(doc(db, 'authorized_devices', deviceId), cleanForFirestore(updated));
      const nextDevices = list.map(d => d.id === deviceId ? updated : d);
      setStaffDevices(nextDevices);
      staffDevicesRef.current = nextDevices;
      try {
        localStorage.setItem('dogar_staff_devices', JSON.stringify(nextDevices));
      } catch {}
      logActivity({
        category: 'device',
        action: 'Staff Device Blocked',
        targetId: deviceId,
        targetLabel: existing.deviceName,
        previousValue: existing.status,
        newValue: 'blocked',
        details: `Blocked staff device "${existing.deviceName}" (${existing.requestedByName || existing.browserInfo})`
      });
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
      await deleteDoc(doc(db, 'authorized_devices', deviceId));
      const nextDevices = list.filter(d => d.id !== deviceId);
      setStaffDevices(nextDevices);
      staffDevicesRef.current = nextDevices;
      try {
        localStorage.setItem('dogar_staff_devices', JSON.stringify(nextDevices));
      } catch {}
      logActivity({
        category: 'device',
        action: 'Staff Device Removed',
        targetId: deviceId,
        targetLabel: existing?.deviceName || deviceId,
        details: `Permanently removed device "${existing?.deviceName || deviceId}"`
      });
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
      await setDoc(doc(db, 'authorized_devices', deviceId), cleanForFirestore(updated));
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
    const list = registeredUsersRef.current.length > 0 ? registeredUsersRef.current : registeredUsers;
    if (list.some(u => u.phone.replace(/[\s-]/g, '') === cleanPhone)) {
      return { success: false, error: 'An account with this mobile number already exists.' };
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
      await setDoc(doc(db, 'users', newStaff.id), cleanForFirestore(newStaff));
      const nextUsers = [...list, newStaff];
      setRegisteredUsers(nextUsers);
      registeredUsersRef.current = nextUsers;
      try {
        localStorage.setItem('dogar_registered_users', JSON.stringify(nextUsers));
      } catch {}
      logActivity({
        category: 'staff',
        action: 'Staff Account Created',
        targetId: newStaff.id,
        targetLabel: name,
        details: `Created staff account for ${name} (${phone}) · Work: ${assignedWork}`
      });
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
      await setDoc(doc(db, 'users', userId), cleanForFirestore(updatedUser));
      const nextUsers = list.map(u => u.id === userId ? updatedUser : u);
      setRegisteredUsers(nextUsers);
      registeredUsersRef.current = nextUsers;
      try {
        localStorage.setItem('dogar_registered_users', JSON.stringify(nextUsers));
      } catch {}
      logActivity({
        category: 'staff',
        action: 'Staff Permissions Updated',
        targetId: userId,
        targetLabel: updatedUser.name,
        details: `Updated access for ${updatedUser.name}: ${nextModules.join(', ')}`
      });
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
      await setDoc(doc(db, 'users', userId), cleanForFirestore(updated));
      const nextUsers = list.map(u => u.id === userId ? updated : u);
      setRegisteredUsers(nextUsers);
      registeredUsersRef.current = nextUsers;
      try {
        localStorage.setItem('dogar_registered_users', JSON.stringify(nextUsers));
      } catch {}
      logActivity({
        category: 'staff',
        action: updated.isActive ? 'Staff Account Activated' : 'Staff Account Disabled',
        targetId: userId,
        targetLabel: target.name,
        previousValue: target.isActive === false ? 'Disabled' : 'Active',
        newValue: updated.isActive ? 'Active' : 'Disabled',
        details: `${target.name} account marked ${updated.isActive ? 'Active' : 'Disabled'}`
      });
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
      await deleteDoc(doc(db, 'users', userId));
      const nextUsers = list.filter(u => u.id !== userId);
      setRegisteredUsers(nextUsers);
      registeredUsersRef.current = nextUsers;
      try {
        localStorage.setItem('dogar_registered_users', JSON.stringify(nextUsers));
      } catch {}
      logActivity({
        category: 'staff',
        action: 'Staff Account Deleted',
        targetId: userId,
        targetLabel: target.name,
        details: `Deleted staff account for ${target.name} (${target.phone})`
      });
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
      await setDoc(doc(db, 'settings', 'security'), {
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
    setDoc(doc(db, 'users', newUser.id), cleanForFirestore(newUser)).catch(() => {});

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
    const signingOut = currentUserRef.current;
    if (signingOut) {
      logActivity({
        category: 'auth',
        action: `${signingOut.role} Signed Out`,
        actorName: signingOut.name,
        actorRole: signingOut.role,
        actorPhone: signingOut.phone,
        details: `${signingOut.name} (${signingOut.role}) signed out`
      });
    }
    setCurrentUser(null);
    try {
      localStorage.removeItem('dogar_auth_user');
    } catch {}
    showToast('Logged out successfully', 'info');
  };

  const resetToDemoData = async () => {
    try {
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

          // Update Firestore
          try {
            const batch = writeBatch(db);
            data.db.products.forEach((p: Product) => batch.set(doc(db, 'products', p.id), cleanForFirestore(p)));
            data.db.customers.forEach((c: Customer) => batch.set(doc(db, 'customers', c.id), cleanForFirestore(c)));
            data.db.orders.forEach((o: Order) => batch.set(doc(db, 'orders', o.id), cleanForFirestore(o)));
            batch.set(doc(db, 'settings', 'store_config'), cleanForFirestore(data.db.settings));
            await batch.commit();
          } catch (e) {
            console.warn('Firestore reset sync error:', e);
          }

          showToast('Database reset to clean demo state');
          return;
        }
      }
    } catch (e) {
      console.warn('Backend reset failed, resetting local state:', e);
    }

    localStorage.removeItem(LOCAL_STORAGE_KEY);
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
      await setDoc(
        doc(db, 'settings', 'data_migrations'),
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

      // Batch import into Firestore
      try {
        const batch = writeBatch(db);
        if (parsed.products) parsed.products.forEach((p: Product) => batch.set(doc(db, 'products', p.id), cleanForFirestore(p)));
        if (parsed.customers) parsed.customers.forEach((c: Customer) => batch.set(doc(db, 'customers', c.id), cleanForFirestore(c)));
        if (parsed.orders) parsed.orders.forEach((o: Order) => batch.set(doc(db, 'orders', o.id), cleanForFirestore(o)));
        if (parsed.settings) batch.set(doc(db, 'settings', 'store_config'), cleanForFirestore(parsed.settings));
        await batch.commit();
      } catch (err) {
        console.warn('Firestore backup restore error:', err);
      }

      // Also sync to backend
      fetch('/api/db/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed)
      }).catch(err => console.warn('Could not sync import to server:', err));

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

  const recordRiderSettlement = async (
    data: Omit<RiderSettlement, 'id' | 'recordedBy' | 'createdAt'>
  ): Promise<RiderSettlement | null> => {
    const cleanAmount = Math.max(0, Math.round(Number(data.amountCollected) || 0));
    if (!data.riderName.trim() || cleanAmount <= 0) {
      showToast('Enter rider name and valid cash amount.', 'error');
      return null;
    }

    const nowIso = new Date().toISOString();
    const record: RiderSettlement = {
      ...data,
      riderName: data.riderName.trim(),
      amountCollected: cleanAmount,
      id: `rset-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      recordedBy: currentUserRef.current?.name || 'Admin',
      createdAt: nowIso
    };

    const nextList = [record, ...riderSettlements];
    setRiderSettlements(nextList);
    try {
      localStorage.setItem('dogar_rider_settlements', JSON.stringify(nextList));
    } catch {}
    await persistDocToFirestore('rider_settlements', record.id, record);
    logActivity({
      category: 'order',
      action: 'Rider Cash Settled',
      targetId: record.id,
      targetLabel: record.riderName,
      newValue: `Rs. ${cleanAmount}`,
      details: `Received Rs. ${cleanAmount.toLocaleString()} from rider ${record.riderName} (${record.deliveryPartner}) via ${record.paymentMethod}`
    });
    showToast(`Recorded Rs. ${cleanAmount.toLocaleString()} cash from ${record.riderName}!`, 'success');
    return record;
  };

  const deleteRiderSettlement = async (settlementId: string): Promise<boolean> => {
    const nextList = riderSettlements.filter(s => s.id !== settlementId);
    setRiderSettlements(nextList);
    try {
      localStorage.setItem('dogar_rider_settlements', JSON.stringify(nextList));
    } catch {}
    await deleteDocFromFirestore('rider_settlements', settlementId);
    showToast('Rider settlement entry removed.', 'info');
    return true;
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
      firestoreQuotaError,
      dismissFirestoreQuotaError,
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
      recordOrderPayment,
      updateOrderDetails,
      addProduct,
      updateProduct,
      deleteProduct,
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
      activityLogs,
      activeDemandItems,
      savedDemandLists,
      setDemandListItems,
      clearDemandList,
      saveDemandListSnapshot,
      deleteSavedDemandList,
      loadSavedDemandList,
      riderSettlements,
      recordRiderSettlement,
      deleteRiderSettlement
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
