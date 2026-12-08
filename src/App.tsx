/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { CatalogueStorefront } from './components/storefront/CatalogueStorefront';
import { ToastContainer } from './components/common/ToastContainer';
import { PWAInstallButton } from './components/common/PWAInstallButton';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { Store, BarChart3, Edit3, LogIn, LogOut, ShieldCheck, UserCheck, AlertTriangle, X, Loader2, RefreshCw } from 'lucide-react';
import { FIRESTORE_QUOTA_UPGRADE_URL } from './lib/firebaseMeta';
import { registerDogarWebMcp } from './lib/webMcp';

function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await loader();
    } catch (err) {
      try {
        const reloadKey = 'dogar_chunk_reload_once';
        if (typeof sessionStorage !== 'undefined' && !sessionStorage.getItem(reloadKey)) {
          sessionStorage.setItem(reloadKey, '1');
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
          window.location.reload();
        }
      } catch {}
      throw err;
    }
  });
}

const loadDogarAdminPanel = () => import('./components/dashboard/DogarAdminPanel');
const loadDogarProductEditView = () => import('./components/products/DogarProductEditView');
const loadInvoiceModal = () => import('./components/invoice/InvoiceModal');
const loadAuthModal = () => import('./components/auth/AuthModal');
const loadAdminLoginGate = () => import('./components/auth/AdminLoginGate');

const DogarAdminPanel = lazyWithRetry(() => loadDogarAdminPanel().then((m) => ({ default: m.DogarAdminPanel })));
const DogarProductEditView = lazyWithRetry(() => loadDogarProductEditView().then((m) => ({ default: m.DogarProductEditView })));
const InvoiceModal = lazyWithRetry(() => loadInvoiceModal().then((m) => ({ default: m.InvoiceModal })));
const AuthModal = lazyWithRetry(() => loadAuthModal().then((m) => ({ default: m.AuthModal })));
const AdminLoginGate = lazyWithRetry(() => loadAdminLoginGate().then((m) => ({ default: m.AdminLoginGate })));

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  handleHardReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {}
    window.location.reload();
  };

  handleResetCacheAndReload = async () => {
    try {
      localStorage.removeItem('dogar_sabzi_master_state_v2');
      localStorage.removeItem('freshqoot_master_state_v2');
      localStorage.removeItem('dogar_catalog_rates_cache_v1');
      localStorage.removeItem('dogar_catalog_rates_meta_v1');
    } catch {}
    await this.handleHardReload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-[#09100C] text-[#E9F1EC] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-[#223528] bg-[#121E16] p-6 space-y-4 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle size={24} />
          </div>
          <h2 className="text-lg font-black text-white">Dogar Sabzi Refresh Needed</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            A cached file or local data update caused a display error. Reload to restore the latest version.
          </p>
          <p className="text-xs text-emerald-300 leading-relaxed" dir="rtl">
            پرانے کیشے یا نیٹ ورک کی وجہ سے صفحہ لوڈ نہیں ہو سکا۔ نیچے بٹن دبا کر ریفریش کریں۔
          </p>
          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleHardReload}
              className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#22C55E] text-[#051209] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={14} />
              <span>Reload App</span>
            </button>
            <button
              type="button"
              onClick={this.handleResetCacheAndReload}
              className="flex-1 min-h-[42px] px-4 rounded-xl border border-[#2A4232] bg-[#17261C] text-slate-200 font-bold text-xs cursor-pointer"
            >
              Reset Cache &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}

const PanelLoadingFallback: React.FC = () => (
  <div className="flex-1 flex items-center justify-center py-16 px-4 bg-[#09100C] text-emerald-400">
    <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-[#1E2F24] bg-[#101913] text-xs font-bold">
      <Loader2 size={16} className="animate-spin text-[#22C55E]" />
      <span>Loading view...</span>
    </div>
  </div>
);

const MainLayout: React.FC = () => {
  const { 
    activeTab, 
    setActiveTab, 
    selectedOrderForInvoice, 
    setSelectedOrderForInvoice, 
    darkMode, 
    cart,
    currentUser,
    logout,
    isAuthModalOpen,
    setIsAuthModalOpen,
    getDeviceApprovalState,
    firestoreQuotaError,
    dismissFirestoreQuotaError,
    retryFirestoreSync,
    products,
    settings
  } = useStore();

  const [authDropdownOpen, setAuthDropdownOpen] = useState(false);
  const [isRetryingSync, setIsRetryingSync] = useState(false);
  const webMcpDataRef = useRef({ products, settings });
  webMcpDataRef.current = { products, settings };

  useEffect(() => {
    registerDogarWebMcp({
      getProducts: () => webMcpDataRef.current.products,
      getSettings: () => webMcpDataRef.current.settings
    });
  }, []);

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const isOwner = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';
  const isApprovedStaff = currentUser?.role === 'Staff' && getDeviceApprovalState().isAuthorized;
  const canAccessPortal = isOwner || isApprovedStaff;
  const canAccessEditRates = isOwner || (isApprovedStaff && (
    (currentUser?.allowedModules?.includes('catalogue_rates') ?? false) ||
    (currentUser?.allowedModules?.includes('buying_costs') ?? false)
  ));

  // Quietly prefetch secondary interactive chunks right after first paint only for logged-in users/active workflows
  useEffect(() => {
    if (!currentUser && totalCartCount === 0) return;
    const timer = window.setTimeout(() => {
      loadInvoiceModal().catch(() => {});
      loadAuthModal().catch(() => {});
      if (canAccessPortal) {
        loadDogarAdminPanel().catch(() => {});
      }
      if (canAccessEditRates) {
        loadDogarProductEditView().catch(() => {});
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [canAccessPortal, canAccessEditRates, currentUser, totalCartCount]);

  return (
    <div className={`w-full max-w-full overflow-x-hidden min-h-screen flex flex-col antialiased transition-colors box-border ${darkMode ? 'dark bg-[#09100C] text-[#E9F1EC]' : 'bg-[#F4F7F5] text-[#202923]'}`}>
      {/* Top Header Bar */}
      <header className={`
        sticky top-0 z-40 h-14 sm:h-16 border-b backdrop-blur-md transition-all w-full max-w-full box-border
        ${darkMode ? 'bg-[#0E1712]/95 border-[#1E2F24]' : 'bg-white/95 border-slate-200 shadow-2xs'}
      `}>
        <div className="w-full max-w-7xl mx-auto h-full px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-2 sm:gap-4 box-border min-w-0">
        {/* Brand Info */}
        <button
          type="button"
          onClick={() => setActiveTab('storefront')}
          className="flex items-center gap-2.5 min-w-0 shrink cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#22C55E] rounded-xl"
        >
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-linear-to-br from-[#16834A] to-[#22C55E] flex items-center justify-center text-white font-black text-sm sm:text-base shadow-xs shrink-0">
            DS
          </div>
          <div className="flex flex-col min-w-0">
            <h1 className="text-sm sm:text-base lg:text-lg font-black tracking-tight text-[#16834A] dark:text-[#22C55E] truncate whitespace-nowrap">
              {settings.businessName || 'Dogar Sabzi'}
            </h1>
            <span className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
              {settings.tagline || 'Multan Chungi Sabzi Mandi'}
            </span>
          </div>
        </button>

        {/* Desktop / Tablet Navigation Switcher */}
        <nav className={`hidden md:flex p-1 rounded-2xl border items-center gap-1 shrink-0 ${
          darkMode ? 'bg-[#0A110D] border-[#1F3126]' : 'bg-slate-100 border-slate-200'
        }`}>
          <button
            onClick={() => setActiveTab('storefront')}
            className={`
              px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0
              ${activeTab === 'storefront'
                ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}
            `}
          >
            <Store size={14} className="shrink-0" />
            <span>Catalogue</span>
            {totalCartCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white text-[#16834A] text-[10px] font-black leading-none tabular-nums">
                {totalCartCount}
              </span>
            )}
          </button>

          {canAccessEditRates && (
            <button
              onClick={() => setActiveTab('products')}
              className={`
                px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0
                ${activeTab === 'products'
                  ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}
              `}
            >
              <Edit3 size={14} className="shrink-0" />
              <span>Edit Rates</span>
            </button>
          )}

          <button
            onClick={() => setActiveTab('admin')}
            className={`
              px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0
              ${activeTab === 'admin'
                ? 'bg-[#22C55E] text-[#051209] font-black shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}
            `}
          >
            <BarChart3 size={14} className="shrink-0" />
            <span>{isApprovedStaff ? 'Staff Portal' : 'Admin Panel'}</span>
          </button>
        </nav>

        {/* User Account / Install App & Login Action */}
        <div className="relative shrink-0 flex items-center gap-2">
          <PWAInstallButton />
          {currentUser ? (
            <div className="relative">
              <button
                onClick={() => setAuthDropdownOpen(!authDropdownOpen)}
                className={`min-h-[40px] flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                  darkMode 
                    ? 'bg-[#132018] border-[#23382B] hover:bg-[#192B20] text-emerald-300' 
                    : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                }`}
                title="Account Menu"
              >
                <div className="w-6 h-6 rounded-full bg-[#22C55E] text-[#051209] font-black text-xs flex items-center justify-center shrink-0">
                  {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="text-left min-w-0">
                  <div className="text-[11px] sm:text-xs font-bold leading-tight max-w-[80px] sm:max-w-[100px] truncate text-slate-800 dark:text-slate-100">
                    {(currentUser.name || 'User').split(' ')[0]}
                  </div>
                  <div className="text-[9px] font-bold text-[#16834A] dark:text-[#22C55E] uppercase tracking-wider leading-none">
                    {currentUser.role}
                  </div>
                </div>
              </button>

              {/* Profile Dropdown Menu */}
              {authDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setAuthDropdownOpen(false)} 
                  />
                  <div className={`absolute right-0 mt-1.5 w-60 max-w-[calc(100vw-24px)] rounded-2xl p-2 z-50 border shadow-xl backdrop-blur-md ${
                    darkMode ? 'bg-[#131F17]/95 border-[#233A2A] text-slate-200' : 'bg-white/95 border-slate-200 text-slate-800'
                  }`}>
                    <div className="px-3 py-2.5 border-b border-dashed mb-1 border-slate-200 dark:border-slate-800">
                      <div className="font-bold text-xs truncate">{currentUser.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{currentUser.phone}</div>
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        {currentUser.role}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        setAuthDropdownOpen(false);
                        setIsAuthModalOpen(true);
                      }}
                      className="w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-emerald-500/10 hover:text-emerald-500 transition-colors cursor-pointer text-left"
                    >
                      <UserCheck size={15} />
                      <span>Switch Account / Role</span>
                    </button>

                    <button
                      onClick={() => {
                        setAuthDropdownOpen(false);
                        logout();
                      }}
                      className="w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer text-left"
                    >
                      <LogOut size={15} />
                      <span>Log Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn size={14} />
              <span className="hidden sm:inline">Log In / Register</span>
              <span className="sm:hidden">Log In</span>
            </button>
          )}
        </div>
        </div>
      </header>

      {/* Firestore Quota Alert Banner (shown only if daily free tier quota is exceeded) */}
      {firestoreQuotaError && (
        <div className="w-full max-w-full overflow-x-hidden bg-amber-500/15 border-b border-amber-500/30 px-3 sm:px-5 py-2.5 box-border">
          <div className="max-w-7xl mx-auto flex items-start sm:items-center justify-between gap-3 text-xs min-w-0">
            <div className="flex items-start sm:items-center gap-2 text-amber-800 dark:text-amber-200 min-w-0 flex-1">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 sm:mt-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0 break-words">
                <span className="font-bold">Firestore Daily Quota Reached: </span>
                <span>
                  Live cloud sync is temporarily paused until daily free quota resets tomorrow.{' '}
                </span>
                <a
                  href={FIRESTORE_QUOTA_UPGRADE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold hover:opacity-80"
                >
                  Open Firebase Database
                </a>
                <span className="mx-1.5 opacity-60">·</span>
                <button
                  type="button"
                  disabled={isRetryingSync}
                  onClick={async () => {
                    setIsRetryingSync(true);
                    await retryFirestoreSync();
                    setIsRetryingSync(false);
                  }}
                  className="underline font-bold hover:opacity-80 cursor-pointer disabled:opacity-50"
                >
                  {isRetryingSync ? 'Checking...' : 'Retry Sync'}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissFirestoreQuotaError}
              className="p-1 rounded-lg hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 cursor-pointer shrink-0"
              aria-label="Dismiss alert"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area: Storefront OR Products Edit OR Protected Admin/Staff Portal */}
      <main className="w-full max-w-full overflow-x-hidden min-w-0 flex-1 flex flex-col pb-18 md:pb-4 box-border">
        {activeTab === 'admin' ? (
          <Suspense fallback={<PanelLoadingFallback />}>
            {canAccessPortal ? (
              <DogarAdminPanel />
            ) : (
              <AdminLoginGate onCancel={() => setActiveTab('storefront')} />
            )}
          </Suspense>
        ) : activeTab === 'products' ? (
          <Suspense fallback={<PanelLoadingFallback />}>
            {canAccessEditRates ? (
              <DogarProductEditView />
            ) : (
              <AdminLoginGate onCancel={() => setActiveTab('storefront')} />
            )}
          </Suspense>
        ) : (
          <CatalogueStorefront onOpenAdminPOS={() => setActiveTab('admin')} />
        )}
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 w-full max-w-full overflow-x-hidden border-t backdrop-blur-md pb-safe-nav ${
          darkMode ? 'bg-[#101913]/95 border-[#1D2C22]' : 'bg-white/95 border-slate-200'
        }`}
      >
        <div className={`grid ${canAccessEditRates ? 'grid-cols-3' : 'grid-cols-2'} h-14`}>
          <button
            type="button"
            onClick={() => setActiveTab('storefront')}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
              activeTab === 'storefront'
                ? 'text-[#22C55E]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <div className="relative">
              <Store size={19} />
              {totalCartCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-[#22C55E] text-slate-950 text-[9px] font-black flex items-center justify-center tabular-nums leading-none">
                  {totalCartCount}
                </span>
              )}
            </div>
            <span>Catalogue</span>
          </button>

          {canAccessEditRates && (
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                activeTab === 'products'
                  ? 'text-[#22C55E]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Edit3 size={19} />
              <span>Edit Rates</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
              activeTab === 'admin'
                ? 'text-[#22C55E]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {isApprovedStaff ? <ShieldCheck size={19} /> : <BarChart3 size={19} />}
            <span>{isApprovedStaff ? 'Staff' : 'Admin'}</span>
          </button>
        </div>
      </nav>

      {/* Global Official Bill / Invoice Modal */}
      {selectedOrderForInvoice && (
        <Suspense fallback={null}>
          <InvoiceModal
            order={selectedOrderForInvoice}
            onClose={() => setSelectedOrderForInvoice(null)}
          />
        </Suspense>
      )}

      {/* Global Auth (Login / Register) Modal */}
      {isAuthModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Global Toast Notifications */}
      <ToastContainer />
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <StoreProvider>
        <MainLayout />
      </StoreProvider>
    </AppErrorBoundary>
  );
}
