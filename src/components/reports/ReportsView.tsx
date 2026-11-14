import React, { useState } from 'react';
import { 
  BarChart3, 
  Download, 
  Printer, 
  TrendingUp, 
  Calendar, 
  DollarSign, 
  FileSpreadsheet, 
  Receipt, 
  ArrowUpRight, 
  ArrowDownRight,
  ShieldAlert
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const ReportsView: React.FC = () => {
  const { orders, expenses, purchases, currentUser, settings } = useStore();
  const [dateFilter, setDateFilter] = useState<'today' | '7days' | 'month' | 'all'>('all');

  // Filter orders by date range
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  const filteredOrders = orders.filter(o => {
    if (dateFilter === 'today') return o.orderDate.startsWith(todayStr);
    if (dateFilter === '7days') {
      const d = new Date(o.orderDate);
      const diffTime = Math.abs(now.getTime() - d.getTime());
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) <= 7;
    }
    if (dateFilter === 'month') {
      const currentMonth = now.toISOString().slice(0, 7);
      return o.orderDate.startsWith(currentMonth);
    }
    return true;
  });

  // Financial calculations
  // Product sales (excluding rider delivery charges as per Dogar Sabzi business rule)
  const totalVegetableRevenue = filteredOrders.reduce((sum, o) => sum + o.vegetableTotal, 0);
  const totalRiderChargesCollected = filteredOrders.reduce((sum, o) => sum + o.deliveryCharges, 0);
  const totalDiscountsGiven = filteredOrders.reduce((sum, o) => sum + o.discount, 0);

  // Cost of Goods Sold (COGS)
  const totalCogs = filteredOrders.reduce((sum, o) => {
    const oCost = o.items.reduce((iSum, it) => iSum + (it.purchasePrice * it.quantity), 0);
    return sum + oCost;
  }, 0);

  const grossProfit = Math.max(0, totalVegetableRevenue - totalCogs);
  const grossMarginPercent = totalVegetableRevenue > 0 ? Math.round((grossProfit / totalVegetableRevenue) * 100) : 0;

  // Operating Expenses in period
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfit = grossProfit - totalExpenses;
  const netMarginPercent = totalVegetableRevenue > 0 ? Math.round((netProfit / totalVegetableRevenue) * 100) : 0;

  const totalWholesalePurchases = purchases.reduce((sum, p) => sum + p.totalAmount, 0);
  const averageOrderValue = filteredOrders.length > 0 ? Math.round(totalVegetableRevenue / filteredOrders.length) : 0;
  
  const pendingOrders = filteredOrders.filter(o => o.paymentStatus === 'Unpaid' || o.paymentStatus === 'Pending Collection');
  const outstandingReceivables = pendingOrders.reduce((sum, o) => sum + o.vegetableTotal, 0);

  // Export to CSV
  const handleExportCSV = () => {
    const headers = ['Order ID', 'Date', 'Customer Name', 'Area', 'Vegetable Total (PKR)', 'Rider Delivery (PKR)', 'Grand Total (PKR)', 'Payment Status', 'Delivery Status'];
    const rows = filteredOrders.map(o => [
      o.id,
      new Date(o.orderDate).toLocaleDateString('en-PK'),
      `"${o.customerName}"`,
      `"${o.deliveryArea}"`,
      o.vegetableTotal,
      o.deliveryCharges,
      o.grandTotal,
      o.paymentStatus,
      o.orderStatus
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Dogar_Sabzi_SalesReport_${dateFilter}_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Staff restriction check
  if (!currentUser || currentUser.role === 'Staff' || currentUser.role === 'Customer') {
    return (
      <div className="p-8 max-w-xl mx-auto text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldAlert size={32} />
        </div>
        <h3 className="text-lg font-bold text-slate-800">Access Restricted</h3>
        <p className="text-xs text-slate-500">
          Financial statements, Net Profit, and COGS reports are restricted to <b>Admin</b> and <b>Manager</b> roles.
          Switch role from the sidebar profile menu to view.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <BarChart3 size={15} />
            <span>Audited Profit & Loss Ledger (PKR)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Financial & Profit / Loss Statement
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Separates produce sales revenue from pass-through rider delivery charges with true Net Profit accounting.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl border border-[#E2E8E5] hover:bg-[#F4F7F5] text-slate-700 text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Printer size={15} />
            <span>Print Statement</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet size={15} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Date Filter Bar */}
      <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-[#E2E8E5] shadow-2xs w-fit">
        {(['today', '7days', 'month', 'all'] as const).map(f => (
          <button
            key={f}
            onClick={() => setDateFilter(f)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer capitalize ${
              dateFilter === f ? 'bg-[#16834A] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {f === 'today' ? 'Today' : f === '7days' ? 'Last 7 Days' : f === 'month' ? 'This Month' : 'All Time'}
          </button>
        ))}
      </div>

      {/* P&L Statement Card */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-6 shadow-2xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E8E5]">
          <div>
            <h3 className="text-base font-bold text-[#202923]">Income Statement Breakdown</h3>
            <span className="text-xs text-slate-400">Strictly follows Dogar Sabzi retail accounting formula</span>
          </div>
          <span className="text-xs font-mono font-bold text-[#16834A] bg-emerald-50 px-2.5 py-1 rounded-lg">
            Currency: PKR
          </span>
        </div>

        <div className="space-y-3 text-xs sm:text-sm">
          {/* Revenue */}
          <div className="flex items-center justify-between py-2 border-b border-slate-100">
            <div>
              <span className="font-bold text-slate-800 text-sm">1. Gross Vegetable Revenue</span>
              <span className="text-[11px] text-slate-400 block">Total retail vegetable billings</span>
            </div>
            <span className="font-bold tabular-nums text-slate-900">
              Rs. {(totalVegetableRevenue + totalDiscountsGiven).toLocaleString()}
            </span>
          </div>

          {/* Discounts */}
          <div className="flex items-center justify-between py-2 border-b border-slate-100 text-[#E7473D]">
            <div>
              <span className="font-semibold">Less: Promotional Discounts</span>
            </div>
            <span className="font-bold tabular-nums">
              - Rs. {totalDiscountsGiven.toLocaleString()}
            </span>
          </div>

          {/* Net Vegetable Sales */}
          <div className="flex items-center justify-between py-2.5 bg-emerald-50/60 p-3 rounded-xl font-bold text-[#16834A]">
            <span>Net Vegetable Sales Revenue (Dogar Sabzi)</span>
            <span className="text-base tabular-nums">Rs. {totalVegetableRevenue.toLocaleString()}</span>
          </div>

          {/* COGS */}
          <div className="flex items-center justify-between py-2 border-b border-slate-100 text-slate-600">
            <div>
              <span className="font-bold text-slate-800">2. Cost of Goods Sold (COGS)</span>
              <span className="text-[11px] text-slate-400 block">Morning wholesale mandi cost of produce sold</span>
            </div>
            <span className="font-bold tabular-nums text-[#E7473D]">
              - Rs. {totalCogs.toLocaleString()}
            </span>
          </div>

          {/* Gross Profit */}
          <div className="flex items-center justify-between py-3 bg-[#F4F7F5] p-3 rounded-xl font-bold text-[#202923]">
            <div>
              <span className="text-sm font-extrabold">Gross Profit</span>
              <span className="text-[11px] text-slate-500 block">Gross Margin: {grossMarginPercent}%</span>
            </div>
            <span className="text-lg font-black text-[#16834A] tabular-nums">
              Rs. {grossProfit.toLocaleString()}
            </span>
          </div>

          {/* Operating Expenses */}
          <div className="flex items-center justify-between py-2 border-b border-slate-100 text-slate-600">
            <div>
              <span className="font-bold text-slate-800">3. Operating Expenses</span>
              <span className="text-[11px] text-slate-400 block">Packaging kraft bags, fuel, labour, rent & ads</span>
            </div>
            <span className="font-bold tabular-nums text-[#E7473D]">
              - Rs. {totalExpenses.toLocaleString()}
            </span>
          </div>

          {/* Net Profit */}
          <div className={`flex items-center justify-between py-4 p-4 rounded-xl font-extrabold text-base ${
            netProfit >= 0 ? 'bg-[#16834A] text-white shadow-sm' : 'bg-[#E7473D] text-white'
          }`}>
            <div>
              <span className="text-lg">Net Profit / (Loss)</span>
              <span className="text-xs block opacity-90 font-medium">Net Profit Margin: {netMarginPercent}%</span>
            </div>
            <span className="text-2xl font-black tabular-nums">
              Rs. {netProfit.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Note on Rider charges */}
        <div className="p-3.5 bg-amber-50/70 border border-amber-200/60 rounded-xl text-xs text-amber-900 leading-snug">
          <span className="font-bold">Pass-Through Accounting Rule: </span>
          A total of <b>Rs. {totalRiderChargesCollected.toLocaleString()}</b> was handled in rider delivery charges across {filteredOrders.length} dispatches. In accordance with Dogar Sabzi policies, rider delivery fees are paid directly to Yango, inDrive, or contract riders, and are not counted as Dogar Sabzi business revenue.
        </div>
      </div>

      {/* Additional Performance Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#E2E8E5] shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">Average Order Value (AOV)</span>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            Rs. {averageOrderValue.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Produce average per morning delivery</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#E2E8E5] shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">Wholesale Mandi Purchases</span>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            Rs. {totalWholesalePurchases.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Total bulk farm replenishment</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#E2E8E5] shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">Outstanding Receivables</span>
          <div className="text-2xl font-black text-amber-700 mt-1 tabular-nums">
            Rs. {outstandingReceivables.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {pendingOrders.length} pending post-delivery settlements
          </span>
        </div>
      </div>
    </div>
  );
};
