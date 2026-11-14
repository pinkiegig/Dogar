import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Carrot, 
  TrendingUp, 
  Boxes, 
  Truck, 
  Users, 
  Receipt, 
  Wallet, 
  BarChart3, 
  Settings, 
  ChevronLeft, 
  ChevronRight, 
  Tag, 
  PackagePlus, 
  Store,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { UserRole } from '../../types';

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  collapsed, 
  setCollapsed, 
  mobileOpen, 
  setMobileOpen 
}) => {
  const { 
    activeTab, 
    setActiveTab, 
    orders, 
    products, 
    currentUser, 
    setCurrentRole,
    settings 
  } = useStore();

  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  // Compute live counter indicators
  const pendingOrdersCount = orders.filter(o => o.orderStatus === 'New Order' || o.orderStatus === 'Preparing').length;
  const lowStockCount = products.filter(p => p.currentStock <= p.minStockAlert).length;

  const menuItems = [
    { id: 'storefront', label: 'Storefront Catalogue', icon: Store, highlight: true },
    { id: 'mini-pos', label: 'Counter Mini-POS', icon: ShoppingCart },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'daily-price', label: 'Daily Price Update', icon: TrendingUp, badge: 'Mandi' },
    { id: 'products', label: 'Products & Pricing', icon: Carrot },
    { id: 'categories', label: 'Categories', icon: Tag },
    { id: 'inventory', label: 'Inventory & Stock', icon: Boxes, badge: lowStockCount > 0 ? `${lowStockCount} Low` : undefined, badgeColor: 'bg-[#E7473D] text-white' },
    { id: 'purchases', label: 'Mandi Purchases', icon: PackagePlus },
    { id: 'suppliers', label: 'Mandi Suppliers', icon: Store },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'orders', label: 'Orders & Invoices', icon: Receipt, badge: pendingOrdersCount > 0 ? `${pendingOrdersCount}` : undefined, badgeColor: 'bg-[#16834A] text-white' },
    { id: 'delivery', label: 'Delivery (5-11 AM)', icon: Truck },
    { id: 'expenses', label: 'Expenses', icon: Wallet },
    { id: 'reports', label: 'Reports & P&L', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    if (mobileOpen) setMobileOpen(false);
  };

  const handleRoleChange = (role: UserRole) => {
    setCurrentRole(role);
    setRoleMenuOpen(false);
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div 
          className="fixed inset-0 bg-black/40 z-40 lg:hidden backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`
        fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-white dark:bg-[#101813] border-r border-[#E2E8E5] dark:border-[#1F3325] transition-all duration-300 shadow-xs
        ${collapsed ? 'w-20' : 'w-64'}
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Brand Header */}
        <div className="h-18 flex items-center justify-between px-4 border-b border-[#E2E8E5] dark:border-[#1F3325] shrink-0">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-xl bg-linear-to-br from-[#16834A] to-[#25A55F] flex items-center justify-center text-white font-black text-xl shadow-xs shrink-0">
              DS
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-[#202923] dark:text-white tracking-tight leading-tight truncate">
                  {settings.businessName}
                </span>
                <span className="text-[11px] font-medium text-[#16834A] dark:text-[#22C55E] tracking-normal leading-tight truncate">
                  {settings.tagline}
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex w-7 h-7 rounded-lg border border-[#E2E8E5] items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-[#F4F7F5] transition-colors shrink-0"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group relative
                  ${isActive 
                    ? 'bg-[#16834A] text-white shadow-xs' 
                    : item.highlight 
                      ? 'text-[#16834A] bg-[#16834A]/5 hover:bg-[#16834A]/10' 
                      : 'text-[#4A554E] hover:text-[#202923] hover:bg-[#F4F7F5]'
                  }
                `}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={19} className={`shrink-0 ${isActive ? 'text-white' : item.highlight ? 'text-[#16834A]' : 'text-slate-500 group-hover:text-slate-800'}`} />
                
                {!collapsed && (
                  <span className="truncate flex-1 text-left">{item.label}</span>
                )}

                {!collapsed && item.badge && (
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${item.badgeColor || 'bg-amber-100 text-amber-800'}`}>
                    {item.badge}
                  </span>
                )}

                {collapsed && item.badge && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E7473D]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* User Role Card & Switcher */}
        <div className="p-3 border-t border-[#E2E8E5] shrink-0 bg-[#F4F7F5]/50 relative">
          <button 
            onClick={() => setRoleMenuOpen(!roleMenuOpen)}
            className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-white transition-colors border border-transparent hover:border-[#E2E8E5]"
            title="Switch User Role (Admin / Manager / Staff)"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#16834A] flex items-center justify-center shrink-0">
              {currentUser?.role === 'Admin' ? <ShieldCheck size={18} /> : <UserCheck size={18} />}
            </div>
            
            {!collapsed && (
              <div className="flex flex-col text-left overflow-hidden min-w-0 flex-1">
                <span className="text-xs font-bold text-[#202923] truncate">{currentUser?.name || 'User'}</span>
                <span className="text-[11px] font-medium text-[#16834A] truncate">Role: {currentUser?.role || 'Guest'}</span>
              </div>
            )}
          </button>

          {/* Role selector dropdown */}
          {roleMenuOpen && (
            <div className="absolute bottom-16 left-3 right-3 bg-white rounded-xl shadow-lg border border-[#E2E8E5] p-1.5 z-50">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2 py-1">
                Switch Role
              </div>
              {(['Admin', 'Manager', 'Staff', 'Customer'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  onClick={() => handleRoleChange(r)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${currentUser?.role === r ? 'bg-[#16834A]/10 text-[#16834A] font-semibold' : 'text-slate-700 hover:bg-[#F4F7F5]'}`}
                >
                  <span>{r}</span>
                  {currentUser?.role === r && <span className="text-[10px] text-[#16834A]">Active</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
