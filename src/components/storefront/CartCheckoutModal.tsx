import React, { useEffect, useState } from 'react';
import { 
  X, 
  Plus, 
  Minus, 
  Trash2, 
  ShoppingBag, 
  CheckCircle2, 
  MapPin, 
  Phone, 
  User, 
  Truck,
  ArrowRight,
  Lock,
  LogIn,
  BookUser,
  Search,
  Check
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Customer, PaymentStatus } from '../../types';
import { resolveProductImage, resolveProductFallbackImage, handleImageFallback } from '../../utils/imageUtils';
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

interface CartCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddMore: () => void;
}

export const CartCheckoutModal: React.FC<CartCheckoutModalProps> = ({
  isOpen,
  onClose,
  onAddMore
}) => {
  const { 
    cart, 
    products,
    updateCartItemUnit,
    updateCartItemQuantity, 
    removeFromCart, 
    clearCart,
    createOrder, 
    setSelectedOrderForInvoice, 
    showToast,
    darkMode,
    currentUser,
    setIsAuthModalOpen,
    customers,
    addCustomer,
    updateCustomer
  } = useStore();

  const [step, setStep] = useState<'cart' | 'details'>('cart');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone || '0321-8823388');
  const [customerName, setCustomerName] = useState(currentUser?.name || '');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerArea, setCustomerArea] = useState('Lahore');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [saveAsRegularCustomer, setSaveAsRegularCustomer] = useState(false);

  const [deliveryOption, setDeliveryOption] = useState<'separate_fee' | 'shop_adds'>('separate_fee');
  const [customDeliveryFee, setCustomDeliveryFee] = useState<number>(150);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const normalizeDigits = (val: string) => val.replace(/\D/g, '');

  useEffect(() => {
    if (isOpen && currentUser && !selectedCustomerId) {
      if (!customerName) setCustomerName(currentUser.name);
      if (currentUser.phone && (!customerPhone || customerPhone === '0321-8823388')) {
        setCustomerPhone(currentUser.phone);
      }
    }
  }, [isOpen, currentUser, selectedCustomerId]);

  const handleSelectRegularCustomer = (cust: Customer) => {
    setSelectedCustomerId(cust.id);
    setCustomerName(cust.name);
    setCustomerPhone(cust.phone);
    setCustomerAddress(cust.address);
    setCustomerArea(cust.area || 'Lahore');
    setCustomerSearch('');
    setSaveAsRegularCustomer(false);
  };

  const handleClearSelectedCustomer = () => {
    setSelectedCustomerId(null);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setCustomerArea('Lahore');
    setSaveAsRegularCustomer(true);
  };

  // Match typed search or name/phone against saved regular customers
  const matchingCustomers = customers.filter(c => {
    const query = (customerSearch || (!selectedCustomerId ? customerName : '')).trim().toLowerCase();
    if (!query) return true;
    const digits = normalizeDigits(query);
    return (
      c.name.toLowerCase().includes(query) ||
      c.address.toLowerCase().includes(query) ||
      (c.area || '').toLowerCase().includes(query) ||
      (digits ? normalizeDigits(c.phone).includes(digits) : c.phone.toLowerCase().includes(query))
    );
  });

  if (!isOpen) return null;

  // Total items count
  const totalItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Subtotal (actual vegetable cost)
  const vegetableTotal = cart.reduce((sum, item) => sum + item.subtotal, 0);

  // Original total before slashed promotional discount
  const originalTotal = cart.reduce((sum, item) => {
    const origSub = item.originalSubtotal !== undefined ? item.originalSubtotal : (item.subtotal * 1.1);
    return sum + origSub;
  }, 0);

  // Total savings amount (highlighted in screenshot 2: "You save PKR ...")
  const totalSavings = Math.max(0, originalTotal - vegetableTotal);

  // Effective delivery charges based on user choice
  const effectiveDeliveryCharges = deliveryOption === 'shop_adds' ? Number(customDeliveryFee || 0) : 0;
  const grandTotal = vegetableTotal + effectiveDeliveryCharges;

  // Format Pakistani currency
  const formatPKR = (amount: number) => {
    return `PKR ${amount.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const handlePlaceOrder = () => {
    if (cart.length === 0) {
      showToast('Your cart is empty', 'error');
      return;
    }

    if (!currentUser) {
      showToast('Please log in first to place an order and view your bill.', 'error');
      onClose();
      setIsAuthModalOpen(true);
      return;
    }

    if (step === 'cart') {
      // Proceed to simplified delivery details
      setStep('details');
      return;
    }

    // Submit order
    setIsSubmitting(true);
    try {
      const displayName = customerName.trim() || 'Customer';
      const displayPhone = customerPhone.trim() || '0321-8823388';
      const displayAddress = customerAddress.trim() || 'Lahore';
      const displayArea = customerArea.trim() || 'Lahore';

      const normalizedTypedPhone = normalizeDigits(displayPhone);
      const matchedExisting = selectedCustomerId
        ? customers.find(c => c.id === selectedCustomerId)
        : customers.find(c => normalizedTypedPhone && normalizeDigits(c.phone) === normalizedTypedPhone);

      let resolvedCustomerId = matchedExisting?.id || `cust-${Date.now()}`;

      if (matchedExisting) {
        // Keep saved regular customer address/name synced if updated at checkout
        if (
          matchedExisting.name !== displayName ||
          matchedExisting.address !== displayAddress ||
          matchedExisting.phone !== displayPhone
        ) {
          updateCustomer(matchedExisting.id, {
            name: displayName,
            phone: displayPhone,
            whatsapp: displayPhone,
            address: displayAddress,
            area: displayArea
          });
        }
      } else if (saveAsRegularCustomer && customerName.trim()) {
        const created = addCustomer({
          name: displayName,
          phone: displayPhone,
          whatsapp: displayPhone,
          address: displayAddress,
          area: displayArea
        });
        resolvedCustomerId = created.id;
      }

      const res = createOrder({
        customerId: resolvedCustomerId,
        customerName: displayName,
        customerPhone: displayPhone,
        customerWhatsapp: displayPhone,
        deliveryAddress: displayAddress,
        deliveryArea: displayArea,
        deliveryCharges: effectiveDeliveryCharges,
        discount: 0,
        paymentStatus: 'Unpaid' as PaymentStatus,
        paymentMethod: 'JazzCash',
        deliveryPartner: 'Standard Delivery',
        deliverySlot: deliveryOption === 'separate_fee' ? 'Standard Delivery' : `Included in bill (Rs. ${effectiveDeliveryCharges})`,
        notes: deliveryOption === 'separate_fee' ? 'Delivery charges handled separately from vegetable bill.' : `Delivery charges (Rs. ${effectiveDeliveryCharges}) included in bill.`,
        allowNegativeStock: true
      });

      if (res.order) {
        showToast(`Order #${res.order.id} placed successfully!`);
        clearCart();
        setStep('cart');
        setSelectedCustomerId(null);
        setSaveAsRegularCustomer(false);
        onClose();
        // Immediately pop up the official Dogar Sabzi Sales Invoice
        setSelectedOrderForInvoice(res.order);
      } else {
        showToast(res.error || 'Failed to place order', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error occurred while placing order', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Main Drawer / Modal */}
      <div className={`
        relative w-full max-w-lg min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[85vh] transition-colors
        ${darkMode ? 'bg-[#101813] text-[#E7EFEA] border border-[#223328]' : 'bg-white text-slate-900 border border-slate-200'}
      `}>
        {/* Drawer Pull Handle (Mobile) */}
        <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mt-2.5 sm:hidden" />

        {/* Top Header Bar matching Screenshot 2: [X] "Your cart" [Add more] */}
        <div className={`
          px-4 sm:px-6 py-3.5 flex items-center justify-between border-b shrink-0
          ${darkMode ? 'border-[#1F2E24] bg-[#142018]' : 'border-slate-100 bg-slate-50/60'}
        `}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (step === 'details') setStep('cart');
                else onClose();
              }}
              className={`
                w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer
                ${darkMode ? 'text-slate-300 hover:bg-[#1E2E23]' : 'text-slate-600 hover:bg-slate-200'}
              `}
              title="Close or go back"
            >
              <X size={20} />
            </button>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              {step === 'cart' ? 'Your cart' : 'Delivery Details'}
            </h2>
          </div>

          {step === 'cart' ? (
            <button
              onClick={onAddMore}
              className={`
                min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all border cursor-pointer
                ${darkMode 
                  ? 'bg-[#18291F] border-[#2B4433] text-[#22C55E] hover:bg-[#203629]' 
                  : 'bg-emerald-50 border-emerald-200 text-[#16834A] hover:bg-emerald-100'}
              `}
            >
              Add more
            </button>
          ) : (
            <button
              onClick={() => setStep('cart')}
              className="min-h-[38px] px-2 text-xs font-semibold text-[#22C55E] hover:underline cursor-pointer"
            >
              Back to Cart
            </button>
          )}
        </div>

        {/* Body Area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 divide-y divide-[#1F2E24]/30 space-y-3">
          {cart.length === 0 ? (
            <div className="py-14 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-[#22C55E] mx-auto flex items-center justify-center">
                <ShoppingBag size={28} />
              </div>
              <p className="text-base font-semibold">Your cart is empty</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Explore our catalogue for fresh mandi vegetables.
              </p>
              <button
                onClick={onAddMore}
                className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#22C55E] text-slate-950 font-bold text-xs shadow-md hover:bg-[#1ea851] cursor-pointer"
              >
                <span>View Catalogue</span>
                <ArrowRight size={14} />
              </button>
            </div>
          ) : step === 'cart' ? (
            <>
              {/* Item count line matching Screenshot 2: "7 items" */}
              <div className="pt-1 pb-1">
                <span className={`text-xs font-semibold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'}
                </span>
              </div>

              {/* Items List matching Screenshot 2 */}
              <div className="space-y-4 pt-2">
                {cart.map((item) => {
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
                  const originalItemTotal = item.originalSubtotal !== undefined 
                    ? item.originalSubtotal 
                    : (item.subtotal * 1.08);

                  const handleWeightChange = (field: 'kg' | 'gram', raw: string) => {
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
                      className={`
                        w-full max-w-full overflow-x-hidden flex items-center justify-between gap-2.5 sm:gap-3 p-2.5 rounded-2xl transition-all min-w-0
                        ${darkMode ? 'bg-[#152119]/80 border border-[#213326]' : 'bg-slate-50 border border-slate-100'}
                      `}
                    >
                      {/* Left: Product Thumbnail */}
                      <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-black/10 flex items-center justify-center border border-white/5">
                        <img 
                          src={resolveProductImage(item)} 
                          alt={item.productName} 
                          referrerPolicy="no-referrer"
                          onError={(e) => handleImageFallback(e, resolveProductFallbackImage(item))}
                          className="w-full h-full object-cover" 
                        />
                      </div>

                      {/* Center: Title & Kg/Gram or Stepper */}
                      <div className="flex-1 min-w-0 pr-2">
                        <h4 className="text-sm font-semibold truncate leading-snug">
                          {item.productName}
                          {!showKgGram && (
                            <span className="text-xs font-normal opacity-70 ml-1.5">
                              ({item.selectedUnit})
                            </span>
                          )}
                        </h4>
                        {!item.productName.includes('(') && item.urduName && (
                          <p className="text-[11px] text-[#22C55E] truncate">
                            ({item.urduName})
                          </p>
                        )}

                        {showKgGram ? (
                          <div className="space-y-1.5 mt-2">
                            <div className="flex items-center gap-1.5">
                              <label className={`flex items-center gap-1 rounded-xl border px-2 py-1 ${
                                darkMode ? 'bg-[#101813] border-[#2B4433]' : 'bg-white border-emerald-200'
                              }`}>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  value={weightParts.kg}
                                  onChange={(e) => handleWeightChange('kg', e.target.value)}
                                  className="w-11 bg-transparent text-xs font-bold outline-none tabular-nums"
                                  aria-label={`${item.productName} Kg`}
                                />
                                <span className="text-[10px] font-semibold opacity-70">Kg</span>
                              </label>
                              <label className={`flex items-center gap-1 rounded-xl border px-2 py-1 ${
                                darkMode ? 'bg-[#101813] border-[#2B4433]' : 'bg-white border-emerald-200'
                              }`}>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={999}
                                  value={weightParts.gram}
                                  onChange={(e) => handleWeightChange('gram', e.target.value)}
                                  className="w-11 bg-transparent text-xs font-bold outline-none tabular-nums"
                                  aria-label={`${item.productName} Gram`}
                                />
                                <span className="text-[10px] font-semibold opacity-70">g</span>
                              </label>
                              <button
                                onClick={() => removeFromCart(item.productId)}
                                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                                title="Remove item"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <p className="text-[10px] sm:text-[11px] font-semibold text-[#16834A] dark:text-[#22C55E] tabular-nums leading-snug">
                              {formatWeightedBillLine(item.productName, currentTotalKg, ratePerKg, item.subtotal)}
                            </p>
                          </div>
                        ) : (
                          /* Interactive Stepper [-] [qty] [+] */
                          <div className="flex items-center gap-1.5 mt-2">
                            <button
                              onClick={() => updateCartItemQuantity(item.productId, -1)}
                              className={`
                                w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer
                                ${darkMode ? 'bg-[#203226] text-white hover:bg-[#284030]' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'}
                              `}
                              title="Decrease quantity"
                            >
                              <Minus size={14} />
                            </button>

                            <span className="min-w-6 text-center text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>

                            <button
                              onClick={() => updateCartItemQuantity(item.productId, 1)}
                              className={`
                                w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer
                                ${darkMode ? 'bg-[#203226] text-white hover:bg-[#284030]' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'}
                              `}
                              title="Increase quantity"
                            >
                              <Plus size={14} />
                            </button>

                            <button
                              onClick={() => removeFromCart(item.productId)}
                              className="ml-1 w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                              title="Remove item"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Right: Current Total & Slashed Original Total */}
                      <div className="text-right shrink-0">
                        <div className="text-xs sm:text-sm font-bold tabular-nums">
                          {formatPKR(Math.round(item.subtotal))}
                        </div>
                        {originalItemTotal > item.subtotal && (
                          <div className={`text-[11px] line-through tabular-nums ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                            {formatPKR(Math.round(originalItemTotal))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            /* Step 2: Delivery Details with Regular Customer / Hotel Auto-Fill */
            <div className="space-y-4 py-1 text-xs">
              {/* Saved Regular Customers / Hotels Quick-Pick */}
              {customers.length > 0 && (
                <div className={`w-full max-w-full overflow-x-hidden p-3 rounded-2xl border space-y-2.5 ${
                  darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-emerald-50/70 border-emerald-200'
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-[#16834A] dark:text-[#22C55E]">
                      <BookUser size={15} />
                      <span>Regular Customers / Hotels ({customers.length})</span>
                    </div>
                    {selectedCustomerId ? (
                      <button
                        type="button"
                        onClick={handleClearSelectedCustomer}
                        className="text-[11px] font-bold text-amber-500 hover:underline cursor-pointer"
                      >
                        Switch / New
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleClearSelectedCustomer}
                        className="text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
                      >
                        Clear Fields
                      </button>
                    )}
                  </div>

                  {/* Quick Filter Input */}
                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Type hotel/customer name or phone to auto-fill..."
                      className={`w-full pl-8 pr-8 py-2 min-h-[38px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                        darkMode ? 'bg-[#0F1913] border-[#223327] text-white' : 'bg-white border-emerald-200 text-slate-900'
                      }`}
                    />
                    {customerSearch && (
                      <button
                        type="button"
                        onClick={() => setCustomerSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  {/* Quick-Fill Chips / List */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                    {matchingCustomers.slice(0, 8).map((cust) => {
                      const isSelected = selectedCustomerId === cust.id;
                      return (
                        <button
                          key={cust.id}
                          type="button"
                          onClick={() => handleSelectRegularCustomer(cust)}
                          className={`px-3 py-1.5 min-h-[34px] rounded-xl border text-left transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-[#22C55E] border-[#22C55E] text-slate-950 font-black'
                              : darkMode
                                ? 'bg-[#0F1913] border-[#253B2C] text-slate-200 hover:border-[#22C55E]'
                                : 'bg-white border-emerald-200 text-slate-800 hover:border-[#16834A]'
                          }`}
                        >
                          {isSelected && <Check size={12} />}
                          <span className="font-bold text-[11px] whitespace-nowrap">{cust.name}</span>
                          <span className={`text-[10px] font-mono ${isSelected ? 'text-slate-900' : 'text-slate-400'}`}>
                            {cust.phone}
                          </span>
                        </button>
                      );
                    })}
                    {matchingCustomers.length === 0 && (
                      <span className="text-[11px] text-slate-400 py-1">
                        No saved regular customer matched. Fill details below to save as new.
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* 1. Customer / Hotel Name */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold opacity-80">
                    Customer / Hotel Name
                  </label>
                  {selectedCustomerId && (
                    <span className="text-[10px] font-bold text-[#22C55E]">
                      Auto-filled from Regular Customers
                    </span>
                  )}
                </div>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomerName(val);
                      if (selectedCustomerId) {
                        setSelectedCustomerId(null);
                      }
                      if (val.trim() && val.trim() !== currentUser?.name) {
                        setSaveAsRegularCustomer(true);
                      }
                    }}
                    placeholder="Type name (e.g. Butt Karahi Hotel)"
                    className={`w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-2xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                {/* Instant Inline Auto-Fill Suggestion While Typing Name */}
                {!selectedCustomerId && customerName.trim().length >= 2 && customerName.trim() !== currentUser?.name && (() => {
                  const q = customerName.trim().toLowerCase();
                  const inlineMatches = customers.filter(c => c.name.toLowerCase().includes(q)).slice(0, 3);
                  if (inlineMatches.length === 0) return null;
                  return (
                    <div className={`mt-1.5 rounded-xl border overflow-hidden divide-y ${
                      darkMode ? 'bg-[#0F1913] border-[#253B2C] divide-white/5' : 'bg-white border-emerald-200 divide-slate-100 shadow-xs'
                    }`}>
                      {inlineMatches.map(m => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSelectRegularCustomer(m)}
                          className="w-full px-3 py-2 text-left hover:bg-[#22C55E]/10 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-[#16834A] dark:text-[#22C55E] truncate">{m.name}</div>
                            <div className="text-[10px] text-slate-400 truncate">{m.address}</div>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-slate-400 shrink-0">{m.phone}</span>
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* 2. Phone Number */}
              <div>
                <label className="block font-bold mb-1 text-xs text-[#16834A] dark:text-[#22C55E]">
                  Phone / WhatsApp Number *
                </label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-60 text-[#22C55E]" />
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomerPhone(val);
                      if (selectedCustomerId) setSelectedCustomerId(null);
                      // Exact normalized phone match auto-fills if found
                      const norm = normalizeDigits(val);
                      if (norm.length >= 10) {
                        const found = customers.find(c => normalizeDigits(c.phone) === norm);
                        if (found) {
                          handleSelectRegularCustomer(found);
                          showToast(`Auto-filled details for ${found.name}`);
                        }
                      }
                    }}
                    placeholder="0321-8823388"
                    className={`w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-2xl border text-base sm:text-sm font-mono focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
              </div>

              {/* 3. Delivery Address */}
              <div>
                <label className="block font-semibold mb-1 opacity-80">
                  Delivery Address
                </label>
                <div className="relative">
                  <MapPin size={15} className="absolute left-3.5 top-3.5 opacity-50" />
                  <textarea
                    rows={2}
                    value={customerAddress}
                    onChange={(e) => {
                      setCustomerAddress(e.target.value);
                      if (!selectedCustomerId && e.target.value.trim()) {
                        setSaveAsRegularCustomer(true);
                      }
                    }}
                    placeholder="Hotel / House #, Street, Area, Lahore"
                    className={`w-full pl-10 pr-3 py-2.5 rounded-2xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] resize-none ${
                      darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
              </div>

              {/* Save as Regular Customer Toggle */}
              {!selectedCustomerId && customerName.trim() && (
                <label className={`w-full max-w-full overflow-x-hidden flex items-center gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all ${
                  saveAsRegularCustomer
                    ? 'border-[#22C55E]/50 bg-[#22C55E]/10'
                    : darkMode ? 'border-[#223327] bg-[#142018]' : 'border-slate-200 bg-slate-50'
                }`}>
                  <input
                    type="checkbox"
                    checked={saveAsRegularCustomer}
                    onChange={(e) => setSaveAsRegularCustomer(e.target.checked)}
                    className="w-4 h-4 accent-[#22C55E] cursor-pointer shrink-0"
                  />
                  <div className="text-xs leading-snug min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Save as Regular Customer / Hotel
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Auto-fills name, number &amp; address automatically next time
                    </div>
                  </div>
                </label>
              )}

              {/* 4. Delivery Charges Option */}
              <div className={`w-full max-w-full overflow-x-hidden p-3.5 rounded-2xl border space-y-3 ${
                darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center gap-2 text-xs font-bold text-[#16834A] dark:text-[#22C55E]">
                  <Truck size={16} />
                  <span>Delivery Charges Option:</span>
                </div>

                <div className="space-y-2">
                  {/* Option A: Separate delivery fee (not on bill) */}
                  <label className={`
                    flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all
                    ${deliveryOption === 'separate_fee'
                      ? 'border-[#22C55E] bg-[#22C55E]/10 font-bold'
                      : darkMode ? 'border-transparent bg-[#1B291F]/50 text-slate-300' : 'border-transparent bg-white text-slate-700'}
                  `}>
                    <input
                      type="radio"
                      name="delivery_charge_option"
                      checked={deliveryOption === 'separate_fee'}
                      onChange={() => setDeliveryOption('separate_fee')}
                      className="mt-0.5 accent-[#22C55E] cursor-pointer"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900 dark:text-white">
                        Separate delivery fee (not on bill)
                      </div>
                      <p className="text-[11px] opacity-70 mt-0.5 font-normal">
                        Delivery charges are not added to the vegetable bill.
                      </p>
                    </div>
                  </label>

                  {/* Option B: Add to bill / We charge */}
                  <label className={`
                    flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all
                    ${deliveryOption === 'shop_adds'
                      ? 'border-[#22C55E] bg-[#22C55E]/10 font-bold'
                      : darkMode ? 'border-transparent bg-[#1B291F]/50 text-slate-300' : 'border-transparent bg-white text-slate-700'}
                  `}>
                    <input
                      type="radio"
                      name="delivery_charge_option"
                      checked={deliveryOption === 'shop_adds'}
                      onChange={() => setDeliveryOption('shop_adds')}
                      className="mt-0.5 accent-[#22C55E] cursor-pointer"
                    />
                    <div className="text-xs flex-1">
                      <div className="font-bold text-slate-900 dark:text-white">
                        Add delivery charges to bill
                      </div>
                      <p className="text-[11px] opacity-70 mt-0.5 font-normal">
                        Delivery fee is included in the invoice and grand total.
                      </p>

                      {/* Custom Fee Input */}
                      {deliveryOption === 'shop_adds' && (
                        <div className="mt-2 flex items-center gap-2">
                          <span className="text-[11px] font-semibold opacity-80">Amount (Rs.):</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            value={customDeliveryFee}
                            onChange={(e) => setCustomDeliveryFee(Math.max(0, Number(e.target.value)))}
                            className={`w-28 px-3 py-1.5 min-h-[38px] rounded-lg border font-mono font-bold text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                              darkMode ? 'bg-[#101813] border-[#223327]' : 'bg-white border-slate-300'
                            }`}
                          />
                        </div>
                      )}
                    </div>
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Total Breakdown & Place Order Button */}
        {cart.length > 0 && (
          <div className={`
            p-4 sm:p-5 pb-safe border-t shrink-0 space-y-3
            ${darkMode ? 'border-[#1F2E24] bg-[#131F17]' : 'border-slate-100 bg-white'}
          `}>
            {/* You save line matching Screenshot 2 */}
            {totalSavings > 0 && (
              <div className="flex items-center justify-between text-xs sm:text-sm font-medium">
                <span className={darkMode ? 'text-slate-300' : 'text-slate-600'}>
                  You save
                </span>
                <span className="text-[#22C55E] font-bold tabular-nums">
                  {formatPKR(totalSavings)}
                </span>
              </div>
            )}

            {/* Estimated Total line matching Screenshot 2 */}
            <div className="flex items-center justify-between text-base sm:text-lg font-bold">
              <span>Estimated total</span>
              <span className="tabular-nums font-black">
                {formatPKR(step === 'details' ? grandTotal : vegetableTotal)}
              </span>
            </div>

            {/* Delivery Note in details step */}
            {step === 'details' && (
              <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2">
                <span className="shrink-0">Delivery Fee:</span>
                <span className={`font-bold text-right ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                  {deliveryOption === 'shop_adds' ? `Rs. ${customDeliveryFee}` : 'Separate (Rs. 0 on bill)'}
                </span>
              </div>
            )}

            {/* Fine print legal text matching Screenshot 2 */}
            <p className={`text-[10px] sm:text-[11px] leading-relaxed text-center sm:text-left ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              By continuing, you agree to share your cart, profile name and phone number with Dogar Sabzi so it can confirm your order and total price.
            </p>

            {/* Login Requirement Notice for Unauthenticated Visitors */}
            {!currentUser && (
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-500 text-xs flex items-center gap-2.5">
                <Lock size={16} className="shrink-0" />
                <span className="font-semibold leading-snug">
                  Login Required: You must sign in first to place an order or generate a bill.
                </span>
              </div>
            )}

            {/* Big Green Prominent "Place order" or "Log In to Order & View Bill" Button */}
            <button
              onClick={handlePlaceOrder}
              disabled={isSubmitting}
              className={`w-full py-3.5 px-6 rounded-full font-black text-sm sm:text-base transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] ${
                !currentUser
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
                  : 'bg-[#22C55E] hover:bg-[#1fa950] text-[#0A180E] shadow-[#22C55E]/20'
              }`}
            >
              {!currentUser ? (
                <>
                  <LogIn size={18} />
                  <span>Log In Required to Generate Bill</span>
                </>
              ) : isSubmitting ? (
                <span>Generating invoice...</span>
              ) : step === 'cart' ? (
                <>
                  <span>Place order</span>
                  <ArrowRight size={18} />
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  <span>Confirm Order & View Bill</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
