import React, { useState } from 'react';
import { 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  UserPlus, 
  CheckCircle2, 
  Boxes, 
  TrendingUp, 
  Printer, 
  Receipt, 
  ShoppingBag,
  CreditCard,
  Banknote,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Product, UnitType, PaymentMethod, PaymentStatus } from '../../types';
import { resolveProductImage, resolveProductFallbackImage, handleImageFallback } from '../../utils/imageUtils';
import { sortProductsBySales } from '../../utils/productUtils';
import {
  clampGram,
  clampKg,
  formatWeightedBillLine,
  getItemRatePerKg,
  isKgBaseUnit,
  isWeightedKgItem,
  normalizeWeightParts,
  splitKgToParts
} from '../../utils/weightBilling';

export const MiniPOS: React.FC = () => {
  const { 
    products, 
    orders,
    cart, 
    addToCart, 
    updateCartItemUnit,
    updateCartItemQuantity, 
    removeFromCart, 
    clearCart,
    createOrder, 
    setSelectedOrderForInvoice, 
    adjustStock,
    quickUpdateDailyPrices,
    showToast,
    settings,
    darkMode
  } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [customerName, setCustomerName] = useState('Counter Walk-in Customer (کاؤنٹر گاہک)');
  const [customerPhone, setCustomerPhone] = useState('0321-8823388');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid');
  const [activeTab, setActiveTab] = useState<'pos' | 'stock'>('pos');
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>('all');
  const [weightDrafts, setWeightDrafts] = useState<Record<string, { kg: string; gram: string }>>({});

  const getProductWeightDraft = (productId: string) =>
    weightDrafts[productId] || { kg: '1', gram: '0' };

  const setProductWeightDraft = (productId: string, field: 'kg' | 'gram', raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    const nextVal =
      field === 'gram'
        ? cleaned === '' ? '' : String(clampGram(parseInt(cleaned, 10)))
        : cleaned === '' ? '' : String(clampKg(parseInt(cleaned, 10)));
    setWeightDrafts((prev) => {
      const curr = prev[productId] || { kg: '1', gram: '0' };
      return { ...prev, [productId]: { ...curr, [field]: nextVal } };
    });
  };

  const handleAddWithWeight = (p: Product) => {
    if (isKgBaseUnit(p.baseUnit)) {
      const draft = getProductWeightDraft(p.id);
      const { totalKg } = normalizeWeightParts(
        parseInt(draft.kg || '0', 10) || 0,
        parseInt(draft.gram || '0', 10) || 0
      );
      if (totalKg <= 0) {
        showToast('Enter weight greater than 0 (Kg or Gram)', 'error');
        return;
      }
      addToCart(p, 'Custom', totalKg);
      return;
    }
    addToCart(p, p.baseUnit as UnitType);
  };

  // Filter products for quick selection strictly ordered by total sales descending
  const salesSorted = sortProductsBySales(products, orders);
  const filteredProducts = salesSorted.filter(p => {
    if (!p.isActive) return false;
    if (!searchQuery.trim()) return true;
    return p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.urduName && p.urduName.includes(searchQuery)) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const cartSubtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const grandTotal = cartSubtotal; // Counter sales usually have no delivery charges

  // Complete Walk-in Sale
  const handleCompleteSale = () => {
    if (cart.length === 0) {
      showToast('Please add items to cart first', 'error');
      return;
    }

    const res = createOrder({
      customerId: 'cust-walkin',
      customerName: customerName.trim() || 'Walk-in Customer',
      customerPhone: customerPhone.trim() || '0321-8823388',
      customerWhatsapp: customerPhone.trim() || '0321-8823388',
      deliveryAddress: 'Walk-in Counter Purchase (ملتان چونگی دکان)',
      deliveryArea: 'Multan Chungi & Wahdat Road',
      deliveryCharges: 0,
      discount: 0,
      paymentStatus,
      paymentMethod,
      deliveryPartner: 'Standard Delivery',
      deliverySlot: 'Immediate Counter Dispatch',
      notes: 'Counter Walk-in Order at Dogar Sabzi Mandi Counter',
      allowNegativeStock: true
    });

    if (res.order) {
      showToast(`Walk-in Bill #${res.order.id} generated!`);
      clearCart();
      setSelectedOrderForInvoice(res.order);
    } else {
      showToast(res.error || 'Failed to complete order', 'error');
    }
  };

  return (
    <div className={`p-4 lg:p-6 min-h-[calc(100vh-4.5rem)] transition-colors ${darkMode ? 'bg-[#0E1712] text-slate-100' : 'bg-[#F4F7F5] text-slate-900'}`}>
      {/* Top Controls: Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-xl lg:text-2xl font-black tracking-tight flex items-center gap-2">
            <span>Dogar Sabzi Store Owner Mini-POS</span>
            <span className="text-xs px-2.5 py-1 rounded-full bg-[#16834A] text-white font-bold">
              Walk-in & Stock
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            ملتان چونگی سبزی منڈی کاؤنٹر سیل اور روزانہ سٹاک کنٹرول
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="p-1 rounded-2xl bg-white dark:bg-[#15231B] border border-slate-200 dark:border-[#223528] flex shadow-xs">
            <button
              onClick={() => setActiveTab('pos')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'pos'
                  ? 'bg-[#16834A] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <ShoppingBag size={14} />
              <span>Counter POS</span>
            </button>
            <button
              onClick={() => setActiveTab('stock')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'stock'
                  ? 'bg-[#16834A] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Boxes size={14} />
              <span>Manage Stock Levels</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'pos' ? (
        /* Walk-in POS View */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Product Quick Selector (8 cols) */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            {/* Search Input */}
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search vegetable by English or Urdu name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full pl-10 pr-4 py-2.5 rounded-2xl text-xs sm:text-sm border focus:outline-none transition-all ${
                  darkMode 
                    ? 'bg-[#142018] border-[#223528] text-white focus:border-[#22C55E]' 
                    : 'bg-white border-slate-200 focus:border-[#16834A] shadow-xs'
                }`}
              />
            </div>

            {/* Quick Vegetables Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[68vh] overflow-y-auto pr-1">
              {filteredProducts.map((p) => {
                const inCart = cart.find(c => c.productId === p.id);
                return (
                  <div
                    key={p.id}
                    onClick={() => handleAddWithWeight(p)}
                    className={`
                      p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between group active:scale-[0.98]
                      ${darkMode 
                        ? 'bg-[#131F17] border-[#1F3325] hover:border-[#22C55E]/60' 
                        : 'bg-white border-slate-200 hover:border-[#16834A]/60 hover:shadow-md'}
                    `}
                  >
                    <div className="space-y-2">
                      <div className="w-full aspect-video rounded-xl overflow-hidden bg-black/5 relative">
                        <img 
                          src={resolveProductImage(p)} 
                          alt={p.name} 
                          referrerPolicy="no-referrer"
                          onError={(e) => handleImageFallback(e, resolveProductFallbackImage(p))}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform" 
                        />
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[9px] font-mono">
                          Stock: {p.currentStock} {p.baseUnit}
                        </span>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold truncate leading-tight">{p.name}</h4>
                        {p.urduName && (
                          <p className="text-[11px] text-[#22C55E] truncate">{p.urduName}</p>
                        )}
                      </div>
                    </div>

                    {isKgBaseUnit(p.baseUnit) && (() => {
                      const draft = getProductWeightDraft(p.id);
                      return (
                        <div
                          className="mt-2 flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <label className="flex-1 min-w-0 flex items-center gap-1 bg-slate-100 dark:bg-[#18261E] border border-slate-200 dark:border-[#253B2C] rounded-lg px-1.5 py-0.5">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              value={draft.kg}
                              onChange={(e) => setProductWeightDraft(p.id, 'kg', e.target.value)}
                              className="w-full min-w-0 bg-transparent text-[11px] font-bold outline-none tabular-nums"
                              aria-label={`${p.name} Kg`}
                            />
                            <span className="text-[10px] opacity-60 shrink-0">Kg</span>
                          </label>
                          <label className="flex-1 min-w-0 flex items-center gap-1 bg-slate-100 dark:bg-[#18261E] border border-slate-200 dark:border-[#253B2C] rounded-lg px-1.5 py-0.5">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={999}
                              value={draft.gram}
                              onChange={(e) => setProductWeightDraft(p.id, 'gram', e.target.value)}
                              className="w-full min-w-0 bg-transparent text-[11px] font-bold outline-none tabular-nums"
                              aria-label={`${p.name} Gram`}
                            />
                            <span className="text-[10px] opacity-60 shrink-0">g</span>
                          </label>
                        </div>
                      );
                    })()}

                    <div className="pt-2 flex items-center justify-between border-t border-white/5 mt-2">
                      <span className="text-xs font-black tabular-nums text-[#16834A] dark:text-[#22C55E]">
                        Rs. {p.sellingPrice}
                      </span>
                      {inCart ? (
                        <span className="w-6 h-6 rounded-lg bg-[#16834A] text-white text-xs font-bold flex items-center justify-center">
                          {inCart.quantity}
                        </span>
                      ) : (
                        <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-[#1E2E23] text-slate-600 dark:text-slate-300 flex items-center justify-center group-hover:bg-[#16834A] group-hover:text-white transition-colors">
                          <Plus size={13} />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Walk-in Cart & Bill Generator (4 cols) */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-4">
            <div className={`
              rounded-3xl p-5 border flex flex-col justify-between shadow-xl
              ${darkMode ? 'bg-[#121E16] border-[#1F3325]' : 'bg-white border-slate-200'}
            `}>
              <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
                <div className="flex items-center gap-2">
                  <Receipt size={18} className="text-[#22C55E]" />
                  <h3 className="text-sm font-bold">Walk-in Order Register</h3>
                </div>
                {cart.length > 0 && (
                  <button
                    onClick={clearCart}
                    className="text-xs text-red-500 hover:underline flex items-center gap-1"
                  >
                    <Trash2 size={12} />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {/* Customer Inputs */}
              <div className="space-y-2 mb-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold opacity-70 mb-0.5">Customer Name / Reference</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className={`w-full px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#18261E] border-[#223528]' : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold opacity-70 mb-0.5">Contact Number</label>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className={`w-full px-3 py-1.5 rounded-xl border text-xs font-mono focus:outline-none focus:border-[#22C55E] ${
                        darkMode ? 'bg-[#18261E] border-[#223528]' : 'bg-slate-50 border-slate-200'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold opacity-70 mb-0.5">Payment</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className={`w-full px-2 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-[#22C55E] ${
                        darkMode ? 'bg-[#18261E] border-[#223528] text-white' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <option value="Cash">Cash Counter</option>
                      <option value="Bank Transfer">MCB Bank (1166043241000889)</option>
                      <option value="JazzCash">JazzCash (03008540545)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Item Cart Table */}
              <div className="divide-y divide-white/5 max-h-56 overflow-y-auto mb-3 pr-1 text-xs">
                {cart.length === 0 ? (
                  <div className="py-8 text-center text-slate-400">
                    No items in POS register yet. Click vegetables to add.
                  </div>
                ) : (
                  cart.map((item) => {
                    const prod = products.find((p) => p.id === item.productId);
                    const isWeighted = isWeightedKgItem(item);
                    const showKgGram = isWeighted || (isKgBaseUnit(prod?.baseUnit) && item.selectedUnit.endsWith('KG'));
                    const currentTotalKg = isWeighted
                      ? (item.customWeight || 0)
                      : item.selectedUnit.endsWith('KG')
                        ? (parseFloat(item.selectedUnit) || 1) * item.quantity
                        : 1;
                    const weightParts = splitKgToParts(currentTotalKg);
                    const ratePerKg = getItemRatePerKg(item);

                    const handleCartWeight = (field: 'kg' | 'gram', raw: string) => {
                      const parsed = raw === '' ? 0 : parseInt(raw.replace(/\D/g, ''), 10) || 0;
                      const nextKg = field === 'kg' ? clampKg(parsed) : weightParts.kg;
                      const nextGram = field === 'gram' ? clampGram(parsed) : weightParts.gram;
                      const { totalKg } = normalizeWeightParts(nextKg, nextGram);
                      if (totalKg > 0) {
                        updateCartItemUnit(item.productId, 'Custom', totalKg);
                      }
                    };

                    if (showKgGram) {
                      return (
                        <div key={item.productId} className="py-2 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold truncate min-w-0 flex-1">{item.productName}</p>
                            <button
                              onClick={() => removeFromCart(item.productId)}
                              className="text-slate-400 hover:text-red-400 cursor-pointer shrink-0"
                              title="Remove"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1">
                              <label className="flex items-center gap-1 bg-slate-100 dark:bg-[#1E2E23] rounded-md px-1.5 py-0.5">
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  value={weightParts.kg}
                                  onChange={(e) => handleCartWeight('kg', e.target.value)}
                                  className="w-10 bg-transparent text-xs font-bold outline-none tabular-nums"
                                />
                                <span className="text-[10px] opacity-70">Kg</span>
                              </label>
                              <label className="flex items-center gap-1 bg-slate-100 dark:bg-[#1E2E23] rounded-md px-1.5 py-0.5">
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={999}
                                  value={weightParts.gram}
                                  onChange={(e) => handleCartWeight('gram', e.target.value)}
                                  className="w-10 bg-transparent text-xs font-bold outline-none tabular-nums"
                                />
                                <span className="text-[10px] opacity-70">g</span>
                              </label>
                            </div>
                            <span className="font-bold tabular-nums text-right min-w-16">
                              Rs. {Math.round(item.subtotal).toLocaleString('en-PK')}
                            </span>
                          </div>
                          <p className="text-[10px] font-semibold text-[#16834A] dark:text-[#22C55E] tabular-nums">
                            {formatWeightedBillLine(item.productName, currentTotalKg, ratePerKg, item.subtotal)}
                          </p>
                        </div>
                      );
                    }

                    return (
                    <div key={item.productId} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold truncate">{item.productName}</p>
                        <p className="text-[11px] text-slate-400">Rs. {item.unitPrice} / {item.selectedUnit}</p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => updateCartItemQuantity(item.productId, -1)}
                          className="w-6 h-6 rounded-md bg-slate-200 dark:bg-[#1E2E23] flex items-center justify-center"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-5 text-center font-bold tabular-nums">{item.quantity}</span>
                        <button
                          onClick={() => updateCartItemQuantity(item.productId, 1)}
                          className="w-6 h-6 rounded-md bg-slate-200 dark:bg-[#1E2E23] flex items-center justify-center"
                        >
                          <Plus size={12} />
                        </button>
                      </div>

                      <span className="font-bold tabular-nums text-right min-w-16">
                        Rs. {item.subtotal}
                      </span>
                    </div>
                    );
                  })
                )}
              </div>

              {/* Totals & Submit */}
              <div className="pt-3 border-t border-white/10 space-y-3">
                <div className="flex justify-between text-base font-black">
                  <span>Grand Total:</span>
                  <span className="text-[#22C55E] tabular-nums">Rs. {grandTotal.toLocaleString('en-PK')}</span>
                </div>

                <button
                  onClick={handleCompleteSale}
                  disabled={cart.length === 0}
                  className="w-full py-3 rounded-2xl bg-[#16834A] hover:bg-[#146f3f] text-white font-bold text-sm shadow-lg shadow-[#16834A]/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Printer size={16} />
                  <span>Generate Bill & Record Sale</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Stock & Mandi Rates Management View */
        <div className={`rounded-3xl p-5 border ${darkMode ? 'bg-[#121E16] border-[#1F3325]' : 'bg-white border-slate-200'}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold">Dogar Sabzi Inventory & Daily Mandi Rates</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adjust stock levels and promotional slashed rates directly from Multan Chungi Mandi
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setStockFilter('all')}
                className={`px-3 py-1 rounded-xl text-xs font-semibold ${
                  stockFilter === 'all'
                    ? 'bg-[#16834A] text-white'
                    : 'bg-slate-100 dark:bg-[#1E2E23] text-slate-600 dark:text-slate-300'
                }`}
              >
                All Products ({products.length})
              </button>
              <button
                onClick={() => setStockFilter('low')}
                className={`px-3 py-1 rounded-xl text-xs font-semibold ${
                  stockFilter === 'low'
                    ? 'bg-[#E7473D] text-white'
                    : 'bg-slate-100 dark:bg-[#1E2E23] text-slate-600 dark:text-slate-300'
                }`}
              >
                Low Stock Alerts
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-500 uppercase text-[10px]">
                  <th className="py-2">Vegetable / سبزی</th>
                  <th className="py-2 text-center">Current Stock</th>
                  <th className="py-2 text-center">Quick Adjust</th>
                  <th className="py-2 text-right">Selling Rate</th>
                  <th className="py-2 text-right">Promo / Slashed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {products
                  .filter(p => stockFilter === 'all' || p.currentStock <= p.minStockAlert)
                  .map((product) => {
                    const isLow = product.currentStock <= product.minStockAlert;
                    return (
                      <tr key={product.id} className="hover:bg-white/5">
                        <td className="py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl overflow-hidden bg-black/10 shrink-0">
                              <img src={resolveProductImage(product)} alt={product.name} referrerPolicy="no-referrer" onError={(e) => handleImageFallback(e, resolveProductFallbackImage(product))} className="w-full h-full object-cover" />
                            </div>
                            <div>
                              <p className="font-bold">{product.name}</p>
                              {product.urduName && (
                                <p className="text-[11px] text-[#22C55E]">{product.urduName}</p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 text-center">
                          <span className={`px-2.5 py-1 rounded-full font-bold tabular-nums ${
                            isLow ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-emerald-500/10 text-[#22C55E]'
                          }`}>
                            {product.currentStock} {product.baseUnit}
                          </span>
                        </td>

                        <td className="py-3 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => adjustStock(product.id, -5, 'Wastage', 'Mini-POS quick reduction')}
                              className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-[#1E2E23] text-slate-800 dark:text-slate-200 text-[11px] font-bold hover:bg-red-500 hover:text-white transition-colors"
                              title="Deduct 5 KG"
                            >
                              -5 {product.baseUnit}
                            </button>
                            <button
                              onClick={() => adjustStock(product.id, 10, 'Stock In', 'Mini-POS restock')}
                              className="px-2 py-1 rounded-lg bg-[#16834A]/20 text-[#16834A] dark:text-[#22C55E] text-[11px] font-bold hover:bg-[#16834A] hover:text-white transition-colors"
                              title="Add 10 KG"
                            >
                              +10 {product.baseUnit}
                            </button>
                            <button
                              onClick={() => adjustStock(product.id, 50, 'Stock In', 'Mini-POS sack restock')}
                              className="px-2 py-1 rounded-lg bg-[#16834A] text-white text-[11px] font-bold hover:bg-[#136f3e] transition-colors"
                              title="Add 50 KG Sack"
                            >
                              +50 Sack
                            </button>
                          </div>
                        </td>

                        <td className="py-3 text-right font-black tabular-nums">
                          Rs. {product.sellingPrice}
                        </td>

                        <td className="py-3 text-right font-mono tabular-nums text-slate-400 line-through">
                          Rs. {product.previousSellingPrice || Math.round(product.sellingPrice * 1.15)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
