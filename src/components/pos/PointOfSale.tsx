import React, { useState } from 'react';
import { 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  UserPlus, 
  CheckCircle2, 
  Truck, 
  Tag, 
  ShoppingBag, 
  Scale, 
  Edit3, 
  Phone, 
  MapPin, 
  MessageSquare,
  AlertCircle,
  Clock,
  Percent,
  ShieldAlert,
  Loader2,
  RotateCcw
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ProductCategory, UnitType, PaymentStatus, PaymentMethod, DeliveryPartner, Product } from '../../types';
import { LAHORE_AREAS } from '../../data/initialData';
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

const UNIT_OPTIONS: UnitType[] = [
  '1 Gram',
  '250 Gram',
  '500 Gram',
  '1 KG',
  '2 KG',
  '3 KG',
  '4 KG',
  '5 KG',
  '6 KG',
  '7 KG',
  '8 KG',
  '9 KG',
  '10 KG',
  'Gram',
  'Piece',
  '50 Dana',
  '60 Dana',
  '80 Dana',
  'Dozen',
  'Pack',
  'Bundle',
  'Custom'
];

export const PointOfSale: React.FC = () => {
  const { 
    products, 
    cart, 
    customers, 
    orders,
    settings, 
    currentUser,
    addToCart, 
    updateCartItemUnit, 
    updateCartItemQuantity, 
    setCartItemCustomPrice,
    setCartItemDiscount,
    removeFromCart, 
    clearCart,
    loadCustomerPastBasket,
    createOrder,
    addCustomer,
    showToast,
    categories
  } = useStore();

  const posCategories = ['All', ...(categories && categories.length > 0 ? categories : ['Vegetables', 'Fruits', 'Fresh Meat', 'Spices'])];
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Checkout state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customers[0]?.id || '');
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [newCustomerArea, setNewCustomerArea] = useState(LAHORE_AREAS[0]);

  // Order settings
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [deliveryCharges, setDeliveryCharges] = useState<number>(settings.defaultDeliveryFee);
  const [deliveryPartner, setDeliveryPartner] = useState<DeliveryPartner>('Standard Delivery');
  const [deliverySlot, setDeliverySlot] = useState(settings.standardDeliverySlot);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Unpaid'); // Default Dogar Sabzi post-check
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('JazzCash');
  const [paidAmountInput, setPaidAmountInput] = useState<number>(0);
  const [orderNotes, setOrderNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Negative stock override prompt modal
  const [negativeStockModal, setNegativeStockModal] = useState<{ isOpen: boolean; errorMsg: string } | null>(null);

  // In-app Custom Price Modal (avoids window.prompt)
  const [customPriceModal, setCustomPriceModal] = useState<{
    isOpen: boolean;
    productId: string;
    productName: string;
    currentPrice: number;
    priceInput: string;
  } | null>(null);

  // In-app Item Discount Modal
  const [itemDiscountModal, setItemDiscountModal] = useState<{
    isOpen: boolean;
    productId: string;
    productName: string;
    currentDiscount: number;
    discountInput: string;
  } | null>(null);

  // Per-card Kg / Gram draft inputs for KG items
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

  const handleAddProductWithWeight = (product: Product) => {
    if (isKgBaseUnit(product.baseUnit)) {
      const draft = getProductWeightDraft(product.id);
      const { totalKg } = normalizeWeightParts(
        parseInt(draft.kg || '0', 10) || 0,
        parseInt(draft.gram || '0', 10) || 0
      );
      if (totalKg <= 0) {
        showToast('Enter weight greater than 0 (Kg or Gram)', 'error');
        return;
      }
      addToCart(product, 'Custom', totalKg);
      return;
    }
    addToCart(product, product.baseUnit as UnitType);
  };

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId) || customers[0];

  // Filter products strictly ordered by total sales descending
  const salesSortedProducts = sortProductsBySales(products, orders);
  const filteredProducts = salesSortedProducts.filter(product => {
    if (!product.isActive) return false;
    const matchesCat = selectedCategory === 'All' || product.category === selectedCategory;
    const matchesQuery = !searchQuery.trim() || 
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (product.urduName && product.urduName.includes(searchQuery)) ||
      product.sku.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery;
  });

  // Calculate totals
  const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const vegetableTotal = Math.max(0, subtotal - discountAmount);
  const grandTotal = vegetableTotal + deliveryCharges;

  // Handle Complete Order
  const executeOrderCreation = (allowNegative: boolean = false) => {
    if (cart.length === 0) {
      showToast('Shopping cart is empty', 'error');
      return;
    }
    if (!selectedCustomer) {
      showToast('Please select or create a customer first', 'error');
      return;
    }

    setIsSubmitting(true);

    const result = createOrder({
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      customerPhone: selectedCustomer.phone,
      customerWhatsapp: selectedCustomer.whatsapp || selectedCustomer.phone,
      deliveryAddress: selectedCustomer.address,
      deliveryArea: selectedCustomer.area,
      deliveryCharges,
      discount: discountAmount,
      paymentStatus,
      paymentMethod,
      paidAmount: paymentStatus === 'Paid' ? vegetableTotal : (paymentStatus === 'Partially Paid' ? paidAmountInput : 0),
      deliveryPartner,
      deliverySlot,
      notes: orderNotes,
      allowNegativeStock: allowNegative
    });

    setIsSubmitting(false);

    if (result.error) {
      setNegativeStockModal({ isOpen: true, errorMsg: result.error });
      return;
    }

    // Success
    setNegativeStockModal(null);
    setDiscountAmount(0);
    setPaidAmountInput(0);
    setOrderNotes('');
  };

  const handleCompleteOrder = () => {
    executeOrderCreation(false);
  };

  // Handle Add Customer inline
  const handleAddNewCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName || !newCustomerPhone) return;

    const created = addCustomer({
      name: newCustomerName,
      phone: newCustomerPhone,
      whatsapp: newCustomerPhone,
      address: newCustomerAddress || 'Lahore, Pakistan',
      area: newCustomerArea,
      notes: 'Added from POS station'
    });

    setSelectedCustomerId(created.id);
    setIsNewCustomerModalOpen(false);
    setNewCustomerName('');
    setNewCustomerPhone('');
    setNewCustomerAddress('');
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden bg-[#F4F7F5]">
      {/* LEFT SIDE: Product Explorer (Categories + Search + Cards) */}
      <div className="flex-1 flex flex-col h-full overflow-hidden border-r border-[#E2E8E5]">
        {/* Top Control Bar: Search & Categories */}
        <div className="p-4 bg-white border-b border-[#E2E8E5] shrink-0 space-y-3">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search fresh vegetables, leafy greens, spices (e.g. Tamatar, Palak, Aloo)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-transparent focus:border-[#16834A] focus:bg-white rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#202923] placeholder-slate-400 outline-none transition-all"
              />
            </div>
            <div className="text-xs font-semibold text-slate-500 whitespace-nowrap hidden sm:block">
              {filteredProducts.length} items available
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {posCategories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`
                    px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer
                    ${isSelected 
                      ? 'bg-[#16834A] text-white shadow-2xs' 
                      : 'bg-[#F4F7F5] text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                    }
                  `}
                >
                  {cat === 'All' ? 'All Products' : cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {filteredProducts.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-slate-400">
              <ShoppingBag size={48} className="mb-3 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">No vegetables match your criteria</p>
              <p className="text-xs text-slate-400 mt-1">Try changing category or clearing your search query.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {filteredProducts.map((product) => {
                const isOutOfStock = product.currentStock <= 0;
                const isLowStock = product.currentStock > 0 && product.currentStock <= product.minStockAlert;
                
                return (
                  <div
                    key={product.id}
                    onClick={() => handleAddProductWithWeight(product)}
                    className={`
                      group bg-white rounded-2xl border border-[#E2E8E5] p-3 flex flex-col justify-between transition-all duration-200 select-none cursor-pointer
                      ${isOutOfStock 
                        ? 'opacity-70 border-red-200 hover:border-red-300' 
                        : 'hover:shadow-md hover:border-[#16834A]/40 active:scale-[0.98]'
                      }
                    `}
                  >
                    {/* Product Image */}
                    <div className="relative aspect-4/3 w-full rounded-xl overflow-hidden bg-slate-100 mb-2.5">
                      <img
                        src={resolveProductImage(product)}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => handleImageFallback(e, resolveProductFallbackImage(product))}
                      />
                      {/* Stock badge */}
                      <div className="absolute top-2 left-2 flex items-center gap-1">
                        {isOutOfStock ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#E7473D] text-white">
                            Stock: 0 {product.baseUnit}
                          </span>
                        ) : isLowStock ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F5C542] text-[#202923]">
                            Low: {product.currentStock} {product.baseUnit}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white/95 text-[#16834A] backdrop-blur-xs">
                            {product.currentStock} {product.baseUnit}
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="w-7 h-7 rounded-lg bg-[#16834A] text-white flex items-center justify-center shadow-xs">
                          <Plus size={16} />
                        </span>
                      </div>
                    </div>

                    {/* Product Info */}
                    <div>
                      <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-0.5">
                        {product.category}
                      </div>
                      <h3 className="text-xs sm:text-sm font-bold text-[#202923] leading-snug line-clamp-2">
                        {product.name}
                      </h3>
                      {product.urduName && (
                        <p className="text-xs text-slate-500 font-medium">
                          {product.urduName}
                        </p>
                      )}
                    </div>

                    {/* Inline Kg & Gram inputs for KG items */}
                    {isKgBaseUnit(product.baseUnit) && (() => {
                      const draft = getProductWeightDraft(product.id);
                      return (
                        <div
                          className="mt-2 flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <label className="flex-1 min-w-0 flex items-center gap-1 bg-[#F4F7F5] border border-[#E2E8E5] focus-within:border-[#16834A] rounded-lg px-1.5 py-1">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              value={draft.kg}
                              onChange={(e) => setProductWeightDraft(product.id, 'kg', e.target.value)}
                              className="w-full min-w-0 bg-transparent text-xs font-bold text-slate-800 outline-none tabular-nums"
                              aria-label={`${product.name} Kg`}
                            />
                            <span className="text-[10px] font-semibold text-slate-500 shrink-0">Kg</span>
                          </label>
                          <label className="flex-1 min-w-0 flex items-center gap-1 bg-[#F4F7F5] border border-[#E2E8E5] focus-within:border-[#16834A] rounded-lg px-1.5 py-1">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={999}
                              value={draft.gram}
                              onChange={(e) => setProductWeightDraft(product.id, 'gram', e.target.value)}
                              className="w-full min-w-0 bg-transparent text-xs font-bold text-slate-800 outline-none tabular-nums"
                              aria-label={`${product.name} Gram`}
                            />
                            <span className="text-[10px] font-semibold text-slate-500 shrink-0">g</span>
                          </label>
                        </div>
                      );
                    })()}

                    {/* Price & Action */}
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-xs sm:text-sm font-extrabold text-[#16834A] tabular-nums">
                          Rs. {product.sellingPrice}
                        </span>
                        <span className="text-[11px] text-slate-500 ml-1">
                          /{product.baseUnit}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400 group-hover:text-[#16834A] transition-colors">
                        + Add
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT SIDE: Cart, Unit Selector, Customer, & Complete Order */}
      <div className="w-full lg:w-[420px] xl:w-[460px] bg-white flex flex-col h-full shrink-0 border-l border-[#E2E8E5]">
        {/* Customer Header */}
        <div className="p-4 border-b border-[#E2E8E5] bg-[#F4F7F5]/40 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#202923] uppercase tracking-wider">
              Customer Information
            </span>
            <button
              onClick={() => setIsNewCustomerModalOpen(true)}
              className="text-xs font-semibold text-[#16834A] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <UserPlus size={14} />
              <span>+ New Customer</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="flex-1 bg-white border border-[#E2E8E5] rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#16834A]"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone}) - {c.area}
                </option>
              ))}
            </select>
          </div>

          {selectedCustomer && (
            <div className="mt-2.5 text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-[#E2E8E5] flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-slate-700 font-medium">
                  <Phone size={12} className="text-[#16834A]" /> {selectedCustomer.phone}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-[#16834A] font-semibold">
                  {selectedCustomer.area}
                </span>
              </div>
              <div className="flex items-center gap-1 text-slate-500 truncate">
                <MapPin size={12} className="shrink-0 text-slate-400" />
                <span className="truncate">{selectedCustomer.address}</span>
              </div>
              {selectedCustomer.outstandingBalance > 0 && (
                <div className="text-[10px] text-[#E7473D] font-bold">
                  Outstanding Balance: Rs. {selectedCustomer.outstandingBalance}
                </div>
              )}

              {/* Fast Re-Order Button for Repeat Customers */}
              {(() => {
                const pastOrders = orders.filter(o => o.customerId === selectedCustomer.id && o.orderStatus !== 'Cancelled');
                if (pastOrders.length === 0) return null;
                const lastOrder = pastOrders[0];
                return (
                  <div className="pt-2 mt-1 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">
                      سابقہ آرڈرز: <b className="text-slate-700">{pastOrders.length}</b> ({lastOrder.items.length} اشیاء)
                    </span>
                    <button
                      type="button"
                      onClick={() => loadCustomerPastBasket(selectedCustomer.id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-[#16834A] font-bold text-[10px] flex items-center gap-1 cursor-pointer transition-all shadow-2xs"
                      title="پچھلے آرڈر کی تمام سبزیاں کارٹ میں لوڈ کریں"
                    >
                      <RotateCcw size={11} />
                      <span>پچھلا آرڈر دہرائیں (Re-Order)</span>
                    </button>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-100">
            <span className="font-bold text-[#202923]">Shopping Cart ({cart.length})</span>
            {cart.length > 0 && (
              <button 
                onClick={clearCart}
                className="text-slate-400 hover:text-[#E7473D] text-[11px] font-semibold cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center text-center text-slate-400">
              <Scale size={32} className="mb-2 text-slate-300" />
              <p className="text-xs font-medium text-slate-500">Cart is empty</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Click vegetables from the left grid to add</p>
            </div>
          ) : (
            cart.map((item) => {
              const prod = products.find((p) => p.id === item.productId);
              const isWeighted = isWeightedKgItem(item);
              const showKgGram = isWeighted || isKgBaseUnit(prod?.baseUnit) && item.selectedUnit.endsWith('KG');
              const currentTotalKg = isWeighted
                ? (item.customWeight || 0)
                : item.selectedUnit.endsWith('KG')
                  ? (parseFloat(item.selectedUnit) || 1) * item.quantity
                  : 1;
              const weightParts = splitKgToParts(currentTotalKg);
              const ratePerKg = getItemRatePerKg(item);

              const handleCartWeightChange = (field: 'kg' | 'gram', raw: string) => {
                const parsed = raw === '' ? 0 : parseInt(raw.replace(/\D/g, ''), 10) || 0;
                const nextKg = field === 'kg' ? clampKg(parsed) : weightParts.kg;
                const nextGram = field === 'gram' ? clampGram(parsed) : weightParts.gram;
                const { totalKg } = normalizeWeightParts(nextKg, nextGram);
                if (totalKg > 0) {
                  updateCartItemUnit(item.productId, 'Custom', totalKg);
                }
              };

              return (
              <div 
                key={`${item.productId}-${item.selectedUnit}`}
                className="bg-[#F4F7F5]/70 rounded-xl p-3 border border-[#E2E8E5] space-y-2.5"
              >
                {/* Header: Name, Base rate, and delete */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-[#202923] truncate">
                      {item.productName}
                    </h4>
                    <span className="text-[10px] text-slate-500">
                      Base Rate: Rs. {item.basePrice}/{prod?.baseUnit || 'KG'}
                    </span>
                  </div>
                  <button
                    onClick={() => removeFromCart(item.productId)}
                    className="text-slate-400 hover:text-[#E7473D] p-1 cursor-pointer"
                    title="Remove item"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {/* Unit Selector & Weight options */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Unit:</span>
                  <select
                    value={item.selectedUnit}
                    onChange={(e) => {
                      const newUnit = e.target.value as UnitType;
                      if (newUnit === 'Custom') {
                        updateCartItemUnit(item.productId, 'Custom', currentTotalKg > 0 ? currentTotalKg : 1);
                      } else {
                        updateCartItemUnit(item.productId, newUnit);
                      }
                    }}
                    className="bg-white border border-[#E2E8E5] rounded-lg px-2 py-1 text-xs font-semibold text-[#16834A] outline-none"
                  >
                    {UNIT_OPTIONS.map(u => (
                      <option key={u} value={u}>{u === 'Custom' ? 'KG (Kg/Gram)' : u}</option>
                    ))}
                  </select>

                  {/* Custom Price Modal Trigger */}
                  <button
                    onClick={() => {
                      if (currentUser?.role === 'Staff' || currentUser?.role === 'Customer') {
                        showToast('Custom price override requires Manager or Admin authorization', 'error');
                        return;
                      }
                      const currentRate = isWeighted ? ratePerKg : item.unitPrice;
                      setCustomPriceModal({
                        isOpen: true,
                        productId: item.productId,
                        productName: isWeighted ? `${item.productName} (per KG)` : item.productName,
                        currentPrice: currentRate,
                        priceInput: String(currentRate)
                      });
                    }}
                    className="text-[10px] font-semibold text-slate-500 hover:text-[#16834A] flex items-center gap-0.5 ml-auto cursor-pointer"
                    title={isWeighted ? 'Override rate per KG' : 'Override price per unit'}
                  >
                    <Edit3 size={11} />
                    <span>Price</span>
                  </button>

                  {/* Line Discount Modal Trigger */}
                  <button
                    onClick={() => {
                      setItemDiscountModal({
                        isOpen: true,
                        productId: item.productId,
                        productName: item.productName,
                        currentDiscount: item.itemDiscount || 0,
                        discountInput: String(item.itemDiscount || 0)
                      });
                    }}
                    className="text-[10px] font-semibold text-slate-500 hover:text-[#E7473D] flex items-center gap-0.5 cursor-pointer"
                    title="Add line discount"
                  >
                    <Percent size={11} />
                    <span>Discount</span>
                  </button>
                </div>

                {/* Weight (Kg/Gram) or Integer Quantity Controls & Line Subtotal */}
                {showKgGram ? (
                  <div className="space-y-1.5 pt-1 border-t border-slate-200/60">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <label className="flex items-center gap-1 bg-white border border-[#16834A]/50 rounded-lg px-2 py-1">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            value={weightParts.kg}
                            onChange={(e) => handleCartWeightChange('kg', e.target.value)}
                            className="w-12 bg-transparent text-xs font-bold text-slate-800 outline-none tabular-nums"
                            aria-label={`${item.productName} weight in Kg`}
                          />
                          <span className="text-[10px] font-semibold text-slate-500">Kg</span>
                        </label>
                        <label className="flex items-center gap-1 bg-white border border-[#16834A]/50 rounded-lg px-2 py-1">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={999}
                            value={weightParts.gram}
                            onChange={(e) => handleCartWeightChange('gram', e.target.value)}
                            className="w-12 bg-transparent text-xs font-bold text-slate-800 outline-none tabular-nums"
                            aria-label={`${item.productName} weight in Gram`}
                          />
                          <span className="text-[10px] font-semibold text-slate-500">g</span>
                        </label>
                      </div>
                      <span className="text-xs sm:text-sm font-extrabold text-[#202923] tabular-nums">
                        Rs. {Math.round(item.subtotal).toLocaleString('en-PK')}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-[#16834A] tabular-nums leading-snug">
                      {formatWeightedBillLine(item.productName, currentTotalKg, ratePerKg, item.subtotal)}
                      {item.itemDiscount ? ` (-Rs. ${item.itemDiscount})` : ''}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                    <div className="flex items-center gap-1.5 bg-white border border-[#E2E8E5] rounded-lg p-0.5">
                      <button
                        onClick={() => updateCartItemQuantity(item.productId, -1)}
                        className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-8 text-center text-xs font-bold text-[#202923] tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateCartItemQuantity(item.productId, 1)}
                        className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus size={12} />
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">
                        @ Rs. {item.unitPrice} / {item.selectedUnit}
                        {item.itemDiscount ? ` (-Rs. ${item.itemDiscount})` : ''}
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold text-[#202923] tabular-nums">
                        Rs. {item.subtotal}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              );
            })
          )}
        </div>

        {/* Order Options & Checkout Footer */}
        <div className="p-4 border-t border-[#E2E8E5] bg-[#F4F7F5]/30 space-y-3 shrink-0">
          {/* Delivery & Order Discount */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                Order Discount (PKR)
              </label>
              <input
                type="number"
                min="0"
                value={discountAmount || ''}
                placeholder="0"
                onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value)))}
                className="w-full bg-white border border-[#E2E8E5] rounded-lg px-2.5 py-1.5 font-bold text-slate-800 outline-none focus:border-[#16834A]"
              />
            </div>

            <div>
              <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                Delivery Charges (PKR)
              </label>
              <input
                type="number"
                min="0"
                value={deliveryCharges}
                onChange={(e) => setDeliveryCharges(Math.max(0, Number(e.target.value)))}
                className="w-full bg-white border border-[#E2E8E5] rounded-lg px-2.5 py-1.5 font-bold text-slate-800 outline-none focus:border-[#16834A]"
              />
            </div>
          </div>

          {/* Delivery Mode & Payment Status */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                Delivery Mode
              </label>
              <select
                value={deliveryPartner}
                onChange={(e) => setDeliveryPartner(e.target.value as DeliveryPartner)}
                className="w-full bg-white border border-[#E2E8E5] rounded-lg px-2 py-1.5 font-medium text-slate-800 outline-none"
              >
                <option value="Standard Delivery">Standard Delivery</option>
                <option value="Yango">Yango</option>
                <option value="inDrive">inDrive</option>
                <option value="Other Delivery">Other Delivery</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full bg-white border border-[#E2E8E5] rounded-lg px-2 py-1.5 font-bold text-slate-800 outline-none"
              >
                <option value="Unpaid">Unpaid (Post-Check)</option>
                <option value="Paid">Paid Full</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Pending Collection">Pending Collection</option>
              </select>
            </div>
          </div>

          {/* If partially paid, enter paid amount */}
          {paymentStatus === 'Partially Paid' && (
            <div className="text-xs bg-amber-50 p-2.5 rounded-xl border border-amber-200">
              <label className="text-[10px] font-bold text-amber-900 block mb-1">
                Partial Amount Received (PKR)
              </label>
              <input
                type="number"
                min="1"
                max={vegetableTotal}
                value={paidAmountInput || ''}
                placeholder="Enter paid rupees..."
                onChange={(e) => setPaidAmountInput(Math.min(vegetableTotal, Math.max(0, Number(e.target.value))))}
                className="w-full bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 font-bold text-amber-900 outline-none"
              />
              <span className="text-[10px] text-amber-700 mt-1 block">
                Remaining Rs. {Math.max(0, vegetableTotal - paidAmountInput)} added to customer outstanding balance.
              </span>
            </div>
          )}

          {/* Payment Method & Delivery Slot */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full bg-white border border-[#E2E8E5] rounded-lg px-2 py-1.5 font-medium text-slate-800 outline-none"
              >
                <option value="Bank Transfer">MCB Bank (1166043241000889)</option>
                <option value="JazzCash">JazzCash (03008540545)</option>
                <option value="Cash">Cash at Doorstep</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                Delivery Slot
              </label>
              <div className="flex items-center gap-1 bg-white border border-[#E2E8E5] rounded-lg px-2 py-1.5 text-xs text-slate-700">
                <Clock size={12} className="text-[#16834A]" />
                <span className="truncate">5:00 AM - 11:00 AM</span>
              </div>
            </div>
          </div>

          {/* Order Notes */}
          <div>
            <input
              type="text"
              placeholder="Delivery notes (e.g. Ring doorbell twice, deliver before 8 AM)..."
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              className="w-full bg-white border border-[#E2E8E5] rounded-lg px-2.5 py-1.5 text-xs text-slate-800 outline-none"
            />
          </div>

          {/* Dogar Sabzi Business Notice */}
          <div className="text-[10px] text-slate-500 bg-amber-50/70 border border-amber-200/60 p-2 rounded-lg leading-tight">
            <span className="font-bold text-amber-900">Dogar Sabzi Rule: </span>
            Vegetable total (Rs. {vegetableTotal}) is payable directly to Dogar Sabzi (Delivery fee: Rs. {deliveryCharges}).
          </div>

          {/* Price Breakdown */}
          <div className="space-y-1 pt-2 border-t border-slate-200 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Vegetables Subtotal:</span>
              <span className="tabular-nums font-semibold">Rs. {subtotal}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#E7473D]">
                <span>Discount:</span>
                <span className="tabular-nums font-semibold">- Rs. {discountAmount}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-[#16834A]">
              <span>Vegetable Total (Payable to Dogar Sabzi):</span>
              <span className="tabular-nums font-extrabold">Rs. {vegetableTotal}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Delivery Fee:</span>
              <span className="tabular-nums font-semibold">Rs. {deliveryCharges}</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-[#202923] pt-1 border-t border-slate-200">
              <span>Total Customer Bill:</span>
              <span className="tabular-nums text-[#16834A]">Rs. {grandTotal}</span>
            </div>
          </div>

          {/* Complete Order Button */}
          <button
            onClick={handleCompleteOrder}
            disabled={cart.length === 0 || isSubmitting}
            className={`
              w-full py-3 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 shadow-sm transition-all
              ${cart.length === 0 || isSubmitting
                ? 'bg-slate-300 cursor-not-allowed'
                : 'bg-[#16834A] hover:bg-[#126B3C] active:scale-[0.99] cursor-pointer'
              }
            `}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Processing Order...</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={18} />
                <span>Complete Order (Rs. {grandTotal})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Negative Stock Warning / Authorization Modal */}
      {negativeStockModal?.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-red-200">
            <div className="flex items-center gap-3 text-red-600">
              <ShieldAlert size={24} />
              <h3 className="text-sm font-bold text-slate-900">Negative Stock Warning</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {negativeStockModal.errorMsg}
            </p>
            <p className="text-[11px] text-slate-500 bg-red-50 p-2.5 rounded-xl border border-red-100">
              Fresh vegetable morning arrivals from Mandi might not yet be recorded in Purchase management. Do you want to authorize this sale with negative stock?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setNegativeStockModal(null)}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => executeOrderCreation(true)}
                className="px-4 py-2 rounded-xl bg-[#E7473D] hover:bg-red-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Authorize & Complete Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-app Custom Price Modal */}
      {customPriceModal?.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl border border-[#E2E8E5]">
            <h3 className="text-xs font-bold text-[#202923] uppercase tracking-wider">
              Override Unit Price: {customPriceModal.productName}
            </h3>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500 font-medium">New Price per Unit (PKR)</label>
              <input
                type="number"
                min="1"
                autoFocus
                value={customPriceModal.priceInput}
                onChange={(e) => setCustomPriceModal(prev => prev ? { ...prev, priceInput: e.target.value } : null)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-sm font-bold text-slate-900 outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setCustomPriceModal(null)}
                className="px-3.5 py-1.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const p = Number(customPriceModal.priceInput);
                  if (p > 0) {
                    setCartItemCustomPrice(customPriceModal.productId, p);
                  }
                  setCustomPriceModal(null);
                }}
                className="px-4 py-1.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold cursor-pointer"
              >
                Apply Custom Price
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-app Item Discount Modal */}
      {itemDiscountModal?.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl border border-[#E2E8E5]">
            <h3 className="text-xs font-bold text-[#202923] uppercase tracking-wider">
              Item Discount: {itemDiscountModal.productName}
            </h3>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500 font-medium">Discount Amount (PKR)</label>
              <input
                type="number"
                min="0"
                autoFocus
                value={itemDiscountModal.discountInput}
                onChange={(e) => setItemDiscountModal(prev => prev ? { ...prev, discountInput: e.target.value } : null)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-sm font-bold text-slate-900 outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setItemDiscountModal(null)}
                className="px-3.5 py-1.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const d = Math.max(0, Number(itemDiscountModal.discountInput));
                  setCartItemDiscount(itemDiscountModal.productId, d);
                  setItemDiscountModal(null);
                }}
                className="px-4 py-1.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold cursor-pointer"
              >
                Apply Item Discount
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Add Customer Modal */}
      {isNewCustomerModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <UserPlus size={16} className="text-[#16834A]" />
                <span>Add New Customer</span>
              </h3>
              <button 
                onClick={() => setIsNewCustomerModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddNewCustomer} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Customer Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mrs. Noreen Malik"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Mobile / WhatsApp Number *</label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 03001234567"
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Delivery Area in Lahore *</label>
                <select
                  value={newCustomerArea}
                  onChange={(e) => setNewCustomerArea(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                >
                  {LAHORE_AREAS.map(a => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Complete Home Address</label>
                <textarea
                  rows={2}
                  placeholder="House number, Street, Block, Phase"
                  value={newCustomerAddress}
                  onChange={(e) => setNewCustomerAddress(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewCustomerModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold cursor-pointer"
                >
                  Save & Select
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
