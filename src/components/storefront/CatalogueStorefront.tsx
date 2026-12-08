import React, { Suspense, lazy, useMemo, useState } from 'react';
import { 
  Plus, 
  Minus, 
  ShoppingBag,
  Search,
  X
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { UnitType } from '../../types';
import { resolveProductImage, resolveProductFallbackImage, handleImageFallback } from '../../utils/imageUtils';
import { sortProductsBySales, getProductSalesCount, formatSalesLabel } from '../../utils/productUtils';

const CartCheckoutModal = lazy(() =>
  import('./CartCheckoutModal').then((m) => ({ default: m.CartCheckoutModal }))
);

interface CatalogueStorefrontProps {
  onOpenAdminPOS?: () => void;
}

export const CatalogueStorefront: React.FC<CatalogueStorefrontProps> = () => {
  const { 
    products, 
    orders,
    cart, 
    addToCart, 
    updateCartItemQuantity, 
    darkMode, 
    categories: storeCategories 
  } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<string>('Vegetables');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isCartModalOpen, setIsCartModalOpen] = useState<boolean>(false);

  // Cart summary calculations
  const totalCartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const totalCartAmount = useMemo(() => cart.reduce((sum, item) => sum + item.subtotal, 0), [cart]);

  const cartQtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, (map.get(item.productId) || 0) + item.quantity);
    }
    return map;
  }, [cart]);

  // Category ordering: 'Vegetables' first (default), then 'Fruits', 'Fresh Meat', other categories, and 'All'
  const categories = useMemo(() => {
    const predefinedPriority = ['Vegetables', 'Fruits', 'Fresh Meat'];
    const baseCategories = storeCategories && storeCategories.length > 0 ? storeCategories : ['Vegetables', 'Fruits', 'Fresh Meat', 'Spices'];
    const remainingCategories = baseCategories.filter(c => !predefinedPriority.some(p => p.toLowerCase() === c.toLowerCase()));
    return [...predefinedPriority, ...remainingCategories, 'All'];
  }, [storeCategories]);

  // Sort products strictly by total sales volume descending (highest-selling items on top)
  const salesSortedProducts = useMemo(() => sortProductsBySales(products, orders), [products, orders]);

  // Filter products by category & search query
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const selLower = selectedCategory.toLowerCase();
    return salesSortedProducts.filter(product => {
      if (!product || product.isActive === false) return false;
      const catLower = (product.category || 'Vegetables').toLowerCase();
      const nameLower = (product.name || '').toLowerCase();
      const urduLower = (product.urduName || '').toLowerCase();
      const matchesCategory =
        selectedCategory === 'All'
          ? true
          : (selLower === 'vegetables' || selLower === 'vegetable')
            ? (catLower === 'vegetables' || catLower === 'vegetable')
            : catLower === selLower;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        nameLower.includes(q) ||
        (Boolean(urduLower) && urduLower.includes(q)) ||
        catLower.includes(q)
      );
    });
  }, [salesSortedProducts, selectedCategory, searchQuery]);

  return (
    <div className={`
      w-full max-w-full overflow-x-hidden box-border flex-1 flex flex-col transition-colors
      ${totalCartCount > 0 ? 'pb-24 md:pb-24' : 'pb-6 md:pb-10'}
      ${darkMode ? 'bg-[#0B130E] text-[#E7EFEA]' : 'bg-[#F4F7F5] text-[#202923]'}
    `}>
      {/* Search + Category Filter Strip */}
      <div className="px-3 sm:px-6 pt-3 pb-2 max-w-5xl mx-auto w-full max-w-full overflow-x-hidden space-y-2.5 box-border">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search vegetables (Aloo, Tamatar, Pyaz)..."
              className={`w-full min-h-[42px] pl-10 pr-9 py-2 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] transition-colors ${
                darkMode
                  ? 'bg-[#131F17] border-[#223528] text-white placeholder-slate-500'
                  : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 shadow-2xs'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-white cursor-pointer"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {totalCartCount > 0 && (
            <button
              type="button"
              onClick={() => setIsCartModalOpen(true)}
              className="hidden sm:inline-flex min-h-[42px] px-3.5 py-2 rounded-xl bg-[#18291F] text-[#22C55E] border border-[#2A4433] hover:bg-[#21372A] font-bold text-xs items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              title="View Cart"
            >
              <ShoppingBag size={15} />
              <span className="tabular-nums">{totalCartCount} items</span>
            </button>
          )}
        </div>

        {/* Horizontal Scrollable Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none -mx-3 px-3 sm:mx-0 sm:px-0">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`
                min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer border
                ${selectedCategory === cat
                  ? 'bg-[#22C55E] text-slate-950 border-[#22C55E] shadow-sm font-bold'
                  : darkMode
                    ? 'bg-[#131F17] border-[#223528] text-slate-300 hover:bg-[#1B2C21]'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}
              `}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid: 1 column on mobile, 2 columns on tablet/desktop */}
      <section aria-label="Fresh Mandi Vegetable Catalogue" className="px-3 sm:px-6 py-1.5 max-w-5xl mx-auto w-full max-w-full overflow-x-hidden min-w-0 flex-1 box-border">
        <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
          <h2 className="text-xs sm:text-sm font-extrabold tracking-tight text-slate-700 dark:text-slate-200">
            {selectedCategory === 'All' ? 'All Fresh Produce' : `${selectedCategory} — Today's Mandi Rates`}
          </h2>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredProducts.length} items
          </span>
        </div>
        {filteredProducts.length === 0 ? (
          <div className={`w-full max-w-full overflow-x-hidden py-16 px-4 rounded-2xl border text-center space-y-2 ${
            darkMode ? 'bg-[#121E16] border-[#1F3325]' : 'bg-white border-slate-200'
          }`}>
            <p className="text-base font-bold">No items found</p>
            <p className="text-xs text-slate-400">Try searching with a different name or switch category.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 min-w-0">
            {filteredProducts.map((product, index) => {
              const inCartQty = cartQtyByProductId.get(product.id) || 0;
              const defaultUnit = (product.baseUnit === 'KG' ? '1 KG' : product.baseUnit) as UnitType;

              return (
                <div 
                  key={product.id}
                  className={`
                    w-full max-w-full overflow-x-hidden p-3 sm:p-3.5 flex items-center justify-between gap-2.5 sm:gap-3 rounded-2xl border transition-colors min-w-0 box-border
                    ${darkMode
                      ? 'bg-[#121E16] border-[#1F3325] hover:border-[#2C4734]'
                      : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs'}
                  `}
                >
                  {/* Product Thumbnail */}
                  <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl overflow-hidden shrink-0 bg-white/5 border border-white/10 flex items-center justify-center">
                    <img 
                      src={resolveProductImage(product)} 
                      alt={product.name} 
                      loading={index < 6 ? 'eager' : 'lazy'}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImageFallback(e, resolveProductFallbackImage(product))}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Product Title & Unboxed Price Metadata */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold line-clamp-2 leading-snug text-slate-900 dark:text-white" title={product.name || ''}>
                      {product.name || 'Vegetable'}
                    </h3>
                    {!(product.name || '').includes('(') && Boolean(product.urduName) && (
                      <p className="text-xs text-[#22C55E] truncate leading-tight mt-0.5">
                        {product.urduName}
                      </p>
                    )}

                    <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-1.5">
                      <span className="text-sm font-black text-[#16834A] dark:text-[#22C55E] tabular-nums whitespace-nowrap">
                        Rs. {product.sellingPrice}
                        <span className="text-[11px] font-semibold text-slate-400"> / {product.baseUnit}</span>
                      </span>
                      <span className="text-slate-500 text-xs" aria-hidden="true">·</span>
                      <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                        {formatSalesLabel(getProductSalesCount(product, orders), product.baseUnit)}
                      </span>
                    </div>
                  </div>

                  {/* Touch-Friendly Quantity Controls / Add CTA */}
                  <div className="shrink-0 flex items-center">
                    {inCartQty === 0 ? (
                      <button
                        type="button"
                        onClick={() => addToCart(product, defaultUnit)}
                        className={`
                          min-h-[42px] px-3.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-all cursor-pointer active:scale-95
                          ${darkMode 
                            ? 'bg-[#1C2C20] hover:bg-[#253D2C] text-[#22C55E] border border-[#2B4031]' 
                            : 'bg-emerald-50 hover:bg-emerald-100 text-[#16834A] border border-emerald-200'}
                        `}
                        title="Add to cart"
                      >
                        <Plus size={14} className="stroke-[2.5]" />
                        <span>Add</span>
                      </button>
                    ) : (
                      <div className={`
                        flex items-center gap-1 p-1 rounded-xl border min-h-[42px]
                        ${darkMode ? 'bg-[#152119] border-[#223528]' : 'bg-slate-100 border-slate-200'}
                      `}>
                        <button
                          type="button"
                          onClick={() => updateCartItemQuantity(product.id, -1)}
                          className={`
                            w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer active:scale-90
                            ${darkMode ? 'bg-[#1E2E23] text-white hover:bg-[#283E2F]' : 'bg-white text-slate-800 hover:bg-slate-50 shadow-2xs'}
                          `}
                          title="Decrease"
                        >
                          <Minus size={14} className="stroke-[2.5]" />
                        </button>

                        <span className="min-w-6 text-center text-xs font-black text-[#16834A] dark:text-[#22C55E] tabular-nums">
                          {inCartQty}
                        </span>

                        <button
                          type="button"
                          onClick={() => addToCart(product, defaultUnit)}
                          className="w-8 h-8 rounded-lg bg-[#22C55E] text-slate-950 font-bold flex items-center justify-center transition-all cursor-pointer active:scale-90 shadow-2xs hover:bg-[#1fa950]"
                          title="Increase"
                        >
                          <Plus size={14} className="stroke-[2.5]" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Store Info & Commercial Legibility Footer */}
      <footer className={`mt-6 px-3 sm:px-6 py-5 border-t text-xs max-w-5xl mx-auto w-full box-border ${
        darkMode ? 'border-[#1E2F24] text-slate-400' : 'border-slate-200 text-slate-600'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <address className="not-italic space-y-1">
            <div className="font-bold text-slate-800 dark:text-slate-200">
              Dogar Sabzi — Multan Chungi Sabzi Mandi, Lahore
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
              <a href="tel:+923218823388" className="text-[#16834A] dark:text-[#22C55E] font-semibold hover:underline">
                Tel: +92-321-8823388
              </a>
              <a href="https://wa.me/923218823388" target="_blank" rel="noopener noreferrer" className="hover:underline">
                WhatsApp Order
              </a>
              <a href="mailto:info@dogarsabzi.shop" className="hover:underline">
                info@dogarsabzi.shop
              </a>
            </div>
          </address>
          <nav aria-label="Store policies and information" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold">
            <a href="./about.html" className="hover:text-[#22C55E] transition-colors">About</a>
            <a href="./contact.html" className="hover:text-[#22C55E] transition-colors">Contact</a>
            <a href="./privacy.html" className="hover:text-[#22C55E] transition-colors">Privacy</a>
            <a href="./terms.html" className="hover:text-[#22C55E] transition-colors">Terms</a>
            <a href="./llms.txt" className="hover:text-[#22C55E] transition-colors">llms.txt</a>
          </nav>
        </div>
      </footer>

      {/* Floating Cart Bar positioned cleanly above Mobile Bottom Nav */}
      {totalCartCount > 0 && (
        <div className="fixed bottom-[64px] md:bottom-5 left-0 right-0 px-3 sm:px-4 z-30 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => setIsCartModalOpen(true)}
            className="w-full max-w-lg min-h-[48px] py-3 px-5 rounded-2xl bg-[#22C55E] hover:bg-[#1fa950] text-[#0A180E] font-black text-sm sm:text-base transition-all shadow-2xl shadow-[#22C55E]/35 flex items-center justify-between cursor-pointer pointer-events-auto active:scale-[0.99]"
          >
            <div className="flex items-center gap-2">
              <ShoppingBag size={18} />
              <span>View Cart ({totalCartCount})</span>
            </div>
            <span className="tabular-nums font-extrabold">
              PKR {totalCartAmount.toLocaleString('en-PK')}
            </span>
          </button>
        </div>
      )}

      {/* Cart & Order Checkout Drawer Modal (lazy loaded when opened) */}
      {isCartModalOpen && (
        <Suspense fallback={null}>
          <CartCheckoutModal
            isOpen={isCartModalOpen}
            onClose={() => setIsCartModalOpen(false)}
            onAddMore={() => setIsCartModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
