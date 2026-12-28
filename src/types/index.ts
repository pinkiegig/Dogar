export type UnitType = 
  | 'Gram'
  | '1 Gram'
  | '250 Gram'
  | '500 Gram'
  | '1 KG'
  | '2 KG'
  | '3 KG'
  | '4 KG'
  | '5 KG'
  | '6 KG'
  | '7 KG'
  | '8 KG'
  | '9 KG'
  | '10 KG'
  | 'Piece'
  | '50 Dana'
  | '60 Dana'
  | '80 Dana'
  | 'Dozen'
  | 'Pack'
  | 'Bundle'
  | 'Custom';

export type BaseUnitType =
  | 'KG'
  | '1 Gram'
  | '250 Gram'
  | '500 Gram'
  | 'Piece'
  | '50 Dana'
  | '60 Dana'
  | '80 Dana'
  | 'Dozen'
  | 'Pack'
  | 'Bundle';

export type ProductCategory = 
  | 'Vegetables'
  | 'Fruits'
  | 'Fresh Meat'
  | 'Spices'
  | string;

export interface PriceHistoryEntry {
  date: string;
  purchasePrice: number;
  sellingPrice: number;
  markupPercent: number;
  updatedBy?: string;
}

export interface Product {
  id: string;
  name: string;
  urduName?: string;
  category: ProductCategory;
  sku: string;
  purchasePrice: number; // Cost per base unit (PKR)
  sellingPrice: number; // Price per base unit (PKR) e.g. per 1 KG
  previousSellingPrice?: number;
  previousPurchasePrice?: number;
  priceHistory?: PriceHistoryEntry[];
  baseUnit: BaseUnitType;
  gram?: number; // Optional gram value (0-999) when baseUnit is KG
  currentStock: number; // in base units (e.g. 50 kg)
  minStockAlert: number;
  image: string; // Primary uploaded image or default asset
  imageUrl?: string; // First-priority external image URL link
  uploadedImage?: string; // Explicit backup of uploaded/local image
  description: string;
  isActive: boolean;
  updatedAt: string;
  soldCount?: number; // Total units sold for sales-based ranking
}

export interface CartItem {
  productId: string;
  productName: string;
  urduName?: string;
  category: ProductCategory;
  basePrice: number; // Price per base unit (e.g. 1 KG)
  originalBasePrice?: number; // Slashed promotional price per base unit
  selectedUnit: UnitType;
  quantity: number; // multiplier (e.g. 2 x 500 Gram)
  customWeight?: number; // in KG if custom
  ratePerKg?: number; // per-KG selling rate for weight-based billing
  customPricePerUnit?: number; // custom override price if authorized
  itemDiscount?: number; // Discount per line item (PKR)
  unitPrice: number; // calculated price for selected unit
  originalUnitPrice?: number; // slashed original price for selected unit
  subtotal: number;
  originalSubtotal?: number; // slashed original subtotal
  buyingCost?: number; // buying cost rounded to nearest rupee
  profit?: number; // subtotal - buyingCost rounded to nearest rupee
  image: string;
  fallbackImage?: string;
}

export type OrderStatus = 
  | 'New Order'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Delivery'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type PaymentStatus = 
  | 'Unpaid'
  | 'Paid'
  | 'Partially Paid'
  | 'Pending Collection';

export type PaymentMethod = 
  | 'Cash'
  | 'JazzCash'
  | 'EasyPaisa'
  | 'Bank Transfer'
  | 'Other';

export type DeliveryPartner = 
  | 'Standard Delivery'
  | 'Yango'
  | 'inDrive'
  | 'Other Delivery';

export interface StatusHistoryEntry {
  status: OrderStatus;
  timestamp: string;
  changedBy: string;
  notes?: string;
}

export interface PaymentTransaction {
  id: string;
  date: string;
  amount: number;
  paymentMethod: PaymentMethod;
  reference?: string;
  notes?: string;
  recordedBy: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  type: 'Order' | 'Payment' | 'Purchase' | 'Adjustment';
  referenceId: string;
  description: string;
  debit: number; // increase receivable/payable
  credit: number; // decrease receivable/payable
  balanceAfter: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  address: string;
  area: string; // Lahore area (e.g., Gulberg, DHA, Johar Town)
  notes?: string;
  totalOrders: number;
  totalSpent: number;
  outstandingBalance: number;
  ledger?: LedgerEntry[];
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  urduName?: string;
  selectedUnit: UnitType;
  quantity: number;
  customWeight?: number;
  ratePerKg?: number;
  unitPrice: number;
  purchasePrice: number; // cost at time of sale for profit calculation
  buyingCost?: number;
  profit?: number;
  itemDiscount?: number;
  total: number;
}

export interface Order {
  id: string; // FQ-2026-XXXX
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerWhatsapp: string;
  deliveryAddress: string;
  deliveryArea: string;
  items: OrderItem[];
  subtotal: number; // Vegetable total
  discount: number;
  vegetableTotal: number; // Subtotal - Discount (paid to Dogar Sabzi)
  deliveryCharges: number; // Delivery fee
  grandTotal: number; // vegetableTotal + deliveryCharges
  orderStatus: OrderStatus;
  statusHistory?: StatusHistoryEntry[];
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  paidAmount: number;
  payments?: PaymentTransaction[];
  deliveryPartner: DeliveryPartner;
  deliverySlot: string; // e.g., "Regular (5:00 AM - 11:00 AM)"
  orderDate: string; // ISO string
  notes?: string;
  createdAt: string;
}

export type InventoryMovementType = 
  | 'Sale'
  | 'Purchase'
  | 'Damaged'
  | 'Wastage'
  | 'Adjustment'
  | 'Initial Stock'
  | 'Stock In'
  | 'Stock Out'
  | 'Order Cancellation Restored';

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  type: InventoryMovementType;
  quantity: number; // positive for addition, negative for deduction
  unit: string;
  referenceId?: string; // Order ID or Purchase ID
  date: string;
  notes?: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  mandiLocation: string; // e.g. Badami Bagh Sabzi Mandi
  notes?: string;
  totalPurchasedAmount: number;
  totalPaidAmount: number;
  outstandingPayable: number;
  ledger?: LedgerEntry[];
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  quantity: number; // in base unit
  unitRate: number; // PKR
  total: number;
}

export interface Purchase {
  id: string;
  supplierId: string;
  supplierName: string;
  purchaseDate: string;
  items: PurchaseItem[];
  totalAmount: number;
  paidAmount: number;
  paymentStatus: 'Paid' | 'Unpaid' | 'Partial';
  paymentMethod: PaymentMethod;
  notes?: string;
}

export type ExpenseCategory = 
  | 'Vegetable Purchasing'
  | 'Delivery Expenses'
  | 'Packaging'
  | 'Fuel'
  | 'Labour'
  | 'Electricity'
  | 'Rent'
  | 'Marketing'
  | 'Other Expenses';

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  reference?: string;
  receiptNumber?: string;
  recordedBy?: string;
  createdAt?: string;
}

export type UserRole = 'Admin' | 'Manager' | 'Staff' | 'Customer';

export type StaffWorkModule =
  | 'sales_summary'
  | 'daily_business_summary'
  | 'orders_billing'
  | 'catalogue_rates'
  | 'buying_costs'
  | 'sales_charts'
  | 'delivery_dispatch'
  | 'expenses'
  | 'demand_list';

export interface AppUser {
  id: string;
  name: string;
  role: UserRole;
  phone: string;
  email: string;
  password?: string;
  isActive?: boolean;
  assignedWork?: string;
  allowedModules?: StaffWorkModule[];
  createdBy?: string;
  createdAt?: string;
}

export interface SystemSettings {
  businessName: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  jazzCashNumber: string;
  jazzCashAccountTitle?: string;
  easyPaisaNumber: string;
  bankName?: string;
  bankAccountTitle?: string;
  bankAccountNumber?: string;
  address: string;
  city: string;
  currency: string;
  defaultDeliveryFee: number;
  standardDeliverySlot: string;
  invoiceFooterMessage: string;
}

export interface AuthorizedStaffDevice {
  id: string; // unique device identifier
  deviceName: string; // e.g. "Counter Tablet 1"
  browserInfo: string; // e.g. "Chrome on Android"
  authorizedAt: string;
  lastUsedAt: string;
  authorizedBy: string; // e.g. "Alam Sher (Owner)"
  status: 'pending' | 'active' | 'blocked' | 'revoked';
  requestedAt?: string;
  requestedByUserId?: string;
  requestedByName?: string;
  requestedByPhone?: string;
  blockedAt?: string;
  notes?: string;
}

export type ActivityLogCategory = 'auth' | 'order' | 'price' | 'device' | 'staff' | 'expense';

export interface ActivityLogEntry {
  id: string;
  category: ActivityLogCategory;
  action: string;
  details: string;
  actorName: string;
  actorRole: UserRole | 'System';
  actorPhone?: string;
  deviceId?: string;
  deviceName?: string;
  targetId?: string;
  targetLabel?: string;
  previousValue?: string;
  newValue?: string;
  timestamp: string;
}

export type DemandUnitType = 'kg' | 'pcs' | 'dana' | 'bundle' | 'dozen' | 'pack';

export interface DemandListItem {
  id: string;
  productId?: string;
  name: string;
  urduName?: string;
  category: string;
  image?: string;
  imageUrl?: string;
  fallbackImage?: string;
  unitType: DemandUnitType;
  packs: number[];
  packUnits?: DemandUnitType[];
  totalQty: number;
  note?: string;
  isCustom?: boolean;
  serialOrder?: number;
}

export interface SavedDemandList {
  id: string;
  title: string;
  dateKey: string;
  triggerType?: 'download' | 'reset' | 'manual';
  fileFormat?: 'png' | 'jpeg';
  items: DemandListItem[];
  totalItems: number;
  totalPacks: number;
  totalKg: number;
  totalPcs: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}
