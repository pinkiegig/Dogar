import React, { useState, useMemo } from 'react';
import { 
  PackagePlus, 
  Plus, 
  Search, 
  Store, 
  CheckCircle2, 
  Calendar, 
  Trash2, 
  DollarSign, 
  Info,
  Printer,
  MessageCircle,
  Copy,
  ShoppingCart,
  AlertTriangle,
  Send,
  FileText,
  RotateCcw,
  Sparkles,
  ArrowRight,
  User,
  Users,
  Scale,
  Globe,
  Clock,
  Truck,
  Check,
  Edit2,
  Share2
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PurchaseItem, PaymentMethod, Product } from '../../types';
import { resolveProductImage, resolveProductFallbackImage, handleImageFallback } from '../../utils/imageUtils';

interface MandiRowData {
  product: Product;
  customerQuantities: {
    orderId: string;
    customerName: string;
    qtyFormatted: string;
    qtyNumeric: number;
    unit: string;
  }[];
  totalQuantityNumeric: number;
  totalQuantityFormatted: string;
  qualityNote?: string;
  isUrgent: boolean;
}

export const PurchaseManagement: React.FC = () => {
  const { 
    purchases, 
    suppliers, 
    products, 
    orders, 
    currentUser,
    settings, 
    addPurchase, 
    calculateUnitMultiplier, 
    showToast 
  } = useStore();

  const [activeTab, setActiveTab] = useState<'mandi-sheet' | 'invoices'>('mandi-sheet');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mandiShareModalOpen, setMandiShareModalOpen] = useState(false);
  const [mandiShareText, setMandiShareText] = useState('');

  // Mandi Sheet Top Meta state
  const [orderDate, setOrderDate] = useState<string>(() => {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  });
  const [orderTaker, setOrderTaker] = useState<string>(currentUser?.name || 'Ali Raza');
  const [isEditingMeta, setIsEditingMeta] = useState(false);

  // Quality notes state per product (defaults matching Mandi standards)
  const [qualityNotes, setQualityNotes] = useState<Record<string, string>>({
    'prod-1': 'Medium size, laal surkh', // Tomato
    'prod-2': 'Achi quality, saaf mitti', // Potato
    'prod-3': 'Fresh stock, dry bori', // Onion
    'prod-4': 'Taza Desi, choti patti', // Spinach
    'prod-5': 'Kari mirch, darmiyani', // Capsicum
    'prod-6': 'China mota adrak', // Ginger
    'prod-7': 'Desi safaid, moti pothi', // Garlic
    'prod-8': 'Bari quality, theek teekhi', // Green Chilli
    'prod-9': 'Naram bhindi, hari bhari' // Ladyfinger
  });

  // New Purchase modal form state
  const [supplierId, setSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [purchaseDate, setPurchaseDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [paymentStatus, setPaymentStatus] = useState<'Paid' | 'Unpaid' | 'Partial'>('Paid');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PurchaseItem[]>([
    {
      productId: products[0]?.id || '',
      productName: products[0]?.name || '',
      quantity: 50,
      unitRate: products[0]?.purchasePrice || 60,
      total: (products[0]?.purchasePrice || 60) * 50
    }
  ]);

  // Orders that constitute today's procurement demand
  const activeMorningOrders = useMemo(() => {
    const pending = orders.filter(
      o => o.orderStatus === 'New Order' || o.orderStatus === 'Confirmed' || o.orderStatus === 'Preparing'
    );
    // If pending orders are empty (e.g. testing / fresh state), include recent orders so sheet is never blank
    if (pending.length === 0) {
      return orders.slice(0, 8);
    }
    return pending;
  }, [orders]);

  // Build high-fidelity Mandi Sheet Data
  const mandiSheetData: MandiRowData[] = useMemo(() => {
    const activeProducts = products.filter(p => p.isActive !== false);

    return activeProducts.map(prod => {
      const custQtyList: MandiRowData['customerQuantities'] = [];
      let totalNumeric = 0;

      activeMorningOrders.forEach(ord => {
        const lineItem = ord.items.find(i => i.productId === prod.id);
        if (lineItem) {
          const mult = calculateUnitMultiplier(lineItem.selectedUnit, lineItem.customWeight);
          const effectiveQty = Math.round((mult * lineItem.quantity) * 10) / 10;
          totalNumeric += effectiveQty;

          const unitLabel = prod.baseUnit === 'Piece' ? 'pcs' : (prod.baseUnit === 'Dozen' ? 'dz' : 'kg');
          custQtyList.push({
            orderId: ord.id,
            customerName: ord.customerName,
            qtyFormatted: `${effectiveQty} ${unitLabel}`,
            qtyNumeric: effectiveQty,
            unit: unitLabel
          });
        }
      });

      // If no customer orders yet for this product, use default safety restock buffer
      if (custQtyList.length === 0 && prod.currentStock < (prod.minStockAlert || 15)) {
        const restockQty = prod.baseUnit === 'Piece' ? 25 : 10;
        totalNumeric = restockQty;
        custQtyList.push({
          orderId: 'BUFFER-RESTOCK',
          customerName: 'Warehouse Buffer',
          qtyFormatted: `${restockQty} ${prod.baseUnit === 'Piece' ? 'pcs' : 'kg'}`,
          qtyNumeric: restockQty,
          unit: prod.baseUnit === 'Piece' ? 'pcs' : 'kg'
        });
      }

      const unitText = prod.baseUnit === 'Piece' ? 'pcs' : (prod.baseUnit === 'Dozen' ? 'Dozen' : 'kg');
      const isUrgent = prod.currentStock < totalNumeric;

      return {
        product: prod,
        customerQuantities: custQtyList,
        totalQuantityNumeric: Math.round(totalNumeric * 10) / 10,
        totalQuantityFormatted: `${Math.round(totalNumeric * 10) / 10} ${unitText}`,
        qualityNote: qualityNotes[prod.id] || prod.description || 'Fresh Mandi stock',
        isUrgent
      };
    }).filter(row => row.customerQuantities.length > 0 || row.totalQuantityNumeric > 0);
  }, [products, activeMorningOrders, calculateUnitMultiplier, qualityNotes]);

  // Overall statistics matching the 3 top cards in the user image
  const totalVegetablesCount = mandiSheetData.length;
  const totalCustomerEntriesCount = useMemo(() => {
    return mandiSheetData.reduce((sum, row) => sum + row.customerQuantities.length, 0);
  }, [mandiSheetData]);

  const { totalKgWeight, totalPcsCount } = useMemo(() => {
    let kg = 0;
    let pcs = 0;
    mandiSheetData.forEach(row => {
      if (row.product.baseUnit === 'Piece') {
        pcs += row.totalQuantityNumeric;
      } else {
        kg += row.totalQuantityNumeric;
      }
    });
    return {
      totalKgWeight: Math.round(kg * 10) / 10,
      totalPcsCount: Math.round(pcs)
    };
  }, [mandiSheetData]);

  // Print sheet handler
  const handlePrintSheet = () => {
    window.print();
  };

  // WhatsApp Summary Handler
  const handleOpenMandiShare = () => {
    let msg = `🛒 *MANDI ORDER LIST - Dogar Sabzi*\n`;
    msg += `📍 ملتان چونگی سبزی منڈی و گودام، لاہور\n`;
    msg += `🗓️ ORDER DATE: ${orderDate} | ORDER TAKER: ${orderTaker}\n\n`;
    msg += `📊 *خلاصہ (Summary):*\n`;
    msg += `• Total Vegetables: ${totalVegetablesCount}\n`;
    msg += `• Customer Entries: ${totalCustomerEntriesCount}\n`;
    msg += `• Total Weight: ${totalKgWeight} kg ${totalPcsCount > 0 ? `(+ ${totalPcsCount} pcs)` : ''}\n\n`;
    msg += `*سبزیوں کی تفصیلی منڈی پرچی:*\n`;

    mandiSheetData.forEach((row, idx) => {
      const pills = row.customerQuantities.map(q => q.qtyFormatted).join(' + ');
      msg += `${idx + 1}. *${row.product.name}* (${row.product.urduName || ''})\n`;
      msg += `   ضروری مقدار: *${row.totalQuantityFormatted}* [${pills}]\n`;
      if (row.qualityNote) {
        msg += `   نوٹ: _${row.qualityNote}_\n`;
      }
    });

    msg += `\n-----------------------------\n`;
    msg += `📌 *منڈی خریداری کی اہم تجاویز:*\n`;
    msg += `1. بوری یا ٹوکری کھول کر نیچے تک چیک کریں۔ گیلی سبزی سے پرہیز کریں۔\n`;
    msg += `2. باردانہ کٹوتی (خالی بوری/کریٹ کا وزن 2-3 کلو) لازمی مائنس کروائیں۔\n`;
    msg += `3. بھاری سبزیاں (آلو، پیاز) گاڑی کے نیچے اور نازک (ٹماٹر، دھنیا) اوپر رکھیں۔\n\n`;
    msg += `*Multan Chungi Sabzi Mandi - Dogar Sabzi*`;

    setMandiShareText(msg);
    setMandiShareModalOpen(true);
  };

  const handleSendMandiWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(mandiShareText)}`;
    window.open(url, '_blank');
    showToast('منڈی آرڈر لسٹ واٹس ایپ پر شیئر کرنے کے لیے ونڈو اوپن ہو گئی ہے');
  };

  const handleCopyMandiText = () => {
    navigator.clipboard.writeText(mandiShareText);
    showToast('منڈی آرڈر لسٹ ٹیکسٹ کاپی ہو گیا!');
  };

  // Convert to New Purchase Form
  const handleConvertMandiListToPurchase = () => {
    if (mandiSheetData.length === 0) {
      showToast('کوئی سبزی منڈی لسٹ میں موجود نہیں ہے', 'error');
      return;
    }

    const prefilledItems: PurchaseItem[] = mandiSheetData.map(r => ({
      productId: r.product.id,
      productName: r.product.name,
      quantity: r.totalQuantityNumeric,
      unitRate: r.product.purchasePrice,
      total: Math.round(r.totalQuantityNumeric * r.product.purchasePrice)
    }));

    setItems(prefilledItems);
    setNotes(`Badami Bagh Mandi Procurement (${orderDate}) - Sourced by ${orderTaker}`);
    setIsModalOpen(true);
    showToast(`${prefilledItems.length} سبزیوں کا خریداری بل تیار کر دیا گیا ہے!`);
  };

  // Item line handlers for Purchase modal
  const handleAddItemLine = () => {
    const prod = products[0];
    if (!prod) return;
    setItems(prev => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        quantity: 20,
        unitRate: prod.purchasePrice,
        total: prod.purchasePrice * 20
      }
    ]);
  };

  const handleItemProductChange = (index: number, newProdId: string) => {
    const prod = products.find(p => p.id === newProdId);
    if (!prod) return;
    setItems(prev => prev.map((item, i) => {
      if (i === index) {
        return {
          ...item,
          productId: prod.id,
          productName: prod.name,
          unitRate: prod.purchasePrice,
          total: prod.purchasePrice * item.quantity
        };
      }
      return item;
    }));
  };

  const handleItemQtyChange = (index: number, qty: number) => {
    setItems(prev => prev.map((item, i) => {
      if (i === index) {
        const cleanQty = Math.max(1, qty);
        return {
          ...item,
          quantity: cleanQty,
          total: cleanQty * item.unitRate
        };
      }
      return item;
    }));
  };

  const handleItemRateChange = (index: number, rate: number) => {
    setItems(prev => prev.map((item, i) => {
      if (i === index) {
        const cleanRate = Math.max(0, rate);
        return {
          ...item,
          unitRate: cleanRate,
          total: cleanRate * item.quantity
        };
      }
      return item;
    }));
  };

  const handleRemoveLine = (index: number) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  const totalPurchaseCost = items.reduce((sum, item) => sum + item.total, 0);

  const handleSubmitPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedSupplier = suppliers.find(s => s.id === supplierId);
    if (!selectedSupplier || items.length === 0) return;

    const effectivePaid = paymentStatus === 'Paid' 
      ? totalPurchaseCost 
      : (paymentStatus === 'Unpaid' ? 0 : Math.min(paidAmount || 0, totalPurchaseCost));

    addPurchase({
      supplierId: selectedSupplier.id,
      supplierName: selectedSupplier.name,
      purchaseDate: new Date(purchaseDate).toISOString(),
      items,
      totalAmount: totalPurchaseCost,
      paidAmount: effectivePaid,
      paymentStatus,
      paymentMethod,
      notes
    });

    setIsModalOpen(false);
    setNotes('');
  };

  const filteredPurchases = purchases.filter(p => 
    p.id.toLowerCase().includes(search.toLowerCase()) || 
    p.supplierName.toLowerCase().includes(search.toLowerCase()) ||
    (p.notes && p.notes.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Print Specific CSS */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #official-mandi-sheet, #official-mandi-sheet * {
            visibility: visible;
          }
          #official-mandi-sheet {
            position: absolute;
            left: 0;
            top: 0;
            width: 100% !important;
            margin: 0 !important;
            padding: 16px !important;
            background: white !important;
            box-shadow: none !important;
            border: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Control Bar & Tabs (Hidden in Print) */}
      <div className="no-print bg-white rounded-2xl p-5 border border-[#E2E8E5] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <PackagePlus size={15} />
            <span>Official Wholesale Mandi Procurement System</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Mandi Order List & Sourcing
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Produce requirements aggregated directly from customer orders, ready for 4:00 AM Badami Bagh Mandi auction.
          </p>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center gap-2 bg-[#F4F7F5] p-1.5 rounded-xl border border-[#E2E8E5] shrink-0">
          <button
            onClick={() => setActiveTab('mandi-sheet')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'mandi-sheet'
                ? 'bg-white text-[#16834A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText size={14} />
            <span>Mandi Order Sheet (پرچی)</span>
          </button>

          <button
            onClick={() => setActiveTab('invoices')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'invoices'
                ? 'bg-white text-[#16834A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PackagePlus size={14} />
            <span>Purchase Invoices ({purchases.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: THE OFFICIAL MANDI ORDER LIST (Matching User Attachment with Ultra Precision) */}
      {activeTab === 'mandi-sheet' && (
        <div className="space-y-4">
          {/* Action Bar for the Sheet */}
          <div className="no-print bg-white rounded-2xl border border-[#E2E8E5] p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handlePrintSheet}
                className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Printer size={15} />
                <span>پرنٹ منڈی لسٹ (Print Sheet)</span>
              </button>

              <button
                type="button"
                onClick={handleOpenMandiShare}
                className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <MessageCircle size={15} />
                <span>واٹس ایپ پرچی (WhatsApp Slip)</span>
              </button>

              <button
                type="button"
                onClick={handleConvertMandiListToPurchase}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <ShoppingCart size={15} />
                <span>خریداری بل بنائیں (Convert to Bill)</span>
              </button>
            </div>

            {/* Quick Edit Sheet Meta button */}
            <button
              type="button"
              onClick={() => setIsEditingMeta(!isEditingMeta)}
              className="px-3 py-2 rounded-xl border border-[#E2E8E5] hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Edit2 size={13} />
              <span>{isEditingMeta ? 'Done Editing' : 'Edit Date / Lead'}</span>
            </button>
          </div>

          {/* Quick Edit Meta Fields (collapsible) */}
          {isEditingMeta && (
            <div className="no-print bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center gap-4 text-xs animate-in fade-in">
              <div>
                <label className="block text-slate-700 font-bold mb-1">Mandi Order Date:</label>
                <input
                  type="text"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="bg-white border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-1.5 text-slate-800 font-bold outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Order Taker / Lead:</label>
                <input
                  type="text"
                  value={orderTaker}
                  onChange={(e) => setOrderTaker(e.target.value)}
                  placeholder="e.g. Ali Raza"
                  className="bg-white border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-1.5 text-slate-800 font-bold outline-none"
                />
              </div>

              <div className="text-[11px] text-slate-500 self-end pb-1.5">
                Changes reflect live on the printed sheet and WhatsApp slip.
              </div>
            </div>
          )}

          {/* THE MASTERPIECE SHEET (Identical to User Image) */}
          <div 
            id="official-mandi-sheet" 
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-md max-w-5xl mx-auto"
          >
            {/* 1. HEADER SECTION */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              {/* Left Brand */}
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-2xl sm:text-3xl font-black text-[#16834A] tracking-tight">
                    Fresh<span className="text-[#E7473D]">Qoot</span>
                  </span>
                </div>
                <span className="text-xs sm:text-sm text-slate-500 italic font-medium -mt-1">
                  Tazgi bhi, Aasani bhi!
                </span>
              </div>

              {/* Center Title Badge */}
              <div className="flex items-center gap-2.5 bg-[#16834A] text-white px-5 py-2.5 rounded-2xl shadow-xs">
                <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
                  <FileText size={18} className="text-white" />
                </div>
                <div className="text-left">
                  <h1 className="text-sm sm:text-base font-black tracking-wider uppercase leading-none">
                    MANDI ORDER
                  </h1>
                  <span className="text-xs sm:text-sm font-black tracking-widest uppercase opacity-95">
                    LIST
                  </span>
                </div>
              </div>

              {/* Right Meta Cards */}
              <div className="flex items-center gap-2.5 self-stretch sm:self-auto justify-between sm:justify-end">
                {/* Date Card */}
                <div className="bg-[#F0FDF4] border border-[#DCFCE7] rounded-2xl px-3.5 py-2 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100/70 text-[#16834A] flex items-center justify-center">
                    <Calendar size={14} />
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 block uppercase tracking-wider">
                      ORDER DATE
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-slate-800 tabular-nums">
                      {orderDate}
                    </span>
                  </div>
                </div>

                {/* Order Taker Card */}
                <div className="bg-[#F0FDF4] border border-[#DCFCE7] rounded-2xl px-3.5 py-2 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100/70 text-[#16834A] flex items-center justify-center">
                    <User size={14} />
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 block uppercase tracking-wider">
                      ORDER TAKER
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-slate-800">
                      {orderTaker}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. STATISTIC SUMMARY CARDS (Exact 3 Cards from Screenshot) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Total Vegetables */}
              <div className="bg-[#FAFCFB] rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100/60 text-[#16834A] flex items-center justify-center shrink-0">
                  <Globe size={22} />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Total Vegetables
                  </span>
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
                    {totalVegetablesCount}
                  </span>
                </div>
              </div>

              {/* Customer Entries */}
              <div className="bg-[#FAFCFB] rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-sky-100/60 text-sky-600 flex items-center justify-center shrink-0">
                  <Users size={22} />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Customer Entries
                  </span>
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
                    {totalCustomerEntriesCount}
                  </span>
                </div>
              </div>

              {/* Total Weight / Pieces */}
              <div className="bg-[#FAFCFB] rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100/60 text-[#16834A] flex items-center justify-center shrink-0">
                  <Scale size={22} />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Total Weight / Pieces
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
                      {totalKgWeight} kg
                    </span>
                    {totalPcsCount > 0 && (
                      <span className="text-xs font-bold text-[#16834A]">
                        + {totalPcsCount} pcs
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. THE MANDI ORDER TABLE (Exact structure from attachment) */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#FAFCFB] text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-200">
                      <th className="py-3 px-4 font-bold text-center w-12">SR.</th>
                      <th className="py-3 px-4 font-bold w-44">VEGETABLE</th>
                      <th className="py-3 px-3 font-bold text-center w-16">PHOTO</th>
                      <th className="py-3 px-4 font-bold">CUSTOMER QUANTITIES</th>
                      <th className="py-3 px-6 font-bold text-right w-36">TOTAL QUANTITY</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mandiSheetData.map((row, idx) => (
                      <tr key={row.product.id} className="hover:bg-slate-50/70 transition-colors">
                        {/* Serial Number */}
                        <td className="py-4 px-4 text-center font-bold text-slate-400 text-xs">
                          {idx + 1}
                        </td>

                        {/* Vegetable Name, Badge & Quality note */}
                        <td className="py-4 px-4">
                          <div className="font-extrabold text-slate-900 text-sm">
                            {row.product.name.split(' (')[0]}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#DCFCE7] text-[#16834A]">
                              Vegetable
                            </span>
                            {row.product.urduName && (
                              <span className="text-[11px] text-slate-400 font-medium">
                                {row.product.urduName}
                              </span>
                            )}
                          </div>
                          {row.qualityNote && (
                            <span className="text-[10px] text-amber-700 italic font-medium block mt-1">
                              {row.qualityNote}
                            </span>
                          )}
                        </td>

                        {/* Photo Thumbnail */}
                        <td className="py-4 px-3 text-center">
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 mx-auto shadow-2xs flex items-center justify-center">
                            <img
                              src={resolveProductImage(row.product)}
                              alt={row.product.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                              onError={(e) => handleImageFallback(e, resolveProductFallbackImage(row.product))}
                            />
                          </div>
                        </td>

                        {/* Customer Quantities Pills (Exact replica of user's attachment!) */}
                        <td className="py-4 px-4">
                          <div className="flex flex-wrap items-center gap-1.5 max-w-xl">
                            {row.customerQuantities.map((cq, qIdx) => (
                              <span
                                key={qIdx}
                                className="px-2.5 py-1 rounded-lg bg-[#F1F5F3] hover:bg-[#E5ECE8] text-slate-800 font-bold text-[11px] tabular-nums transition-colors shadow-2xs"
                                title={`Order: ${cq.orderId} (${cq.customerName})`}
                              >
                                {cq.qtyFormatted}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Total Quantity */}
                        <td className="py-4 px-6 text-right">
                          <span className="text-base sm:text-lg font-black text-slate-900 tabular-nums">
                            {row.totalQuantityFormatted}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4. PURCHASE NOTES & QUALITY REQUIREMENTS */}
            <div className="bg-[#FAFCFB] rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-emerald-100 text-[#16834A] flex items-center justify-center">
                  <FileText size={14} />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 leading-tight">
                    Purchase Notes & Quality Requirements
                  </h3>
                  <span className="text-[10px] text-slate-400 font-medium">
                    Specific vendor notes, size preferences, and quality reminders
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
                <div className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#16834A] shrink-0" />
                  <span>Potato: Achi quality</span>
                </div>
                <div className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#16834A] shrink-0" />
                  <span>Onion: Fresh stock</span>
                </div>
                <div className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#16834A] shrink-0" />
                  <span>Tomato: Medium size</span>
                </div>
                <div className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#16834A] shrink-0" />
                  <span>Green Chilli: Bari quality</span>
                </div>
              </div>
            </div>

            {/* 5. MANDI PURCHASING & QUALITY GUIDELINES (منڈی خریداری کی اہم تجاویز) */}
            <div className="bg-[#F0FDF4] rounded-2xl border border-[#BBF7D0] p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-[#16834A] text-white flex items-center justify-center">
                  <Sparkles size={15} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xs sm:text-sm font-black text-slate-900">
                    Mandi Purchasing & Quality Guidelines
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DCFCE7] text-[#16834A] border border-[#86EFAC]">
                    منڈی خریداری کی اہم تجاویز
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 font-medium -mt-2">
                Essential procurement rules for quality assurance, zero wastage, and accurate weighing
              </p>

              {/* 4 Guideline Cards (2x2 Grid) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {/* 1. Quality & Moisture Check */}
                <div className="bg-white rounded-xl p-3.5 border border-emerald-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <CheckCircle2 size={14} className="text-[#16834A]" />
                    <span>QUALITY & MOISTURE CHECK</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Bori ya tokri khol kar neechay tak check karein. Geeli ya daaghdaar sabziyon se parhaiz karein taake wazan aur shelf-life kharab na ho.
                  </p>
                </div>

                {/* 2. Tare Weight */}
                <div className="bg-white rounded-xl p-3.5 border border-emerald-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Scale size={14} className="text-[#16834A]" />
                    <span>TARE WEIGHT (BARDANA KATUOTI)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Khali bori (gunny bag) ya crate ka wazan (2–3 kg) zaroor minus karwayen. Digital kanta par zero setting khud verify karein.
                  </p>
                </div>

                {/* 3. Early Morning Arrival */}
                <div className="bg-white rounded-xl p-3.5 border border-emerald-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Clock size={14} className="text-[#16834A]" />
                    <span>EARLY MORNING ARRIVAL</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Fajr ke foran baad gaariyon ki taza aamad hoti hai. Pehle lot main A-grade maal behtareen wholesale boli par milta hai.
                  </p>
                </div>

                {/* 4. Safe Stacking & Transport */}
                <div className="bg-white rounded-xl p-3.5 border border-emerald-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Truck size={14} className="text-[#16834A]" />
                    <span>SAFE STACKING & TRANSPORT</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Bhari sabziyan (Aloo, Pyaz, Gajar) gaari ke neechay rakhein. Nazuk items (Tamatar, Hari Mirch, Dhaniya) hamesha ooper rakhein.
                  </p>
                </div>
              </div>
            </div>

            {/* 6. FOOTER SECTION */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-[#16834A]">Dogar Sabzi</span>
                  <span className="text-slate-300">|</span>
                  <span className="font-semibold text-slate-700">Dogar Sabzi - Mandi Order List</span>
                  <span className="text-slate-400 hidden md:inline">Smart Planning | Better Purchase | Fresh for Everyone</span>
                </div>

                <div className="flex items-center gap-3 tabular-nums">
                  <span className="flex items-center gap-1 text-slate-600 font-medium">
                    <Calendar size={12} className="text-slate-400" />
                    {orderDate}
                  </span>
                  <span className="font-bold text-slate-700">Page 1 of 1</span>
                </div>
              </div>

              {/* Decorative Colorful Veggie Bar (Matching Screenshot bottom ornament) */}
              <div className="flex items-center justify-between overflow-hidden opacity-90 pt-1 px-1">
                <span className="w-5 h-5 rounded-full bg-red-500 inline-block shadow-2xs" />
                <span className="w-6 h-6 rounded-full bg-emerald-500 inline-block shadow-2xs" />
                <span className="w-4 h-4 rounded-full bg-green-600 inline-block" />
                <span className="w-8 h-2 rounded-full bg-orange-500 inline-block rotate-12" />
                <span className="w-4 h-4 rounded-full bg-amber-400 inline-block" />
                <span className="w-5 h-5 rounded-full bg-red-600 inline-block" />
                <span className="w-8 h-2.5 rounded-full bg-emerald-600 inline-block -rotate-6" />
                <span className="w-5 h-4 rounded-full bg-amber-700 inline-block" />
                <span className="w-5 h-5 rounded-full bg-emerald-400 inline-block" />
                <span className="w-5 h-5 rounded-full bg-red-500 inline-block" />
                <span className="w-5 h-5 rounded-full bg-lime-400 inline-block" />
                <span className="w-8 h-2 rounded-full bg-orange-400 inline-block rotate-12" />
                <span className="w-4 h-4 rounded-full bg-amber-300 inline-block" />
                <span className="w-4 h-4 rounded-full bg-slate-200 inline-block" />
                <span className="w-5 h-5 rounded-full bg-emerald-600 inline-block" />
                <span className="w-4 h-4 rounded-full bg-red-600 inline-block" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HISTORICAL PURCHASES INVOICES & CONSIGNMENTS */}
      {activeTab === 'invoices' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
            <div>
              <h3 className="text-base font-bold text-slate-900">Wholesale Purchase Records</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Archived bills from Badami Bagh Sabzi Mandi commission agents and suppliers.
              </p>
            </div>

            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Plus size={16} />
              <span>New Wholesale Purchase</span>
            </button>
          </div>

          {/* Search Bar */}
          <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 flex items-center justify-between gap-3 shadow-2xs">
            <div className="relative w-full max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by Purchase ID or supplier..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-transparent focus:border-[#16834A] rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 outline-none"
              />
            </div>
            <div className="text-xs text-slate-500 font-semibold">
              Total Recorded: {purchases.length}
            </div>
          </div>

          {/* Purchases Table */}
          <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F4F7F5]/60 text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#E2E8E5]">
                    <th className="py-3 px-4 font-bold">Purchase ID & Date</th>
                    <th className="py-3 px-4 font-bold">Supplier / Commission Agent</th>
                    <th className="py-3 px-4 font-bold">Items & Quantities</th>
                    <th className="py-3 px-4 font-bold">Total Bill (PKR)</th>
                    <th className="py-3 px-4 font-bold">Payment</th>
                    <th className="py-3 px-4 font-bold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPurchases.map(p => (
                    <tr key={p.id} className="hover:bg-[#F4F7F5]/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#16834A]">{p.id}</div>
                        <div className="text-[11px] text-slate-400">
                          {new Date(p.purchaseDate).toLocaleDateString('en-PK')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-800">{p.supplierName}</td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          {p.items.map((it, idx) => (
                            <div key={idx} className="text-[11px] text-slate-600">
                              <span className="font-semibold text-slate-800">{it.quantity}x</span> {it.productName} @ Rs. {it.unitRate}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-extrabold text-sm text-[#202923] tabular-nums">
                        Rs. {p.totalAmount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {p.paymentStatus} ({p.paymentMethod})
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                        {p.notes || 'Badami Bagh Auction'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Mandi Slip Modal */}
      {mandiShareModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#16834A] flex items-center justify-center">
                  <MessageCircle size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#202923]">
                    بادامی باغ منڈی خریداری پرچی (Mandi WhatsApp Slip)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    یہ لسٹ منڈی آڑھتی، منشی، یا گاڑی کے ڈرائیور کو فوری شیئر کریں
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setMandiShareModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-emerald-800 block">کل مطلوبہ منڈی مال:</span>
                <span className="text-base font-extrabold text-[#16834A] tabular-nums">
                  {totalVegetablesCount} سبزیاں ({totalKgWeight} KG)
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-bold text-emerald-800 block">کسٹمر اینٹریز:</span>
                <span className="text-base font-extrabold text-slate-900 tabular-nums">
                  {totalCustomerEntriesCount} آرڈرز
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">
                  واٹس ایپ میسج متن (Message Text Preview):
                </label>
                <button
                  type="button"
                  onClick={handleCopyMandiText}
                  className="text-[11px] text-[#16834A] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Copy size={12} />
                  <span>متن کاپی کریں</span>
                </button>
              </div>
              <textarea
                rows={11}
                value={mandiShareText}
                onChange={(e) => setMandiShareText(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl p-3 text-xs text-slate-800 outline-none leading-relaxed font-sans resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMandiShareModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                بند کریں
              </button>

              <button
                type="button"
                onClick={handleCopyMandiText}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Copy size={14} />
                <span>کاپی کریں</span>
              </button>

              <button
                type="button"
                onClick={handleSendMandiWhatsApp}
                className="px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Send size={14} />
                <span>واٹس ایپ پر بھیجیں (Send WhatsApp)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Purchase Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5] my-6">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <PackagePlus size={16} className="text-[#16834A]" />
                <span>Record Wholesale Mandi Purchase</span>
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitPurchase} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Supplier / Mandi Agent *</label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
                  >
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name} - {s.mandiLocation}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Purchase Date *</label>
                  <input
                    type="date"
                    required
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                  />
                </div>
              </div>

              {/* Multi-Item Line Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-[#202923]">Purchased Items ({items.length})</label>
                  <button
                    type="button"
                    onClick={handleAddItemLine}
                    className="text-[#16834A] font-bold text-xs hover:underline flex items-center gap-1"
                  >
                    <Plus size={13} />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {items.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-2 rounded-xl bg-[#F4F7F5] border border-[#E2E8E5]">
                      <select
                        value={item.productId}
                        onChange={(e) => handleItemProductChange(idx, e.target.value)}
                        className="flex-1 bg-white border border-[#E2E8E5] rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none"
                      >
                        {products.map(p => (
                          <option key={p.id} value={p.id}>{p.name} ({p.baseUnit})</option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1 w-20">
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => handleItemQtyChange(idx, Number(e.target.value))}
                          className="w-full bg-white border border-[#E2E8E5] rounded-lg px-2 py-1.5 text-xs font-bold text-center outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-1 w-24">
                        <span className="text-[10px] text-slate-400">Rs.</span>
                        <input
                          type="number"
                          min="0"
                          value={item.unitRate}
                          onChange={(e) => handleItemRateChange(idx, Number(e.target.value))}
                          className="w-full bg-white border border-[#E2E8E5] rounded-lg px-2 py-1.5 text-xs font-bold text-center outline-none"
                        />
                      </div>

                      <div className="w-20 text-right font-extrabold text-[#16834A] tabular-nums">
                        Rs. {item.total}
                      </div>

                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(idx)}
                          className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Total & Payment Method */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-2 text-slate-800 outline-none"
                  >
                    <option value="Cash">Cash (Mandi Arat)</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="EasyPaisa">EasyPaisa</option>
                  </select>
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-slate-500 block">Total Purchase Cost:</span>
                  <span className="text-lg font-black text-[#16834A] tabular-nums">
                    Rs. {totalPurchaseCost.toLocaleString()}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Notes / Consignment Reference</label>
                <input
                  type="text"
                  placeholder="e.g. Shed 14 Badami Bagh morning auction consignment #38"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold cursor-pointer"
                >
                  Confirm & Update Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
