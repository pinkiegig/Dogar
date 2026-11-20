import React, { useEffect, useState } from 'react';
import {
  Wallet,
  Plus,
  Search,
  Trash2,
  Pencil,
  Calendar,
  X,
  Check,
  PieChart as PieChartIcon,
  Receipt
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell
} from 'recharts';
import { useStore } from '../../context/StoreContext';
import { Expense, ExpenseCategory, PaymentMethod } from '../../types';

export const EXPENSE_CATEGORY_OPTIONS: {
  id: ExpenseCategory;
  color: string;
  badgeClass: string;
}[] = [
  { id: 'Packaging', color: '#22C55E', badgeClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' },
  { id: 'Fuel', color: '#F59E0B', badgeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30' },
  { id: 'Labour', color: '#38BDF8', badgeClass: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  { id: 'Delivery Expenses', color: '#818CF8', badgeClass: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30' },
  { id: 'Vegetable Purchasing', color: '#10B981', badgeClass: 'bg-teal-500/15 text-teal-400 border-teal-500/30' },
  { id: 'Electricity', color: '#FBBF24', badgeClass: 'bg-yellow-500/15 text-yellow-500 border-yellow-500/30' },
  { id: 'Rent', color: '#A855F7', badgeClass: 'bg-purple-500/15 text-purple-400 border-purple-500/30' },
  { id: 'Marketing', color: '#EC4899', badgeClass: 'bg-pink-500/15 text-pink-400 border-pink-500/30' },
  { id: 'Other Expenses', color: '#94A3B8', badgeClass: 'bg-slate-500/15 text-slate-400 border-slate-500/30' }
];

const QUICK_EXPENSE_PRESETS: { label: string; category: ExpenseCategory; description: string }[] = [
  { label: 'Kraft Bags', category: 'Packaging', description: 'Produce kraft bags & packing tape' },
  { label: 'Vehicle Fuel', category: 'Fuel', description: 'Delivery bike & van petrol' },
  { label: 'Mandi Labour', category: 'Labour', description: 'Daily loader & sorting labour wages' },
  { label: 'Electricity', category: 'Electricity', description: 'Shop & chiller electricity bill' },
  { label: 'Shop Rent', category: 'Rent', description: 'Mandi shop & store monthly rent' },
  { label: 'Ice / Cold', category: 'Other Expenses', description: 'Ice blocks for leafy greens freshness' }
];

const getLocalDateKey = (dateInput: string | Date): string => {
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

interface ExpenseModuleViewProps {
  autoOpenModal?: boolean;
  onAutoOpenHandled?: () => void;
}

export const ExpenseModuleView: React.FC<ExpenseModuleViewProps> = ({
  autoOpenModal,
  onAutoOpenHandled
}) => {
  const { expenses, addExpense, updateExpense, deleteExpense, darkMode, currentUser } = useStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ExpenseCategory>('All');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'today' | 'week' | 'month'>('month');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);

  // Form fields
  const todayKey = getLocalDateKey(new Date());
  const [formDate, setFormDate] = useState<string>(todayKey);
  const [formCategory, setFormCategory] = useState<ExpenseCategory>('Packaging');
  const [formDescription, setFormDescription] = useState('');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formPaymentMethod, setFormPaymentMethod] = useState<PaymentMethod>('Cash');
  const [formReference, setFormReference] = useState('');

  useEffect(() => {
    if (autoOpenModal) {
      openCreateModal();
      onAutoOpenHandled?.();
    }
  }, [autoOpenModal]);

  const openCreateModal = () => {
    setEditingExpense(null);
    setFormDate(getLocalDateKey(new Date()));
    setFormCategory('Packaging');
    setFormDescription('');
    setFormAmount('');
    setFormPaymentMethod('Cash');
    setFormReference('');
    setIsModalOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setFormDate(getLocalDateKey(exp.date) || getLocalDateKey(new Date()));
    setFormCategory(exp.category);
    setFormDescription(exp.description);
    setFormAmount(String(exp.amount));
    setFormPaymentMethod(exp.paymentMethod || 'Cash');
    setFormReference(exp.reference || '');
    setIsModalOpen(true);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(formAmount);
    if (!formDescription.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) return;

    const normalizedDateIso = `${formDate || getLocalDateKey(new Date())}T12:00:00.000Z`;

    if (editingExpense) {
      updateExpense(editingExpense.id, {
        date: normalizedDateIso,
        category: formCategory,
        description: formDescription.trim(),
        amount: Math.round(numericAmount),
        paymentMethod: formPaymentMethod,
        reference: formReference.trim() || undefined
      });
    } else {
      addExpense({
        date: normalizedDateIso,
        category: formCategory,
        description: formDescription.trim(),
        amount: Math.round(numericAmount),
        paymentMethod: formPaymentMethod,
        reference: formReference.trim() || undefined
      });
    }

    setIsModalOpen(false);
    setEditingExpense(null);
  };

  // Period boundary calculations (local calendar aligned)
  const now = new Date();
  const dayOfWeek = now.getDay();
  const distanceToMonday = (dayOfWeek + 6) % 7;
  const startOfWeekDate = new Date(now);
  startOfWeekDate.setDate(now.getDate() - distanceToMonday);
  const weekStartKey = getLocalDateKey(startOfWeekDate);
  const monthStartKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

  const matchesPeriod = (exp: Expense, period: 'all' | 'today' | 'week' | 'month') => {
    if (period === 'all') return true;
    const key = getLocalDateKey(exp.date);
    if (!key) return false;
    if (period === 'today') return key === todayKey;
    if (period === 'week') return key >= weekStartKey;
    return key >= monthStartKey;
  };

  const todayExpenses = expenses.filter(e => matchesPeriod(e, 'today'));
  const weekExpenses = expenses.filter(e => matchesPeriod(e, 'week'));
  const monthExpenses = expenses.filter(e => matchesPeriod(e, 'month'));

  const todaySum = todayExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const weekSum = weekExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const monthSum = monthExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const allTimeSum = expenses.reduce((s, e) => s + (e.amount || 0), 0);

  // Category aggregation for selected timeframe
  const periodScopedExpenses = expenses.filter(e => matchesPeriod(e, periodFilter));
  const periodTotal = periodScopedExpenses.reduce((s, e) => s + (e.amount || 0), 0);

  const categorySummary = EXPENSE_CATEGORY_OPTIONS.map(opt => {
    const items = periodScopedExpenses.filter(e => e.category === opt.id);
    const total = items.reduce((s, e) => s + (e.amount || 0), 0);
    return {
      ...opt,
      shortName: opt.id === 'Vegetable Purchasing' ? 'Veg Buying' : opt.id === 'Delivery Expenses' ? 'Delivery' : opt.id === 'Other Expenses' ? 'Other' : opt.id,
      total,
      count: items.length,
      share: periodTotal > 0 ? Math.round((total / periodTotal) * 100) : 0
    };
  })
    .filter(c => c.total > 0)
    .sort((a, b) => b.total - a.total);

  const topCategoryOverall = (() => {
    const grouped: Record<string, number> = {};
    monthExpenses.forEach(e => {
      grouped[e.category] = (grouped[e.category] || 0) + (e.amount || 0);
    });
    const sorted = Object.entries(grouped).sort((a, b) => b[1] - a[1]);
    return sorted[0] || null;
  })();

  // Filtered ledger list
  const filteredExpenses = periodScopedExpenses.filter(exp => {
    const matchesCat = selectedCategory === 'All' || exp.category === selectedCategory;
    if (!matchesCat) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      exp.description.toLowerCase().includes(q) ||
      exp.category.toLowerCase().includes(q) ||
      exp.paymentMethod.toLowerCase().includes(q) ||
      (exp.reference || '').toLowerCase().includes(q) ||
      (exp.recordedBy || '').toLowerCase().includes(q)
    );
  });

  const getCategoryMeta = (cat: ExpenseCategory) =>
    EXPENSE_CATEGORY_OPTIONS.find(c => c.id === cat) || EXPENSE_CATEGORY_OPTIONS[EXPENSE_CATEGORY_OPTIONS.length - 1];

  const renderCategoryTooltip = ({
    active,
    payload
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: (typeof categorySummary)[number] }>;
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
        <div className="font-bold mb-1">{item.id}</div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-400">Amount</span>
          <span className="font-bold text-rose-400">Rs. {item.total.toLocaleString()}</span>
        </div>
        <div className="flex items-center justify-between gap-4 mt-0.5">
          <span className="text-slate-400">Share · Entries</span>
          <span className="font-semibold">{item.share}% · {item.count}</span>
        </div>
      </div>
    );
  };

  const canAccessExpenses =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Manager' ||
    (currentUser?.role === 'Staff' && (currentUser?.allowedModules?.includes('expenses') ?? false));

  if (!canAccessExpenses) {
    return null;
  }

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-4 sm:space-y-5 min-w-0">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className={`max-w-full overflow-x-hidden p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border min-w-0 ${
          darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold tracking-tight text-slate-500 dark:text-slate-400 truncate">
              Today&apos;s Expenses
            </span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-rose-500/15 text-rose-500 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Calendar size={14} />
            </div>
          </div>
          <div className="text-base sm:text-2xl font-black text-rose-500 dark:text-rose-400 tabular-nums truncate">
            Rs. {todaySum.toLocaleString()}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {todayExpenses.length} {todayExpenses.length === 1 ? 'entry' : 'entries'} today
          </div>
        </div>

        <div className={`max-w-full overflow-x-hidden p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border min-w-0 ${
          darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold tracking-tight text-slate-500 dark:text-slate-400 truncate">
              This Week
            </span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Wallet size={14} />
            </div>
          </div>
          <div className="text-base sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums truncate">
            Rs. {weekSum.toLocaleString()}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {weekExpenses.length} {weekExpenses.length === 1 ? 'entry' : 'entries'} this week
          </div>
        </div>

        <div className={`max-w-full overflow-x-hidden p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border min-w-0 ${
          darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold tracking-tight text-slate-500 dark:text-slate-400 truncate">
              This Month
            </span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-rose-500/15 text-rose-500 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Receipt size={14} />
            </div>
          </div>
          <div className="text-base sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums truncate">
            Rs. {monthSum.toLocaleString()}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {monthExpenses.length} {monthExpenses.length === 1 ? 'entry' : 'entries'} this month
          </div>
        </div>

        <div className={`max-w-full overflow-x-hidden p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border min-w-0 ${
          darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold tracking-tight text-slate-500 dark:text-slate-400 truncate">
              Top Cost (Month)
            </span>
            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
              darkMode ? 'bg-[#1A2A20] text-[#22C55E]' : 'bg-emerald-50 text-[#16834A]'
            }`}>
              <PieChartIcon size={14} />
            </div>
          </div>
          <div className="text-sm sm:text-lg font-black truncate text-slate-900 dark:text-white">
            {topCategoryOverall ? topCategoryOverall[0] : 'No Expenses'}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums truncate">
            {topCategoryOverall
              ? `Rs. ${topCategoryOverall[1].toLocaleString()} · Total Rs. ${allTimeSum.toLocaleString()}`
              : 'Deducted from Net Profit'}
          </div>
        </div>
      </div>

      {/* Category Breakdown Chart + Action Header */}
      <div className={`max-w-full rounded-2xl sm:rounded-3xl p-4 sm:p-6 border space-y-4 min-w-0 overflow-hidden ${
        darkMode ? 'bg-[#121E16] border-[#1F3325]' : 'bg-white border-slate-200 shadow-xs'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Wallet size={18} className="text-rose-400 shrink-0" />
              <h3 className="text-sm sm:text-base font-black truncate">
                Business Expenses &amp; Category Breakdown
              </h3>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
              All recorded operating costs are automatically deducted from Dashboard Net Profit &amp; 7-Day Profit Trends.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0 max-w-full">
            {/* Period Filter Pills */}
            <div className={`max-w-full overflow-x-auto scrollbar-none inline-flex items-center p-0.5 rounded-xl border text-[11px] font-bold ${
              darkMode ? 'bg-[#0B140E] border-[#1F3325]' : 'bg-slate-100 border-slate-200'
            }`}>
              {([
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'Week' },
                { id: 'month', label: 'Month' },
                { id: 'all', label: 'All' }
              ] as const).map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriodFilter(p.id)}
                  className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    periodFilter === p.id
                      ? 'bg-[#22C55E] text-[#051209]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus size={15} />
              <span>Record Expense</span>
            </button>
          </div>
        </div>

        {/* Category Chart + Share Breakdown */}
        {categorySummary.length === 0 ? (
          <div className={`py-8 px-4 rounded-2xl border border-dashed text-center space-y-2 ${
            darkMode ? 'border-white/10 bg-[#0E1611]' : 'border-slate-200 bg-slate-50'
          }`}>
            <Wallet size={24} className="mx-auto text-slate-500" />
            <div className="text-xs sm:text-sm font-bold text-slate-300">
              No Expenses Recorded for This Period
            </div>
            <p className="text-[11px] text-slate-400 max-w-md mx-auto">
              Tap <strong>Record Expense</strong> to log daily fuel, packaging, labour wages, rent, or utilities.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-center min-w-0">
            <div
              className="lg:col-span-3 w-full min-w-0 overflow-hidden"
              style={{ height: Math.max(185, categorySummary.length * 38) }}
            >
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  layout="vertical"
                  data={categorySummary}
                  margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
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
                    tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : `${v}`)}
                    tick={{ fill: darkMode ? '#94A3B8' : '#64748B', fontSize: 10 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={82}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: darkMode ? '#E2E8F0' : '#334155', fontSize: 11, fontWeight: 600 }}
                  />
                  <Tooltip
                    content={renderCategoryTooltip}
                    allowEscapeViewBox={{ x: false, y: false }}
                    wrapperStyle={{ zIndex: 30, maxWidth: 'calc(100vw - 48px)', pointerEvents: 'none' }}
                    cursor={{ fill: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                  />
                  <Bar dataKey="total" name="Expense" radius={[0, 6, 6, 0]} barSize={18}>
                    {categorySummary.map(entry => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-2 space-y-2 min-w-0">
              <div className="flex items-center justify-between text-xs pb-1.5 border-b border-white/10">
                <span className="font-bold text-slate-400">Category Share</span>
                <span className="font-black text-rose-400 tabular-nums">
                  Rs. {periodTotal.toLocaleString()}
                </span>
              </div>
              <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1">
                {categorySummary.map(cat => (
                  <div key={cat.id} className="flex items-center justify-between gap-2 text-xs tabular-nums py-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="font-semibold truncate">{cat.id}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-slate-400">{cat.share}%</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        Rs. {cat.total.toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Expense Ledger (Filter + List) */}
      <div className={`max-w-full overflow-x-hidden rounded-2xl sm:rounded-3xl p-4 sm:p-6 border space-y-4 min-w-0 ${
        darkMode ? 'bg-[#121E16] border-[#1F3325]' : 'bg-white border-slate-200 shadow-xs'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold">Expense Ledger ({filteredExpenses.length})</h3>
            <p className="text-[11px] text-slate-400">
              Search, edit, or recategorize individual operating expenses.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, category, ref..."
              className={`w-full pl-9 pr-9 py-2 min-h-[42px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                darkMode
                  ? 'border-[#223828] bg-[#0E1611] text-white placeholder:text-slate-500'
                  : 'border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400'
              }`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full text-slate-400 hover:text-white cursor-pointer"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-2 border-b border-white/10">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`px-3 min-h-[36px] rounded-xl text-xs font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-[#22C55E] text-slate-950 border-[#22C55E] font-black'
                : darkMode
                  ? 'bg-[#152319] text-slate-300 border-[#223828] hover:border-white/20'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
            }`}
          >
            All ({periodScopedExpenses.length})
          </button>
          {EXPENSE_CATEGORY_OPTIONS.map(cat => {
            const count = periodScopedExpenses.filter(e => e.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 min-h-[36px] rounded-xl text-xs font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.id
                    ? 'bg-[#22C55E] text-slate-950 border-[#22C55E] font-black'
                    : darkMode
                      ? 'bg-[#152319] text-slate-300 border-[#223828] hover:border-white/20'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                {cat.id} {count > 0 ? `(${count})` : ''}
              </button>
            );
          })}
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No matching expense entries found.
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Stacked Cards (Zero Horizontal Scroll below 1024px) */}
            <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredExpenses.map(exp => {
                const catMeta = getCategoryMeta(exp.category);
                return (
                  <div
                    key={exp.id}
                    className={`max-w-full overflow-x-hidden min-w-0 p-3.5 rounded-2xl border space-y-2.5 ${
                      darkMode ? 'bg-[#142018] border-[#223328]' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className={`inline-block text-[10px] px-2 py-0.5 rounded-md font-bold border ${catMeta.badgeClass}`}>
                          {exp.category}
                        </span>
                        <div className="font-bold text-xs mt-1.5 text-slate-800 dark:text-white">
                          {exp.description}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-black text-sm text-rose-500 dark:text-rose-400 tabular-nums">
                          -Rs. {exp.amount.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          {new Date(exp.date).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-slate-400">
                      <div className="truncate">
                        {exp.paymentMethod}
                        {exp.reference ? ` · Ref: ${exp.reference}` : ''}
                        {exp.recordedBy ? ` · ${exp.recordedBy}` : ''}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(exp)}
                          className="w-8 h-8 rounded-lg border border-blue-500/30 bg-blue-500/10 text-blue-400 flex items-center justify-center cursor-pointer"
                          title="Edit expense"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpenseToDelete(exp)}
                          className="w-8 h-8 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 flex items-center justify-center cursor-pointer"
                          title="Delete expense"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 text-slate-400 uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-2">Date</th>
                    <th className="py-3 px-2">Category</th>
                    <th className="py-3 px-2">Description</th>
                    <th className="py-3 px-2">Method / Ref</th>
                    <th className="py-3 px-2 text-right">Amount</th>
                    <th className="py-3 px-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredExpenses.map(exp => {
                    const catMeta = getCategoryMeta(exp.category);
                    return (
                      <tr key={exp.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-2 text-slate-400 tabular-nums whitespace-nowrap">
                          {new Date(exp.date).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="py-3 px-2">
                          <span className={`inline-block text-[10px] px-2 py-0.5 rounded-md font-bold border whitespace-nowrap ${catMeta.badgeClass}`}>
                            {exp.category}
                          </span>
                        </td>
                        <td className="py-3 px-2 font-semibold">
                          <div>{exp.description}</div>
                          {exp.recordedBy && (
                            <div className="text-[10px] text-slate-400 font-normal">
                              By: {exp.recordedBy}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2 text-slate-400">
                          <div>{exp.paymentMethod}</div>
                          {exp.reference && (
                            <div className="text-[10px] font-mono opacity-80">{exp.reference}</div>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right font-black text-rose-500 dark:text-rose-400 tabular-nums whitespace-nowrap">
                          -Rs. {exp.amount.toLocaleString()}
                        </td>
                        <td className="py-3 px-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(exp)}
                              className="p-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 cursor-pointer"
                              title="Edit expense"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpenseToDelete(exp)}
                              className="p-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                              title="Delete expense"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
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

      {/* Add / Edit Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs">
          <div className={`w-full max-w-md min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-3xl border overflow-hidden shadow-2xl ${
            darkMode ? 'bg-[#121E16] border-[#243B2B] text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-[#22C55E] flex items-center justify-center">
                  <Wallet size={18} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black">
                    {editingExpense ? 'Edit Business Expense' : 'Record Business Expense'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Deducted automatically from Net Profit.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-4 sm:p-5 space-y-3.5 text-xs">
              {/* Quick Sabzi Mandi Presets */}
              {!editingExpense && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Quick Fill Presets
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_EXPENSE_PRESETS.map(p => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setFormCategory(p.category);
                          setFormDescription(p.description);
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          darkMode
                            ? 'bg-[#0E1611] border-[#223828] hover:border-[#22C55E] text-slate-200'
                            : 'bg-slate-50 border-slate-200 hover:border-[#16834A] text-slate-700'
                        }`}
                      >
                        + {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Date *</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className={`w-full min-w-0 px-3 py-2 min-h-[42px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Category *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ExpenseCategory)}
                    className={`w-full min-w-0 px-3 py-2 min-h-[42px] rounded-xl border text-base sm:text-xs font-bold focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {EXPENSE_CATEGORY_OPTIONS.map(c => (
                      <option key={c.id} value={c.id}>{c.id}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 500 Kraft bags or delivery petrol"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className={`w-full min-w-0 px-3 py-2 min-h-[42px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Amount (PKR) *</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    placeholder="e.g. 1500"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    className={`w-full min-w-0 px-3 py-2 min-h-[42px] rounded-xl border text-base sm:text-sm font-black tabular-nums focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Payment Method</label>
                  <select
                    value={formPaymentMethod}
                    onChange={(e) => setFormPaymentMethod(e.target.value as PaymentMethod)}
                    className={`w-full min-w-0 px-3 py-2 min-h-[42px] rounded-xl border text-base sm:text-xs font-semibold focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="Cash">Cash</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="EasyPaisa">EasyPaisa</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Receipt / Voucher Ref # (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. PSO-1042"
                  value={formReference}
                  onChange={(e) => setFormReference(e.target.value)}
                  className={`w-full px-3 py-2 min-h-[42px] rounded-xl border font-mono text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex items-center gap-2 pt-2 pb-safe">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-white/15 text-slate-400 hover:bg-white/5 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Check size={15} />
                  <span>{editingExpense ? 'Update Expense' : 'Save Expense'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {expenseToDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs">
          <div className={`w-full max-w-sm min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 shadow-2xl space-y-4 ${
            darkMode ? 'bg-[#121E16] border-red-500/30 text-white' : 'bg-white border-red-200 text-slate-900'
          }`}>
            <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-400 mx-auto flex items-center justify-center">
              <Trash2 size={22} />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-black">Delete Expense Entry?</h3>
              <p className="text-xs text-slate-400">
                Remove <strong>{expenseToDelete.description}</strong> (Rs. {expenseToDelete.amount.toLocaleString()})? Net profit metrics will recalculate immediately.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1 pb-safe">
              <button
                type="button"
                onClick={() => setExpenseToDelete(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-white/15 text-slate-400 hover:bg-white/5 text-xs font-bold cursor-pointer"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteExpense(expenseToDelete.id);
                  setExpenseToDelete(null);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
