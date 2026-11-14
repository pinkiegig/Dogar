import React, { useState, useEffect } from 'react';
import { 
  Menu, 
  Search, 
  Bell, 
  Plus, 
  ShoppingCart, 
  TrendingUp, 
  AlertTriangle, 
  Package, 
  Clock, 
  X,
  ArrowRight,
  Store
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface TopNavProps {
  onOpenMobileMenu: () => void;
  onOpenAddProductModal?: () => void;
  onOpenAddCustomerModal?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ 
  onOpenMobileMenu,
  onOpenAddProductModal,
  onOpenAddCustomerModal
}) => {
  const { 
    activeTab, 
    setActiveTab, 
    products, 
    orders, 
    customers, 
    setSelectedOrderForInvoice,
    isFirestoreConnected,
    darkMode
  } = useStore();

  const [currentDate, setCurrentDate] = useState<string>('');
  const [currentTime, setCurrentTime] = useState<string>('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);

  // Live Clock updated every second in Asia/Karachi timezone
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      // Format date in Asia/Karachi
      const dateStr = new Intl.DateTimeFormat('en-PK', {
        timeZone: 'Asia/Karachi',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }).format(now);

      const timeStr = new Intl.DateTimeFormat('en-PK', {
        timeZone: 'Asia/Karachi',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      }).format(now);

      setCurrentDate(dateStr);
      setCurrentTime(timeStr);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Compute notifications
  const lowStockProducts = products.filter(p => p.currentStock <= p.minStockAlert);
  const pendingOrders = orders.filter(o => o.orderStatus === 'New Order' || o.orderStatus === 'Preparing');
  const unpaidOrders = orders.filter(o => o.paymentStatus === 'Unpaid' || o.paymentStatus === 'Pending Collection');
  const totalNotifications = lowStockProducts.length + pendingOrders.length + (unpaidOrders.length > 0 ? 1 : 0);

  // Global search filtering
  const matchingProducts = searchQuery.trim() 
    ? products.filter(p => 
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        (p.urduName && p.urduName.includes(searchQuery)) ||
        p.sku.toLowerCase().includes(searchQuery.toLowerCase())
      ).slice(0, 4)
    : [];

  const matchingOrders = searchQuery.trim()
    ? orders.filter(o => 
        o.id.toLowerCase().includes(searchQuery.toLowerCase()) || 
        o.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.customerPhone.includes(searchQuery)
      ).slice(0, 4)
    : [];

  const matchingCustomers = searchQuery.trim()
    ? customers.filter(c => 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        c.phone.includes(searchQuery) ||
        c.address.toLowerCase().includes(searchQuery.toLowerCase())
      ).slice(0, 4)
    : [];

  const getPageTitle = (tab: string) => {
    switch (tab) {
      case 'storefront': return 'ڈوگر سبزی (Dogar Sabzi) - Online Catalogue';
      case 'mini-pos': return 'Dogar Sabzi Counter Mini-POS';
      case 'dashboard': return 'Business Analytics Dashboard';
      case 'pos': return 'Point of Sale (Billing & Dispatch)';
      case 'daily-price': return 'Daily Mandi Price Update';
      case 'products': return 'Product Catalog & Pricing';
      case 'categories': return 'Product Categories';
      case 'inventory': return 'Inventory & Stock Movements';
      case 'purchases': return 'Purchase Management (Wholesale)';
      case 'suppliers': return 'Mandi Suppliers & Commission Agents';
      case 'customers': return 'Customer Directory & Accounts';
      case 'orders': return 'Order Management & Invoicing';
      case 'delivery': return 'Delivery Management (5 AM - 11 AM)';
      case 'expenses': return 'Expense Tracker';
      case 'reports': return 'Financial Reports & Profit / Loss';
      case 'settings': return 'System Settings & Preferences';
      default: return 'Dogar Sabzi (ڈوگر سبزی)';
    }
  };

  return (
    <header className="h-18 bg-white dark:bg-[#101813] border-b border-[#E2E8E5] dark:border-[#1F3325] px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-2xs">
      {/* Left: Mobile hamburger + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden w-9 h-9 rounded-lg border border-[#E2E8E5] dark:border-[#1F3325] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-[#F4F7F5] dark:hover:bg-[#18261E]"
        >
          <Menu size={20} />
        </button>

        <div className="flex flex-col min-w-0">
          <h1 className="text-base lg:text-lg font-bold text-[#202923] dark:text-white tracking-tight truncate">
            {getPageTitle(activeTab)}
          </h1>
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span className="text-[#16834A] dark:text-[#22C55E] font-semibold">ملتان چونگی سبزی منڈی، لاہور</span>
            <span>·</span>
            <span>Helpline: 0321-8823388</span>
            {isFirestoreConnected && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#16834A] dark:text-[#22C55E] text-[10px] font-bold border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16834A] dark:bg-[#22C55E] animate-pulse"></span>
                  <span>Live</span>
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Center: Global Search Bar */}
      <div className="hidden md:flex flex-1 max-w-md relative">
        <div className="relative w-full">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search vegetable, SKU, Order ID, or customer..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchDropdownOpen(true);
            }}
            onFocus={() => setSearchDropdownOpen(true)}
            className="w-full bg-[#F4F7F5] border border-transparent focus:border-[#16834A] rounded-xl pl-10 pr-8 py-2 text-xs lg:text-sm text-[#202923] placeholder-slate-400 focus:outline-none focus:bg-white transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSearchDropdownOpen(false);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Global Search Dropdown */}
        {searchDropdownOpen && searchQuery.trim() && (
          <div className="absolute top-12 left-0 right-0 bg-white rounded-2xl shadow-xl border border-[#E2E8E5] p-3 z-50 max-h-96 overflow-y-auto">
            {matchingProducts.length === 0 && matchingOrders.length === 0 && matchingCustomers.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No matching vegetables, orders, or customers found.
              </div>
            ) : (
              <div className="space-y-3">
                {matchingProducts.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1">
                      Vegetables & Products
                    </div>
                    {matchingProducts.map(p => (
                      <div 
                        key={p.id}
                        onClick={() => {
                          setActiveTab('products');
                          setSearchDropdownOpen(false);
                        }}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-[#F4F7F5] cursor-pointer text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">{p.name}</span>
                          {p.urduName && <span className="text-slate-500 font-urdu">{p.urduName}</span>}
                        </div>
                        <span className="font-bold text-[#16834A] tabular-nums">Rs. {p.sellingPrice} / {p.baseUnit}</span>
                      </div>
                    ))}
                  </div>
                )}

                {matchingOrders.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1">
                      Orders
                    </div>
                    {matchingOrders.map(o => (
                      <div 
                        key={o.id}
                        onClick={() => {
                          setSelectedOrderForInvoice(o);
                          setActiveTab('orders');
                          setSearchDropdownOpen(false);
                        }}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-[#F4F7F5] cursor-pointer text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#16834A]">{o.id}</span>
                          <span className="text-slate-600 ml-2">{o.customerName}</span>
                        </div>
                        <span className="font-bold tabular-nums">Rs. {o.grandTotal}</span>
                      </div>
                    ))}
                  </div>
                )}

                {matchingCustomers.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1">
                      Customers
                    </div>
                    {matchingCustomers.map(c => (
                      <div 
                        key={c.id}
                        onClick={() => {
                          setActiveTab('customers');
                          setSearchDropdownOpen(false);
                        }}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-[#F4F7F5] cursor-pointer text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-800">{c.name}</span>
                          <span className="text-slate-400 ml-2">{c.phone}</span>
                        </div>
                        <span className="text-slate-500 text-[11px] truncate max-w-[120px]">{c.area}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Date/Time + Quick Actions + Notifications */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">

        {/* Live Clock Card */}
        <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F4F7F5] dark:bg-[#18261E] border border-[#E2E8E5] dark:border-[#1F3325] text-xs font-medium text-slate-700 dark:text-slate-300">
          <Clock size={14} className="text-[#16834A] dark:text-[#22C55E]" />
          <span>{currentDate}</span>
          <span className="text-slate-300 dark:text-slate-600">|</span>
          <span className="font-mono text-[#16834A] dark:text-[#22C55E] font-bold tabular-nums">{currentTime}</span>
        </div>

        {/* Quick Action: Storefront Catalogue */}
        <button
          onClick={() => setActiveTab('storefront')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#16834A] dark:text-[#22C55E] bg-emerald-50 dark:bg-[#18291F] border border-emerald-200 dark:border-[#2A4433] hover:bg-emerald-100 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
        >
          <Store size={15} />
          <span>Storefront</span>
        </button>

        {/* Quick Action: Mini-POS */}
        <button
          onClick={() => setActiveTab('mini-pos')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-[#16834A] hover:bg-[#126B3C] shadow-xs transition-colors shrink-0 whitespace-nowrap cursor-pointer"
        >
          <ShoppingCart size={15} />
          <span>Walk-in POS</span>
        </button>

        {/* Notifications Button & Dropdown */}
        <div className="relative">
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="relative w-9 h-9 rounded-xl border border-[#E2E8E5] flex items-center justify-center text-slate-600 hover:bg-[#F4F7F5] transition-colors"
            title="Notifications"
          >
            <Bell size={18} />
            {totalNotifications > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#E7473D] text-white text-[10px] font-bold flex items-center justify-center">
                {totalNotifications}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 top-12 w-80 bg-white rounded-2xl shadow-xl border border-[#E2E8E5] p-3 z-50">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#E2E8E5]">
                <span className="text-xs font-bold text-[#202923]">Notifications & Alerts</span>
                <span className="text-[10px] text-slate-400">{totalNotifications} active</span>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {lowStockProducts.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-100">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#E7473D]">
                      <AlertTriangle size={14} />
                      <span>{lowStockProducts.length} Vegetables Low Stock</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {lowStockProducts.map(p => p.name).join(', ')} below minimum threshold.
                    </p>
                    <button
                      onClick={() => {
                        setActiveTab('inventory');
                        setNotificationsOpen(false);
                      }}
                      className="mt-2 text-[11px] font-bold text-[#E7473D] hover:underline flex items-center gap-1"
                    >
                      <span>Restock in Inventory</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                )}

                {pendingOrders.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#16834A]">
                      <Package size={14} />
                      <span>{pendingOrders.length} Morning Orders to Pack</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      Orders scheduled for 5:00 AM - 11:00 AM dispatch.
                    </p>
                    <button
                      onClick={() => {
                        setActiveTab('orders');
                        setNotificationsOpen(false);
                      }}
                      className="mt-2 text-[11px] font-bold text-[#16834A] hover:underline flex items-center gap-1"
                    >
                      <span>View Orders</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                )}

                {unpaidOrders.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
                      <Clock size={14} />
                      <span>{unpaidOrders.length} Orders Awaiting Payment</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      Remember: Dogar Sabzi customers pay via JazzCash/EasyPaisa after inspecting produce.
                    </p>
                  </div>
                )}

                {totalNotifications === 0 && (
                  <div className="py-4 text-center text-xs text-slate-400">
                    All orders dispatched and inventory is well stocked.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
