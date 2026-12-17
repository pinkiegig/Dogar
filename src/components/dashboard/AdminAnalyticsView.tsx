import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Receipt,
  Wallet,
  CreditCard,
  Download,
  ArrowLeft,
  Clock,
  Truck,
  Package,
  Users,
  BarChart3,
  PieChart as PieChartIcon,
  AlertCircle,
  CalendarDays,
  ShoppingBag
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  Line,
  BarChart,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell
} from 'recharts';
import { useStore } from '../../context/StoreContext';
import { ExpenseCategory, Order } from '../../types';

interface AdminAnalyticsViewProps {
  onBackToOverview: () => void;
  onOpenExpenses: () => void;
}

type DateRangePreset = '7d' | '30d' | '90d' | 'year' | 'all' | 'custom';
type TrendMode = 'composed' | 'bar';
type CategoryChartMode = 'revenue' | 'costProfit';
type VolumeChartMode = 'both' | 'orders' | 'aov';
type WeekdayMetric = 'revenue' | 'orders';
type HourlyMetric = 'orders' | 'revenue';
type ProductSortMode = 'profit' | 'revenue' | 'qty';
type CustomerSortMode = 'spent' | 'unpaid';

const CATEGORY_COLORS = ['#22C55E', '#F59E0B', '#38BDF8', '#A78BFA', '#FB7185', '#34D399'];
const CATEGORY_SWATCH_CLASSES = [
  'bg-[#22C55E]',
  'bg-[#F59E0B]',
  'bg-[#38BDF8]',
  'bg-[#A78BFA]',
  'bg-[#FB7185]',
  'bg-[#34D399]'
];

const EXPENSE_COLORS = ['#F43F5E', '#FB923C', '#F59E0B', '#A78BFA', '#38BDF8', '#22C55E', '#EC4899'];
const EXPENSE_SWATCH_CLASSES = [
  'bg-[#F43F5E]',
  'bg-[#FB923C]',
  'bg-[#F59E0B]',
  'bg-[#A78BFA]',
  'bg-[#38BDF8]',
  'bg-[#22C55E]',
  'bg-[#EC4899]'
];

const STATUS_COLOR_MAP: Record<string, { hex: string; swatchClass: string }> = {
  Delivered: { hex: '#22C55E', swatchClass: 'bg-[#22C55E]' },
  Confirmed: { hex: '#38BDF8', swatchClass: 'bg-[#38BDF8]' },
  'Out for Delivery': { hex: '#A78BFA', swatchClass: 'bg-[#A78BFA]' },
  Pending: { hex: '#F59E0B', swatchClass: 'bg-[#F59E0B]' },
  Cancelled: { hex: '#F43F5E', swatchClass: 'bg-[#F43F5E]' }
};

export const AdminAnalyticsView: React.FC<AdminAnalyticsViewProps> = ({
  onBackToOverview,
  onOpenExpenses
}) => {
  const { orders, products, expenses, currentUser, darkMode, showToast } = useStore();

  const [rangePreset, setRangePreset] = useState<DateRangePreset>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [trendMode, setTrendMode] = useState<TrendMode>('composed');
  const [categoryChartMode, setCategoryChartMode] = useState<CategoryChartMode>('revenue');
  const [volumeChartMode, setVolumeChartMode] = useState<VolumeChartMode>('both');
  const [weekdayMetric, setWeekdayMetric] = useState<WeekdayMetric>('revenue');
  const [hourlyMetric, setHourlyMetric] = useState<HourlyMetric>('orders');
  const [productSort, setProductSort] = useState<ProductSortMode>('profit');
  const [customerSort, setCustomerSort] = useState<CustomerSortMode>('spent');

  // Strict Admin-Only flag (Staff and Customer cannot access full Analytics)
  const isStrictAdmin = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';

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

  const shiftDaysKey = (daysDelta: number): string => {
    const d = new Date();
    d.setDate(d.getDate() + daysDelta);
    return toLocalDateKey(d);
  };

  const formatPKR = (num: number) => `Rs. ${Math.round(num).toLocaleString('en-PK')}`;
  const formatSignedPKR = (num: number) => {
    const rounded = Math.round(num);
    return rounded < 0
      ? `-Rs. ${Math.abs(rounded).toLocaleString('en-PK')}`
      : `Rs. ${rounded.toLocaleString('en-PK')}`;
  };

  const formatYAxisTick = (val: number) => {
    const abs = Math.abs(val);
    const prefix = val < 0 ? '-' : '';
    if (abs >= 1000000) return `${prefix}${(abs / 1000000).toFixed(1)}M`;
    if (abs >= 100000) return `${prefix}${Math.round(abs / 1000)}k`;
    if (abs >= 1000) return `${prefix}${(abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}k`;
    return `${val}`;
  };

  const calculateOrderCostAndRevenue = (order: Order) => {
    const revenue = Number(order.vegetableTotal || order.grandTotal || 0);
    let cost = 0;

    if (order.items && order.items.length > 0) {
      order.items.forEach(item => {
        const qty = Number(item.quantity) || 1;
        if (item.purchasePrice && item.purchasePrice > 0) {
          cost += Number(item.purchasePrice) * qty;
        } else {
          const prod = products.find(p => p.id === item.productId);
          if (prod && prod.purchasePrice > 0) {
            cost += Number(prod.purchasePrice) * qty;
          } else {
            const itemRev = Number(item.total) || Number(item.unitPrice) * qty;
            cost += itemRev * 0.7;
          }
        }
      });
    } else {
      cost = revenue * 0.7;
    }

    const grossProfit = Math.max(0, revenue - cost);
    return { revenue, cost, grossProfit };
  };

  const analytics = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDateKey(now);
    const yearStartKey = `${now.getFullYear()}-01-01`;

    let startKey = '';
    let endKey = todayKey;
    let prevStartKey = '';
    let prevEndKey = '';
    let periodDays = 30;
    let periodLabel = 'Last 30 Days';

    if (rangePreset === '7d') {
      startKey = shiftDaysKey(-6);
      prevStartKey = shiftDaysKey(-13);
      prevEndKey = shiftDaysKey(-7);
      periodDays = 7;
      periodLabel = 'Last 7 Days';
    } else if (rangePreset === '30d') {
      startKey = shiftDaysKey(-29);
      prevStartKey = shiftDaysKey(-59);
      prevEndKey = shiftDaysKey(-30);
      periodDays = 30;
      periodLabel = 'Last 30 Days';
    } else if (rangePreset === '90d') {
      startKey = shiftDaysKey(-89);
      prevStartKey = shiftDaysKey(-179);
      prevEndKey = shiftDaysKey(-90);
      periodDays = 90;
      periodLabel = 'Last 90 Days';
    } else if (rangePreset === 'year') {
      startKey = yearStartKey;
      periodDays = Math.max(
        1,
        Math.ceil((now.getTime() - new Date(yearStartKey).getTime()) / 86400000) + 1
      );
      periodLabel = `Year ${now.getFullYear()}`;
    } else if (rangePreset === 'custom') {
      startKey = customFrom || '';
      endKey = customTo || todayKey;
      if (startKey && endKey) {
        const diff =
          Math.ceil((new Date(endKey).getTime() - new Date(startKey).getTime()) / 86400000) + 1;
        periodDays = Math.max(1, diff);
      } else {
        periodDays = 30;
      }
      periodLabel = `${startKey || 'Start'} to ${endKey || 'Today'}`;
    } else {
      periodLabel = 'All Time';
    }

    const inRange = (dateStr: string, from: string, to: string) => {
      const k = toLocalDateKey(dateStr);
      if (!k) return false;
      if (from && k < from) return false;
      if (to && k > to) return false;
      return true;
    };

    const activeOrders = orders.filter(o =>
      rangePreset === 'all' ? true : inRange(o.orderDate || o.createdAt, startKey, endKey)
    );
    const activeExpenses = expenses.filter(e =>
      rangePreset === 'all' ? true : inRange(e.date, startKey, endKey)
    );

    const validOrders = activeOrders.filter(o => o.orderStatus !== 'Cancelled');
    const cancelledOrdersCount = activeOrders.length - validOrders.length;

    let totalRevenue = 0;
    let totalCost = 0;
    let totalGrossProfit = 0;
    let totalDeliveryFees = 0;
    let paidRevenue = 0;
    let unpaidBalance = 0;
    let unpaidCount = 0;
    let paidCount = 0;

    validOrders.forEach(o => {
      const { revenue, cost, grossProfit } = calculateOrderCostAndRevenue(o);
      totalRevenue += revenue;
      totalCost += cost;
      totalGrossProfit += grossProfit;
      totalDeliveryFees += Number(o.deliveryCharges) || 0;

      const grand = Number(o.grandTotal || revenue);
      if (o.paymentStatus === 'Paid') {
        paidRevenue += grand;
        paidCount += 1;
      } else {
        unpaidBalance += grand;
        unpaidCount += 1;
      }
    });

    const totalExpenses = activeExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const netProfit = Math.round(totalGrossProfit - totalExpenses);
    const netMarginPct = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0;
    const grossMarginPct =
      totalRevenue > 0 ? Math.round((totalGrossProfit / totalRevenue) * 1000) / 10 : 0;
    const expenseRatioPct =
      totalRevenue > 0 ? Math.round((totalExpenses / totalRevenue) * 1000) / 10 : 0;
    const avgOrderValue = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;
    const totalCashBilled = paidRevenue + unpaidBalance;
    const collectionRatePct =
      totalCashBilled > 0 ? Math.round((paidRevenue / totalCashBilled) * 1000) / 10 : 100;

    // Period-over-period growth comparison
    let revenueGrowthPct: number | null = null;
    let profitGrowthPct: number | null = null;
    let ordersGrowthPct: number | null = null;

    if (prevStartKey && prevEndKey) {
      const prevOrders = orders.filter(
        o =>
          o.orderStatus !== 'Cancelled' &&
          inRange(o.orderDate || o.createdAt, prevStartKey, prevEndKey)
      );
      const prevExp = expenses
        .filter(e => inRange(e.date, prevStartKey, prevEndKey))
        .reduce((s, e) => s + (Number(e.amount) || 0), 0);
      let prevRev = 0;
      let prevGross = 0;
      prevOrders.forEach(o => {
        const calc = calculateOrderCostAndRevenue(o);
        prevRev += calc.revenue;
        prevGross += calc.grossProfit;
      });
      const prevNet = prevGross - prevExp;

      if (prevRev > 0) {
        revenueGrowthPct = Math.round(((totalRevenue - prevRev) / prevRev) * 1000) / 10;
      }
      if (prevNet !== 0) {
        profitGrowthPct = Math.round(((netProfit - prevNet) / Math.abs(prevNet)) * 1000) / 10;
      }
      if (prevOrders.length > 0) {
        ordersGrowthPct =
          Math.round(((validOrders.length - prevOrders.length) / prevOrders.length) * 1000) / 10;
      }
    }

    // Build Trend Series
    const useMonthlyBuckets =
      rangePreset === 'year' ||
      rangePreset === 'all' ||
      (rangePreset === 'custom' && periodDays > 45);

    const trendMap = new Map<
      string,
      {
        key: string;
        label: string;
        fullLabel: string;
        revenue: number;
        cost: number;
        expenses: number;
        grossProfit: number;
        netProfit: number;
        orders: number;
        avgOrderValue: number;
      }
    >();

    if (!useMonthlyBuckets && (rangePreset === '7d' || rangePreset === '30d')) {
      const totalDays = rangePreset === '7d' ? 7 : 30;
      for (let i = totalDays - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const k = toLocalDateKey(d);
        trendMap.set(k, {
          key: k,
          label:
            totalDays <= 7
              ? d.toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric' })
              : d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }),
          fullLabel: d.toLocaleDateString('en-PK', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          }),
          revenue: 0,
          cost: 0,
          expenses: 0,
          grossProfit: 0,
          netProfit: 0,
          orders: 0,
          avgOrderValue: 0
        });
      }
    }

    const ensureBucket = (rawDate: string) => {
      const d = new Date(rawDate);
      if (Number.isNaN(d.getTime())) return null;
      if (useMonthlyBuckets) {
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (!trendMap.has(k)) {
          trendMap.set(k, {
            key: k,
            label: d.toLocaleDateString('en-PK', { month: 'short', year: '2-digit' }),
            fullLabel: d.toLocaleDateString('en-PK', { month: 'long', year: 'numeric' }),
            revenue: 0,
            cost: 0,
            expenses: 0,
            grossProfit: 0,
            netProfit: 0,
            orders: 0,
            avgOrderValue: 0
          });
        }
        return trendMap.get(k)!;
      } else {
        const k = toLocalDateKey(d);
        if (!trendMap.has(k)) {
          trendMap.set(k, {
            key: k,
            label: d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }),
            fullLabel: d.toLocaleDateString('en-PK', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric'
            }),
            revenue: 0,
            cost: 0,
            expenses: 0,
            grossProfit: 0,
            netProfit: 0,
            orders: 0,
            avgOrderValue: 0
          });
        }
        return trendMap.get(k)!;
      }
    };

    validOrders.forEach(o => {
      const bucket = ensureBucket(o.orderDate || o.createdAt);
      if (!bucket) return;
      const calc = calculateOrderCostAndRevenue(o);
      bucket.revenue += calc.revenue;
      bucket.cost += calc.cost;
      bucket.grossProfit += calc.grossProfit;
      bucket.orders += 1;
    });

    activeExpenses.forEach(e => {
      const bucket = ensureBucket(e.date);
      if (!bucket) return;
      bucket.expenses += Number(e.amount) || 0;
    });

    const trendSeries = Array.from(trendMap.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(b => ({
        ...b,
        revenue: Math.round(b.revenue),
        cost: Math.round(b.cost),
        expenses: Math.round(b.expenses),
        grossProfit: Math.round(b.grossProfit),
        netProfit: Math.round(b.grossProfit - b.expenses),
        avgOrderValue: b.orders > 0 ? Math.round(b.revenue / b.orders) : 0
      }));

    // Day-of-Week Performance Series (Mon -> Sun)
    const weekdayBuckets = [
      { idx: 1, day: 'Mon', fullDay: 'Monday', revenue: 0, profit: 0, orders: 0 },
      { idx: 2, day: 'Tue', fullDay: 'Tuesday', revenue: 0, profit: 0, orders: 0 },
      { idx: 3, day: 'Wed', fullDay: 'Wednesday', revenue: 0, profit: 0, orders: 0 },
      { idx: 4, day: 'Thu', fullDay: 'Thursday', revenue: 0, profit: 0, orders: 0 },
      { idx: 5, day: 'Fri', fullDay: 'Friday', revenue: 0, profit: 0, orders: 0 },
      { idx: 6, day: 'Sat', fullDay: 'Saturday', revenue: 0, profit: 0, orders: 0 },
      { idx: 0, day: 'Sun', fullDay: 'Sunday', revenue: 0, profit: 0, orders: 0 }
    ];

    validOrders.forEach(o => {
      const dt = new Date(o.orderDate || o.createdAt);
      if (Number.isNaN(dt.getTime())) return;
      const jsDay = dt.getDay(); // 0=Sun..6=Sat
      const target = weekdayBuckets.find(w => w.idx === jsDay);
      if (!target) return;
      const calc = calculateOrderCostAndRevenue(o);
      target.revenue += calc.revenue;
      target.profit += calc.grossProfit;
      target.orders += 1;
    });

    const weekdaySeries = weekdayBuckets.map(w => ({
      ...w,
      revenue: Math.round(w.revenue),
      profit: Math.round(w.profit)
    }));
    const busiestWeekday = [...weekdaySeries].sort((a, b) => b.revenue - a.revenue)[0];

    // Category Breakdown (Sales & Profit)
    const categoryMap = new Map<
      string,
      { category: string; revenue: number; cost: number; profit: number; qty: number; itemsCount: number }
    >();

    // Product Performance Map
    const productPerfMap = new Map<
      string,
      {
        id: string;
        name: string;
        category: string;
        unit: string;
        qty: number;
        revenue: number;
        cost: number;
        profit: number;
        orderAppearances: number;
      }
    >();

    validOrders.forEach(o => {
      (o.items || []).forEach(item => {
        const prod = products.find(p => p.id === item.productId);
        const category = prod?.category || 'Vegetables';
        const qty = Number(item.quantity) || 1;
        const itemRev = Number(item.total) || Number(item.unitPrice) * qty;
        const itemCost =
          item.purchasePrice && item.purchasePrice > 0
            ? Number(item.purchasePrice) * qty
            : prod && prod.purchasePrice > 0
              ? Number(prod.purchasePrice) * qty
              : itemRev * 0.7;
        const itemProfit = itemRev - itemCost;

        const catEntry = categoryMap.get(category) || {
          category,
          revenue: 0,
          cost: 0,
          profit: 0,
          qty: 0,
          itemsCount: 0
        };
        catEntry.revenue += itemRev;
        catEntry.cost += itemCost;
        catEntry.profit += itemProfit;
        catEntry.qty += qty;
        catEntry.itemsCount += 1;
        categoryMap.set(category, catEntry);

        const cleanName = (item.productName || prod?.name || 'Item').split('(')[0].trim();
        const prodKey = item.productId || cleanName.toLowerCase();
        const rawUnit = prod?.baseUnit || item.selectedUnit || 'KG';
        const unit = rawUnit === '1 KG' ? 'KG' : rawUnit;

        const pEntry = productPerfMap.get(prodKey) || {
          id: prodKey,
          name: cleanName,
          category,
          unit,
          qty: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
          orderAppearances: 0
        };
        pEntry.qty += qty;
        pEntry.revenue += itemRev;
        pEntry.cost += itemCost;
        pEntry.profit += itemProfit;
        pEntry.orderAppearances += 1;
        productPerfMap.set(prodKey, pEntry);
      });
    });

    const categoryBreakdown = Array.from(categoryMap.values())
      .map((c, idx) => ({
        ...c,
        revenue: Math.round(c.revenue),
        cost: Math.round(c.cost),
        profit: Math.round(c.profit),
        marginPct: c.revenue > 0 ? Math.round((c.profit / c.revenue) * 1000) / 10 : 0,
        sharePct: totalRevenue > 0 ? Math.round((c.revenue / totalRevenue) * 1000) / 10 : 0,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
        swatchClass: CATEGORY_SWATCH_CLASSES[idx % CATEGORY_SWATCH_CLASSES.length]
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const productPerformance = Array.from(productPerfMap.values()).map(p => ({
      ...p,
      revenue: Math.round(p.revenue),
      cost: Math.round(p.cost),
      profit: Math.round(p.profit),
      marginPct: p.revenue > 0 ? Math.round((p.profit / p.revenue) * 1000) / 10 : 0
    }));

    // Expense Breakdown by Category
    const expCatMap = new Map<ExpenseCategory, { category: string; amount: number; count: number }>();
    activeExpenses.forEach(e => {
      const curr = expCatMap.get(e.category) || { category: e.category, amount: 0, count: 0 };
      curr.amount += Number(e.amount) || 0;
      curr.count += 1;
      expCatMap.set(e.category, curr);
    });
    const expenseBreakdown = Array.from(expCatMap.values())
      .sort((a, b) => b.amount - a.amount)
      .map((e, idx) => ({
        ...e,
        amount: Math.round(e.amount),
        sharePct: totalExpenses > 0 ? Math.round((e.amount / totalExpenses) * 1000) / 10 : 0,
        color: EXPENSE_COLORS[idx % EXPENSE_COLORS.length],
        swatchClass: EXPENSE_SWATCH_CLASSES[idx % EXPENSE_SWATCH_CLASSES.length]
      }));

    // Peak Ordering Time Blocks
    const hourBuckets = [
      { id: 'early', label: '4–8 AM', fullLabel: 'Early Mandi (4–8 AM)', orders: 0, revenue: 0 },
      { id: 'morning', label: '8–12 PM', fullLabel: 'Morning (8 AM–12 PM)', orders: 0, revenue: 0 },
      { id: 'afternoon', label: '12–4 PM', fullLabel: 'Afternoon (12–4 PM)', orders: 0, revenue: 0 },
      { id: 'evening', label: '4–8 PM', fullLabel: 'Evening (4–8 PM)', orders: 0, revenue: 0 },
      { id: 'night', label: '8 PM–4 AM', fullLabel: 'Night (8 PM–4 AM)', orders: 0, revenue: 0 }
    ];

    validOrders.forEach(o => {
      const dt = new Date(o.orderDate || o.createdAt);
      if (Number.isNaN(dt.getTime())) return;
      const h = dt.getHours();
      const rev = Number(o.vegetableTotal || o.grandTotal || 0);
      let idx = 4;
      if (h >= 4 && h < 8) idx = 0;
      else if (h >= 8 && h < 12) idx = 1;
      else if (h >= 12 && h < 16) idx = 2;
      else if (h >= 16 && h < 20) idx = 3;
      hourBuckets[idx].orders += 1;
      hourBuckets[idx].revenue += Math.round(rev);
    });

    const peakBucket = [...hourBuckets].sort((a, b) => b.orders - a.orders)[0];

    // Payment Method Mix
    const paymentMethodMap = new Map<
      string,
      { method: string; total: number; paidTotal: number; unpaidTotal: number; count: number }
    >();
    validOrders.forEach(o => {
      const m = o.paymentMethod || 'Cash';
      const entry = paymentMethodMap.get(m) || {
        method: m,
        total: 0,
        paidTotal: 0,
        unpaidTotal: 0,
        count: 0
      };
      const val = Number(o.grandTotal || o.vegetableTotal || 0);
      entry.total += val;
      if (o.paymentStatus === 'Paid') entry.paidTotal += val;
      else entry.unpaidTotal += val;
      entry.count += 1;
      paymentMethodMap.set(m, entry);
    });
    const paymentMethods = Array.from(paymentMethodMap.values())
      .map(p => ({
        ...p,
        shortName: p.method === 'Bank Transfer' ? 'Bank' : p.method,
        total: Math.round(p.total),
        paidTotal: Math.round(p.paidTotal),
        unpaidTotal: Math.round(p.unpaidTotal),
        sharePct: totalCashBilled > 0 ? Math.round((p.total / totalCashBilled) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.total - a.total);

    // Order Status & Delivery Partner Breakdown
    const statusCountMap = new Map<string, number>();
    const partnerCountMap = new Map<string, number>();
    activeOrders.forEach(o => {
      statusCountMap.set(o.orderStatus, (statusCountMap.get(o.orderStatus) || 0) + 1);
      const rawPartner = (o.deliveryPartner || '') as string;
      const partner =
        !rawPartner || rawPartner === 'Dogar Sabzi Own Rider' || rawPartner === 'Own Rider'
          ? 'Standard Delivery'
          : rawPartner === 'Other Riders'
            ? 'Other Delivery'
            : rawPartner;
      partnerCountMap.set(partner, (partnerCountMap.get(partner) || 0) + 1);
    });

    const statusBreakdown = Array.from(statusCountMap.entries())
      .map(([status, count], idx) => {
        const mapped = STATUS_COLOR_MAP[status] || {
          hex: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
          swatchClass: CATEGORY_SWATCH_CLASSES[idx % CATEGORY_SWATCH_CLASSES.length]
        };
        return {
          status,
          count,
          color: mapped.hex,
          swatchClass: mapped.swatchClass
        };
      })
      .sort((a, b) => b.count - a.count);

    const partnerBreakdown = Array.from(partnerCountMap.entries())
      .map(([partner, count]) => ({ partner, count }))
      .sort((a, b) => b.count - a.count);

    // Top Customers Leaderboard
    const customerStatsMap = new Map<
      string,
      { key: string; name: string; phone: string; orders: number; totalSpent: number; unpaid: number }
    >();
    validOrders.forEach(o => {
      const name = (o.customerName || 'Walk-in Customer').trim();
      const phone = (o.customerPhone || '').trim();
      const key = phone || name.toLowerCase();
      const entry = customerStatsMap.get(key) || {
        key,
        name,
        phone,
        orders: 0,
        totalSpent: 0,
        unpaid: 0
      };
      const val = Number(o.grandTotal || o.vegetableTotal || 0);
      entry.orders += 1;
      entry.totalSpent += val;
      if (o.paymentStatus !== 'Paid') {
        entry.unpaid += val;
      }
      customerStatsMap.set(key, entry);
    });
    const customerLeaderboard = Array.from(customerStatsMap.values()).map(c => ({
      ...c,
      totalSpent: Math.round(c.totalSpent),
      unpaid: Math.round(c.unpaid),
      avgOrder: c.orders > 0 ? Math.round(c.totalSpent / c.orders) : 0
    }));

    return {
      periodLabel,
      useMonthlyBuckets,
      validOrdersCount: validOrders.length,
      totalActiveOrdersCount: activeOrders.length,
      cancelledOrdersCount,
      totalRevenue: Math.round(totalRevenue),
      totalCost: Math.round(totalCost),
      totalGrossProfit: Math.round(totalGrossProfit),
      totalExpenses: Math.round(totalExpenses),
      expensesCount: activeExpenses.length,
      totalDeliveryFees: Math.round(totalDeliveryFees),
      netProfit,
      netMarginPct,
      grossMarginPct,
      expenseRatioPct,
      avgOrderValue,
      paidRevenue: Math.round(paidRevenue),
      unpaidBalance: Math.round(unpaidBalance),
      paidCount,
      unpaidCount,
      collectionRatePct,
      revenueGrowthPct,
      profitGrowthPct,
      ordersGrowthPct,
      trendSeries,
      weekdaySeries,
      busiestWeekday,
      categoryBreakdown,
      expenseBreakdown,
      hourBuckets,
      peakBucket,
      paymentMethods,
      statusBreakdown,
      partnerBreakdown,
      productPerformance,
      customerLeaderboard
    };
  }, [orders, products, expenses, rangePreset, customFrom, customTo]);

  const sortedProducts = useMemo(() => {
    const list = [...analytics.productPerformance];
    if (productSort === 'profit') list.sort((a, b) => b.profit - a.profit);
    else if (productSort === 'revenue') list.sort((a, b) => b.revenue - a.revenue);
    else list.sort((a, b) => b.qty - a.qty);
    return list.slice(0, 8);
  }, [analytics.productPerformance, productSort]);

  const topProductsChartData = useMemo(
    () =>
      sortedProducts.slice(0, 6).map(p => ({
        ...p,
        shortName: p.name.length > 13 ? `${p.name.slice(0, 12)}…` : p.name
      })),
    [sortedProducts]
  );

  const sortedCustomers = useMemo(() => {
    const list = [...analytics.customerLeaderboard];
    if (customerSort === 'unpaid') {
      return list.filter(c => c.unpaid > 0).sort((a, b) => b.unpaid - a.unpaid).slice(0, 8);
    }
    return list.sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 8);
  }, [analytics.customerLeaderboard, customerSort]);

  if (!isStrictAdmin) {
    return null;
  }

  const handleExportAnalyticsCSV = () => {
    const escapeCsv = (v: string | number) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };

    const rows: (string | number)[][] = [
      ['Dogar Sabzi — Full Business Analytics Report'],
      ['Period', analytics.periodLabel],
      ['Generated At', new Date().toLocaleString('en-PK')],
      [],
      ['EXECUTIVE KPI SUMMARY', 'VALUE'],
      ['Total Revenue (PKR)', analytics.totalRevenue],
      ['Mandi Purchase Cost (PKR)', analytics.totalCost],
      ['Gross Profit (PKR)', analytics.totalGrossProfit],
      ['Operating Expenses (PKR)', analytics.totalExpenses],
      ['Net Profit (PKR)', analytics.netProfit],
      ['Net Margin (%)', `${analytics.netMarginPct}%`],
      ['Valid Orders', analytics.validOrdersCount],
      ['Cancelled Orders', analytics.cancelledOrdersCount],
      ['Average Bill Value (PKR)', analytics.avgOrderValue],
      ['Collection Rate (%)', `${analytics.collectionRatePct}%`],
      ['Outstanding Unpaid Balance (PKR)', analytics.unpaidBalance],
      [],
      ['DAY OF WEEK PERFORMANCE', 'Orders', 'Revenue (PKR)', 'Gross Profit (PKR)'],
      ...analytics.weekdaySeries.map(w => [w.fullDay, w.orders, w.revenue, w.profit]),
      [],
      ['CATEGORY PERFORMANCE', 'Revenue (PKR)', 'Profit (PKR)', 'Margin %', 'Sales Share %'],
      ...analytics.categoryBreakdown.map(c => [
        c.category,
        c.revenue,
        c.profit,
        `${c.marginPct}%`,
        `${c.sharePct}%`
      ]),
      [],
      ['TOP PRODUCTS', 'Category', 'Qty Sold', 'Revenue (PKR)', 'Profit (PKR)', 'Margin %'],
      ...analytics.productPerformance
        .sort((a, b) => b.profit - a.profit)
        .slice(0, 20)
        .map(p => [p.name, p.category, `${p.qty} ${p.unit}`, p.revenue, p.profit, `${p.marginPct}%`]),
      [],
      ['EXPENSE CATEGORIES', 'Entries', 'Amount (PKR)', 'Share %'],
      ...analytics.expenseBreakdown.map(e => [e.category, e.count, e.amount, `${e.sharePct}%`])
    ];

    const csv = '\uFEFF' + rows.map(r => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Dogar_Sabzi_Analytics_${rangePreset}_${toLocalDateKey(new Date())}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Analytics CSV report downloaded!');
  };

  const tooltipShell = `rounded-xl border px-3 py-2.5 text-xs shadow-lg backdrop-blur-sm tabular-nums max-w-[240px] ${
    darkMode
      ? 'bg-[#0C140F]/95 border-[#223328] text-slate-100'
      : 'bg-white/95 border-slate-200 text-slate-900'
  }`;

  const renderTrendTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof analytics.trendSeries)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div className={tooltipShell}>
        <div className="font-bold mb-1.5 text-[11px] text-slate-400">{point.fullLabel}</div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Revenue</span>
            <span className="font-bold text-[#16A34A] dark:text-[#22C55E]">
              {formatPKR(point.revenue)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Mandi Cost</span>
            <span className="font-semibold">{formatPKR(point.cost)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Expenses</span>
            <span className="font-semibold text-rose-500 dark:text-rose-400">
              {point.expenses > 0 ? `-${formatPKR(point.expenses)}` : 'Rs. 0'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-200/60 dark:border-white/10">
            <span className="text-slate-400">Net Profit</span>
            <span
              className={`font-black ${
                point.netProfit < 0
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-amber-500 dark:text-amber-400'
              }`}
            >
              {formatSignedPKR(point.netProfit)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Orders</span>
            <span className="font-semibold">{point.orders}</span>
          </div>
        </div>
      </div>
    );
  };

  const renderVolumeAovTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof analytics.trendSeries)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div className={tooltipShell}>
        <div className="font-bold mb-1.5 text-[11px] text-slate-400">{point.fullLabel}</div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Orders</span>
            <span className="font-bold text-sky-500 dark:text-sky-400">{point.orders}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Avg Bill</span>
            <span className="font-bold text-[#16A34A] dark:text-[#22C55E]">
              {formatPKR(point.avgOrderValue)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-200/60 dark:border-white/10">
            <span className="text-slate-400">Revenue</span>
            <span className="font-semibold">{formatPKR(point.revenue)}</span>
          </div>
        </div>
      </div>
    );
  };

  const renderWeekdayTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof analytics.weekdaySeries)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div className={tooltipShell}>
        <div className="font-bold mb-1.5 text-[11px] text-slate-400">{point.fullDay}</div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Revenue</span>
            <span className="font-bold text-[#16A34A] dark:text-[#22C55E]">
              {formatPKR(point.revenue)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Gross Profit</span>
            <span className="font-semibold text-amber-500 dark:text-amber-400">
              {formatPKR(point.profit)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Orders</span>
            <span className="font-semibold">{point.orders}</span>
          </div>
        </div>
      </div>
    );
  };

  const renderCategoryTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof analytics.categoryBreakdown)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div className={tooltipShell}>
        <div className="font-bold mb-1.5 text-[11px] text-slate-400">
          {point.category} ({point.sharePct}%)
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Revenue</span>
            <span className="font-bold">{formatPKR(point.revenue)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Mandi Cost</span>
            <span className="font-semibold">{formatPKR(point.cost)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Profit</span>
            <span className="font-bold text-[#16A34A] dark:text-[#22C55E]">
              {formatPKR(point.profit)} ({point.marginPct}%)
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderExpenseTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof analytics.expenseBreakdown)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div className={tooltipShell}>
        <div className="font-bold mb-1 text-[11px] text-slate-400">{point.category}</div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Spent</span>
            <span className="font-black text-rose-500 dark:text-rose-400">
              {formatPKR(point.amount)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Share</span>
            <span className="font-semibold">
              {point.sharePct}% ({point.count}x)
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderHourTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof analytics.hourBuckets)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div className={tooltipShell}>
        <div className="font-bold mb-1 text-[11px] text-slate-400">{point.fullLabel}</div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Orders</span>
            <span className="font-bold text-[#16A34A] dark:text-[#22C55E]">{point.orders}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Revenue</span>
            <span className="font-semibold">{formatPKR(point.revenue)}</span>
          </div>
        </div>
      </div>
    );
  };

  const renderPaymentTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof analytics.paymentMethods)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div className={tooltipShell}>
        <div className="font-bold mb-1 text-[11px] text-slate-400">
          {point.method} ({point.count} bills)
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Paid</span>
            <span className="font-bold text-[#16A34A] dark:text-[#22C55E]">
              {formatPKR(point.paidTotal)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Pending</span>
            <span className="font-bold text-amber-500 dark:text-amber-400">
              {formatPKR(point.unpaidTotal)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-200/60 dark:border-white/10">
            <span className="text-slate-400">Total</span>
            <span className="font-black">{formatPKR(point.total)}</span>
          </div>
        </div>
      </div>
    );
  };

  const renderStatusTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof analytics.statusBreakdown)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div className={tooltipShell}>
        <div className="flex items-center justify-between gap-4">
          <span className="font-bold">{point.status}</span>
          <span className="font-black text-[#16A34A] dark:text-[#22C55E]">
            {point.count} {point.count === 1 ? 'order' : 'orders'}
          </span>
        </div>
      </div>
    );
  };

  const renderProductChartTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof topProductsChartData)[number] }>;
  }) => {
    const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
    if (!point) return null;
    return (
      <div className={tooltipShell}>
        <div className="font-bold mb-1 text-[11px] text-slate-400">
          {point.name} ({point.qty} {point.unit})
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Revenue</span>
            <span className="font-bold">{formatPKR(point.revenue)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Mandi Cost</span>
            <span className="font-semibold">{formatPKR(point.cost)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Profit</span>
            <span className="font-black text-[#16A34A] dark:text-[#22C55E]">
              {formatSignedPKR(point.profit)} ({point.marginPct}%)
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderGrowthDelta = (pct: number | null, label = 'vs prev period') => {
    if (pct === null) {
      return (
        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {analytics.periodLabel}
        </span>
      );
    }
    const positive = pct >= 0;
    return (
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-bold tabular-nums ${
          positive ? 'text-[#16A34A] dark:text-[#22C55E]' : 'text-rose-500 dark:text-rose-400'
        }`}
      >
        {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
        <span>
          {positive ? `+${pct}%` : `${pct}%`} {label}
        </span>
      </span>
    );
  };

  const cardSurface = darkMode
    ? 'bg-[#121B15] border-[#223328] text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-xs';

  const toggleGroupSurface = darkMode
    ? 'bg-[#0B120E] border-[#223328]'
    : 'bg-slate-100 border-slate-200';

  const gridStroke = darkMode ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.08)';
  const axisTickColor = darkMode ? '#94A3B8' : '#64748B';
  const axisLabelColor = darkMode ? '#CBD5E1' : '#334155';

  return (
    <div className="w-full max-w-full overflow-x-clip space-y-4 sm:space-y-5 min-w-0">
      {/* Header & Date Filter Controls */}
      <div
        className={`max-w-full overflow-x-clip min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3.5 ${cardSurface}`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#16A34A] dark:text-[#22C55E]">
              Admin-Only Intelligence · {analytics.periodLabel}
            </div>
            <h3 className="text-base sm:text-xl font-black tracking-tight mt-0.5">
              Business Analytics &amp; Profit Performance
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live charts for revenue, net profit, order demand, weekday trends, expenses, and customer collections.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportAnalyticsCSV}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer transition-all whitespace-nowrap ${
                darkMode
                  ? 'border-[#25382B] bg-[#17231B] hover:border-[#22C55E]/50 text-[#22C55E]'
                  : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#16834A]'
              }`}
            >
              <Download size={14} className="shrink-0" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={onBackToOverview}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer transition-all whitespace-nowrap ${
                darkMode
                  ? 'border-[#25382B] bg-[#17231B] hover:bg-[#1E2E24] text-slate-200'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
              }`}
            >
              <ArrowLeft size={14} className="shrink-0" />
              <span>Overview</span>
            </button>
          </div>
        </div>

        {/* Timeframe Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200/70 dark:border-white/10">
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
            {(
              [
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
                { id: '90d', label: '90 Days' },
                { id: 'year', label: 'This Year' },
                { id: 'all', label: 'All Time' },
                { id: 'custom', label: 'Custom' }
              ] as { id: DateRangePreset; label: string }[]
            ).map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRangePreset(item.id)}
                className={`px-2.5 sm:px-3.5 min-h-[38px] rounded-xl border text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap text-center ${
                  rangePreset === item.id
                    ? 'bg-[#22C55E] border-[#22C55E] text-[#06130A] font-black'
                    : darkMode
                      ? 'bg-[#0E1611] border-[#223328] text-slate-300 hover:border-white/20'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {analytics.cancelledOrdersCount > 0 && (
            <div className="text-[11px] font-semibold text-amber-500 dark:text-amber-400 tabular-nums shrink-0">
              {analytics.cancelledOrdersCount} cancelled order
              {analytics.cancelledOrdersCount > 1 ? 's' : ''} excluded from revenue
            </div>
          )}
        </div>

        {rangePreset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">From Date</label>
              <input
                type="date"
                value={customFrom}
                onChange={e => setCustomFrom(e.target.value)}
                className={`w-full px-3 py-2 min-h-[42px] rounded-xl border text-xs font-semibold ${
                  darkMode
                    ? 'bg-[#0E1611] border-[#25382B] text-white'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">To Date</label>
              <input
                type="date"
                value={customTo}
                onChange={e => setCustomTo(e.target.value)}
                className={`w-full px-3 py-2 min-h-[42px] rounded-xl border text-xs font-semibold ${
                  darkMode
                    ? 'bg-[#0E1611] border-[#25382B] text-white'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Executive KPI Scorecard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Revenue & AOV */}
        <div
          className={`max-w-full overflow-x-clip p-4 sm:p-5 rounded-2xl sm:rounded-3xl border flex flex-col justify-between min-w-0 ${cardSurface}`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Period Revenue
            </span>
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                darkMode ? 'bg-[#1A2A20] text-[#22C55E]' : 'bg-emerald-50 text-[#16834A]'
              }`}
            >
              <DollarSign size={16} />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums break-words">
              {formatPKR(analytics.totalRevenue)}
            </div>
            <div className="mt-1.5">{renderGrowthDelta(analytics.revenueGrowthPct)}</div>
            <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span>
                Orders: <strong className="text-slate-900 dark:text-white">{analytics.validOrdersCount}</strong>
              </span>
              <span>
                Avg Bill: <strong className="text-slate-900 dark:text-white">{formatPKR(analytics.avgOrderValue)}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* KPI 2: Net Profit & Margin */}
        <div
          className={`max-w-full overflow-x-clip p-4 sm:p-5 rounded-2xl sm:rounded-3xl border flex flex-col justify-between min-w-0 ${cardSurface}`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Net Profit (After Expenses)
            </span>
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                analytics.netProfit < 0
                  ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400'
                  : darkMode
                    ? 'bg-[#1A2A20] text-[#22C55E]'
                    : 'bg-emerald-50 text-[#16834A]'
              }`}
            >
              <TrendingUp size={16} />
            </div>
          </div>
          <div className="min-w-0">
            <div
              className={`text-xl sm:text-2xl font-black tracking-tight tabular-nums break-words ${
                analytics.netProfit < 0
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-[#16A34A] dark:text-[#22C55E]'
              }`}
            >
              {formatSignedPKR(analytics.netProfit)}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
              {renderGrowthDelta(analytics.profitGrowthPct)}
              <span
                className={`text-[11px] font-black tabular-nums ${
                  analytics.netMarginPct < 0
                    ? 'text-rose-500 dark:text-rose-400'
                    : 'text-amber-500 dark:text-amber-400'
                }`}
              >
                {analytics.netMarginPct}% Net
              </span>
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span>
                Gross: <strong className="text-slate-900 dark:text-white">{formatPKR(analytics.totalGrossProfit)}</strong>
              </span>
              <span>({analytics.grossMarginPct}%)</span>
            </div>
          </div>
        </div>

        {/* KPI 3: Operating Expenses */}
        <div
          className={`max-w-full overflow-x-clip p-4 sm:p-5 rounded-2xl sm:rounded-3xl border flex flex-col justify-between min-w-0 ${cardSurface}`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Operating Expenses
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Wallet size={16} />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black tracking-tight text-rose-500 dark:text-rose-400 tabular-nums break-words">
              {formatPKR(analytics.totalExpenses)}
            </div>
            <div className="mt-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              {analytics.expenseRatioPct}% of period revenue
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span>
                Entries: <strong className="text-slate-900 dark:text-white">{analytics.expensesCount}</strong>
              </span>
              <span>
                Mandi Cost: <strong className="text-slate-900 dark:text-white">{formatPKR(analytics.totalCost)}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* KPI 4: Collections & Receivables */}
        <div
          className={`max-w-full overflow-x-clip p-4 sm:p-5 rounded-2xl sm:rounded-3xl border flex flex-col justify-between min-w-0 ${cardSurface}`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Collection Rate
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
              <CreditCard size={16} />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums">
              {analytics.collectionRatePct}%
            </div>
            <div className="mt-1.5 text-[11px] font-semibold text-[#16A34A] dark:text-[#22C55E] tabular-nums break-words">
              Collected: {formatPKR(analytics.paidRevenue)} ({analytics.paidCount} bills)
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10 text-[11px] tabular-nums flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span className="text-slate-500 dark:text-slate-400">
                Unpaid ({analytics.unpaidCount}):
              </span>
              <strong
                className={
                  analytics.unpaidBalance > 0
                    ? 'text-amber-500 dark:text-amber-400'
                    : 'text-[#22C55E]'
                }
              >
                {formatPKR(analytics.unpaidBalance)}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Chart 1: Main Financial Trend Chart */}
      <div
        className={`max-w-full rounded-2xl sm:rounded-3xl p-4 sm:p-6 border space-y-4 min-w-0 overflow-x-clip ${cardSurface}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BarChart3 size={18} className="text-[#22C55E] shrink-0" />
              <h4 className="text-sm sm:text-base font-black tracking-tight">
                Revenue vs. Expenses vs. Net Profit ({analytics.useMonthlyBuckets ? 'Monthly' : 'Daily'})
              </h4>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cash inflow alongside mandi purchase costs, operating expenses, and net profit over{' '}
              {analytics.periodLabel.toLowerCase()}.
            </p>
          </div>

          <div
            className={`inline-flex items-center p-0.5 rounded-xl border text-[11px] font-bold shrink-0 self-start sm:self-auto ${toggleGroupSurface}`}
          >
            <button
              type="button"
              onClick={() => setTrendMode('composed')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                trendMode === 'composed'
                  ? 'bg-[#22C55E] text-[#051209] font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Area + Line
            </button>
            <button
              type="button"
              onClick={() => setTrendMode('bar')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                trendMode === 'bar'
                  ? 'bg-[#22C55E] text-[#051209] font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Bar Compare
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-bold pb-2 border-b border-slate-200/70 dark:border-white/10">
          <span className="inline-flex items-center gap-1.5 text-[#16A34A] dark:text-[#22C55E]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-500 dark:text-amber-400">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
            Net Profit
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-500 dark:text-rose-400">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#F43F5E]" />
            Expenses
          </span>
        </div>

        {analytics.trendSeries.length === 0 ? (
          <div className="h-[220px] flex flex-col items-center justify-center text-center text-xs text-slate-400 gap-2">
            <AlertCircle size={24} className="text-slate-500" />
            <span>No financial activity recorded in {analytics.periodLabel}.</span>
          </div>
        ) : (
          <div className="w-full min-w-0 h-[230px] sm:h-[290px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              {trendMode === 'composed' ? (
                <ComposedChart
                  data={analytics.trendSeries}
                  margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="analyticsRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22C55E" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22C55E" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <ReferenceLine
                    y={0}
                    stroke={darkMode ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)'}
                  />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={20}
                    tick={{ fill: axisTickColor, fontSize: 10 }}
                    dy={6}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatYAxisTick}
                    tick={{ fill: axisTickColor, fontSize: 10 }}
                    width={46}
                  />
                  <Tooltip content={renderTrendTooltip} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#22C55E"
                    strokeWidth={2.5}
                    fill="url(#analyticsRevGrad)"
                  />
                  <Bar
                    dataKey="expenses"
                    fill="#F43F5E"
                    opacity={0.78}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={18}
                  />
                  <Line
                    type="monotone"
                    dataKey="netProfit"
                    stroke="#F59E0B"
                    strokeWidth={2.5}
                    dot={analytics.trendSeries.length <= 15 ? { r: 3, fill: '#F59E0B' } : false}
                  />
                </ComposedChart>
              ) : (
                <BarChart
                  data={analytics.trendSeries}
                  margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <ReferenceLine
                    y={0}
                    stroke={darkMode ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)'}
                  />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={20}
                    tick={{ fill: axisTickColor, fontSize: 10 }}
                    dy={6}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatYAxisTick}
                    tick={{ fill: axisTickColor, fontSize: 10 }}
                    width={46}
                  />
                  <Tooltip content={renderTrendTooltip} />
                  <Bar dataKey="revenue" fill="#22C55E" radius={[4, 4, 0, 0]} maxBarSize={20} />
                  <Bar dataKey="netProfit" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={20} />
                  <Bar dataKey="expenses" fill="#F43F5E" radius={[4, 4, 0, 0]} maxBarSize={20} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* NEW Row: Order Demand & Average Bill Value + Day-of-Week Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
        {/* Chart 2: Order Volume & Avg Bill Value Trend */}
        <div
          className={`lg:col-span-7 max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3.5 min-w-0 ${cardSurface}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <h4 className="text-sm sm:text-base font-black flex items-center gap-2">
                <ShoppingBag size={16} className="text-sky-400 shrink-0" />
                <span>Order Volume &amp; Average Bill Value</span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {renderGrowthDelta(analytics.ordersGrowthPct, 'orders vs prev period')}
              </p>
            </div>

            <div
              className={`inline-flex items-center p-0.5 rounded-xl border text-[11px] font-bold shrink-0 self-start sm:self-auto ${toggleGroupSurface}`}
            >
              {(
                [
                  { id: 'both', label: 'Orders + Avg' },
                  { id: 'orders', label: 'Orders' },
                  { id: 'aov', label: 'Avg Bill' }
                ] as { id: VolumeChartMode; label: string }[]
              ).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVolumeChartMode(opt.id)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                    volumeChartMode === opt.id
                      ? 'bg-[#22C55E] text-[#051209] font-black'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold pb-1.5 border-b border-slate-200/70 dark:border-white/10">
            {volumeChartMode !== 'aov' && (
              <span className="inline-flex items-center gap-1.5 text-sky-500 dark:text-sky-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#38BDF8]" />
                Order Count
              </span>
            )}
            {volumeChartMode !== 'orders' && (
              <span className="inline-flex items-center gap-1.5 text-[#16A34A] dark:text-[#22C55E]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" />
                Avg Bill (PKR)
              </span>
            )}
          </div>

          {analytics.trendSeries.length === 0 ? (
            <div className="h-[210px] flex items-center justify-center text-xs text-slate-400">
              No order trend data in {analytics.periodLabel}.
            </div>
          ) : (
            <div className="w-full min-w-0 h-[210px] sm:h-[250px]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart
                  data={analytics.trendSeries}
                  margin={{ top: 8, right: 6, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={20}
                    tick={{ fill: axisTickColor, fontSize: 10 }}
                    dy={6}
                  />
                  {volumeChartMode !== 'aov' && (
                    <YAxis
                      yAxisId="orders"
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: axisTickColor, fontSize: 10 }}
                      width={34}
                    />
                  )}
                  {volumeChartMode !== 'orders' && (
                    <YAxis
                      yAxisId="aov"
                      orientation={volumeChartMode === 'both' ? 'right' : 'left'}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatYAxisTick}
                      tick={{ fill: axisTickColor, fontSize: 10 }}
                      width={44}
                    />
                  )}
                  <Tooltip content={renderVolumeAovTooltip} />
                  {volumeChartMode !== 'aov' && (
                    <Bar
                      yAxisId="orders"
                      dataKey="orders"
                      fill="#38BDF8"
                      opacity={0.85}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={20}
                    />
                  )}
                  {volumeChartMode !== 'orders' && (
                    <Line
                      yAxisId="aov"
                      type="monotone"
                      dataKey="avgOrderValue"
                      stroke="#22C55E"
                      strokeWidth={2.5}
                      dot={analytics.trendSeries.length <= 15 ? { r: 3, fill: '#22C55E' } : false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Chart 3: Day-of-Week Sales Performance */}
        <div
          className={`lg:col-span-5 max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3.5 min-w-0 ${cardSurface}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <h4 className="text-sm sm:text-base font-black flex items-center gap-2">
                <CalendarDays size={16} className="text-amber-400 shrink-0" />
                <span>Sales by Day of Week</span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {analytics.busiestWeekday && analytics.busiestWeekday.revenue > 0
                  ? `Strongest day: ${analytics.busiestWeekday.fullDay} (${formatPKR(analytics.busiestWeekday.revenue)})`
                  : 'Weekly mandi demand rhythm'}
              </p>
            </div>

            <div
              className={`inline-flex items-center p-0.5 rounded-xl border text-[11px] font-bold shrink-0 self-start sm:self-auto ${toggleGroupSurface}`}
            >
              <button
                type="button"
                onClick={() => setWeekdayMetric('revenue')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                  weekdayMetric === 'revenue'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Revenue
              </button>
              <button
                type="button"
                onClick={() => setWeekdayMetric('orders')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                  weekdayMetric === 'orders'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Orders
              </button>
            </div>
          </div>

          <div className="w-full min-w-0 h-[225px] sm:h-[268px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={analytics.weekdaySeries}
                margin={{ top: 8, right: 6, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
                />
                <YAxis
                  allowDecimals={weekdayMetric === 'revenue'}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={weekdayMetric === 'revenue' ? formatYAxisTick : undefined}
                  tick={{ fill: axisTickColor, fontSize: 10 }}
                  width={weekdayMetric === 'revenue' ? 44 : 32}
                />
                <Tooltip content={renderWeekdayTooltip} />
                <Bar
                  dataKey={weekdayMetric}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                >
                  {analytics.weekdaySeries.map(entry => {
                    const isTop =
                      analytics.busiestWeekday &&
                      entry.day === analytics.busiestWeekday.day &&
                      entry[weekdayMetric] > 0;
                    return (
                      <Cell
                        key={entry.day}
                        fill={
                          isTop
                            ? '#22C55E'
                            : weekdayMetric === 'revenue'
                              ? '#F59E0B'
                              : '#38BDF8'
                        }
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Revenue & Expense Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
        {/* Chart 4: Category Performance */}
        <div
          className={`lg:col-span-6 max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-4 min-w-0 ${cardSurface}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <h4 className="text-sm sm:text-base font-black flex items-center gap-2">
                <PieChartIcon size={16} className="text-[#22C55E] shrink-0" />
                <span>Sales &amp; Margin by Category</span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Revenue share and cost-to-profit split across product categories.
              </p>
            </div>

            <div
              className={`inline-flex items-center p-0.5 rounded-xl border text-[11px] font-bold shrink-0 self-start sm:self-auto ${toggleGroupSurface}`}
            >
              <button
                type="button"
                onClick={() => setCategoryChartMode('revenue')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                  categoryChartMode === 'revenue'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Revenue
              </button>
              <button
                type="button"
                onClick={() => setCategoryChartMode('costProfit')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                  categoryChartMode === 'costProfit'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Cost vs Profit
              </button>
            </div>
          </div>

          {analytics.categoryBreakdown.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No category sales recorded in this period.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="w-full h-[190px] sm:h-[210px] min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={analytics.categoryBreakdown.slice(0, 6)}
                    layout="vertical"
                    margin={{ top: 2, right: 12, left: 0, bottom: 2 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                    <XAxis
                      type="number"
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatYAxisTick}
                      tick={{ fill: axisTickColor, fontSize: 10 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      tickLine={false}
                      axisLine={false}
                      width={82}
                      tick={{ fill: axisLabelColor, fontSize: 10, fontWeight: 600 }}
                    />
                    <Tooltip content={renderCategoryTooltip} />
                    {categoryChartMode === 'revenue' ? (
                      <Bar dataKey="revenue" radius={[0, 6, 6, 0]} barSize={16}>
                        {analytics.categoryBreakdown.slice(0, 6).map((entry, idx) => (
                          <Cell
                            key={entry.category}
                            fill={entry.color || CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    ) : (
                      <>
                        <Bar dataKey="cost" stackId="cat" fill="#64748B" barSize={16} />
                        <Bar
                          dataKey="profit"
                          stackId="cat"
                          fill="#22C55E"
                          radius={[0, 6, 6, 0]}
                          barSize={16}
                        />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-slate-200/70 dark:divide-white/10 text-xs tabular-nums">
                {analytics.categoryBreakdown.map(cat => (
                  <div
                    key={cat.category}
                    className="py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-1"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${cat.swatchClass}`} />
                      <span className="font-bold truncate">{cat.category}</span>
                      <span className="text-[11px] text-slate-400 shrink-0">({cat.sharePct}%)</span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 ml-auto">
                      <span className="font-black">{formatPKR(cat.revenue)}</span>
                      <span className="text-[11px] font-bold text-[#16A34A] dark:text-[#22C55E]">
                        {cat.marginPct}% margin
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Chart 5: Operating Expenses Donut + Category Breakdown */}
        <div
          className={`lg:col-span-6 max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-4 min-w-0 flex flex-col justify-between ${cardSurface}`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <h4 className="text-sm sm:text-base font-black flex items-center gap-2">
                  <Wallet size={16} className="text-rose-400 shrink-0" />
                  <span>Expense Allocation Donut</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Where operating overheads are spent during {analytics.periodLabel.toLowerCase()}.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenExpenses}
                className={`px-3 min-h-[36px] rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  darkMode
                    ? 'border-[#25382B] bg-[#17231B] hover:border-[#22C55E]/50 text-slate-200'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                }`}
              >
                Manage Expenses
              </button>
            </div>

            {analytics.expenseBreakdown.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No operating expenses logged for {analytics.periodLabel}.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-5 relative w-full h-[190px] min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={analytics.expenseBreakdown}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius="56%"
                        outerRadius="84%"
                        paddingAngle={2.5}
                        stroke="none"
                      >
                        {analytics.expenseBreakdown.map(exp => (
                          <Cell key={exp.category} fill={exp.color} />
                        ))}
                      </Pie>
                      <Tooltip content={renderExpenseTooltip} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Total
                    </span>
                    <span className="text-sm font-black text-rose-500 dark:text-rose-400 tabular-nums">
                      {formatYAxisTick(analytics.totalExpenses)}
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-7 divide-y divide-slate-200/70 dark:divide-white/10 text-xs tabular-nums min-w-0">
                  {analytics.expenseBreakdown.map(exp => (
                    <div
                      key={exp.category}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${exp.swatchClass}`} />
                        <span className="font-bold truncate">{exp.category}</span>
                        <span className="text-[11px] text-slate-400 shrink-0">({exp.count}x)</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-slate-400">{exp.sharePct}%</span>
                        <span className="font-black text-rose-500 dark:text-rose-400">
                          {formatPKR(exp.amount)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-xs tabular-nums">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              Total Period Overheads
            </span>
            <span className="font-black text-rose-500 dark:text-rose-400">
              {formatPKR(analytics.totalExpenses)}
            </span>
          </div>
        </div>
      </div>

      {/* Operational Insights Row: Chart 6 (Peak Hours) + Chart 7 (Payment Channels Stacked) + Chart 8 (Fulfillment Status Donut) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 min-w-0">
        {/* Chart 6: Peak Ordering Hours */}
        <div
          className={`max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3 min-w-0 ${cardSurface}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-sm font-black flex items-center gap-1.5">
                <Clock size={15} className="text-[#22C55E] shrink-0" />
                <span>Peak Ordering Hours</span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {analytics.peakBucket && analytics.peakBucket.orders > 0
                  ? `Busiest: ${analytics.peakBucket.fullLabel}`
                  : 'Order timing distribution'}
              </p>
            </div>

            <div
              className={`inline-flex items-center p-0.5 rounded-xl border text-[10px] font-bold shrink-0 ${toggleGroupSurface}`}
            >
              <button
                type="button"
                onClick={() => setHourlyMetric('orders')}
                className={`px-2 py-1 rounded-lg cursor-pointer transition-all ${
                  hourlyMetric === 'orders'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Orders
              </button>
              <button
                type="button"
                onClick={() => setHourlyMetric('revenue')}
                className={`px-2 py-1 rounded-lg cursor-pointer transition-all ${
                  hourlyMetric === 'revenue'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                PKR
              </button>
            </div>
          </div>

          <div className="w-full h-[195px] min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={analytics.hourBuckets}
                margin={{ top: 6, right: 6, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: axisTickColor, fontSize: 10 }}
                />
                <YAxis
                  allowDecimals={hourlyMetric === 'revenue'}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={hourlyMetric === 'revenue' ? formatYAxisTick : undefined}
                  tick={{ fill: axisTickColor, fontSize: 10 }}
                  width={hourlyMetric === 'revenue' ? 42 : 30}
                />
                <Tooltip content={renderHourTooltip} />
                <Bar
                  dataKey={hourlyMetric}
                  fill={hourlyMetric === 'orders' ? '#22C55E' : '#38BDF8'}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 7: Payment Method Split (Stacked Paid vs Pending Chart + Breakdown) */}
        <div
          className={`max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3 min-w-0 ${cardSurface}`}
        >
          <div>
            <h4 className="text-sm font-black flex items-center gap-1.5">
              <Receipt size={15} className="text-amber-400 shrink-0" />
              <span>Payment Channels (Paid vs Pending)</span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Settled cash vs. unpaid receivables across Cash, JazzCash, EasyPaisa &amp; Bank.
            </p>
          </div>

          {analytics.paymentMethods.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No payments recorded in this period.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="w-full h-[155px] min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={analytics.paymentMethods}
                    layout="vertical"
                    margin={{ top: 2, right: 8, left: 0, bottom: 2 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                    <XAxis
                      type="number"
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatYAxisTick}
                      tick={{ fill: axisTickColor, fontSize: 10 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      tickLine={false}
                      axisLine={false}
                      width={68}
                      tick={{ fill: axisLabelColor, fontSize: 10, fontWeight: 600 }}
                    />
                    <Tooltip content={renderPaymentTooltip} />
                    <Bar dataKey="paidTotal" stackId="pay" fill="#22C55E" barSize={14} />
                    <Bar
                      dataKey="unpaidTotal"
                      stackId="pay"
                      fill="#F59E0B"
                      radius={[0, 5, 5, 0]}
                      barSize={14}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-slate-200/70 dark:divide-white/10 text-xs tabular-nums">
                {analytics.paymentMethods.map(pm => (
                  <div key={pm.method} className="py-1.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate">
                        {pm.method}{' '}
                        <span className="text-[11px] text-slate-400 font-normal">
                          ({pm.count})
                        </span>
                      </span>
                      <span className="font-black shrink-0">{formatPKR(pm.total)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                      <span>Paid: {formatPKR(pm.paidTotal)}</span>
                      {pm.unpaidTotal > 0 ? (
                        <span className="text-amber-500 dark:text-amber-400 font-bold">
                          Due: {formatPKR(pm.unpaidTotal)}
                        </span>
                      ) : (
                        <span className="text-[#16A34A] dark:text-[#22C55E]">100% Settled</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Chart 8: Fulfillment & Order Status Donut */}
        <div
          className={`max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3 min-w-0 md:col-span-2 xl:col-span-1 ${cardSurface}`}
        >
          <div>
            <h4 className="text-sm font-black flex items-center gap-1.5">
              <Truck size={15} className="text-[#22C55E] shrink-0" />
              <span>Fulfillment &amp; Dispatch Mix</span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Delivery fees billed: {formatPKR(analytics.totalDeliveryFees)}
            </p>
          </div>

          {analytics.statusBreakdown.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No dispatch records in this period.
            </div>
          ) : (
            <div className="space-y-3 text-xs tabular-nums">
              <div className="grid grid-cols-1 min-[380px]:grid-cols-12 gap-3 items-center">
                <div className="min-[380px]:col-span-5 relative w-full h-[145px] min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={analytics.statusBreakdown}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius="54%"
                        outerRadius="84%"
                        paddingAngle={2.5}
                        stroke="none"
                      >
                        {analytics.statusBreakdown.map(s => (
                          <Cell key={s.status} fill={s.color} />
                        ))}
                      </Pie>
                      <Tooltip content={renderStatusTooltip} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Orders</span>
                    <span className="text-sm font-black tabular-nums">
                      {analytics.totalActiveOrdersCount}
                    </span>
                  </div>
                </div>

                <div className="min-[380px]:col-span-7 divide-y divide-slate-200/60 dark:divide-white/10 min-w-0">
                  {analytics.statusBreakdown.map(s => (
                    <div key={s.status} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                        <span className={`w-2 h-2 rounded-sm shrink-0 ${s.swatchClass}`} />
                        <span className="truncate">{s.status}</span>
                      </span>
                      <span className="font-black shrink-0">{s.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Delivery Partners
                </div>
                <div className="divide-y divide-slate-200/60 dark:divide-white/10">
                  {analytics.partnerBreakdown.map(p => (
                    <div key={p.partner} className="py-1.5 flex items-center justify-between">
                      <span className="font-semibold truncate pr-2">{p.partner}</span>
                      <span className="font-black text-[#16A34A] dark:text-[#22C55E] shrink-0">
                        {p.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Product Profitability Chart & Ranking + Top Customers Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        {/* Chart 9 + List: Product Profitability Matrix */}
        <div
          className={`max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3.5 min-w-0 ${cardSurface}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-sm sm:text-base font-black flex items-center gap-2">
                <Package size={16} className="text-[#22C55E] shrink-0" />
                <span>Product Profitability &amp; Margin Chart</span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Mandi cost vs. net item profit across top items.
              </p>
            </div>

            <div
              className={`inline-flex items-center p-0.5 rounded-xl border text-[11px] font-bold shrink-0 self-start sm:self-auto ${toggleGroupSurface}`}
            >
              {(
                [
                  { id: 'profit', label: 'Profit' },
                  { id: 'revenue', label: 'Revenue' },
                  { id: 'qty', label: 'Qty' }
                ] as { id: ProductSortMode; label: string }[]
              ).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProductSort(opt.id)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                    productSort === opt.id
                      ? 'bg-[#22C55E] text-[#051209] font-black'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {sortedProducts.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No product sales recorded in {analytics.periodLabel}.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="w-full h-[185px] min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={topProductsChartData}
                    layout="vertical"
                    margin={{ top: 2, right: 10, left: 0, bottom: 2 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                    <XAxis
                      type="number"
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatYAxisTick}
                      tick={{ fill: axisTickColor, fontSize: 10 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      tickLine={false}
                      axisLine={false}
                      width={86}
                      tick={{ fill: axisLabelColor, fontSize: 10, fontWeight: 600 }}
                    />
                    <Tooltip content={renderProductChartTooltip} />
                    <Bar dataKey="cost" stackId="prod" fill="#64748B" barSize={14} />
                    <Bar
                      dataKey="profit"
                      stackId="prod"
                      fill="#22C55E"
                      radius={[0, 5, 5, 0]}
                      barSize={14}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-slate-200/70 dark:divide-white/10 text-xs tabular-nums">
                {sortedProducts.map((p, idx) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-slate-400 w-5 shrink-0">
                        {idx + 1}.
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold truncate">{p.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {p.qty} {p.unit} · Rev: {formatPKR(p.revenue)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-black text-[#16A34A] dark:text-[#22C55E]">
                        {formatSignedPKR(p.profit)}
                      </div>
                      <div className="text-[10px] font-bold text-amber-500 dark:text-amber-400">
                        {p.marginPct}% margin
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Top Customers & Unpaid Receivables */}
        <div
          className={`max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3.5 min-w-0 ${cardSurface}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-sm sm:text-base font-black flex items-center gap-2">
                <Users size={16} className="text-amber-400 shrink-0" />
                <span>Customer &amp; Receivables Leaderboard</span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Highest-value hotels &amp; buyers or pending unpaid balances.
              </p>
            </div>

            <div
              className={`inline-flex items-center p-0.5 rounded-xl border text-[11px] font-bold shrink-0 self-start sm:self-auto ${toggleGroupSurface}`}
            >
              <button
                type="button"
                onClick={() => setCustomerSort('spent')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                  customerSort === 'spent'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Top Buyers
              </button>
              <button
                type="button"
                onClick={() => setCustomerSort('unpaid')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                  customerSort === 'unpaid'
                    ? 'bg-[#22C55E] text-[#051209] font-black'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Unpaid Dues
              </button>
            </div>
          </div>

          {sortedCustomers.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {customerSort === 'unpaid'
                ? 'All customer bills in this period are settled!'
                : `No customer orders recorded in ${analytics.periodLabel}.`}
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/10 text-xs tabular-nums">
              {sortedCustomers.map((c, idx) => (
                <div key={c.key} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[11px] font-bold text-slate-400 w-5 shrink-0">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold truncate">{c.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {c.orders} {c.orders === 1 ? 'order' : 'orders'} · Avg.{' '}
                        {formatPKR(c.avgOrder)}
                        {c.phone ? ` · ${c.phone}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-black text-slate-900 dark:text-white">
                      {formatPKR(c.totalSpent)}
                    </div>
                    {c.unpaid > 0 ? (
                      <div className="text-[10px] font-bold text-amber-500 dark:text-amber-400">
                        Due: {formatPKR(c.unpaid)}
                      </div>
                    ) : (
                      <div className="text-[10px] font-semibold text-[#16A34A] dark:text-[#22C55E]">
                        Paid
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
