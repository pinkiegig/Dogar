import React, { useState } from 'react';
import {
  DollarSign,
  Receipt,
  Calendar,
  TrendingUp,
  Eye,
  Store,
  Edit3,
  Lock,
  ShieldCheck,
  CheckCircle2,
  Laptop,
  X,
  Users,
  Smartphone,
  Ban,
  Trash2,
  UserPlus,
  Clock,
  ClipboardList,
  ShieldAlert,
  Pencil,
  Check,
  BarChart3,
  SlidersHorizontal,
  Activity,
  Search,
  LogIn,
  PackageCheck,
  Tag,
  LayoutDashboard,
  ArrowRight,
  RotateCcw,
  Wallet,
  Plus,
  Share2,
  Download,
  BookUser,
  Filter,
  Percent,
  Truck,
  AlertTriangle,
  HandCoins
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from 'recharts';
import { useStore } from '../../context/StoreContext';
import { ActivityLogCategory, ActivityLogEntry, OrderStatus, StaffWorkModule } from '../../types';
import { ExpenseModuleView } from './ExpenseModuleView';
import { DailyRateListModal } from '../products/DailyRateListModal';
import { RegularCustomersView } from '../customers/RegularCustomersView';
import { AdminAnalyticsView } from './AdminAnalyticsView';
import { AdminBulkPricingModule } from './AdminBulkPricingModule';
import { DemandListView } from '../demand/DemandListView';
import { AdminUdhaarRecoveryView } from './AdminUdhaarRecoveryView';
import { AdminRiderDispatchView } from './AdminRiderDispatchView';

const MODULE_OPTIONS: {
  id: StaffWorkModule;
  label: string;
  desc: string;
}[] = [
  {
    id: 'sales_summary',
    label: 'Sales Totals Only (1D / W / M / Y)',
    desc: 'See ONLY 1-day, weekly, monthly & yearly sales (hides profit, expenses, charts & bills)'
  },
  {
    id: 'daily_business_summary',
    label: 'Daily Business Summary',
    desc: 'View Today’s Total Orders, Total Revenue & Top-Selling Items card (hidden unless checked)'
  },
  {
    id: 'orders_billing',
    label: 'Orders & Counter Billing',
    desc: 'View orders, toggle Paid/Unpaid, open bills'
  },
  {
    id: 'catalogue_rates',
    label: 'Change Selling Prices',
    desc: 'Edit selling rates, stock & catalogue items'
  },
  {
    id: 'sales_charts',
    label: 'View Sales Charts',
    desc: 'See 7-day sales chart & top-selling items'
  },
  {
    id: 'buying_costs',
    label: 'Buying Cost & Profit Reports',
    desc: 'See 1-day/weekly/monthly/yearly profit & mandi cost'
  },
  {
    id: 'expenses',
    label: 'Business Expenses',
    desc: 'View & record operating expenses (hidden from staff unless checked)'
  },
  {
    id: 'delivery_dispatch',
    label: 'Delivery & Dispatch',
    desc: 'Update order delivery & dispatch status'
  },
  {
    id: 'demand_list',
    label: 'Daily Demand List',
    desc: 'Create daily mandi demand lists & download order sheet image'
  }
];

export const DogarAdminPanel: React.FC = () => {
  const {
    orders,
    products,
    expenses,
    customers,
    setSelectedOrderForInvoice,
    updatePaymentStatus,
    updateOrderStatus,
    darkMode,
    setActiveTab,
    logout,
    currentUser,
    registeredUsers,
    staffDevices,
    approveStaffDevice,
    blockStaffDevice,
    removeStaffDevice,
    renameStaffDevice,
    createStaffAccount,
    updateStaffAccount,
    toggleStaffAccountStatus,
    deleteStaffAccount,
    isCurrentDeviceAuthorized,
    activityLogs,
    activeDemandItems,
    resetSalesData,
    showToast
  } = useStore();

  const [adminView, setAdminView] = useState<'overview' | 'analytics' | 'pricing' | 'demand' | 'expenses' | 'activity' | 'customers' | 'udhaar' | 'riders'>('overview');
  const [autoOpenExpenseModal, setAutoOpenExpenseModal] = useState(false);
  const [logFilter, setLogFilter] = useState<'all' | 'auth' | 'order' | 'price' | 'expense' | 'security'>('all');
  const [logSearch, setLogSearch] = useState('');
  const [chartViewType, setChartViewType] = useState<'area' | 'bar'>('area');
  const [isDeviceModalOpen, setIsDeviceModalOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [isResetSalesModalOpen, setIsResetSalesModalOpen] = useState(false);
  const [isResettingSales, setIsResettingSales] = useState(false);
  const [isRateListModalOpen, setIsRateListModalOpen] = useState(false);

  // Order Search, Filters & Date-Wise Report states
  const [orderSearch, setOrderSearch] = useState('');
  const [orderDatePreset, setOrderDatePreset] = useState<'all' | 'today' | 'yesterday' | 'week' | 'month' | 'custom'>('all');
  const [orderDateFrom, setOrderDateFrom] = useState('');
  const [orderDateTo, setOrderDateTo] = useState('');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState<'all' | 'Paid' | 'Unpaid' | 'Pending Collection'>('all');

  // Device inline naming state
  const [deviceDraftNames, setDeviceDraftNames] = useState<{ [deviceId: string]: string }>({});
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);

  // Create staff form state (Admin only)
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffWorkLabel, setStaffWorkLabel] = useState('Orders & Counter Billing');
  const [staffModules, setStaffModules] = useState<StaffWorkModule[]>(['orders_billing']);
  const [isCreatingStaff, setIsCreatingStaff] = useState(false);

  // Edit existing staff permissions state (Admin only)
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editStaffName, setEditStaffName] = useState('');
  const [editStaffPhone, setEditStaffPhone] = useState('');
  const [editStaffPassword, setEditStaffPassword] = useState('');
  const [editStaffWorkLabel, setEditStaffWorkLabel] = useState('');
  const [editStaffModules, setEditStaffModules] = useState<StaffWorkModule[]>(['orders_billing']);
  const [isSavingStaffEdit, setIsSavingStaffEdit] = useState(false);

  const isOwner = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';
  const isStaff = currentUser?.role === 'Staff';
  const currentDevice = isCurrentDeviceAuthorized();

  // Granular Staff Permissions (Real-time synced from Firestore users collection)
  const staffAllowedModules: StaffWorkModule[] = isStaff
    ? (currentUser?.allowedModules && currentUser.allowedModules.length > 0
        ? currentUser.allowedModules
        : ['orders_billing'])
    : ['sales_summary', 'daily_business_summary', 'orders_billing', 'catalogue_rates', 'buying_costs', 'sales_charts', 'delivery_dispatch', 'expenses', 'demand_list'];

  const canChangePricing = isOwner || (isStaff && (staffAllowedModules.includes('catalogue_rates') || staffAllowedModules.includes('buying_costs')));
  const canViewSalesCharts = isOwner || (isStaff && staffAllowedModules.includes('sales_charts'));
  const canViewProfitReports = isOwner || (isStaff && staffAllowedModules.includes('buying_costs'));
  const canViewSalesSummary = isOwner || (isStaff && staffAllowedModules.includes('sales_summary'));
  const canViewDailySummary = isOwner || (isStaff && staffAllowedModules.includes('daily_business_summary'));
  const canViewOrdersBilling = isOwner || (isStaff && staffAllowedModules.includes('orders_billing'));
  const canViewExpenses = isOwner || (isStaff && staffAllowedModules.includes('expenses'));
  const canUpdateDelivery = isOwner || (isStaff && staffAllowedModules.includes('delivery_dispatch'));
  const canAccessDemandList = isOwner || (isStaff && staffAllowedModules.includes('demand_list'));
  const isSalesSummaryOnly =
    isStaff &&
    canViewSalesSummary &&
    !canViewDailySummary &&
    !canViewProfitReports &&
    !canViewExpenses &&
    !canViewSalesCharts &&
    !canViewOrdersBilling &&
    !canChangePricing &&
    !canUpdateDelivery &&
    !canAccessDemandList;

  // Device lists
  const pendingDevices = staffDevices.filter(d => d.status === 'pending');
  const approvedDevices = staffDevices.filter(d => d.status === 'active');
  const blockedDevices = staffDevices.filter(d => d.status === 'blocked' || d.status === 'revoked');
  const registeredStaffAccounts = registeredUsers.filter(u => u.role === 'Staff');

  // Admin-only Smart Rate Alerts & Pending Udhaar counters
  const lossRateProducts = isOwner && !isStaff
    ? products.filter(p => p.purchasePrice > 0 && p.sellingPrice <= p.purchasePrice)
    : [];
  const lowMarginProducts = isOwner && !isStaff
    ? products.filter(p => p.purchasePrice > 0 && p.sellingPrice > p.purchasePrice && ((p.sellingPrice - p.purchasePrice) / p.purchasePrice) * 100 < 10)
    : [];
  const pendingUdhaarCustomersCount = isOwner && !isStaff
    ? (() => {
        const keys = new Set<string>();
        customers.forEach(c => {
          if ((c.outstandingBalance || 0) > 0) {
            const norm = (c.phone || c.whatsapp || '').replace(/\D/g, '').slice(-10);
            keys.add(norm || c.name.trim().toLowerCase() || c.id);
          }
        });
        orders.forEach(o => {
          if (
            o.orderStatus !== 'Cancelled' &&
            o.paymentStatus !== 'Paid' &&
            (o.grandTotal - (o.paidAmount || 0)) > 0
          ) {
            const norm = (o.customerPhone || o.customerWhatsapp || '').replace(/\D/g, '').slice(-10);
            keys.add(norm || (o.customerName || '').trim().toLowerCase() || o.id);
          }
        });
        return keys.size;
      })()
    : 0;

  // Timezone-safe calendar day key helper (YYYY-MM-DD in local calendar)
  const toLocalDateKey = (dateInput: string | Date): string => {
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
      return dateInput;
    }
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Date filters for Today, Yesterday, This Week, This Month, This Year
  const now = new Date();
  const todayStr = toLocalDateKey(now);
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(now.getDate() - 1);
  const yesterdayStr = toLocalDateKey(yesterdayDate);

  const dayOfWeek = now.getDay();
  const distanceToMonday = (dayOfWeek + 6) % 7;
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - distanceToMonday);
  startOfWeek.setHours(0, 0, 0, 0);
  const weekStartKey = toLocalDateKey(startOfWeek);

  const monthStartKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const yearStartKey = `${now.getFullYear()}-01-01`;

  const calculateOrderProfit = (order: typeof orders[0]) => {
    let orderCost = 0;
    const orderRevenue = order.vegetableTotal || order.grandTotal || 0;

    if (order.items && order.items.length > 0) {
      order.items.forEach(item => {
        const itemQty = item.quantity || 1;
        if (item.purchasePrice && item.purchasePrice > 0) {
          orderCost += item.purchasePrice * itemQty;
        } else {
          const prod = products.find(p => p.id === item.productId);
          if (prod && prod.purchasePrice > 0) {
            orderCost += prod.purchasePrice * itemQty;
          } else {
            orderCost += (item.total || (item.unitPrice * itemQty)) * 0.70;
          }
        }
      });
    } else {
      orderCost = orderRevenue * 0.70;
    }

    const profit = Math.max(0, orderRevenue - orderCost);
    return { revenue: orderRevenue, cost: orderCost, profit };
  };

  const getMetrics = (orderList: typeof orders, expenseList: typeof expenses = []) => {
    let revenue = 0;
    let cost = 0;
    let grossProfit = 0;

    orderList.forEach(o => {
      const p = calculateOrderProfit(o);
      revenue += p.revenue;
      cost += p.cost;
      grossProfit += p.profit;
    });

    const totalExpenses = expenseList.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const netProfit = Math.round(grossProfit - totalExpenses);

    const profitPercent = revenue > 0
      ? Math.round((netProfit / revenue) * 1000) / 10
      : 0;

    return {
      revenue,
      cost,
      grossProfit: Math.round(grossProfit),
      expenses: Math.round(totalExpenses),
      profit: netProfit,
      profitPercent,
      count: orderList.length
    };
  };

  const todayOrders = orders.filter(o => toLocalDateKey(o.orderDate || o.createdAt) === todayStr);
  const weekOrders = orders.filter(o => {
    const key = toLocalDateKey(o.orderDate || o.createdAt);
    return key >= weekStartKey;
  });
  const monthOrders = orders.filter(o => {
    const key = toLocalDateKey(o.orderDate || o.createdAt);
    return key >= monthStartKey;
  });
  const yearOrders = orders.filter(o => {
    const key = toLocalDateKey(o.orderDate || o.createdAt);
    return key >= yearStartKey;
  });

  const todayExpenses = expenses.filter(e => toLocalDateKey(e.date) === todayStr);
  const weekExpenses = expenses.filter(e => toLocalDateKey(e.date) >= weekStartKey);
  const monthExpenses = expenses.filter(e => toLocalDateKey(e.date) >= monthStartKey);
  const yearExpenses = expenses.filter(e => toLocalDateKey(e.date) >= yearStartKey);

  const today = getMetrics(todayOrders, todayExpenses);
  const week = getMetrics(weekOrders, weekExpenses);
  const month = getMetrics(monthOrders, monthExpenses);
  const year = getMetrics(yearOrders, yearExpenses);

  const unpaidOrdersCount = orders.filter(o => o.paymentStatus !== 'Paid').length;
  const paidOrdersCount = orders.filter(o => o.paymentStatus === 'Paid').length;

  // Daily Business Summary aggregates for the current day
  const todayPaidCount = todayOrders.filter(o => o.paymentStatus === 'Paid').length;
  const todayUnpaidCount = todayOrders.length - todayPaidCount;
  const todayAverageOrderValue = today.count > 0 ? Math.round(today.revenue / today.count) : 0;

  const todayItemTotals = new Map<string, {
    id: string;
    name: string;
    qty: number;
    revenue: number;
    unit: string;
  }>();

  todayOrders.forEach(order => {
    (order.items || []).forEach(item => {
      const cleanName = (item.productName || 'Item').split('(')[0].trim();
      const key = item.productId || cleanName.toLowerCase();
      const itemQty = Number(item.quantity) || 0;
      const itemRev = Number(item.total) || ((Number(item.unitPrice) || 0) * itemQty);
      const prod = products.find(p => p.id === item.productId);
      const rawUnit = prod?.baseUnit || item.selectedUnit || 'KG';
      const unit = rawUnit === '1 KG' ? 'KG' : rawUnit;
      const existing = todayItemTotals.get(key);
      if (existing) {
        existing.qty += itemQty;
        existing.revenue += itemRev;
      } else {
        todayItemTotals.set(key, {
          id: key,
          name: cleanName,
          qty: itemQty,
          revenue: Math.round(itemRev),
          unit
        });
      }
    });
  });

  const todayTopSellingItems = Array.from(todayItemTotals.values())
    .sort((a, b) => (b.qty !== a.qty ? b.qty - a.qty : b.revenue - a.revenue))
    .slice(0, 4);
  const maxTodayItemQty = Math.max(1, ...todayTopSellingItems.map(i => i.qty));
  const todayFormattedDate = now.toLocaleDateString('en-PK', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  // Build 7-day chart dataset for Sales vs Net Profit Trends Recharts view (deducting daily expenses)
  const last7DaysData = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const dateKey = toLocalDateKey(d);
    const dayOrders = orders.filter(o => toLocalDateKey(o.orderDate || o.createdAt) === dateKey);
    const dayExpenses = expenses.filter(e => toLocalDateKey(e.date) === dateKey);
    const m = getMetrics(dayOrders, dayExpenses);
    return {
      dateKey,
      shortDay: d.toLocaleDateString('en-PK', { weekday: 'short' }),
      label: d.toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric' }),
      fullDate: d.toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric', month: 'short' }),
      revenue: m.revenue,
      grossProfit: m.grossProfit,
      expenses: m.expenses,
      profit: m.profit,
      profitPercent: m.profitPercent,
      count: m.count
    };
  });

  const sevenDaySales = last7DaysData.reduce((sum, d) => sum + d.revenue, 0);
  const sevenDayExpenses = last7DaysData.reduce((sum, d) => sum + d.expenses, 0);
  const sevenDayProfit = last7DaysData.reduce((sum, d) => sum + d.profit, 0);
  const sevenDayOrders = last7DaysData.reduce((sum, d) => sum + d.count, 0);
  const sevenDayMargin = sevenDaySales > 0 ? Math.round((sevenDayProfit / sevenDaySales) * 100) : 0;

  const formatYAxisTick = (val: number) => {
    const abs = Math.abs(val);
    const prefix = val < 0 ? '-' : '';
    if (abs >= 100000) return `${prefix}${Math.round(abs / 1000)}k`;
    if (abs >= 1000) return `${prefix}${(abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}k`;
    return `${val}`;
  };

  const formatSignedPKR = (num: number) =>
    num < 0 ? `-Rs. ${Math.abs(num).toLocaleString('en-PK')}` : `Rs. ${num.toLocaleString('en-PK')}`;

  const renderSalesTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof last7DaysData)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div
        className={`rounded-xl border px-3 py-2.5 text-xs shadow-lg backdrop-blur-sm tabular-nums ${
          darkMode
            ? 'bg-[#0C140F]/95 border-[#223328] text-slate-100'
            : 'bg-white/95 border-slate-200 text-slate-900'
        }`}
      >
        <div className="font-bold mb-1.5 text-[11px] text-slate-400">
          {point.fullDate}
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
              Total Sales
            </span>
            <span className="font-bold text-[#16A34A] dark:text-[#22C55E]">
              Rs. {point.revenue.toLocaleString()}
            </span>
          </div>
          {canViewProfitReports && (
            <>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Gross Profit</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Rs. {point.grossProfit.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Expenses</span>
                <span className="font-semibold text-rose-500 dark:text-rose-400">
                  {point.expenses > 0 ? `-Rs. ${point.expenses.toLocaleString()}` : 'Rs. 0'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-200/60 dark:border-white/10">
                <span className="inline-flex items-center gap-1.5 text-slate-400">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  Net Profit
                </span>
                <span className={`font-bold ${point.profit < 0 ? 'text-rose-500 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {formatSignedPKR(point.profit)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Net Margin</span>
                <span className={`font-semibold ${point.profitPercent < 0 ? 'text-rose-500 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {point.profitPercent}%
                </span>
              </div>
            </>
          )}
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-200/60 dark:border-white/10">
            <span className="text-slate-400">Orders</span>
            <span className="font-semibold">{point.count}</span>
          </div>
        </div>
      </div>
    );
  };

  // Top 5 selling products chart data
  const topSellingChartItems = [...products]
    .map(p => {
      const orderQty = orders.reduce((acc, o) => {
        const match = o.items?.find(i => i.productId === p.id);
        return acc + (match ? match.quantity : 0);
      }, 0);
      const totalSold = (p.soldCount || 0) + orderQty;
      const cleanName = p.name.split('(')[0].trim();
      return {
        id: p.id,
        name: cleanName,
        shortName: cleanName.length > 13 ? `${cleanName.slice(0, 12)}…` : cleanName,
        sold: totalSold,
        price: p.sellingPrice,
        unit: p.baseUnit
      };
    })
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 5);

  const renderTopSellingTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof topSellingChartItems)[number] }>;
  }) => {
    const item = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!item) return null;
    return (
      <div
        className={`rounded-xl border px-3 py-2 text-xs shadow-lg backdrop-blur-sm tabular-nums ${
          darkMode
            ? 'bg-[#0B140E]/95 border-[#1F3325] text-slate-100'
            : 'bg-white/95 border-slate-200 text-slate-900'
        }`}
      >
        <div className="font-bold mb-1">{item.name}</div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-400">Qty Sold</span>
          <span className="font-bold text-amber-500">
            {item.sold} {item.unit}
          </span>
        </div>
      </div>
    );
  };

  const formatPKR = (num: number) => `Rs. ${num.toLocaleString('en-PK')}`;

  const activeAdminView: 'overview' | 'analytics' | 'pricing' | 'demand' | 'expenses' | 'activity' | 'customers' | 'udhaar' | 'riders' =
    adminView === 'analytics' && isOwner && !isStaff
      ? 'analytics'
      : adminView === 'pricing' && isOwner && !isStaff
        ? 'pricing'
        : adminView === 'udhaar' && isOwner && !isStaff
          ? 'udhaar'
          : adminView === 'riders' && isOwner && !isStaff
            ? 'riders'
            : adminView === 'demand' && canAccessDemandList
              ? 'demand'
              : adminView === 'activity' && isOwner && !isStaff
                ? 'activity'
                : adminView === 'expenses' && canViewExpenses
                  ? 'expenses'
                  : adminView === 'customers' && canViewOrdersBilling && !isSalesSummaryOnly
                    ? 'customers'
                    : 'overview';

  // Filtered Orders & CSV Export for Recent Orders & Bills
  const filteredOrders = orders.filter(order => {
    const orderKey = toLocalDateKey(order.orderDate || order.createdAt);

    if (orderDatePreset === 'today' && orderKey !== todayStr) return false;
    if (orderDatePreset === 'yesterday' && orderKey !== yesterdayStr) return false;
    if (orderDatePreset === 'week' && orderKey < weekStartKey) return false;
    if (orderDatePreset === 'month' && orderKey < monthStartKey) return false;
    if (orderDatePreset === 'custom') {
      if (orderDateFrom && orderKey < orderDateFrom) return false;
      if (orderDateTo && orderKey > orderDateTo) return false;
    }

    if (orderPaymentFilter !== 'all' && order.paymentStatus !== orderPaymentFilter) return false;

    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      order.id.toLowerCase().includes(q) ||
      (order.customerName || '').toLowerCase().includes(q) ||
      (order.customerPhone || '').toLowerCase().includes(q) ||
      (order.deliveryAddress || '').toLowerCase().includes(q) ||
      order.items.some(i => i.productName.toLowerCase().includes(q))
    );
  });

  const filteredSalesTotal = filteredOrders.reduce((sum, o) => sum + (Number(o.grandTotal) || 0), 0);
  const filteredUnpaidTotal = filteredOrders
    .filter(o => o.paymentStatus !== 'Paid')
    .reduce((sum, o) => sum + (Number(o.grandTotal) || 0), 0);

  const hasActiveOrderFilters =
    orderSearch.trim() !== '' ||
    orderDatePreset !== 'all' ||
    orderPaymentFilter !== 'all' ||
    orderDateFrom !== '' ||
    orderDateTo !== '';

  const clearOrderFilters = () => {
    setOrderSearch('');
    setOrderDatePreset('all');
    setOrderDateFrom('');
    setOrderDateTo('');
    setOrderPaymentFilter('all');
  };

  const handleExportOrdersCSV = () => {
    if (filteredOrders.length === 0) {
      showToast('No orders to export in current filter', 'error');
      return;
    }

    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Order ID',
      'Date',
      'Customer Name',
      'Phone',
      'Address',
      'Items',
      'Delivery Charges (PKR)',
      'Grand Total (PKR)',
      'Payment Status',
      'Delivery Status'
    ];

    const rows = filteredOrders.map(o => [
      o.id,
      new Date(o.orderDate || o.createdAt).toLocaleString('en-PK'),
      o.customerName || 'Customer',
      o.customerPhone || '',
      o.deliveryAddress || '',
      o.items.map(i => `${i.productName} x${i.quantity}`).join('; '),
      o.deliveryCharges || 0,
      o.grandTotal || 0,
      o.paymentStatus,
      o.orderStatus
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map(row => row.map(escapeCsv).join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const suffix = orderDatePreset === 'custom' && (orderDateFrom || orderDateTo)
      ? `${orderDateFrom || 'start'}_to_${orderDateTo || 'end'}`
      : orderDatePreset;
    link.download = `Dogar_Sabzi_Orders_${suffix}_${todayStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredOrders.length} orders report!`);
  };

  const authLogsCount = activityLogs.filter(l => l.category === 'auth').length;
  const orderLogsCount = activityLogs.filter(l => l.category === 'order').length;
  const priceLogsCount = activityLogs.filter(l => l.category === 'price').length;
  const expenseLogsCount = activityLogs.filter(l => l.category === 'expense').length;
  const securityLogsCount = activityLogs.filter(l => l.category === 'device' || l.category === 'staff').length;

  const filteredActivityLogs = activityLogs.filter(log => {
    const matchesCategory =
      logFilter === 'all'
        ? true
        : logFilter === 'security'
          ? log.category === 'device' || log.category === 'staff'
          : log.category === logFilter;
    if (!matchesCategory) return false;

    const q = logSearch.trim().toLowerCase();
    if (!q) return true;

    return (
      log.action.toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q) ||
      log.actorName.toLowerCase().includes(q) ||
      (log.actorPhone || '').toLowerCase().includes(q) ||
      (log.targetId || '').toLowerCase().includes(q) ||
      (log.targetLabel || '').toLowerCase().includes(q) ||
      (log.deviceName || '').toLowerCase().includes(q)
    );
  });

  const formatRelativeTime = (iso: string) => {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  };

  const getLogVisualMeta = (log: ActivityLogEntry) => {
    const isWarning = /blocked|failed|denied|cancelled|deleted|disabled/i.test(log.action);
    const map: Record<ActivityLogCategory, { label: string; bg: string; text: string; border: string }> = {
      auth: {
        label: 'Staff Login / Auth',
        bg: isWarning ? 'bg-red-500/15' : 'bg-emerald-500/15',
        text: isWarning ? 'text-red-400' : 'text-emerald-400',
        border: isWarning ? 'border-red-500/30' : 'border-emerald-500/30'
      },
      order: {
        label: 'Order Processing',
        bg: isWarning ? 'bg-red-500/15' : 'bg-blue-500/15',
        text: isWarning ? 'text-red-400' : 'text-blue-400',
        border: isWarning ? 'border-red-500/30' : 'border-blue-500/30'
      },
      price: {
        label: 'Price / Catalogue',
        bg: isWarning ? 'bg-red-500/15' : 'bg-amber-500/15',
        text: isWarning ? 'text-red-400' : 'text-amber-400',
        border: isWarning ? 'border-red-500/30' : 'border-amber-500/30'
      },
      expense: {
        label: 'Business Expense',
        bg: isWarning ? 'bg-red-500/15' : 'bg-rose-500/15',
        text: isWarning ? 'text-red-400' : 'text-rose-400',
        border: isWarning ? 'border-red-500/30' : 'border-rose-500/30'
      },
      device: {
        label: 'Device Security',
        bg: isWarning ? 'bg-red-500/15' : 'bg-cyan-500/15',
        text: isWarning ? 'text-red-400' : 'text-cyan-400',
        border: isWarning ? 'border-red-500/30' : 'border-cyan-500/30'
      },
      staff: {
        label: 'Staff Permissions',
        bg: isWarning ? 'bg-red-500/15' : 'bg-purple-500/15',
        text: isWarning ? 'text-red-400' : 'text-purple-400',
        border: isWarning ? 'border-red-500/30' : 'border-purple-500/30'
      }
    };
    return { ...map[log.category], isWarning };
  };

  const handleToggleStaffModule = (mod: StaffWorkModule) => {
    setStaffModules(prev => {
      if (prev.includes(mod)) {
        if (prev.length === 1) return prev;
        return prev.filter(m => m !== mod);
      }
      return [...prev, mod];
    });
  };

  const handleToggleEditStaffModule = (mod: StaffWorkModule) => {
    setEditStaffModules(prev => {
      if (prev.includes(mod)) {
        if (prev.length === 1) return prev;
        return prev.filter(m => m !== mod);
      }
      return [...prev, mod];
    });
  };

  const handleCreateStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingStaff(true);
    const res = await createStaffAccount({
      name: staffName,
      phone: staffPhone,
      password: staffPassword,
      assignedWork: staffWorkLabel,
      allowedModules: staffModules
    });
    setIsCreatingStaff(false);

    if (!res.success) {
      showToast(res.error || 'Could not create staff account', 'error');
      return;
    }

    setStaffName('');
    setStaffPhone('');
    setStaffPassword('');
    setStaffWorkLabel('Orders & Counter Billing');
    setStaffModules(['orders_billing']);
  };

  const startEditingStaff = (staff: typeof registeredStaffAccounts[0]) => {
    setEditingStaffId(staff.id);
    setEditStaffName(staff.name);
    setEditStaffPhone(staff.phone);
    setEditStaffPassword(staff.password || '');
    setEditStaffWorkLabel(staff.assignedWork || 'Orders & Counter Billing');
    setEditStaffModules(
      staff.allowedModules && staff.allowedModules.length > 0
        ? staff.allowedModules
        : ['orders_billing']
    );
  };

  const handleSaveStaffEdit = async (e: React.FormEvent, userId: string) => {
    e.preventDefault();
    setIsSavingStaffEdit(true);
    const res = await updateStaffAccount(userId, {
      name: editStaffName,
      phone: editStaffPhone,
      password: editStaffPassword,
      assignedWork: editStaffWorkLabel,
      allowedModules: editStaffModules
    });
    setIsSavingStaffEdit(false);

    if (!res.success) {
      showToast(res.error || 'Failed to update staff permissions', 'error');
      return;
    }
    setEditingStaffId(null);
  };

  return (
    <div className="w-full max-w-7xl mx-auto overflow-x-hidden min-w-0 p-3 sm:p-5 lg:p-7 space-y-4 sm:space-y-5 box-border">
      {/* Top Banner — Two-Row Executive Command Bar (Fits Cleanly Within Frame on All Viewports) */}
      <div className={`
        max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 lg:p-6 border flex flex-col gap-4 transition-all
        ${darkMode
          ? 'bg-linear-to-b from-[#132018] to-[#0E1712] border-[#22372A] text-white shadow-md shadow-black/20'
          : 'bg-white border-slate-200/90 text-slate-900 shadow-xs'}
      `}>
        {/* Row 1: Brand Title + Quick Store Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-[#16A34A] dark:text-[#22C55E]">
              <span className="truncate">
                {isOwner
                  ? 'Multan Chungi Sabzi Mandi, Lahore · Admin Panel'
                  : 'Dogar Sabzi · Staff Portal'}
              </span>
              {isStaff && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-300 font-semibold truncate max-w-full">
                    <CheckCircle2 size={12} className="text-[#22C55E] shrink-0" />
                    <span className="truncate">{currentDevice.device?.deviceName || 'Approved Device'}</span>
                  </span>
                </>
              )}
            </div>

            <h2 className="text-lg sm:text-xl lg:text-2xl font-black tracking-tight leading-tight">
              {isOwner
                ? 'Dogar Sabzi — Sales & Earnings'
                : isSalesSummaryOnly
                  ? 'Sales Summary (1-Day · Weekly · Monthly · Yearly)'
                  : `Assigned Work: ${currentUser?.assignedWork || 'Orders & Counter Billing'}`}
            </h2>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isOwner
                ? 'Real-time overview of sales, expenses, net profit, staff access, and customer billing.'
                : isSalesSummaryOnly
                  ? `Signed in as ${currentUser?.name}. View-only 1-day, weekly, monthly, and yearly sales totals.`
                  : `Signed in as ${currentUser?.name}. Active modules are controlled by Store Admin.`}
            </p>
          </div>

          {/* Compact Utility Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(isOwner || canChangePricing || canViewOrdersBilling) && !isSalesSummaryOnly && (
              <button
                onClick={() => setIsRateListModalOpen(true)}
                className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
                  darkMode
                    ? 'border-[#253B2D] bg-[#15241B] hover:bg-[#1B2F23] text-emerald-300'
                    : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#16834A]'
                }`}
                title="Generate & share Today's Morning Rate List"
              >
                <Share2 size={14} className="shrink-0 text-[#22C55E]" />
                <span>Rate List</span>
              </button>
            )}

            {canChangePricing && (
              <button
                onClick={() => setActiveTab('products')}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
                  darkMode
                    ? 'border-[#22C55E]/40 bg-[#22C55E]/12 hover:bg-[#22C55E]/22 text-[#22C55E]'
                    : 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#15803D]'
                }`}
              >
                <Edit3 size={14} className="shrink-0" />
                <span>{isOwner ? 'Edit Rates' : 'Edit Pricing'}</span>
              </button>
            )}

            {!isSalesSummaryOnly && (
              <button
                onClick={() => setActiveTab('storefront')}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
                  darkMode
                    ? 'border-[#24372B] bg-[#142019] hover:bg-[#1B2B22] text-slate-200'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                }`}
              >
                <Store size={14} className="text-[#22C55E] shrink-0" />
                <span>Catalogue</span>
              </button>
            )}

            <button
              onClick={() => {
                logout();
                setActiveTab('storefront');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
              title="Lock Portal"
            >
              <Lock size={14} className="shrink-0" />
              <span>{isOwner ? 'Lock Admin' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Dedicated Admin Workspace Navigation & Management Bar */}
        {(isOwner || canViewExpenses || canAccessDemandList || (canViewOrdersBilling && !isSalesSummaryOnly)) && (
          <div className={`p-2 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-2 ${
            darkMode
              ? 'bg-[#0A110D] border-[#1D2F24]'
              : 'bg-slate-100/80 border-slate-200/90'
          }`}>
            {/* Primary View Tabs */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
              <button
                onClick={() => setAdminView('overview')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                  activeAdminView === 'overview'
                    ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                    : darkMode
                      ? 'text-slate-300 hover:bg-[#15221A] hover:text-white'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                <LayoutDashboard size={14} className={activeAdminView === 'overview' ? 'shrink-0' : 'text-[#22C55E] shrink-0'} />
                <span className="truncate">Overview</span>
              </button>

              {canAccessDemandList && (
                <button
                  onClick={() => setAdminView('demand')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                    activeAdminView === 'demand'
                      ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                      : darkMode
                        ? 'text-slate-300 hover:bg-[#15221A] hover:text-white'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                  title="Daily Mandi Demand List & Separate Packing Order Sheet"
                >
                  <ClipboardList size={14} className={activeAdminView === 'demand' ? 'shrink-0' : 'text-amber-400 shrink-0'} />
                  <span className="truncate tabular-nums">
                    Demand List{activeDemandItems.length > 0 ? ` (${activeDemandItems.length})` : ''}
                  </span>
                </button>
              )}

              {isOwner && !isStaff && (
                <>
                  <button
                    onClick={() => setAdminView('udhaar')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                      activeAdminView === 'udhaar'
                        ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                        : darkMode
                          ? 'text-slate-300 hover:bg-[#15221A] hover:text-white'
                          : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                    title="Admin-only Udhaar Recovery List, 1-Click WhatsApp Reminder & Monthly Statements"
                  >
                    <HandCoins size={14} className={activeAdminView === 'udhaar' ? 'shrink-0' : 'text-rose-400 shrink-0'} />
                    <span className="truncate tabular-nums">
                      Udhaar &amp; Bills{pendingUdhaarCustomersCount > 0 ? ` (${pendingUdhaarCustomersCount})` : ''}
                    </span>
                  </button>

                  <button
                    onClick={() => setAdminView('riders')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                      activeAdminView === 'riders'
                        ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                        : darkMode
                          ? 'text-slate-300 hover:bg-[#15221A] hover:text-white'
                          : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                    title="Admin-only Rider Delivery Dispatch Sheet (JPG) & Cash Settlement Tracking"
                  >
                    <Truck size={14} className={activeAdminView === 'riders' ? 'shrink-0' : 'text-sky-400 shrink-0'} />
                    <span className="truncate">Riders</span>
                  </button>

                  <button
                    onClick={() => setAdminView('analytics')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                      activeAdminView === 'analytics'
                        ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                        : darkMode
                          ? 'text-slate-300 hover:bg-[#15221A] hover:text-white'
                          : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                    title="Admin-only full business analytics, profit margins & customer insights"
                  >
                    <BarChart3 size={14} className={activeAdminView === 'analytics' ? 'shrink-0' : 'text-sky-400 shrink-0'} />
                    <span className="truncate">Analytics</span>
                  </button>

                  <button
                    onClick={() => setAdminView('pricing')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                      activeAdminView === 'pricing'
                        ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                        : darkMode
                          ? 'text-slate-300 hover:bg-[#15221A] hover:text-white'
                          : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                    title="Apply bulk percentage increase (+20%, +25%, +30%, +40%, +50%) to all products with preview & save"
                  >
                    <Percent size={14} className={activeAdminView === 'pricing' ? 'shrink-0' : 'text-amber-400 shrink-0'} />
                    <span className="truncate">% Bulk Pricing</span>
                  </button>
                </>
              )}

              {canViewExpenses && (
                <button
                  onClick={() => setAdminView('expenses')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                    activeAdminView === 'expenses'
                      ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                      : darkMode
                        ? 'text-slate-300 hover:bg-[#15221A] hover:text-white'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                  title="Record and categorize business expenses"
                >
                  <Wallet size={14} className={activeAdminView === 'expenses' ? 'shrink-0' : 'text-rose-400 shrink-0'} />
                  <span className="truncate tabular-nums">Expenses ({expenses.length})</span>
                </button>
              )}

              {canViewOrdersBilling && !isSalesSummaryOnly && (
                <button
                  onClick={() => setAdminView('customers')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                    activeAdminView === 'customers'
                      ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                      : darkMode
                        ? 'text-slate-300 hover:bg-[#15221A] hover:text-white'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                  title="Manage regular hotel & wholesale customers for 1-tap auto-fill"
                >
                  <BookUser size={14} className={activeAdminView === 'customers' ? 'shrink-0' : 'text-violet-400 shrink-0'} />
                  <span className="truncate tabular-nums">Customers ({customers.length})</span>
                </button>
              )}

              {isOwner && !isStaff && (
                <button
                  onClick={() => setAdminView('activity')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                    activeAdminView === 'activity'
                      ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                      : darkMode
                        ? 'text-slate-300 hover:bg-[#15221A] hover:text-white'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                  title="Track staff logins, order processing, and price changes in real time"
                >
                  <Activity size={14} className={activeAdminView === 'activity' ? 'shrink-0' : 'text-teal-400 shrink-0'} />
                  <span className="truncate tabular-nums">Activity ({activityLogs.length})</span>
                </button>
              )}
            </div>

            {/* Secondary Admin Access Modals (Devices & Staff) */}
            {isOwner && !isStaff && (
              <div className="grid grid-cols-2 sm:flex items-center gap-1.5 pt-2 lg:pt-0 border-t lg:border-t-0 lg:pl-2 lg:border-l border-slate-200/70 dark:border-[#1E3125] shrink-0">
                <button
                  onClick={() => setIsDeviceModalOpen(true)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                    pendingDevices.length > 0
                      ? 'border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 dark:text-amber-300'
                      : darkMode
                        ? 'border-[#213428] bg-[#121D16] hover:bg-[#18281E] text-slate-200'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                  title="Approve, view, block, or remove staff devices"
                >
                  <Smartphone size={14} className={pendingDevices.length > 0 ? 'text-amber-400 shrink-0' : 'text-cyan-400 shrink-0'} />
                  <span className="truncate tabular-nums">
                    Devices ({approvedDevices.length}{pendingDevices.length > 0 ? ` · ${pendingDevices.length}` : ''})
                  </span>
                </button>

                <button
                  onClick={() => setIsStaffModalOpen(true)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                    darkMode
                      ? 'border-[#213428] bg-[#121D16] hover:bg-[#18281E] text-slate-200'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                  title="Create staff accounts & edit permissions"
                >
                  <Users size={14} className="text-[#22C55E] shrink-0" />
                  <span className="truncate tabular-nums">Staff ({registeredStaffAccounts.length})</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pending Device Approval Alert (Admin Only) */}
      {isOwner && pendingDevices.length > 0 && (
        <div className="max-w-full overflow-x-hidden p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <ShieldAlert size={20} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs min-w-0 flex-1">
              <div className="font-black text-amber-400 text-sm">
                {pendingDevices.length} New Staff Device Approval {pendingDevices.length === 1 ? 'Request' : 'Requests'} Waiting
              </div>
              <p className="text-slate-300 mt-0.5 break-words">
                {pendingDevices.map(d => `${d.deviceName} (${d.requestedByName || 'Staff'})`).join(', ')}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsDeviceModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer shrink-0 transition-all"
          >
            Review &amp; Approve Devices
          </button>
        </div>
      )}

      {/* ADMIN REAL-TIME ACTIVITY LOG VIEW */}
      {isOwner && activeAdminView === 'activity' ? (
        <div className="space-y-4 sm:space-y-5 min-w-0 max-w-full overflow-x-hidden">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border bg-[#121B15] border-[#223328] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Events</div>
                <div className="text-xl sm:text-2xl font-black text-white tabular-nums mt-0.5">{activityLogs.length}</div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                <Activity size={18} />
              </div>
            </div>

            <div className="max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border bg-[#121B15] border-[#223328] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Staff Logins</div>
                <div className="text-xl sm:text-2xl font-black text-emerald-400 tabular-nums mt-0.5">{authLogsCount}</div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                <LogIn size={18} />
              </div>
            </div>

            <div className="max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border bg-[#121B15] border-[#223328] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Order Processing</div>
                <div className="text-xl sm:text-2xl font-black text-white tabular-nums mt-0.5">{orderLogsCount}</div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-[#22C55E] flex items-center justify-center shrink-0">
                <PackageCheck size={18} />
              </div>
            </div>

            <div className="max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border bg-[#121B15] border-[#223328] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Price Changes</div>
                <div className="text-xl sm:text-2xl font-black text-amber-400 tabular-nums mt-0.5">{priceLogsCount}</div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Tag size={18} />
              </div>
            </div>
          </div>

          {/* Filter & Real-Time Feed Container */}
          <div className="max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border bg-[#121B15] border-[#223328] space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Activity size={16} className="text-[#22C55E] shrink-0" />
                  <h3 className="text-sm sm:text-base font-black text-white">
                    Real-Time Activity Log
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                    Live Sync
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                  Tracks staff &amp; admin logins, order creation/status/payments, daily price updates, and device security events.
                </p>
              </div>

              {/* Search Input */}
              <div className="relative w-full lg:w-72">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Search user, item, order ID..."
                  className="w-full pl-9 pr-9 py-2 min-h-[42px] rounded-xl border border-[#223828] bg-[#0E1611] text-white text-base sm:text-xs placeholder:text-slate-500 focus:outline-none focus:border-[#22C55E]"
                />
                {logSearch && (
                  <button
                    onClick={() => setLogSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full text-slate-400 hover:text-white cursor-pointer"
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Chips (Touch Scrollable Row on Mobile) */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-2 border-b border-white/10">
              {[
                { id: 'all', label: `All Activity (${activityLogs.length})` },
                { id: 'auth', label: `Staff Logins (${authLogsCount})` },
                { id: 'order', label: `Order Processing (${orderLogsCount})` },
                { id: 'price', label: `Price Changes (${priceLogsCount})` },
                { id: 'expense', label: `Expenses (${expenseLogsCount})` },
                { id: 'security', label: `Devices & Staff (${securityLogsCount})` }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setLogFilter(tab.id as typeof logFilter)}
                  className={`px-3.5 min-h-[38px] rounded-xl text-xs font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
                    logFilter === tab.id
                      ? 'bg-[#22C55E] text-slate-950 border-[#22C55E] font-black'
                      : 'bg-[#152319] text-slate-300 border-[#223828] hover:border-white/20'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Activity Feed List */}
            {filteredActivityLogs.length === 0 ? (
              <div className="py-12 px-4 rounded-2xl border border-[#1D2B20] bg-[#0E1611] text-center space-y-1.5">
                <Activity size={28} className="mx-auto text-slate-500" />
                <div className="text-xs sm:text-sm font-bold text-slate-300">
                  {activityLogs.length === 0 ? 'No Activity Recorded Yet' : 'No Matching Events Found'}
                </div>
                <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                  {activityLogs.length === 0
                    ? 'Staff logins, order updates, and rate changes will appear here automatically in real time.'
                    : 'Try clearing your search box or selecting a different category filter.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
                {filteredActivityLogs.map(log => {
                  const meta = getLogVisualMeta(log);
                  const renderIcon = () => {
                    if (log.category === 'auth') return meta.isWarning ? <ShieldAlert size={16} /> : <LogIn size={16} />;
                    if (log.category === 'order') return <PackageCheck size={16} />;
                    if (log.category === 'price') return <Tag size={16} />;
                    if (log.category === 'expense') return <Wallet size={16} />;
                    return <ShieldCheck size={16} />;
                  };

                  return (
                    <div
                      key={log.id}
                      className="max-w-full overflow-x-hidden p-3.5 rounded-2xl border border-[#1F3325] bg-[#0F1913] hover:border-[#2C4734] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.bg} ${meta.text} ${meta.border}`}>
                          {renderIcon()}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`text-[10px] px-2 py-0.5 rounded-md font-black uppercase border ${meta.bg} ${meta.text} ${meta.border}`}>
                              {meta.label}
                            </span>
                            <span className="text-xs sm:text-sm font-black text-white">
                              {log.action}
                            </span>
                            {log.targetId && (
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10">
                                {log.targetId}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-300 leading-relaxed break-words">
                            {log.details}
                          </p>

                          {(log.previousValue || log.newValue) && (
                            <div className="inline-flex flex-wrap max-w-full items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#152319] border border-[#223828] text-[11px] font-bold">
                              {log.previousValue && (
                                <span className="text-slate-400 line-through break-all">{log.previousValue}</span>
                              )}
                              {log.previousValue && log.newValue && (
                                <ArrowRight size={12} className="text-[#22C55E] shrink-0" />
                              )}
                              {log.newValue && (
                                <span className="text-[#22C55E] break-all">{log.newValue}</span>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400 pt-0.5">
                            <span>
                              Actor: <strong className="text-slate-200">{log.actorName}</strong> ({log.actorRole})
                            </span>
                            {log.deviceName && (
                              <span className="truncate max-w-[220px]">
                                Device: <strong className="text-slate-300">{log.deviceName}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5 text-right">
                        <span className="text-[11px] font-bold text-[#22C55E]">
                          {formatRelativeTime(log.timestamp)}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleString('en-PK', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit'
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : activeAdminView === 'udhaar' && isOwner && !isStaff ? (
        <AdminUdhaarRecoveryView onBackToOverview={() => setAdminView('overview')} />
      ) : activeAdminView === 'riders' && isOwner && !isStaff ? (
        <AdminRiderDispatchView onBackToOverview={() => setAdminView('overview')} />
      ) : activeAdminView === 'analytics' && isOwner && !isStaff ? (
        <AdminAnalyticsView
          onBackToOverview={() => setAdminView('overview')}
          onOpenExpenses={() => setAdminView('expenses')}
        />
      ) : activeAdminView === 'pricing' && isOwner && !isStaff ? (
        <AdminBulkPricingModule
          onBackToOverview={() => setAdminView('overview')}
        />
      ) : activeAdminView === 'demand' && canAccessDemandList ? (
        <DemandListView />
      ) : activeAdminView === 'expenses' && canViewExpenses ? (
        <ExpenseModuleView
          autoOpenModal={autoOpenExpenseModal}
          onAutoOpenHandled={() => setAutoOpenExpenseModal(false)}
        />
      ) : activeAdminView === 'customers' && canViewOrdersBilling && !isSalesSummaryOnly ? (
        <RegularCustomersView />
      ) : (
        <>
      {/* ADMIN-ONLY SMART MANDI RATE ALERT BANNER */}
      {isOwner && !isStaff && (lossRateProducts.length > 0 || lowMarginProducts.length > 0) && (
        <div
          className={`max-w-full overflow-x-hidden p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            lossRateProducts.length > 0
              ? darkMode
                ? 'bg-red-950/35 border-red-500/40 text-red-100'
                : 'bg-red-50 border-red-300 text-red-950'
              : darkMode
                ? 'bg-amber-950/30 border-amber-500/35 text-amber-100'
                : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle
              size={20}
              className={`shrink-0 mt-0.5 ${lossRateProducts.length > 0 ? 'text-red-500' : 'text-amber-500'}`}
            />
            <div className="text-xs min-w-0">
              <div className={`font-black text-sm ${lossRateProducts.length > 0 ? 'text-red-500' : 'text-amber-500'}`}>
                {lossRateProducts.length > 0
                  ? `${lossRateProducts.length} Item${lossRateProducts.length > 1 ? 's' : ''} Selling Below or Equal to Mandi Rate (Loss Alert)`
                  : `${lowMarginProducts.length} Item${lowMarginProducts.length > 1 ? 's' : ''} Running Below 10% Margin`}
              </div>
              <p className={`mt-0.5 truncate ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                {(lossRateProducts.length > 0 ? lossRateProducts : lowMarginProducts)
                  .slice(0, 4)
                  .map(p => `${p.name} (Mandi Rs.${p.purchasePrice} → Sell Rs.${p.sellingPrice})`)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-4 py-2 rounded-xl font-black text-xs cursor-pointer shrink-0 transition-all inline-flex items-center justify-center gap-1.5 min-h-[38px] ${
              lossRateProducts.length > 0
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            <Edit3 size={13} />
            <span>Fix in Edit Rates</span>
          </button>
        </div>
      )}

      {/* DAILY BUSINESS SUMMARY CARD (Admin OR Staff Explicitly Granted 'daily_business_summary') */}
      {canViewDailySummary && (
        <section
          aria-label="Daily Business Summary"
          className={`max-w-full overflow-x-hidden rounded-2xl sm:rounded-3xl border overflow-hidden transition-all ${
            darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
          }`}
        >
          {/* Card Header */}
          <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h3 className="text-sm sm:text-base font-black tracking-tight">
                  Daily Business Summary
                </h3>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {todayFormattedDate}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {today.count > 0
                  ? `${todayPaidCount} Paid · ${todayUnpaidCount} Unpaid · ${todayItemTotals.size} unique items moved today`
                  : 'Real-time snapshot of today’s order volume, revenue, and fastest-moving items.'}
              </p>
            </div>

            {canViewOrdersBilling && (
              <button
                type="button"
                onClick={() => {
                  setOrderDatePreset('today');
                  document.getElementById('recent-orders-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto shrink-0 ${
                  darkMode
                    ? 'border-[#25382B] bg-[#17231B] hover:border-[#22C55E]/50 hover:bg-[#1E2E24] text-slate-200'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                }`}
              >
                <span>Today&apos;s Orders</span>
                <ArrowRight size={13} className="text-[#22C55E]" />
              </button>
            )}
          </div>

          {/* Card Body — Hairline Divided Snapshot Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-white/10">
            {/* Total Orders + Total Revenue */}
            <div className="lg:col-span-5 grid grid-cols-1 min-[360px]:grid-cols-2 divide-y min-[360px]:divide-y-0 min-[360px]:divide-x divide-slate-200/80 dark:divide-white/10">
              {/* Total Orders Today */}
              <div className="p-4 sm:p-5 lg:p-6 flex flex-col justify-between min-w-0">
                <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">
                  Total Orders Today
                </div>
                <div className="mt-2">
                  <div className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {today.count}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums mt-1.5 truncate">
                    {today.count > 0
                      ? `Avg. ${formatPKR(todayAverageOrderValue)} / bill`
                      : 'No bills placed today'}
                  </div>
                  {today.count > 0 && (
                    <div className="text-[11px] font-semibold mt-1 tabular-nums flex items-center gap-1.5 flex-wrap">
                      <span className="text-[#16A34A] dark:text-[#22C55E]">{todayPaidCount} Paid</span>
                      <span className="text-slate-400">·</span>
                      <span className={todayUnpaidCount > 0 ? 'text-amber-500 dark:text-amber-400' : 'text-slate-400'}>
                        {todayUnpaidCount} Unpaid
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Total Revenue Today */}
              <div className="p-4 sm:p-5 lg:p-6 flex flex-col justify-between min-w-0">
                <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">
                  Total Revenue Today
                </div>
                <div className="mt-2 min-w-0">
                  <div className="text-lg min-[400px]:text-xl sm:text-2xl xl:text-[26px] font-black tracking-tight text-[#16A34A] dark:text-[#22C55E] tabular-nums break-words">
                    {formatPKR(today.revenue)}
                  </div>
                  {canViewProfitReports ? (
                    <>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums mt-1.5 truncate">
                        Net:{' '}
                        <span className={`font-bold ${today.profit < 0 ? 'text-rose-500 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                          {formatSignedPKR(today.profit)}
                        </span>{' '}
                        ({today.profitPercent >= 0 ? `+${today.profitPercent}%` : `${today.profitPercent}%`})
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums mt-1 truncate">
                        Exp:{' '}
                        <span className="text-rose-500 dark:text-rose-400">
                          {today.expenses > 0 ? `-${formatPKR(today.expenses)}` : 'Rs. 0'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums mt-1.5">
                      {todayItemTotals.size} {todayItemTotals.size === 1 ? 'item' : 'items'} billed today
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Top-Selling Items for the Current Day */}
            <div className="lg:col-span-7 p-4 sm:p-5 lg:p-6 min-w-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">
                  Top-Selling Items Today
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {todayTopSellingItems.length > 0
                    ? `Showing top ${todayTopSellingItems.length} of ${todayItemTotals.size}`
                    : 'No items billed today'}
                </span>
              </div>

              {todayTopSellingItems.length === 0 ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Today&apos;s top vegetables and fruits will rank here automatically as soon as orders arrive.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('storefront')}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-[#06130A] font-black text-xs transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto shrink-0"
                  >
                    <Store size={14} />
                    <span>Create Today&apos;s First Bill</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {todayTopSellingItems.map((item, idx) => {
                    const widthPct = Math.max(8, Math.round((item.qty / maxTodayItemQty) * 100));
                    return (
                      <div key={item.id} className="min-w-0">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11px] font-bold text-slate-400 w-4 shrink-0 tabular-nums">
                              {idx + 1}.
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white truncate">
                              {item.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {item.qty} {item.unit}
                            </span>
                            <span className="font-black text-[#16A34A] dark:text-[#22C55E]">
                              {formatPKR(item.revenue)}
                            </span>
                          </div>
                        </div>
                        <div className={`h-1.5 w-full rounded-full overflow-hidden mt-1 ${
                          darkMode ? 'bg-[#1B2A20]' : 'bg-slate-100'
                        }`}>
                          <div
                            className="h-full rounded-full bg-[#22C55E] transition-all"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* FINANCIAL PROFIT CARDS (Admin OR Staff Explicitly Granted 'buying_costs') */}
      {canViewProfitReports ? (
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {[
            { title: '1-Day Net Profit', metrics: today, Icon: Calendar },
            { title: 'Weekly Net Profit', metrics: week, Icon: TrendingUp },
            { title: 'Monthly Net Profit', metrics: month, Icon: Receipt },
            { title: 'Yearly Net Profit', metrics: year, Icon: DollarSign }
          ].map(({ title, metrics, Icon }) => (
            <div
              key={title}
              className={`max-w-full overflow-x-hidden p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border transition-all flex flex-col justify-between min-w-0 ${
                darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2 sm:mb-3">
                <span className="text-[11px] sm:text-xs font-bold tracking-tight text-slate-500 dark:text-slate-400 truncate">
                  {title}
                </span>
                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                  darkMode ? 'bg-[#1A2A20] text-[#22C55E]' : 'bg-emerald-50 text-[#16834A]'
                }`}>
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-base min-[400px]:text-lg sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums break-words">
                  {formatPKR(metrics.revenue)}
                </div>
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-1.5 flex-wrap">
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                    Net:{' '}
                    <span className={`font-bold tabular-nums ${
                      metrics.profit < 0 ? 'text-rose-500 dark:text-rose-400' : 'text-[#16A34A] dark:text-[#22C55E]'
                    }`}>
                      {formatSignedPKR(metrics.profit)}
                    </span>
                  </div>
                  <span className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold whitespace-nowrap tabular-nums ${
                    metrics.profit < 0
                      ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400'
                      : 'bg-emerald-500/15 text-[#16834A] dark:text-[#22C55E]'
                  }`}>
                    {metrics.profitPercent >= 0 ? `+${metrics.profitPercent}%` : `${metrics.profitPercent}%`}
                  </span>
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold mt-1 text-slate-500 dark:text-slate-400 tabular-nums truncate">
                  {canViewExpenses && (
                    <>
                      Exp: <span className="text-rose-500 dark:text-rose-400">{metrics.expenses > 0 ? `-${formatPKR(metrics.expenses)}` : 'Rs. 0'}</span> ·{' '}
                    </>
                  )}
                  Ord: <span className="font-bold text-slate-900 dark:text-slate-200">{metrics.count}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : canViewSalesSummary ? (
        /* SALES TOTALS ONLY CARDS (1-Day, Weekly, Monthly, Yearly Sales — Zero Profit/Expenses/Bills) */
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {[
            { title: '1-Day Sale', metrics: today, Icon: Calendar },
            { title: 'Weekly Sale', metrics: week, Icon: TrendingUp },
            { title: 'Monthly Sale', metrics: month, Icon: Receipt },
            { title: 'Yearly Sale', metrics: year, Icon: DollarSign }
          ].map(({ title, metrics, Icon }) => (
            <div
              key={title}
              className={`max-w-full overflow-x-hidden p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border transition-all flex flex-col justify-between min-w-0 ${
                darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2 sm:mb-3">
                <span className="text-[11px] sm:text-xs font-bold tracking-tight text-slate-500 dark:text-slate-400 truncate">
                  {title}
                </span>
                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                  darkMode ? 'bg-[#1A2A20] text-[#22C55E]' : 'bg-emerald-50 text-[#16834A]'
                }`}>
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-base min-[400px]:text-lg sm:text-2xl font-black tracking-tight text-[#16834A] dark:text-[#22C55E] tabular-nums break-words">
                  {formatPKR(metrics.revenue)}
                </div>
                <div className="text-[11px] font-semibold mt-1.5 text-slate-500 dark:text-slate-400 tabular-nums">
                  Orders: <span className="font-bold text-slate-900 dark:text-white">{metrics.count}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* STAFF LIMITED WORK SUMMARY (Zero Profit Numbers) */
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className={`max-w-full overflow-x-hidden min-w-0 p-4 rounded-2xl border flex items-center justify-between gap-3 ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Assigned Module</div>
              <div className="text-sm font-black text-[#16A34A] dark:text-[#22C55E] mt-0.5 truncate">
                {currentUser?.assignedWork || 'Orders & Counter Billing'}
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-[#22C55E] flex items-center justify-center shrink-0">
              <ClipboardList size={18} />
            </div>
          </div>

          <div className={`max-w-full overflow-x-hidden min-w-0 p-4 rounded-2xl border flex items-center justify-between gap-3 ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Today&apos;s Orders</div>
              <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">{todayOrders.length}</div>
            </div>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              darkMode ? 'bg-[#1A2A20] text-[#22C55E]' : 'bg-emerald-50 text-[#16834A]'
            }`}>
              <Receipt size={18} />
            </div>
          </div>

          <div className={`max-w-full overflow-x-hidden min-w-0 p-4 rounded-2xl border flex items-center justify-between gap-3 ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Unpaid / Paid Bills</div>
              <div className="text-sm font-black text-amber-500 dark:text-amber-400 tabular-nums mt-0.5">
                {unpaidOrdersCount} Unpaid · <span className="text-[#16A34A] dark:text-[#22C55E]">{paidOrdersCount} Paid</span>
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} />
            </div>
          </div>
        </div>
      )}

      {/* BUSINESS EXPENSES QUICK BAR (Shown to Owner or Staff Granted 'expenses') */}
      {canViewExpenses && (
        <div className={`
          max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl px-4 py-3.5 sm:px-5 sm:py-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all
          ${darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'}
        `}>
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-500 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Wallet size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black">
                Business Expenses (Deducted from Net Profit)
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                <span>
                  Today: <strong className="text-rose-500 dark:text-rose-400">{formatPKR(today.expenses)}</strong>
                </span>
                <span>·</span>
                <span>
                  This Month: <strong className="text-rose-500 dark:text-rose-400">{formatPKR(month.expenses)}</strong>
                </span>
                <span>·</span>
                <span>{expenses.length} entries</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setAdminView('expenses')}
              className={`px-3.5 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer transition-all whitespace-nowrap ${
                darkMode
                  ? 'border-[#25382B] bg-[#17231B] hover:bg-[#1E2E24] text-slate-200'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
              }`}
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoOpenExpenseModal(true);
                setAdminView('expenses');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-[#06130A] font-black text-xs cursor-pointer transition-all whitespace-nowrap"
            >
              <Plus size={14} />
              <span>Record Expense</span>
            </button>
          </div>
        </div>
      )}

      {/* INTERACTIVE SALES CHARTS (Shown to Admin OR Staff Granted 'sales_charts') */}
      {canViewSalesCharts && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-w-0">
          {/* Chart 1: 7-Day Total Sales vs. Net Profit Trend (Recharts) */}
          <div className={`
            lg:col-span-2 max-w-full overflow-x-hidden rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 lg:p-6 border transition-all space-y-3.5 sm:space-y-4 min-w-0 overflow-hidden
            ${darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'}
          `}>
            <div className="flex items-start justify-between gap-2.5 flex-wrap">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <BarChart3 size={18} className="text-[#22C55E] shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold truncate">
                    {canViewProfitReports ? '7-Day Total Sales vs. Net Profit' : '7-Day Total Sales Trend'}
                  </h3>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Daily {canViewProfitReports ? 'gross sales compared against net profit (after expenses)' : 'sales revenue & order count'} over the last 7 days.
                </p>
              </div>

              {/* Segmented Chart Mode Switcher */}
              <div className={`inline-flex items-center p-0.5 rounded-xl border text-[11px] font-bold shrink-0 ${
                darkMode ? 'bg-[#0B120E] border-[#223328]' : 'bg-slate-100 border-slate-200'
              }`}>
                <button
                  type="button"
                  onClick={() => setChartViewType('area')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    chartViewType === 'area'
                      ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Area
                </button>
                <button
                  type="button"
                  onClick={() => setChartViewType('bar')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    chartViewType === 'bar'
                      ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Bar
                </button>
              </div>
            </div>

            {/* Clean inline KPI strip + Legend */}
            <div className={`flex flex-wrap items-center justify-between gap-2 pb-3 border-b text-[11px] sm:text-xs tabular-nums ${
              darkMode ? 'border-white/10' : 'border-slate-200/80'
            }`}>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                <span className="font-bold text-[#16A34A] dark:text-[#22C55E]">
                  7D Sales: Rs. {sevenDaySales.toLocaleString()}
                </span>
                {canViewProfitReports && (
                  <>
                    {canViewExpenses && (
                      <>
                        <span className="text-slate-500">·</span>
                        <span className="font-bold text-rose-500 dark:text-rose-400">
                          7D Exp: {sevenDayExpenses > 0 ? `-Rs. ${sevenDayExpenses.toLocaleString()}` : 'Rs. 0'}
                        </span>
                      </>
                    )}
                    <span className="text-slate-500">·</span>
                    <span className={`font-bold ${sevenDayProfit < 0 ? 'text-rose-500 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      7D Net: {formatSignedPKR(sevenDayProfit)} ({sevenDayMargin}%)
                    </span>
                  </>
                )}
                <span className="text-slate-500">·</span>
                <span className="text-slate-500 dark:text-slate-400 font-semibold">
                  Orders: {sevenDayOrders}
                </span>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-bold shrink-0">
                <span className="inline-flex items-center gap-1.5 text-[#16A34A] dark:text-[#22C55E]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" />
                  Total Sales
                </span>
                {canViewProfitReports && (
                  <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                    Net Profit
                  </span>
                )}
              </div>
            </div>

            {sevenDaySales === 0 && sevenDayExpenses === 0 && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                No sales or expenses recorded in the last 7 days · Chart updates automatically as orders &amp; expenses arrive.
              </p>
            )}

            <div className="w-full min-w-0 h-[210px] sm:h-[260px] overflow-hidden">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                {chartViewType === 'area' ? (
                  <AreaChart data={last7DaysData} margin={{ top: 8, right: 6, left: -4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22C55E" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#22C55E" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="profitAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'}
                    />
                    <ReferenceLine y={0} stroke={darkMode ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)'} />
                    <XAxis
                      dataKey="shortDay"
                      interval={0}
                      padding={{ left: 6, right: 6 }}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: darkMode ? '#94A3B8' : '#64748B', fontSize: 10 }}
                      dy={6}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatYAxisTick}
                      domain={[
                        (dataMin: number) => Math.min(0, Math.floor(dataMin * 1.15)),
                        (dataMax: number) => Math.max(1000, Math.ceil(dataMax * 1.15))
                      ]}
                      tick={{ fill: darkMode ? '#94A3B8' : '#64748B', fontSize: 10 }}
                      width={38}
                    />
                    <Tooltip
                      content={renderSalesTooltip}
                      allowEscapeViewBox={{ x: false, y: false }}
                      wrapperStyle={{ zIndex: 30, maxWidth: 'calc(100vw - 48px)', pointerEvents: 'none' }}
                      cursor={{ stroke: darkMode ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.15)', strokeDasharray: '3 3' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Total Sales"
                      stroke="#22C55E"
                      strokeWidth={2.5}
                      fill="url(#salesAreaGradient)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: darkMode ? '#0B120E' : '#FFFFFF', fill: '#22C55E' }}
                    />
                    {canViewProfitReports && (
                      <Area
                        type="monotone"
                        dataKey="profit"
                        name="Net Profit"
                        stroke="#F59E0B"
                        strokeWidth={2.5}
                        fill="url(#profitAreaGradient)"
                        activeDot={{ r: 5, strokeWidth: 2, stroke: darkMode ? '#0B120E' : '#FFFFFF', fill: '#F59E0B' }}
                      />
                    )}
                  </AreaChart>
                ) : (
                  <BarChart data={last7DaysData} margin={{ top: 8, right: 6, left: -4, bottom: 0 }} barGap={3}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'}
                    />
                    <ReferenceLine y={0} stroke={darkMode ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)'} />
                    <XAxis
                      dataKey="shortDay"
                      interval={0}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: darkMode ? '#94A3B8' : '#64748B', fontSize: 10 }}
                      dy={6}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatYAxisTick}
                      domain={[
                        (dataMin: number) => Math.min(0, Math.floor(dataMin * 1.15)),
                        (dataMax: number) => Math.max(1000, Math.ceil(dataMax * 1.15))
                      ]}
                      tick={{ fill: darkMode ? '#94A3B8' : '#64748B', fontSize: 10 }}
                      width={38}
                    />
                    <Tooltip
                      content={renderSalesTooltip}
                      allowEscapeViewBox={{ x: false, y: false }}
                      wrapperStyle={{ zIndex: 30, maxWidth: 'calc(100vw - 48px)', pointerEvents: 'none' }}
                      cursor={{ fill: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                    />
                    <Bar
                      dataKey="revenue"
                      name="Total Sales"
                      fill="#22C55E"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={22}
                    />
                    {canViewProfitReports && (
                      <Bar
                        dataKey="profit"
                        name="Net Profit"
                        fill="#F59E0B"
                        radius={[5, 5, 0, 0]}
                        maxBarSize={22}
                      />
                    )}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Top Selling Vegetables Ranking Chart (Recharts) */}
          <div className={`
            max-w-full overflow-x-hidden rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 lg:p-6 border transition-all space-y-3.5 sm:space-y-4 min-w-0 overflow-hidden
            ${darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'}
          `}>
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-[#22C55E] shrink-0" />
                <h3 className="text-sm sm:text-base font-bold truncate">
                  Top Selling Items Chart
                </h3>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Highest demand produce items by total quantity sold.
              </p>
            </div>

            {(() => {
              const activeTopSelling = topSellingChartItems.filter(i => i.sold > 0);
              if (activeTopSelling.length === 0) {
                return (
                  <div className={`py-10 px-4 rounded-2xl border border-dashed text-center text-xs ${
                    darkMode ? 'border-white/10 text-slate-400' : 'border-slate-200 text-slate-500'
                  }`}>
                    No sales recorded yet. Top selling items will update automatically as real orders arrive.
                  </div>
                );
              }
              return (
                <div
                  className="w-full min-w-0 overflow-hidden"
                  style={{ height: Math.max(200, activeTopSelling.length * 44) }}
                >
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      layout="vertical"
                      data={activeTopSelling}
                      margin={{ top: 4, right: 12, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        stroke={darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'}
                      />
                      <XAxis
                        type="number"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: darkMode ? '#94A3B8' : '#64748B', fontSize: 10 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortName"
                        width={76}
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: darkMode ? '#E2E8F0' : '#334155', fontSize: 11, fontWeight: 600 }}
                      />
                      <Tooltip
                        content={renderTopSellingTooltip}
                        allowEscapeViewBox={{ x: false, y: false }}
                        wrapperStyle={{ zIndex: 30, maxWidth: 'calc(100vw - 48px)', pointerEvents: 'none' }}
                        cursor={{ fill: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                      />
                      <Bar
                        dataKey="sold"
                        name="Qty Sold"
                        fill="#22C55E"
                        radius={[0, 6, 6, 0]}
                        barSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Orders List & Bills (Shown to Owner or Staff Granted 'orders_billing') */}
      {canViewOrdersBilling && (
      <div
        id="recent-orders-section"
        className={`
          max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 lg:p-6 border transition-all
          ${darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'}
        `}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold">
              Recent Orders &amp; Bills
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              Search orders, filter by date or payment status, and export CSV reports.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <button
              type="button"
              onClick={handleExportOrdersCSV}
              disabled={filteredOrders.length === 0}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border font-bold text-xs cursor-pointer transition-all disabled:opacity-40 ${
                darkMode
                  ? 'border-[#25382B] bg-[#17231B] hover:bg-[#1E2E24] text-[#22C55E]'
                  : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#16834A]'
              }`}
              title="Download filtered orders report as CSV / Excel"
            >
              <Download size={13} />
              <span>Export Report</span>
            </button>
            {isOwner && orders.length > 0 && (
              <button
                type="button"
                onClick={() => setIsResetSalesModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 font-bold text-xs cursor-pointer transition-all"
                title="Clear all old orders and reset sales to 0"
              >
                <RotateCcw size={13} />
                <span>Reset Sales</span>
              </button>
            )}
          </div>
        </div>

        {/* Search, Date Filter Presets & Payment Status Bar */}
        {orders.length > 0 && (
          <div className={`max-w-full overflow-x-hidden p-3 rounded-2xl border mb-4 space-y-2.5 ${
            darkMode ? 'bg-[#0E1611] border-[#223328]' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order ID, hotel/customer name, phone, item..."
                  className={`w-full pl-9 pr-9 py-2 min-h-[40px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#131E17] border-[#25382B] text-white placeholder-slate-500' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                />
                {orderSearch && (
                  <button
                    type="button"
                    onClick={() => setOrderSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:flex-none">
                  <Filter size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <select
                    value={orderPaymentFilter}
                    onChange={(e) => setOrderPaymentFilter(e.target.value as typeof orderPaymentFilter)}
                    className={`w-full sm:w-40 pl-8 pr-3 py-2 min-h-[40px] rounded-xl border text-xs font-bold focus:outline-none cursor-pointer ${
                      darkMode ? 'bg-[#131E17] border-[#25382B] text-slate-200' : 'bg-white border-slate-200 text-slate-800'
                    }`}
                  >
                    <option value="all">All Payments</option>
                    <option value="Unpaid">Unpaid Only</option>
                    <option value="Paid">Paid Only</option>
                    <option value="Pending Collection">Pending</option>
                  </select>
                </div>

                {hasActiveOrderFilters && (
                  <button
                    type="button"
                    onClick={clearOrderFilters}
                    className="px-3 min-h-[40px] rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-500 dark:text-amber-400 font-bold text-xs cursor-pointer shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Date Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
              {[
                { id: 'all', label: 'All Dates' },
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'custom', label: 'Custom Range' }
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setOrderDatePreset(preset.id as typeof orderDatePreset)}
                  className={`px-3 min-h-[34px] rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                    orderDatePreset === preset.id
                      ? 'bg-[#22C55E] text-[#051209] border-[#22C55E]'
                      : darkMode ? 'bg-[#16221A] text-slate-300 border-[#25382B]' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Custom Date Pickers */}
            {orderDatePreset === 'custom' && (
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">From Date</label>
                  <input
                    type="date"
                    value={orderDateFrom}
                    onChange={(e) => setOrderDateFrom(e.target.value)}
                    className={`w-full px-3 py-1.5 min-h-[38px] rounded-xl border text-xs font-semibold ${
                      darkMode ? 'bg-[#131E17] border-[#25382B] text-white' : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">To Date</label>
                  <input
                    type="date"
                    value={orderDateTo}
                    onChange={(e) => setOrderDateTo(e.target.value)}
                    className={`w-full px-3 py-1.5 min-h-[38px] rounded-xl border text-xs font-semibold ${
                      darkMode ? 'bg-[#131E17] border-[#25382B] text-white' : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Filtered Totals Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10 text-[11px] tabular-nums">
              <div className="flex items-center gap-3 flex-wrap">
                <span>
                  Showing: <strong className="text-slate-900 dark:text-white">{filteredOrders.length}</strong> / {orders.length} orders
                </span>
                <span>
                  Total: <strong className="text-[#16834A] dark:text-[#22C55E]">{formatPKR(filteredSalesTotal)}</strong>
                </span>
                {filteredUnpaidTotal > 0 && (
                  <span>
                    Unpaid: <strong className="text-amber-500">{formatPKR(filteredUnpaidTotal)}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {filteredOrders.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-slate-400 text-xs">
            <div>
              {orders.length === 0 ? 'No orders found yet.' : 'No orders matched your current search or date filters.'}
            </div>
            {hasActiveOrderFilters && (
              <button
                type="button"
                onClick={clearOrderFilters}
                className="px-4 min-h-[38px] rounded-xl bg-[#22C55E]/15 text-[#22C55E] font-bold text-xs cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Stacked Order Cards (Zero Horizontal Scroll below 1024px) */}
            <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredOrders.map((order) => {
                const isPaid = order.paymentStatus === 'Paid';
                return (
                  <div
                    key={order.id}
                    className={`max-w-full overflow-x-hidden min-w-0 p-3.5 rounded-2xl border space-y-2.5 ${
                      darkMode ? 'bg-[#0F1913] border-[#1F3325]' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-xs text-[#16834A] dark:text-[#22C55E]">
                            {order.id}
                          </span>
                          <span className="text-[10px] text-slate-400 tabular-nums">
                            {new Date(order.orderDate || order.createdAt).toLocaleDateString('en-PK', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                        <div className="font-bold text-sm truncate mt-0.5">
                          {order.customerName || 'Customer'}
                        </div>
                        {order.customerPhone && (
                          <div className="text-[11px] text-slate-400 font-mono">
                            {order.customerPhone}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-black tabular-nums text-slate-900 dark:text-white">
                          Rs. {order.grandTotal.toLocaleString()}
                        </div>
                        <button
                          onClick={() => updatePaymentStatus(order.id, isPaid ? 'Unpaid' : 'Paid')}
                          className={`mt-1 px-2.5 min-h-[32px] rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                            isPaid
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          }`}
                        >
                          {isPaid ? 'Paid' : 'Unpaid'}
                        </button>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-400 line-clamp-2">
                      {order.items.map(i => `${i.productName} (${i.quantity})`).join(', ')}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60 dark:border-white/10">
                      {canUpdateDelivery ? (
                        <select
                          value={order.orderStatus}
                          onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                          className={`flex-1 min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold focus:outline-none cursor-pointer ${
                            darkMode ? 'bg-[#152319] border-white/15 text-slate-200' : 'bg-white border-slate-300 text-slate-800'
                          }`}
                        >
                          <option value="New Order">New Order</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Preparing">Preparing</option>
                          <option value="Out for Delivery">Out for Delivery</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">
                          Status: {order.orderStatus}
                        </span>
                      )}

                      <button
                        onClick={() => setSelectedOrderForInvoice(order)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-[#16834A] hover:bg-[#136e3e] text-white font-bold text-xs shadow-xs cursor-pointer transition-all shrink-0"
                      >
                        <Eye size={14} />
                        <span>View Bill</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Crisp Table (1024px+ so tablets get clean 2-col cards) */}
            <div className="hidden lg:block w-full overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 text-slate-400 uppercase text-[10px]">
                    <th className="py-2.5 pr-2">Order ID</th>
                    <th className="py-2.5 px-2">Customer</th>
                    <th className="py-2.5 px-2">Date</th>
                    <th className="py-2.5 px-2">Items</th>
                    {canUpdateDelivery && <th className="py-2.5 px-2">Delivery</th>}
                    <th className="py-2.5 px-2 text-right">Amount</th>
                    <th className="py-2.5 px-2 text-center">Payment</th>
                    <th className="py-2.5 pl-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredOrders.map((order) => {
                    const isPaid = order.paymentStatus === 'Paid';
                    return (
                      <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                        <td className="py-3 pr-2 font-mono font-bold text-[#16834A] dark:text-[#22C55E] whitespace-nowrap">
                          {order.id}
                        </td>
                        <td className="py-3 px-2 font-semibold">
                          <div className="truncate max-w-[120px]">{order.customerName || 'Customer'}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{order.customerPhone}</div>
                        </td>
                        <td className="py-3 px-2 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {new Date(order.orderDate || order.createdAt).toLocaleDateString('en-PK', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </td>
                        <td className="py-3 px-2 text-slate-500 dark:text-slate-400 max-w-[180px] truncate">
                          {order.items.map(i => `${i.productName} (${i.quantity})`).join(', ')}
                        </td>
                        {canUpdateDelivery && (
                          <td className="py-3 px-2 whitespace-nowrap">
                            <select
                              value={order.orderStatus}
                              onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                              className="px-2 py-1.5 rounded-lg border border-white/15 bg-[#152319] text-slate-200 text-[11px] font-semibold focus:outline-none cursor-pointer"
                            >
                              <option value="New Order">New Order</option>
                              <option value="Confirmed">Confirmed</option>
                              <option value="Preparing">Preparing</option>
                              <option value="Out for Delivery">Out for Delivery</option>
                              <option value="Delivered">Delivered</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </td>
                        )}
                        <td className="py-3 px-2 text-right font-black tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                          Rs. {order.grandTotal.toLocaleString()}
                        </td>
                        <td className="py-3 px-2 text-center whitespace-nowrap">
                          <button
                            onClick={() => updatePaymentStatus(order.id, isPaid ? 'Unpaid' : 'Paid')}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[10px] transition-all cursor-pointer ${
                              isPaid
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                            }`}
                            title="Click to toggle Paid / Unpaid"
                          >
                            {isPaid ? 'Paid' : 'Unpaid'}
                          </button>
                        </td>
                        <td className="py-3 pl-2 text-right whitespace-nowrap">
                          <button
                            onClick={() => setSelectedOrderForInvoice(order)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16834A] hover:bg-[#136e3e] text-white font-bold text-[11px] shadow-xs cursor-pointer transition-all"
                          >
                            <Eye size={12} />
                            <span>View Bill</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      )}
        </>
      )}

      {/* ========================================================================
          ADMIN MODAL 1: DEVICE APPROVALS, DEVICE NAMES, BLOCK & REMOVE OLD DEVICES
      ======================================================================== */}
      {isOwner && isDeviceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs">
          <div className={`
            w-full max-w-2xl min-w-0 overflow-x-hidden max-h-[92vh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden flex flex-col transition-all
            ${darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900'}
          `}>
            {/* Pull Handle (Mobile) */}
            <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mt-2.5 sm:hidden shrink-0" />

            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-[#223328] bg-[#17231B] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-[#22C55E] flex items-center justify-center shrink-0">
                  <ShieldCheck size={22} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                    Staff Device Approvals &amp; Controls
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    Approve new device requests, inspect device names, block unauthorized access, or remove old devices.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsDeviceModalOpen(false)}
                className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer shrink-0"
                aria-label="Close device modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden space-y-6 flex-1 min-w-0">
              {/* Pending Approval Requests */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock size={16} className="text-amber-400 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm">
                      New Device Approval Requests ({pendingDevices.length})
                    </span>
                  </div>
                  <span className="text-[11px] text-amber-400 font-bold">
                    {pendingDevices.length > 0 ? 'Action Required' : 'No Pending Requests'}
                  </span>
                </div>

                {pendingDevices.length === 0 ? (
                  <div className="p-4 rounded-2xl border border-[#1D2B20] bg-[#0E1611] text-xs text-slate-400 text-center">
                    No new staff device requests waiting for approval right now.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pendingDevices.map(dev => {
                      const draftName = deviceDraftNames[dev.id] ?? dev.deviceName ?? '';
                      return (
                        <div
                          key={dev.id}
                          className="p-3.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-black uppercase">
                                  Pending Request
                                </span>
                                <span className="font-bold text-xs sm:text-sm truncate text-white">
                                  {dev.deviceName || 'Unnamed Device'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-300">
                                Staff: <strong className="text-white">{dev.requestedByName || 'Staff'}</strong> ({dev.requestedByPhone || 'No phone'})
                              </div>
                              <div className="text-[10px] text-slate-400 break-words">
                                Platform: {dev.browserInfo || 'Web Browser'} · ID: <span className="font-mono break-all">{dev.id}</span>
                              </div>
                              {dev.requestedAt && (
                                <div className="text-[10px] text-slate-400">
                                  Requested: {new Date(dev.requestedAt).toLocaleString('en-PK')}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={draftName}
                              onChange={(e) => setDeviceDraftNames(prev => ({ ...prev, [dev.id]: e.target.value }))}
                              placeholder="Set device name before approving..."
                              className="flex-1 px-3 py-2 min-h-[42px] rounded-xl border border-white/15 bg-[#101813] text-white text-base sm:text-xs focus:outline-none focus:border-emerald-400"
                            />
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                onClick={() => approveStaffDevice(dev.id, draftName)}
                                className="flex-1 sm:flex-none px-3.5 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 size={14} />
                                <span>Approve</span>
                              </button>
                              <button
                                onClick={() => blockStaffDevice(dev.id)}
                                className="flex-1 sm:flex-none px-3.5 min-h-[40px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Ban size={14} />
                                <span>Block</span>
                              </button>
                              <button
                                onClick={() => removeStaffDevice(dev.id)}
                                className="w-[40px] h-[40px] rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer flex items-center justify-center shrink-0"
                                title="Remove request"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Approved & Blocked Devices */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Laptop size={16} className="text-blue-400 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm">
                      Approved &amp; Blocked Devices ({approvedDevices.length + blockedDevices.length})
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">
                    Approved: <strong className="text-emerald-400">{approvedDevices.length}</strong> · Blocked: <strong className="text-red-400">{blockedDevices.length}</strong>
                  </div>
                </div>

                {approvedDevices.length + blockedDevices.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-[#1D2B20] bg-[#0E1611] text-center space-y-1">
                    <Smartphone size={28} className="mx-auto text-slate-500" />
                    <div className="text-xs font-bold text-slate-300">No Approved Devices Yet</div>
                    <p className="text-[11px] text-slate-500">
                      When staff try signing in from a mobile or PC, the device request will appear above for your approval.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {[...approvedDevices, ...blockedDevices].map(dev => {
                      const isActive = dev.status === 'active';
                      const isEditingName = editingDeviceId === dev.id;
                      const draftName = deviceDraftNames[dev.id] ?? dev.deviceName ?? '';

                      return (
                        <div
                          key={dev.id}
                          className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isActive
                              ? 'bg-[#131F17] border-[#223828]'
                              : 'bg-[#1A1414] border-red-500/25 opacity-85'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isActive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
                            }`}>
                              {isActive ? <CheckCircle2 size={18} /> : <Ban size={18} />}
                            </div>

                            <div className="min-w-0 flex-1">
                              {isEditingName ? (
                                <div className="flex items-center gap-1.5 mb-1 min-w-0">
                                  <input
                                    type="text"
                                    value={draftName}
                                    onChange={(e) => setDeviceDraftNames(prev => ({ ...prev, [dev.id]: e.target.value }))}
                                    className="px-2.5 py-1.5 min-h-[38px] rounded-lg border border-emerald-500/40 bg-[#0E1611] text-white text-base sm:text-xs flex-1 min-w-0 max-w-[200px] focus:outline-none"
                                  />
                                  <button
                                    onClick={async () => {
                                      await renameStaffDevice(dev.id, draftName);
                                      setEditingDeviceId(null);
                                    }}
                                    className="w-[38px] h-[38px] rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 cursor-pointer flex items-center justify-center shrink-0"
                                    title="Save Name"
                                  >
                                    <Check size={14} />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="font-bold text-xs sm:text-sm truncate text-white">
                                    {dev.deviceName || 'Unnamed Device'}
                                  </h4>
                                  <button
                                    onClick={() => {
                                      setDeviceDraftNames(prev => ({ ...prev, [dev.id]: dev.deviceName || '' }));
                                      setEditingDeviceId(dev.id);
                                    }}
                                    className="text-slate-400 hover:text-emerald-400 cursor-pointer"
                                    title="Rename Device"
                                  >
                                    <Pencil size={11} />
                                  </button>
                                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-black uppercase ${
                                    isActive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                                  }`}>
                                    {isActive ? 'Approved' : 'Blocked'}
                                  </span>
                                </div>
                              )}

                              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                Platform: {dev.browserInfo || 'Browser'}
                                {dev.requestedByName ? ` · Staff: ${dev.requestedByName}` : ''}
                              </div>

                              <div className="text-[10px] text-slate-500 mt-0.5 break-words">
                                ID: <span className="font-mono break-all">{dev.id}</span> · Last Used: {dev.lastUsedAt ? new Date(dev.lastUsedAt).toLocaleDateString('en-PK') : 'N/A'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-stretch sm:self-center">
                            {isActive ? (
                              <button
                                onClick={() => blockStaffDevice(dev.id)}
                                className="flex-1 sm:flex-none px-3.5 min-h-[40px] rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1"
                              >
                                <Ban size={13} />
                                <span>Block</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => approveStaffDevice(dev.id)}
                                className="flex-1 sm:flex-none px-3.5 min-h-[40px] rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1"
                              >
                                <CheckCircle2 size={13} />
                                <span>Approve</span>
                              </button>
                            )}

                            <button
                              onClick={() => removeStaffDevice(dev.id)}
                              className="flex-1 sm:flex-none px-3 min-h-[40px] rounded-xl border border-white/10 bg-white/5 hover:bg-red-500/20 text-slate-300 hover:text-red-400 font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1"
                              title="Permanently remove old device"
                            >
                              <Trash2 size={13} />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 pb-safe border-t border-[#1F3325] bg-[#142017] flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-slate-400">
                Dogar Sabzi · Admin Device Approval Guard
              </span>
              <button
                onClick={() => setIsDeviceModalOpen(false)}
                className="px-4 min-h-[40px] rounded-xl bg-white/10 hover:bg-white/15 font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          ADMIN MODAL 2: CREATE & EDIT STAFF ACCOUNTS + GRANULAR BACKEND ACCESS
      ======================================================================== */}
      {isOwner && isStaffModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs">
          <div className={`
            w-full max-w-2xl min-w-0 overflow-x-hidden max-h-[92vh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden flex flex-col transition-all
            ${darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900'}
          `}>
            {/* Pull Handle (Mobile) */}
            <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mt-2.5 sm:hidden shrink-0" />

            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-[#223328] bg-[#17231B] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-[#22C55E] flex items-center justify-center shrink-0">
                  <UserPlus size={22} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                    Create &amp; Manage Staff Accounts
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    Create staff accounts or click Edit Permissions anytime to allow pricing, sales charts, profit reports, or delivery access.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsStaffModalOpen(false)}
                className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer shrink-0"
                aria-label="Close staff modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden space-y-6 flex-1 min-w-0">
              {/* Create Staff Form */}
              <form onSubmit={handleCreateStaffSubmit} className="max-w-full overflow-x-hidden p-4 rounded-2xl border border-[#1D2C22] bg-[#0F1812] space-y-3.5 text-xs">
                <div className="font-bold text-sm text-white flex items-center gap-2">
                  <UserPlus size={16} className="text-[#22C55E]" />
                  <span>Add New Staff Member</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1 text-[11px] text-slate-300">Staff Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Aleem Bhai"
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      className="w-full px-3 py-2 min-h-[42px] rounded-xl border border-[#223828] bg-[#152319] text-white text-base sm:text-xs focus:outline-none focus:border-[#22C55E]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1 text-[11px] text-slate-300">Mobile Number (Login ID) *</label>
                    <input
                      type="tel"
                      inputMode="tel"
                      required
                      placeholder="e.g. 0300-1234567"
                      value={staffPhone}
                      onChange={(e) => setStaffPhone(e.target.value)}
                      className="w-full px-3 py-2 min-h-[42px] rounded-xl border border-[#223828] bg-[#152319] text-white text-base sm:text-xs focus:outline-none focus:border-[#22C55E]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1 text-[11px] text-slate-300">Password *</label>
                    <input
                      type="text"
                      required
                      placeholder="Min 4 characters"
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      className="w-full px-3 py-2 min-h-[42px] rounded-xl border border-[#223828] bg-[#152319] text-white font-mono text-base sm:text-xs focus:outline-none focus:border-[#22C55E]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1 text-[11px] text-slate-300">Assigned Work Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Orders & Counter Billing"
                      value={staffWorkLabel}
                      onChange={(e) => setStaffWorkLabel(e.target.value)}
                      className="w-full px-3 py-2 min-h-[42px] rounded-xl border border-[#223828] bg-[#152319] text-white text-base sm:text-xs focus:outline-none focus:border-[#22C55E]"
                    />
                  </div>
                </div>

                {/* Module Permissions */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="block font-bold text-[11px] text-slate-300">
                      Allowed Modules &amp; Backend Access
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setStaffModules(['sales_summary']);
                        setStaffWorkLabel('Sales Totals Only (1D / W / M / Y)');
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-all cursor-pointer ${
                        staffModules.length === 1 && staffModules[0] === 'sales_summary'
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                          : 'border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300'
                      }`}
                    >
                      Preset: Only 1D / Weekly / Monthly / Yearly Sales
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {MODULE_OPTIONS.map(mod => (
                      <label
                        key={mod.id}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                          staffModules.includes(mod.id)
                            ? 'border-[#22C55E]/50 bg-[#22C55E]/10'
                            : 'border-[#223828] bg-[#152319]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={staffModules.includes(mod.id)}
                          onChange={() => handleToggleStaffModule(mod.id)}
                          className="accent-[#22C55E] mt-0.5 w-4 h-4"
                        />
                        <div className="leading-tight">
                          <div className="font-bold text-white text-xs">{mod.label}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{mod.desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isCreatingStaff}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {isCreatingStaff ? 'Creating Staff Account...' : 'Create Staff Account'}
                </button>
              </form>

              {/* Existing Staff Accounts with Inline Edit Permissions */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-xs sm:text-sm text-slate-300">
                    Created Staff Accounts ({registeredStaffAccounts.length})
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Click &quot;Edit Permissions&quot; to allow pricing, charts, or extra access
                  </span>
                </div>

                {registeredStaffAccounts.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-[#1D2B20] bg-[#0E1611] text-center text-xs text-slate-400">
                    No staff accounts created yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {registeredStaffAccounts.map(staff => {
                      const active = staff.isActive !== false;
                      const isEditingThisStaff = editingStaffId === staff.id;
                      const currentMods = staff.allowedModules && staff.allowedModules.length > 0
                        ? staff.allowedModules
                        : ['orders_billing'];

                      return (
                        <div
                          key={staff.id}
                          className={`p-3.5 rounded-2xl border space-y-3 transition-all ${
                            isEditingThisStaff
                              ? 'bg-[#14231A] border-[#22C55E]/50'
                              : active
                                ? 'bg-[#131F17] border-[#223828]'
                                : 'bg-[#1A1414] border-red-500/20 opacity-75'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-xs sm:text-sm text-white">{staff.name}</span>
                                <span className={`text-[9px] px-1.5 py-0.5 rounded font-black uppercase ${
                                  active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                                }`}>
                                  {active ? 'Active' : 'Disabled'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono break-all">
                                Mobile: {staff.phone} · Password: {staff.password}
                              </div>
                              <div className="text-[11px] text-amber-400 font-semibold">
                                Assigned Work: {staff.assignedWork || 'Orders & Counter Billing'}
                              </div>
                              {/* Active Permission Badges */}
                              <div className="flex flex-wrap gap-1 pt-1">
                                {currentMods.map(modId => {
                                  const meta = MODULE_OPTIONS.find(m => m.id === modId);
                                  return (
                                    <span
                                      key={modId}
                                      className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-semibold"
                                    >
                                      {meta?.label || modId}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0 self-stretch sm:self-start">
                              <button
                                type="button"
                                onClick={() => isEditingThisStaff ? setEditingStaffId(null) : startEditingStaff(staff)}
                                className={`flex-1 sm:flex-none px-3 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer flex items-center justify-center gap-1 transition-all ${
                                  isEditingThisStaff
                                    ? 'border-white/20 bg-white/10 text-white'
                                    : 'border-[#25382B] bg-[#17231B] text-slate-200 hover:border-[#22C55E]/50 hover:text-white'
                                }`}
                              >
                                <SlidersHorizontal size={13} />
                                <span>{isEditingThisStaff ? 'Cancel Edit' : 'Edit Permissions'}</span>
                              </button>

                              <button
                                onClick={() => toggleStaffAccountStatus(staff.id)}
                                className={`px-3 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer ${
                                  active
                                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
                                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                                }`}
                              >
                                {active ? 'Disable' : 'Activate'}
                              </button>

                              <button
                                onClick={() => deleteStaffAccount(staff.id)}
                                className="w-[40px] h-[40px] rounded-xl border border-red-500/25 bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer flex items-center justify-center"
                                title="Delete Staff Account"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>

                          {/* Expandable Edit Permissions Form for Selected Staff */}
                          {isEditingThisStaff && (
                            <form
                              onSubmit={(e) => handleSaveStaffEdit(e, staff.id)}
                              className="pt-3 mt-2 border-t border-white/10 space-y-3 text-xs"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block font-bold mb-1 text-[11px] text-slate-300">Name</label>
                                  <input
                                    type="text"
                                    required
                                    value={editStaffName}
                                    onChange={(e) => setEditStaffName(e.target.value)}
                                    className="w-full px-3 py-2 min-h-[42px] rounded-xl border border-[#223828] bg-[#0E1611] text-white text-base sm:text-xs focus:outline-none focus:border-[#22C55E]"
                                  />
                                </div>
                                <div>
                                  <label className="block font-bold mb-1 text-[11px] text-slate-300">Mobile Number</label>
                                  <input
                                    type="tel"
                                    inputMode="tel"
                                    required
                                    value={editStaffPhone}
                                    onChange={(e) => setEditStaffPhone(e.target.value)}
                                    className="w-full px-3 py-2 min-h-[42px] rounded-xl border border-[#223828] bg-[#0E1611] text-white text-base sm:text-xs focus:outline-none focus:border-[#22C55E]"
                                  />
                                </div>
                                <div>
                                  <label className="block font-bold mb-1 text-[11px] text-slate-300">Password</label>
                                  <input
                                    type="text"
                                    required
                                    value={editStaffPassword}
                                    onChange={(e) => setEditStaffPassword(e.target.value)}
                                    className="w-full px-3 py-2 min-h-[42px] rounded-xl border border-[#223828] bg-[#0E1611] text-white font-mono text-base sm:text-xs focus:outline-none focus:border-[#22C55E]"
                                  />
                                </div>
                                <div>
                                  <label className="block font-bold mb-1 text-[11px] text-slate-300">Assigned Work Title</label>
                                  <input
                                    type="text"
                                    required
                                    value={editStaffWorkLabel}
                                    onChange={(e) => setEditStaffWorkLabel(e.target.value)}
                                    className="w-full px-3 py-2 min-h-[42px] rounded-xl border border-[#223828] bg-[#0E1611] text-white text-base sm:text-xs focus:outline-none focus:border-[#22C55E]"
                                  />
                                </div>
                              </div>

                              <div>
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                                  <label className="block font-bold text-[11px] text-emerald-400">
                                    Grant / Revoke Access Permissions:
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditStaffModules(['sales_summary']);
                                      setEditStaffWorkLabel('Sales Totals Only (1D / W / M / Y)');
                                    }}
                                    className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-all cursor-pointer ${
                                      editStaffModules.length === 1 && editStaffModules[0] === 'sales_summary'
                                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                                        : 'border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300'
                                    }`}
                                  >
                                    Preset: Only 1D / Weekly / Monthly / Yearly Sales
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {MODULE_OPTIONS.map(mod => {
                                    const checked = editStaffModules.includes(mod.id);
                                    return (
                                      <label
                                        key={mod.id}
                                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                                          checked
                                            ? 'border-[#22C55E]/60 bg-[#22C55E]/15'
                                            : 'border-white/10 bg-[#0E1611]'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => handleToggleEditStaffModule(mod.id)}
                                          className="accent-[#22C55E] mt-0.5 w-4 h-4"
                                        />
                                        <div className="leading-tight">
                                          <div className="font-bold text-white text-xs">{mod.label}</div>
                                          <div className="text-[10px] text-slate-400 mt-0.5">{mod.desc}</div>
                                        </div>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingStaffId(null)}
                                  className="px-3.5 min-h-[40px] rounded-xl border border-white/15 text-slate-300 text-xs font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={isSavingStaffEdit}
                                  className="px-4 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs cursor-pointer flex items-center gap-1.5"
                                >
                                  <Check size={14} />
                                  <span>{isSavingStaffEdit ? 'Saving...' : 'Save Permissions'}</span>
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 pb-safe border-t border-[#1F3325] bg-[#142017] flex items-center justify-between shrink-0">
              <span className="text-[11px] text-slate-400">
                Admin-Controlled Live Staff Permissions
              </span>
              <button
                onClick={() => setIsStaffModalOpen(false)}
                className="px-4 min-h-[40px] rounded-xl bg-white/10 hover:bg-white/15 font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          ADMIN MODAL 3: CONFIRM RESET ALL SALES & ORDERS DATA
      ======================================================================== */}
      {isOwner && isResetSalesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-sm min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-3xl border border-red-500/30 bg-[#121E16] text-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto sm:hidden" />
            <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-400 mx-auto flex items-center justify-center">
              <RotateCcw size={24} />
            </div>
            <div className="text-center space-y-1.5">
              <h3 className="text-base font-black text-white">Reset All Sales &amp; Orders?</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                This will permanently clear all {orders.length} orders, revenue totals, and product sold counters so only fresh original entries appear. Your products, prices, staff accounts, and approved devices will stay safe.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2 pb-safe">
              <button
                type="button"
                disabled={isResettingSales}
                onClick={() => setIsResetSalesModalOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-white/15 text-slate-300 hover:bg-white/5 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isResettingSales}
                onClick={async () => {
                  setIsResettingSales(true);
                  await resetSalesData();
                  setIsResettingSales(false);
                  setIsResetSalesModalOpen(false);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black cursor-pointer disabled:opacity-60"
              >
                {isResettingSales ? 'Clearing...' : 'Yes, Clear All Sales'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TODAY'S RATE LIST SHARE MODAL */}
      <DailyRateListModal
        isOpen={isRateListModalOpen}
        onClose={() => setIsRateListModalOpen(false)}
      />
    </div>
  );
};
