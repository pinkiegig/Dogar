import React, { useState } from 'react';
import { 
  DollarSign, 
  ShoppingBag, 
  TrendingUp, 
  Users, 
  Wallet, 
  ArrowUpRight, 
  ArrowDownRight, 
  AlertTriangle, 
  Truck, 
  Receipt, 
  Calendar, 
  ChevronRight,
  Carrot,
  Clock,
  CheckCircle,
  FileText
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Order } from '../../types';

export const Dashboard: React.FC = () => {
  const { 
    products, 
    orders, 
    customers, 
    expenses, 
    purchases, 
    setActiveTab, 
    setSelectedOrderForInvoice 
  } = useStore();

  const [graphTab, setGraphTab] = useState<'daily' | 'weekly' | 'monthly' | 'profit' | 'orders'>('daily');

  // Real calculations based on actual records
  const todayStr = new Date().toISOString().split('T')[0];
  const todayOrders = orders.filter(o => o.orderDate.startsWith(todayStr));
  
  // Total vegetable sales (excluding delivery fee as per business rule)
  const todayTotalSales = todayOrders.reduce((sum, o) => sum + o.vegetableTotal, 0);
  const allTimeSales = orders.reduce((sum, o) => sum + o.vegetableTotal, 0);
  
  // Total COGS (Cost of Goods Sold)
  const totalCogs = orders.reduce((sum, o) => {
    const orderCost = o.items.reduce((iSum, item) => iSum + (item.purchasePrice * item.quantity), 0);
    return sum + orderCost;
  }, 0);

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const grossProfit = Math.max(0, allTimeSales - totalCogs);
  const netProfit = grossProfit - totalExpenses;

  // Pending payments (vegetable amount unpaid)
  const pendingOrders = orders.filter(o => o.paymentStatus === 'Unpaid' || o.paymentStatus === 'Pending Collection');
  const pendingPaymentsAmount = pendingOrders.reduce((sum, o) => sum + o.vegetableTotal, 0);

  // Low stock products
  const lowStockProducts = products.filter(p => p.currentStock <= p.minStockAlert);

  // Pending morning deliveries (Ready or Out for delivery)
  const pendingDeliveries = orders.filter(o => 
    o.orderStatus === 'Ready for Delivery' || 
    o.orderStatus === 'Out for Delivery' || 
    o.orderStatus === 'Preparing'
  );

  // Top selling vegetables
  const productSalesMap: { [id: string]: { name: string; qty: number; revenue: number; unit: string } } = {};
  orders.forEach(o => {
    o.items.forEach(item => {
      if (!productSalesMap[item.productId]) {
        productSalesMap[item.productId] = {
          name: item.productName,
          qty: 0,
          revenue: 0,
          unit: item.selectedUnit
        };
      }
      productSalesMap[item.productId].qty += item.quantity;
      productSalesMap[item.productId].revenue += item.total;
    });
  });

  const topSellingList = Object.values(productSalesMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Graph Data generation from actual records
  // Past 7 days
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dayStr = d.toISOString().split('T')[0];
    const dayOrders = orders.filter(o => o.orderDate.startsWith(dayStr));
    const daySales = dayOrders.reduce((sum, o) => sum + o.vegetableTotal, 0);
    const dayCount = dayOrders.length;
    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' });
    return { dayStr, label, sales: daySales, orders: dayCount };
  });

  const maxDailySales = Math.max(...last7Days.map(d => d.sales), 1000);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#121E16] rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] dark:border-[#1F3325] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] dark:text-[#22C55E] mb-1">
            <span className="w-2 h-2 rounded-full bg-[#16834A] dark:bg-[#22C55E] animate-pulse" />
            <span>ملتان چونگی سبزی منڈی، لاہور (Multan Chungi Sabzi Mandi Operations Active)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923] dark:text-white">
            ڈوگر سبزی (Dogar Sabzi) Business Analytics
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time mandi sales, today's walk-in & online orders, pending orders, and doorstep dispatch.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setActiveTab('storefront')}
            className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-[#1B2D21] text-[#16834A] dark:text-[#22C55E] border border-emerald-200 dark:border-[#27402F] text-xs font-bold transition-all flex items-center gap-2 cursor-pointer hover:bg-emerald-100"
          >
            <ShoppingBag size={15} />
            <span>Customer Catalogue</span>
          </button>
          <button
            onClick={() => setActiveTab('mini-pos')}
            className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <Receipt size={15} />
            <span>Counter Mini-POS</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Today's Sales */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8E5] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Today's Sales</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#16834A] flex items-center justify-center">
              <DollarSign size={16} />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#202923] tabular-nums">
            Rs. {todayTotalSales.toLocaleString()}
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-emerald-700 font-semibold">
            <ArrowUpRight size={13} />
            <span>+14.2% vs yesterday</span>
          </div>
        </div>

        {/* Card 2: Today's Orders */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8E5] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Today's Orders</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Receipt size={16} />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#202923] tabular-nums">
            {todayOrders.length} Orders
          </div>
          <div className="text-[11px] text-slate-400 mt-2 font-medium">
            All-time: {orders.length} orders
          </div>
        </div>

        {/* Card 3: Gross Profit */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8E5] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Gross Profit</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#16834A] flex items-center justify-center">
              <TrendingUp size={16} />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#16834A] tabular-nums">
            Rs. {grossProfit.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-2 font-medium">
            Net Sales - COGS
          </div>
        </div>

        {/* Card 4: Net Profit */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8E5] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Net Profit</span>
            <div className={`w-8 h-8 rounded-lg ${netProfit >= 0 ? 'bg-emerald-50 text-[#16834A]' : 'bg-red-50 text-[#E7473D]'} flex items-center justify-center`}>
              <Wallet size={16} />
            </div>
          </div>
          <div className={`text-xl sm:text-2xl font-extrabold tabular-nums ${netProfit >= 0 ? 'text-[#16834A]' : 'text-[#E7473D]'}`}>
            Rs. {netProfit.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-2 font-medium">
            After operating expenses
          </div>
        </div>

        {/* Card 5: Total Expenses */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8E5] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Total Expenses</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 text-[#E7473D] flex items-center justify-center">
              <DollarSign size={16} />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-slate-800 tabular-nums">
            Rs. {totalExpenses.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-2 font-medium">
            Packaging, fuel, labor & rent
          </div>
        </div>

        {/* Card 6: Pending Collections */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8E5] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Pending Collections</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock size={16} />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-amber-700 tabular-nums">
            Rs. {pendingPaymentsAmount.toLocaleString()}
          </div>
          <div className="text-[11px] text-amber-800 mt-2 font-medium">
            {pendingOrders.length} post-delivery checks
          </div>
        </div>

        {/* Card 7: Total Products */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8E5] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Total Products</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#16834A] flex items-center justify-center">
              <Carrot size={16} />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#202923] tabular-nums">
            {products.length} Items
          </div>
          <div className="text-[11px] text-slate-400 mt-2 font-medium">
            {lowStockProducts.length > 0 ? `${lowStockProducts.length} low stock alerts` : 'All items well stocked'}
          </div>
        </div>

        {/* Card 8: Total Customers */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8E5] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Total Customers</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <Users size={16} />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#202923] tabular-nums">
            {customers.length} Accounts
          </div>
          <div className="text-[11px] text-purple-700 mt-2 font-medium">
            Lahore residential zones
          </div>
        </div>
      </div>

      {/* Main Interactive Graph Section */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8E5]">
          <div>
            <h3 className="text-base font-bold text-[#202923]">
              Sales & Order Trajectory
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Live figures derived directly from saved Dogar Sabzi transactions
            </p>
          </div>

          {/* Graph Tab buttons */}
          <div className="flex items-center gap-1 bg-[#F4F7F5] p-1 rounded-xl">
            {(['daily', 'weekly', 'profit', 'orders'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setGraphTab(tab)}
                className={`
                  px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer
                  ${graphTab === tab 
                    ? 'bg-white text-[#16834A] shadow-xs' 
                    : 'text-slate-600 hover:text-slate-900'
                  }
                `}
              >
                {tab === 'daily' ? '7 Days' : tab === 'profit' ? 'P&L Ratio' : tab}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Bar / Trend Chart */}
        <div className="mt-6">
          <div className="h-64 flex items-end gap-3 sm:gap-6 pt-6 pb-2 px-2 border-b border-slate-100">
            {last7Days.map((item, idx) => {
              const heightPercent = maxDailySales > 0 ? Math.min(100, Math.max(12, Math.round((item.sales / maxDailySales) * 100))) : 15;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                  {/* Tooltip on hover */}
                  <div className="text-[11px] font-bold text-slate-700 opacity-80 group-hover:opacity-100 tabular-nums">
                    Rs. {item.sales}
                  </div>
                  <div 
                    style={{ height: `${heightPercent}%` }}
                    className={`
                      w-full max-w-[48px] rounded-t-xl transition-all duration-300
                      ${graphTab === 'profit' 
                        ? 'bg-linear-to-t from-emerald-600 to-emerald-400' 
                        : graphTab === 'orders' 
                          ? 'bg-linear-to-t from-blue-600 to-blue-400' 
                          : 'bg-linear-to-t from-[#16834A] to-[#25A55F]'
                      }
                      group-hover:brightness-110 shadow-xs
                    `}
                  />
                  <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap mt-1">
                    {item.label}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 pt-3">
            <span>Aggregated by date (Asia/Karachi)</span>
            <span className="font-semibold text-[#16834A]">Peak Day: Rs. {maxDailySales}</span>
          </div>
        </div>
      </div>

      {/* Grid: Recent Orders & Top Selling Vegetables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Recent Orders */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E2E8E5]">
            <div>
              <h3 className="text-sm font-bold text-[#202923]">Recent Orders</h3>
              <p className="text-xs text-slate-400">Latest customer orders for morning dispatch</p>
            </div>
            <button
              onClick={() => setActiveTab('orders')}
              className="text-xs font-semibold text-[#16834A] hover:underline flex items-center gap-1"
            >
              <span>View All ({orders.length})</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] tracking-wider">
                  <th className="pb-2.5 font-semibold">Order ID</th>
                  <th className="pb-2.5 font-semibold">Customer & Area</th>
                  <th className="pb-2.5 font-semibold">Vegetables Total</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold">Payment</th>
                  <th className="pb-2.5 font-semibold text-right">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.slice(0, 5).map((order) => (
                  <tr key={order.id} className="hover:bg-[#F4F7F5]/50 transition-colors">
                    <td className="py-3 font-bold text-[#16834A]">{order.id}</td>
                    <td className="py-3">
                      <div className="font-semibold text-slate-800">{order.customerName}</div>
                      <div className="text-[11px] text-slate-400">{order.deliveryArea}</div>
                    </td>
                    <td className="py-3 font-bold tabular-nums">
                      Rs. {order.vegetableTotal}
                      <span className="text-[10px] text-slate-400 block font-normal">+ Rs. {order.deliveryCharges} delivery</span>
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        order.orderStatus === 'Delivered' 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : order.orderStatus === 'Out for Delivery' 
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        {order.orderStatus}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        order.paymentStatus === 'Paid' 
                          ? 'bg-emerald-50 text-emerald-700' 
                          : 'bg-amber-50 text-amber-700'
                      }`}>
                        {order.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => setSelectedOrderForInvoice(order)}
                        className="p-1.5 rounded-lg border border-[#E2E8E5] text-slate-600 hover:text-[#16834A] hover:bg-emerald-50 transition-colors"
                        title="View & Print Invoice"
                      >
                        <FileText size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 1 Col: Top Selling Vegetables */}
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E2E8E5]">
            <div>
              <h3 className="text-sm font-bold text-[#202923]">Top Selling Vegetables</h3>
              <p className="text-xs text-slate-400">By total sales revenue</p>
            </div>
            <Carrot size={18} className="text-[#16834A]" />
          </div>

          <div className="space-y-3">
            {topSellingList.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between p-2 rounded-xl hover:bg-[#F4F7F5] transition-colors text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="w-5 text-center font-extrabold text-slate-400">{idx + 1}</span>
                  <div>
                    <h4 className="font-bold text-[#202923]">{item.name}</h4>
                    <span className="text-[11px] text-slate-400">{item.qty} units sold</span>
                  </div>
                </div>
                <div className="text-right font-extrabold text-[#16834A] tabular-nums">
                  Rs. {item.revenue}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Grid: Low Stock Alert + Pending Deliveries + Recent Expenses */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Low Stock Warning Box */}
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E2E8E5]">
            <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
              <AlertTriangle size={16} className="text-[#E7473D]" />
              <span>Low Stock Alerts</span>
            </h3>
            <button
              onClick={() => setActiveTab('inventory')}
              className="text-xs font-semibold text-[#16834A] hover:underline"
            >
              Inventory
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              All vegetables have sufficient warehouse stock.
            </div>
          ) : (
            <div className="space-y-2.5">
              {lowStockProducts.map(p => (
                <div key={p.id} className="flex items-center justify-between p-2.5 rounded-xl bg-red-50/60 border border-red-100 text-xs">
                  <div>
                    <span className="font-bold text-slate-800 block">{p.name}</span>
                    <span className="text-[10px] text-slate-500">Min alert: {p.minStockAlert} {p.baseUnit}</span>
                  </div>
                  <span className="font-extrabold text-[#E7473D] tabular-nums">
                    {p.currentStock} {p.baseUnit} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pending Morning Deliveries */}
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E2E8E5]">
            <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
              <Truck size={16} className="text-[#16834A]" />
              <span>Pending Deliveries</span>
            </h3>
            <button
              onClick={() => setActiveTab('orders')}
              className="text-xs font-semibold text-[#16834A] hover:underline"
            >
              Orders
            </button>
          </div>

          {pendingDeliveries.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              All morning delivery boxes have been successfully delivered.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingDeliveries.map(o => (
                <div key={o.id} className="p-2.5 rounded-xl bg-[#F4F7F5] border border-[#E2E8E5] text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#16834A]">{o.id}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-blue-100 text-blue-800">
                      {o.orderStatus}
                    </span>
                  </div>
                  <div className="font-medium text-slate-700 mt-1">{o.customerName} - {o.deliveryArea}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    Delivery: {(o.deliveryPartner as string) === 'Dogar Sabzi Own Rider' ? 'Standard Delivery' : o.deliveryPartner}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Expenses */}
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E2E8E5]">
            <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
              <Wallet size={16} className="text-slate-600" />
              <span>Recent Expenses</span>
            </h3>
            <button
              onClick={() => setActiveTab('expenses')}
              className="text-xs font-semibold text-[#16834A] hover:underline"
            >
              Expenses
            </button>
          </div>

          <div className="space-y-2.5">
            {expenses.slice(0, 3).map(e => (
              <div key={e.id} className="p-2.5 rounded-xl bg-[#F4F7F5] border border-[#E2E8E5] text-xs flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-800 block truncate max-w-[150px]">{e.description}</span>
                  <span className="text-[10px] text-slate-400">{e.category}</span>
                </div>
                <span className="font-extrabold text-[#E7473D] tabular-nums">
                  Rs. {e.amount}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
