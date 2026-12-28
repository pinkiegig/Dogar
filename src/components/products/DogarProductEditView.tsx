import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  Save, 
  Check, 
  X, 
  Upload, 
  AlertTriangle, 
  Eye, 
  EyeOff, 
  Sparkles, 
  RefreshCw,
  Store,
  Tag,
  FolderPlus,
  TrendingUp,
  Flame,
  Share2,
  Percent,
  RotateCcw
} from 'lucide-react';
import { DailyRateListModal } from './DailyRateListModal';
import { useStore } from '../../context/StoreContext';
import { Product, ProductCategory, BaseUnitType } from '../../types';
import { 
  getProductImageUrl,
  getStoredGalleryImage,
  isBase64DataImage,
  resolveProductImage,
  resolveProductFallbackImage,
  handleImageFallback, 
  uploadImageToServerOrCompress, 
  PRESET_IMAGE_OPTIONS 
} from '../../utils/imageUtils';
import { 
  sortProductsBySales, 
  getProductSalesCount, 
  formatSalesLabel 
} from '../../utils/productUtils';
import { clampGram, isKgBaseUnit } from '../../utils/weightBilling';

export const DogarProductEditView: React.FC = () => {
  const { 
    products, 
    orders,
    addProduct, 
    updateProduct, 
    deleteProduct, 
    optimizeFirestoreStorage,
    quickUpdateDailyPrices, 
    showToast, 
    darkMode, 
    setActiveTab,
    categories,
    addCategory,
    removeCategory,
    currentUser
  } = useStore();

  const isOwner = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';
  const canSeeBuyingCosts = isOwner || (currentUser?.role === 'Staff' && (currentUser?.allowedModules?.includes('buying_costs') ?? false));

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Vegetables');
  const [rateAlertFilter, setRateAlertFilter] = useState<'all' | 'loss' | 'low_margin' | 'changed'>('all');
  
  // Category management modal & input
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  
  // Local state for fast inline price editing (Both Buying and Selling on front card)
  const [draftRates, setDraftRates] = useState<{
    [id: string]: {
      purchasePrice: number;
      sellingPrice: number;
      isActive: boolean;
      baseUnit: BaseUnitType;
      gram: number;
    };
  }>({});

  // Track if a specific item has unsaved changes
  const [savedItems, setSavedItems] = useState<{ [id: string]: boolean }>({});
  const [isOptimizingStorage, setIsOptimizingStorage] = useState(false);

  const draftRatesRef = useRef(draftRates);
  draftRatesRef.current = draftRates;
  const productsRefLocal = useRef(products);
  productsRefLocal.current = products;
  const autoCommitTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    return () => {
      Object.values(autoCommitTimersRef.current).forEach((t) => window.clearTimeout(t));
      autoCommitTimersRef.current = {};
    };
  }, []);

  // Keep draftRates synchronized with authoritative products from database
  useEffect(() => {
    setDraftRates(prev => {
      const drafts: typeof draftRates = { ...prev };
      products.forEach(p => {
        const unit = p.baseUnit || 'KG';
        drafts[p.id] = {
          purchasePrice: p.purchasePrice !== undefined ? p.purchasePrice : 0,
          sellingPrice: p.sellingPrice,
          isActive: p.isActive !== false,
          baseUnit: unit,
          gram: isKgBaseUnit(unit) ? clampGram(Number(p.gram) || 0) : 0
        };
      });
      return drafts;
    });
  }, [products]);

  // Debounced auto-commit on blur (1.2s) so editing Buying + Selling back-to-back produces 1 single bundle write
  const handleAutoCommit = (productId: string) => {
    if (autoCommitTimersRef.current[productId]) {
      window.clearTimeout(autoCommitTimersRef.current[productId]);
    }
    autoCommitTimersRef.current[productId] = window.setTimeout(() => {
      delete autoCommitTimersRef.current[productId];
      const draft = draftRatesRef.current[productId];
      if (!draft) return;
      const prod = productsRefLocal.current.find(p => p.id === productId);
      if (!prod) return;

      const nextGram = isKgBaseUnit(draft.baseUnit) ? clampGram(Number(draft.gram) || 0) : 0;
      if (
        draft.sellingPrice !== prod.sellingPrice ||
        draft.purchasePrice !== prod.purchasePrice ||
        draft.baseUnit !== prod.baseUnit ||
        draft.isActive !== prod.isActive ||
        nextGram !== (Number(prod.gram) || 0)
      ) {
        updateProduct(productId, {
          purchasePrice: Number(draft.purchasePrice) || 0,
          sellingPrice: Number(draft.sellingPrice) || 0,
          baseUnit: draft.baseUnit,
          gram: nextGram,
          isActive: draft.isActive
        });
        setSavedItems(prev => ({ ...prev, [productId]: true }));
        setTimeout(() => {
          setSavedItems(prev => ({ ...prev, [productId]: false }));
        }, 1500);
      }
    }, 1200);
  };

  // Modal states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [isRateListModalOpen, setIsRateListModalOpen] = useState(false);

  // Bulk Percentage Pricing Adjuster states
  const [bulkScope, setBulkScope] = useState<'all' | 'category'>('all');
  const [bulkBaseMode, setBulkBaseMode] = useState<'selling' | 'buying'>('selling');
  const [bulkRounding, setBulkRounding] = useState<'1' | '5'>('1');
  const [customPercentInput, setCustomPercentInput] = useState<string>('');
  const [appliedBulkPercent, setAppliedBulkPercent] = useState<number | null>(null);
  const [isBulkPanelOpen, setIsBulkPanelOpen] = useState<boolean>(true);

  // Form states for full add/edit modal
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<ProductCategory>('Vegetables');
  const [formBaseUnit, setFormBaseUnit] = useState<BaseUnitType>('KG');
  const [formGram, setFormGram] = useState<number>(0);
  const [formSellingPrice, setFormSellingPrice] = useState<number>(100);
  const [formPurchasePrice, setFormPurchasePrice] = useState<number>(80);
  const [formImage, setFormImage] = useState<string>('');
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [customImageUrl, setCustomImageUrl] = useState<string>('');
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingProduct(null);
    setFormName('');
    setFormCategory('Vegetables');
    setFormBaseUnit('KG');
    setFormGram(0);
    setFormSellingPrice(100);
    setFormPurchasePrice(80);
    setFormImage('');
    setFormIsActive(true);
    setCustomImageUrl('');
    setIsEditModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (p: Product) => {
    setEditingProduct(p);
    setFormName(p.name);
    setFormCategory(p.category);
    setFormBaseUnit(p.baseUnit);
    setFormGram(isKgBaseUnit(p.baseUnit) ? clampGram(Number(p.gram) || 0) : 0);
    setFormSellingPrice(p.sellingPrice);
    setFormPurchasePrice(p.purchasePrice || Math.round(p.sellingPrice * 0.8));
    setFormImage(getStoredGalleryImage(p));
    setFormIsActive(p.isActive !== false);
    setCustomImageUrl(p.imageUrl || '');
    setIsEditModalOpen(true);
  };

  // Handle Image File Upload (saves static file to server /uploads/ so Firestore stores 0 Base64 bytes)
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file', 'error');
      return;
    }

    try {
      setIsUploadingImage(true);
      const uploadedPath = await uploadImageToServerOrCompress(file, formName || editingProduct?.name || 'product');
      setFormImage(uploadedPath);
      showToast('Image uploaded successfully!');
    } catch (err) {
      console.error(err);
      showToast('Error uploading image', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Handle Form Submit (Add or Edit)
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formName.trim()) {
      showToast('Vegetable name is required', 'error');
      return;
    }

    const trimmedLink = customImageUrl.trim();
    const galleryPhoto = formImage.trim();
    const standardizedName = formName.trim();

    if (editingProduct) {
      updateProduct(editingProduct.id, {
        name: standardizedName,
        urduName: editingProduct.urduName || '',
        category: formCategory,
        baseUnit: formBaseUnit,
        gram: isKgBaseUnit(formBaseUnit) ? clampGram(Number(formGram) || 0) : 0,
        sellingPrice: Number(formSellingPrice) || 0,
        purchasePrice: Number(formPurchasePrice) || 0,
        imageUrl: trimmedLink,
        image: '',
        uploadedImage: galleryPhoto,
        isActive: formIsActive
      });
      showToast(`${standardizedName} updated successfully!`);
    } else {
      const newSku = `DS-${formCategory.substring(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
      addProduct({
        name: standardizedName,
        urduName: '',
        category: formCategory,
        sku: newSku,
        baseUnit: formBaseUnit,
        gram: isKgBaseUnit(formBaseUnit) ? clampGram(Number(formGram) || 0) : 0,
        sellingPrice: Number(formSellingPrice) || 0,
        previousSellingPrice: 0,
        purchasePrice: Number(formPurchasePrice) || 0,
        currentStock: 50,
        minStockAlert: 10,
        imageUrl: trimmedLink,
        image: '',
        uploadedImage: galleryPhoto,
        description: `${standardizedName} fresh mandi quality from Dogar Sabzi`,
        isActive: formIsActive
      });
      showToast(`Vegetable "${standardizedName}" added successfully!`);
    }

    setIsEditModalOpen(false);
  };

  // Save single product inline rate (Both Buying and Selling rates)
  const handleSaveSingleRate = (productId: string) => {
    if (autoCommitTimersRef.current[productId]) {
      window.clearTimeout(autoCommitTimersRef.current[productId]);
      delete autoCommitTimersRef.current[productId];
    }
    const draft = draftRates[productId];
    if (!draft) return;

    updateProduct(productId, {
      purchasePrice: Number(draft.purchasePrice),
      sellingPrice: Number(draft.sellingPrice),
      isActive: draft.isActive,
      baseUnit: draft.baseUnit,
      gram: isKgBaseUnit(draft.baseUnit) ? clampGram(Number(draft.gram) || 0) : 0
    });

    setSavedItems(prev => ({ ...prev, [productId]: true }));
    setTimeout(() => {
      setSavedItems(prev => ({ ...prev, [productId]: false }));
    }, 2000);

    showToast('Buying and selling rates saved successfully!');
  };

  // Save all changed rates at once
  const handleSaveAllRates = () => {
    Object.values(autoCommitTimersRef.current).forEach((t) => window.clearTimeout(t));
    autoCommitTimersRef.current = {};
    setIsSavingAll(true);
    try {
      const updates = Object.entries(draftRates).map(([id, d]) => ({
        id,
        sellingPrice: Number(d.sellingPrice),
        purchasePrice: Number(d.purchasePrice),
        isActive: d.isActive,
        baseUnit: d.baseUnit,
        gram: isKgBaseUnit(d.baseUnit) ? clampGram(Number(d.gram) || 0) : 0
      }));
      quickUpdateDailyPrices(updates);
      setAppliedBulkPercent(null);
    } catch {
      showToast('Error saving rates', 'error');
    } finally {
      setIsSavingAll(false);
    }
  };

  const matchesSelectedCategory = (prodCategory: string) => {
    if (selectedCategory === 'All') return true;
    const sel = selectedCategory.toLowerCase();
    const cat = prodCategory.toLowerCase();
    if (sel === 'vegetables' || sel === 'vegetable') {
      return cat === 'vegetables' || cat === 'vegetable';
    }
    return cat === sel;
  };

  // Apply 1-click percentage adjustment to draft prices (Admin/Owner only)
  const handleApplyBulkPercentage = (pct: number) => {
    if (!isOwner) return;
    if (Number.isNaN(pct)) {
      showToast('Please enter a valid percentage', 'error');
      return;
    }

    const effectiveBase = canSeeBuyingCosts ? bulkBaseMode : 'selling';
    let affectedCount = 0;

    setDraftRates(prev => {
      const next = { ...prev };
      products.forEach(prod => {
        const shouldAdjust = bulkScope === 'all' || matchesSelectedCategory(prod.category);
        const existingDraft = prev[prod.id] || {
          purchasePrice: prod.purchasePrice !== undefined ? prod.purchasePrice : 0,
          sellingPrice: prod.sellingPrice,
          isActive: prod.isActive !== false,
          baseUnit: prod.baseUnit || 'KG',
          gram: isKgBaseUnit(prod.baseUnit || 'KG') ? clampGram(Number(prod.gram) || 0) : 0
        };

        if (!shouldAdjust) {
          next[prod.id] = existingDraft;
          return;
        }

        const basePrice =
          effectiveBase === 'buying'
            ? (prod.purchasePrice > 0 ? prod.purchasePrice : existingDraft.purchasePrice)
            : prod.sellingPrice;

        const rawNewPrice = Math.max(0, basePrice * (1 + pct / 100));
        const finalPrice =
          bulkRounding === '5'
            ? Math.max(0, Math.round(rawNewPrice / 5) * 5)
            : Math.max(0, Math.round(rawNewPrice));

        next[prod.id] = {
          ...existingDraft,
          sellingPrice: finalPrice
        };
        affectedCount += 1;
      });
      return next;
    });

    setAppliedBulkPercent(pct);
    const scopeLabel = bulkScope === 'all' ? 'all products' : selectedCategory;
    const sign = pct > 0 ? `+${pct}%` : `${pct}%`;
    showToast(`Preview ready: ${sign} applied to ${affectedCount} items (${scopeLabel}). Click Save All to confirm!`);
  };

  // Reset all unsaved draft changes back to authoritative saved prices
  const handleResetDraftRates = () => {
    const resetMap: typeof draftRates = {};
    products.forEach(p => {
      resetMap[p.id] = {
        purchasePrice: p.purchasePrice !== undefined ? p.purchasePrice : 0,
        sellingPrice: p.sellingPrice,
        isActive: p.isActive !== false,
        baseUnit: p.baseUnit || 'KG',
        gram: isKgBaseUnit(p.baseUnit || 'KG') ? clampGram(Number(p.gram) || 0) : 0
      };
    });
    setDraftRates(resetMap);
    setAppliedBulkPercent(null);
    setCustomPercentInput('');
    showToast('Draft prices reset to saved rates');
  };

  // Delete product handler
  const handleConfirmDelete = () => {
    if (productToDelete) {
      deleteProduct(productToDelete.id);
      setProductToDelete(null);
    }
  };

  // Order categories with Vegetables first, remaining categories next
  const predefinedPriority = ['Vegetables', 'Fruits', 'Fresh Meat'];
  const baseCats = categories && categories.length > 0 ? categories : ['Vegetables', 'Fruits', 'Fresh Meat', 'Spices'];
  const orderedCategories = [
    ...predefinedPriority.filter(p => baseCats.some(c => c.toLowerCase() === p.toLowerCase())),
    ...baseCats.filter(c => !predefinedPriority.some(p => p.toLowerCase() === c.toLowerCase()))
  ];

  // Filter products by category, search, and Admin-only Smart Rate Alerts
  const salesSortedProducts = sortProductsBySales(products, orders);

  const getProductRateStatus = (p: Product) => {
    const d = draftRates[p.id];
    const buy = d ? Number(d.purchasePrice) : Number(p.purchasePrice) || 0;
    const sell = d ? Number(d.sellingPrice) : Number(p.sellingPrice) || 0;
    const isLoss = buy > 0 && sell <= buy;
    const marginPct = buy > 0 ? ((sell - buy) / buy) * 100 : 0;
    const isLowMargin = !isLoss && buy > 0 && marginPct < 10;
    const prevBuy = Number(p.previousPurchasePrice) || 0;
    const prevSell = Number(p.previousSellingPrice) || 0;
    const buyDelta = prevBuy > 0 && buy !== prevBuy ? buy - prevBuy : 0;
    const sellDelta = prevSell > 0 && sell !== prevSell ? sell - prevSell : 0;
    const hasRateChange = buyDelta !== 0 || sellDelta !== 0;
    return { buy, sell, isLoss, isLowMargin, marginPct, buyDelta, sellDelta, hasRateChange };
  };

  const smartAlertSummary = isOwner
    ? products.reduce(
        (acc, p) => {
          const st = getProductRateStatus(p);
          if (st.isLoss) acc.lossCount += 1;
          if (st.isLowMargin) acc.lowMarginCount += 1;
          if (st.hasRateChange) acc.changedCount += 1;
          return acc;
        },
        { lossCount: 0, lowMarginCount: 0, changedCount: 0 }
      )
    : { lossCount: 0, lowMarginCount: 0, changedCount: 0 };

  const redundantBase64Stats = isOwner
    ? products.reduce(
        (acc, p) => {
          const imgB64 = isBase64DataImage(p.image);
          const upB64 = isBase64DataImage(p.uploadedImage);
          if (imgB64 || upB64) {
            acc.count += 1;
            acc.bytes += (imgB64 ? p.image.length : 0) + (upB64 && p.uploadedImage ? p.uploadedImage.length : 0);
          }
          return acc;
        },
        { count: 0, bytes: 0 }
      )
    : { count: 0, bytes: 0 };

  const handleAutoFixLossRates = () => {
    if (!isOwner) return;
    let fixedCount = 0;
    setDraftRates(prev => {
      const next = { ...prev };
      products.forEach(p => {
        const cur = prev[p.id] || {
          purchasePrice: p.purchasePrice || 0,
          sellingPrice: p.sellingPrice || 0,
          isActive: p.isActive !== false,
          baseUnit: p.baseUnit || 'KG',
          gram: isKgBaseUnit(p.baseUnit || 'KG') ? clampGram(Number(p.gram) || 0) : 0
        };
        if (cur.purchasePrice > 0 && cur.sellingPrice <= cur.purchasePrice) {
          next[p.id] = {
            ...cur,
            sellingPrice: Math.ceil((cur.purchasePrice * 1.15) / 5) * 5
          };
          fixedCount += 1;
        }
      });
      return next;
    });
    if (fixedCount > 0) {
      showToast(`Preview: Fixed ${fixedCount} loss items (+15% over cost). Click Save All to apply!`);
    }
  };

  const filteredProducts = salesSortedProducts.filter(p => {
    const matchesCategory =
      selectedCategory === 'All' || (isOwner && rateAlertFilter !== 'all')
        ? true
        : (selectedCategory.toLowerCase() === 'vegetables' || selectedCategory.toLowerCase() === 'vegetable')
          ? (p.category.toLowerCase() === 'vegetables' || p.category.toLowerCase() === 'vegetable')
          : p.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch = !search.trim() || 
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.urduName && p.urduName.includes(search)) ||
      p.category.toLowerCase().includes(search.toLowerCase());

    if (!matchesCategory || !matchesSearch) return false;

    if (isOwner && rateAlertFilter !== 'all') {
      const st = getProductRateStatus(p);
      if (rateAlertFilter === 'loss') return st.isLoss;
      if (rateAlertFilter === 'low_margin') return st.isLowMargin;
      if (rateAlertFilter === 'changed') return st.hasRateChange;
    }

    return true;
  });

  const totalActive = products.filter(p => p.isActive !== false).length;
  const totalInactive = products.length - totalActive;

  const stagedChanges = products.filter(p => {
    const d = draftRates[p.id];
    if (!d) return false;
    const nextGram = isKgBaseUnit(d.baseUnit) ? clampGram(Number(d.gram) || 0) : 0;
    return (
      Number(d.sellingPrice) !== Number(p.sellingPrice) ||
      Number(d.purchasePrice) !== Number(p.purchasePrice) ||
      nextGram !== (Number(p.gram) || 0)
    );
  });
  const stagedPreviewSample = stagedChanges[0];

  return (
    <div className="w-full max-w-6xl mx-auto p-3 sm:p-6 lg:p-8 space-y-4 pb-6 md:pb-10 overflow-x-hidden min-w-0 box-border">
      {/* 1. Compact Responsive Header */}
      <div className={`
        max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border transition-all space-y-3
        ${darkMode ? 'bg-[#121E16] border-[#1F3325] text-white shadow-lg' : 'bg-white border-slate-200 text-slate-900 shadow-xs'}
      `}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[#16834A] dark:text-[#22C55E] text-[11px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse shrink-0" />
              <span className="truncate">Dogar Sabzi · Multan Chungi Sabzi Mandi</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black tracking-tight mt-0.5">
              Products &amp; Daily Rates
            </h2>
          </div>

          {/* Action Buttons Row (Touch-Friendly Mobile Buttons, Inline on Tablet+) */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleOpenCreateModal}
              className="min-h-[42px] py-2 px-3.5 rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
            >
              <Plus size={15} />
              <span>Add Product</span>
            </button>

            <button
              onClick={handleSaveAllRates}
              disabled={isSavingAll}
              className={`min-h-[42px] py-2 px-3.5 rounded-xl font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98] ${
                stagedChanges.length > 0
                  ? 'bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black ring-2 ring-[#22C55E]/40'
                  : 'bg-[#16834A] hover:bg-[#136e3e] text-white'
              }`}
            >
              {isSavingAll ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{stagedChanges.length > 0 ? `Save All (${stagedChanges.length})` : 'Save All Rates'}</span>
            </button>

            <button
              onClick={() => setIsRateListModalOpen(true)}
              className={`
                min-h-[40px] sm:min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center justify-center gap-1.5
                ${darkMode ? 'border-[#22C55E]/30 bg-[#16231A] text-[#22C55E] hover:bg-[#1C2C21]' : 'border-emerald-200 bg-emerald-50 text-[#16834A] hover:bg-emerald-100'}
              `}
              title="Share Today's Rate List on WhatsApp or Save Image"
            >
              <Share2 size={14} />
              <span>Rate List</span>
            </button>

            <button
              onClick={() => setActiveTab('storefront')}
              className={`
                min-h-[40px] sm:min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer shrink-0 flex items-center justify-center gap-1.5
                ${darkMode ? 'border-[#223528] bg-[#16231A] text-slate-300 hover:bg-[#1C2C21]' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'}
              `}
              title="View Catalogue"
            >
              <Store size={15} />
              <span>Catalogue</span>
            </button>
          </div>
        </div>

        {/* Compact Counters Strip */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] pt-2 text-slate-400 border-t border-slate-200/60 dark:border-[#1F3325]/70 font-medium tabular-nums">
          <span>Total: <strong className="text-[#22C55E] font-bold">{products.length}</strong></span>
          <span>In Stock: <strong className="text-emerald-500 dark:text-emerald-400 font-bold">{totalActive}</strong></span>
          <span>Out: <strong className="text-amber-500 dark:text-amber-400 font-bold">{totalInactive}</strong></span>
          <span className="flex items-center gap-1 text-[#16834A] dark:text-[#22C55E]">
            <Sparkles size={11} />
            <span>Auto-saves on blur</span>
          </span>
        </div>
      </div>

      {/* 2. Search & Category Filters */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search vegetable (Aloo, Tamatar, Pyaz)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`
                w-full pl-10 pr-10 py-2.5 min-h-[42px] rounded-xl text-base sm:text-xs focus:outline-none transition-all
                ${darkMode 
                  ? 'bg-[#131F17] border border-[#223528] text-white focus:border-[#22C55E] placeholder-slate-500' 
                  : 'bg-white border border-slate-200 text-slate-900 focus:border-[#16834A] placeholder-slate-400 shadow-2xs'}
              `}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full text-slate-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className={`
              min-h-[42px] px-3.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0
              ${darkMode ? 'bg-[#131F17] border-[#223528] text-[#22C55E] hover:bg-[#1A2B20]' : 'bg-white border-slate-200 text-[#16834A] hover:bg-slate-50'}
            `}
            title="Add or remove categories"
          >
            <FolderPlus size={14} />
            <span>Manage Categories</span>
          </button>
        </div>

        {/* Category Pills (Touch Scrollable, Hidden Scrollbar) — Vegetables first (default), All at the end */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {orderedCategories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`
                px-3.5 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer
                ${selectedCategory === cat
                  ? 'bg-[#22C55E] text-slate-950 font-bold shadow-xs'
                  : darkMode ? 'bg-[#131F17] text-slate-300 border border-[#223528]' : 'bg-white text-slate-600 border border-slate-200'}
              `}
            >
              {cat}
            </button>
          ))}
          <button
            onClick={() => setSelectedCategory('All')}
            className={`
              px-3.5 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer
              ${selectedCategory === 'All'
                ? 'bg-[#22C55E] text-slate-950 font-bold shadow-xs'
                : darkMode ? 'bg-[#131F17] text-slate-300 border border-[#223528]' : 'bg-white text-slate-600 border border-slate-200'}
            `}
          >
            All ({products.length})
          </button>
          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="px-3 min-h-[38px] rounded-xl text-xs font-bold text-[#22C55E] border border-dashed border-[#22C55E]/40 hover:bg-[#22C55E]/10 whitespace-nowrap transition-all cursor-pointer flex items-center gap-1 shrink-0"
            title="Add or remove category"
          >
            <Plus size={13} />
            <span>Add Category</span>
          </button>
        </div>
      </div>

      {/* 2.0 Space Optimizer Banner when any products still store heavy Base64 photo data in Firestore */}
      {isOwner && redundantBase64Stats.count > 0 && (
        <div
          className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            darkMode ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-100' : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="min-w-0">
            <div className="text-xs font-black">
              Move ~{redundantBase64Stats.bytes >= 1024 * 1024
                ? `${(redundantBase64Stats.bytes / (1024 * 1024)).toFixed(2)} MB`
                : `${Math.max(1, Math.round(redundantBase64Stats.bytes / 1024))} KB`} Base64 Photos Out of Firestore ({redundantBase64Stats.count} item{redundantBase64Stats.count > 1 ? 's' : ''})
            </div>
            <p className="text-[11px] opacity-80 mt-0.5">
              ان آئٹمز کی بھاری Base64 تصاویر کو سرور فائلز میں منتقل کریں اور فالتو Firestore ڈاکیومنٹس صاف کریں (سب تصاویر محفوظ رہیں گی)۔
            </p>
          </div>
          <button
            type="button"
            disabled={isOptimizingStorage}
            onClick={async () => {
              setIsOptimizingStorage(true);
              try {
                await optimizeFirestoreStorage();
              } finally {
                setIsOptimizingStorage(false);
              }
            }}
            className="px-3.5 min-h-[38px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] disabled:opacity-50 text-slate-950 font-black text-xs cursor-pointer shrink-0 whitespace-nowrap"
          >
            {isOptimizingStorage ? 'Optimizing...' : 'Optimize Cloud DB & Migrate Photos'}
          </button>
        </div>
      )}

      {/* 2A. Admin-Only Smart Rate Alerts & Yesterday vs Today Mandi Comparison */}
      {isOwner && (
        <div
          className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 border space-y-3 ${
            smartAlertSummary.lossCount > 0
              ? 'bg-rose-500/10 border-rose-500/35'
              : darkMode
                ? 'bg-[#121E16] border-[#1F3325]'
                : 'bg-white border-slate-200 shadow-xs'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  smartAlertSummary.lossCount > 0
                    ? 'bg-rose-500/20 text-rose-400'
                    : smartAlertSummary.lowMarginCount > 0
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-emerald-500/15 text-[#22C55E]'
                }`}
              >
                <AlertTriangle size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black tracking-tight flex items-center gap-2 flex-wrap">
                  <span>Smart Mandi Rate Alerts (Admin Only)</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                  {smartAlertSummary.lossCount > 0
                    ? `WARNING: ${smartAlertSummary.lossCount} item(s) have Selling Price <= Buying Cost!`
                    : smartAlertSummary.lowMarginCount > 0
                      ? `${smartAlertSummary.lowMarginCount} item(s) have less than 10% profit margin.`
                      : 'All selling rates are safely above buying cost. Yesterday vs Today Mandi deltas active.'}
                </p>
              </div>
            </div>

            {smartAlertSummary.lossCount > 0 && (
              <button
                type="button"
                onClick={handleAutoFixLossRates}
                className="px-3.5 min-h-[38px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs cursor-pointer shrink-0 whitespace-nowrap"
              >
                Fix Loss Rates (+15%)
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {[
              { id: 'all', label: 'All Products', count: products.length, tone: 'neutral' },
              { id: 'loss', label: 'Loss / Below Cost', count: smartAlertSummary.lossCount, tone: 'danger' },
              { id: 'low_margin', label: 'Low Margin (<10%)', count: smartAlertSummary.lowMarginCount, tone: 'warn' },
              { id: 'changed', label: 'Mandi Rate Changed', count: smartAlertSummary.changedCount, tone: 'info' }
            ].map((chip) => {
              const active = rateAlertFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setRateAlertFilter(chip.id as typeof rateAlertFilter)}
                  className={`px-3 min-h-[36px] rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 tabular-nums transition-all ${
                    active
                      ? chip.tone === 'danger'
                        ? 'bg-rose-500 border-rose-500 text-white font-black'
                        : chip.tone === 'warn'
                          ? 'bg-amber-500 border-amber-500 text-slate-950 font-black'
                          : 'bg-[#22C55E] border-[#22C55E] text-slate-950 font-black'
                      : chip.tone === 'danger' && chip.count > 0
                        ? 'bg-rose-500/15 border-rose-500/35 text-rose-400'
                        : darkMode
                          ? 'bg-[#0F1912] border-[#223528] text-slate-300'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {chip.label} ({chip.count})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2B. Bulk Percentage Rate Adjuster Section (Admin / Owner Only — Hidden from Staff) */}
      {isOwner && (
      <div className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl border transition-all overflow-hidden ${
        darkMode ? 'bg-[#121E16] border-[#1F3325] text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
      }`}>
        <div className="px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200/60 dark:border-[#1F3325]/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#22C55E]/15 text-[#16834A] dark:text-[#22C55E] flex items-center justify-center shrink-0">
              <Percent size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-black tracking-tight flex items-center gap-2 flex-wrap">
                <span>Bulk Percentage Price Adjuster</span>
                {appliedBulkPercent !== null && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/15 text-amber-500 dark:text-amber-400 border border-amber-500/30 tabular-nums">
                    Preview: {appliedBulkPercent > 0 ? `+${appliedBulkPercent}%` : `${appliedBulkPercent}%`}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                1-click increase or decrease prices across {bulkScope === 'all' ? `all ${products.length} products` : `${selectedCategory} category`}, then Save All.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsBulkPanelOpen(prev => !prev)}
            className={`self-start sm:self-auto px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors shrink-0 ${
              darkMode
                ? 'border-[#223528] bg-[#16231A] text-slate-300 hover:bg-[#1C2C21]'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isBulkPanelOpen ? 'Hide % Panel' : 'Open % Panel'}
          </button>
        </div>

        {isBulkPanelOpen && (
          <div className="p-4 sm:p-5 space-y-3.5">
            {/* Scope, Calculation Base & Rounding Controls */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {/* Scope */}
              <div className={`flex flex-wrap sm:inline-flex items-center p-0.5 rounded-xl border gap-0.5 ${
                darkMode ? 'bg-[#0E1711] border-[#1F3325]' : 'bg-slate-100 border-slate-200'
              }`}>
                <button
                  type="button"
                  onClick={() => setBulkScope('all')}
                  className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all ${
                    bulkScope === 'all'
                      ? 'bg-[#22C55E] text-slate-950 font-black'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  All Products ({products.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBulkScope('category')}
                  className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all ${
                    bulkScope === 'category'
                      ? 'bg-[#22C55E] text-slate-950 font-black'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Only {selectedCategory}
                </button>
              </div>

              {/* Base Mode (Only shown when Buying Costs are visible) */}
              {canSeeBuyingCosts && (
                <div className={`flex flex-wrap sm:inline-flex items-center p-0.5 rounded-xl border gap-0.5 ${
                  darkMode ? 'bg-[#0E1711] border-[#1F3325]' : 'bg-slate-100 border-slate-200'
                }`}>
                  <button
                    type="button"
                    onClick={() => setBulkBaseMode('selling')}
                    className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all ${
                      bulkBaseMode === 'selling'
                        ? 'bg-[#22C55E] text-slate-950 font-black'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    + On Selling Price
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkBaseMode('buying')}
                    className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all ${
                      bulkBaseMode === 'buying'
                        ? 'bg-[#22C55E] text-slate-950 font-black'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    + On Buying Cost
                  </button>
                </div>
              )}

              {/* Rounding */}
              <div className={`flex flex-wrap sm:inline-flex items-center p-0.5 rounded-xl border gap-0.5 ${
                darkMode ? 'bg-[#0E1711] border-[#1F3325]' : 'bg-slate-100 border-slate-200'
              }`}>
                <button
                  type="button"
                  onClick={() => setBulkRounding('1')}
                  className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all ${
                    bulkRounding === '1'
                      ? 'bg-[#22C55E] text-slate-950 font-black'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Exact Rs. 1
                </button>
                <button
                  type="button"
                  onClick={() => setBulkRounding('5')}
                  className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-all ${
                    bulkRounding === '5'
                      ? 'bg-[#22C55E] text-slate-950 font-black'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Round Rs. 5
                </button>
              </div>
            </div>

            {/* 1-Click Preset Percentage Buttons + Custom % Input */}
            <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
              <div className="grid grid-cols-3 min-[380px]:grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 flex-1">
                {[-10, -5, 10, 15, 20, 25, 30, 40, 50].map(pct => {
                  const isActivePct = appliedBulkPercent === pct;
                  const isNegative = pct < 0;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleApplyBulkPercentage(pct)}
                      className={`px-2 sm:px-3 min-h-[38px] rounded-xl border text-xs font-black tabular-nums transition-all cursor-pointer active:scale-[0.97] ${
                        isActivePct
                          ? 'bg-[#22C55E] border-[#22C55E] text-slate-950 shadow-xs'
                          : isNegative
                            ? darkMode
                              ? 'bg-rose-500/10 border-rose-500/25 text-rose-400 hover:bg-rose-500/20'
                              : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                            : darkMode
                              ? 'bg-[#16231A] border-[#24392B] text-[#22C55E] hover:bg-[#1E3024] hover:border-[#22C55E]/50'
                              : 'bg-emerald-50 border-emerald-200 text-[#16834A] hover:bg-emerald-100'
                      }`}
                    >
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </button>
                  );
                })}
              </div>

              {/* Custom % Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = parseFloat(customPercentInput);
                  if (Number.isNaN(parsed)) {
                    showToast('Enter a valid percentage number (e.g. 22 or -5)', 'error');
                    return;
                  }
                  handleApplyBulkPercentage(parsed);
                }}
                className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto"
              >
                <div className="relative flex-1 sm:flex-none">
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Custom %"
                    value={customPercentInput}
                    onChange={(e) => setCustomPercentInput(e.target.value)}
                    className={`w-full sm:w-28 pl-3 pr-7 min-h-[38px] rounded-xl border font-mono font-bold text-base sm:text-xs tabular-nums focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1711] border-[#223528] text-white placeholder-slate-500' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
                </div>
                <button
                  type="submit"
                  className={`px-3.5 min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer transition-colors shrink-0 ${
                    darkMode
                      ? 'bg-[#1A2B20] border-[#284030] text-white hover:bg-[#223829]'
                      : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  Apply
                </button>
              </form>
            </div>

            {/* Staged Unsaved Changes Preview & Auto-Save Bar */}
            {stagedChanges.length > 0 && (
              <div className={`max-w-full overflow-x-hidden min-w-0 p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                darkMode
                  ? 'bg-[#15281C] border-[#22C55E]/40'
                  : 'bg-emerald-50/90 border-emerald-300'
              }`}>
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-black text-[#16834A] dark:text-[#22C55E] tabular-nums">
                    {stagedChanges.length} product{stagedChanges.length === 1 ? '' : 's'} ready to save
                    {appliedBulkPercent !== null && ` (${appliedBulkPercent > 0 ? `+${appliedBulkPercent}%` : `${appliedBulkPercent}%`})`}
                  </div>
                  {stagedPreviewSample && draftRates[stagedPreviewSample.id] && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 break-words sm:truncate tabular-nums">
                      Example: <strong>{stagedPreviewSample.name}</strong> Rs. {stagedPreviewSample.sellingPrice} →{' '}
                      <strong className="text-[#16834A] dark:text-[#22C55E]">
                        Rs. {draftRates[stagedPreviewSample.id].sellingPrice}
                      </strong>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleResetDraftRates}
                    className={`px-3 min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                      darkMode
                        ? 'border-[#253B2D] bg-[#0F1B13] text-slate-300 hover:text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <RotateCcw size={13} />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAllRates}
                    disabled={isSavingAll}
                    className="px-4 min-h-[38px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs shadow-sm cursor-pointer inline-flex items-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-50"
                  >
                    {isSavingAll ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>Save All ({stagedChanges.length})</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* 3. Responsive Products Grid (1 col Mobile, 2 col Tablet, 3 col Desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
        {filteredProducts.length === 0 ? (
          <div className={`md:col-span-2 xl:col-span-3 p-8 rounded-2xl text-center text-xs border ${
            darkMode ? 'bg-[#121E16] border-[#1F3325] text-slate-400' : 'bg-white border-slate-200 text-slate-500'
          }`}>
            No vegetable matched your search.
          </div>
        ) : (
          filteredProducts.map((prod) => {
            const draft = draftRates[prod.id] || {
              purchasePrice: prod.purchasePrice !== undefined ? prod.purchasePrice : 0,
              sellingPrice: prod.sellingPrice,
              isActive: prod.isActive !== false,
              baseUnit: prod.baseUnit || 'KG',
              gram: isKgBaseUnit(prod.baseUnit || 'KG') ? clampGram(Number(prod.gram) || 0) : 0
            };

            const isSaved = savedItems[prod.id];
            const isPriceModified = Number(draft.sellingPrice) !== Number(prod.sellingPrice);
            const diffPercent = prod.sellingPrice > 0
              ? Math.round(((draft.sellingPrice - prod.sellingPrice) / prod.sellingPrice) * 100)
              : 0;
            const profit = draft.sellingPrice - draft.purchasePrice;
            const profitPercent = draft.purchasePrice > 0 ? Math.round((profit / draft.purchasePrice) * 100) : 0;

            return (
              <div 
                key={prod.id} 
                className={`
                  max-w-full overflow-x-hidden min-w-0 p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-3
                  ${draft.isActive ? '' : 'opacity-65 bg-red-500/5'}
                  ${isPriceModified
                    ? 'border-[#22C55E]/70 ring-1 ring-[#22C55E]/30 ' + (darkMode ? 'bg-[#142319]' : 'bg-emerald-50/40 shadow-xs')
                    : darkMode ? 'bg-[#131F17] border-[#1F3325]' : 'bg-white border-slate-200 shadow-2xs'}
                `}
              >
                {/* Card Top: Image + Titles + Live Price Badge */}
                <div className="flex items-start gap-3">
                  <div className="w-13 h-13 rounded-xl overflow-hidden bg-black/10 shrink-0 border border-white/10 flex items-center justify-center">
                    <img
                      src={resolveProductImage(prod)}
                      alt={prod.name}
                      onError={(e) => handleImageFallback(e, resolveProductFallbackImage(prod))}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-sm leading-snug line-clamp-2">
                        {prod.name}
                      </h4>

                      {/* Live Selling Price */}
                      <div className="shrink-0 text-right tabular-nums">
                        <span className="text-sm font-black text-[#16834A] dark:text-[#22C55E]">
                          Rs. {draft.sellingPrice}
                        </span>
                        <span className="text-[10px] text-slate-400 block leading-none">/{draft.baseUnit}</span>
                        {isPriceModified && (
                          <span className="text-[10px] font-bold text-amber-500 dark:text-amber-400 block mt-0.5 leading-none">
                            Was Rs. {prod.sellingPrice} ({diffPercent > 0 ? `+${diffPercent}%` : `${diffPercent}%`})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-1.5 flex-wrap">
                      <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-slate-400">
                        <span className="font-semibold text-slate-500 dark:text-slate-300 truncate">
                          {prod.category}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5 font-bold text-amber-500 dark:text-amber-400 shrink-0 tabular-nums">
                          <Flame size={11} className="text-amber-500 shrink-0" />
                          <span>{formatSalesLabel(getProductSalesCount(prod, orders), draft.baseUnit)}</span>
                        </span>
                      </div>

                      {/* In-Stock Toggle */}
                      <button
                        onClick={() => {
                          const newStatus = !draft.isActive;
                          setDraftRates(prev => ({
                            ...prev,
                            [prod.id]: { ...(prev[prod.id] || draft), isActive: newStatus }
                          }));
                          updateProduct(prod.id, { isActive: newStatus });
                          showToast(`${prod.name} is now ${newStatus ? 'In Stock' : 'Out of Stock'}`);
                        }}
                        className={`
                          px-2.5 min-h-[30px] rounded-lg text-[11px] font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1
                          ${draft.isActive 
                            ? 'bg-emerald-500/10 text-[#16834A] dark:text-[#22C55E] border border-emerald-500/20' 
                            : 'bg-red-500/10 text-red-400 border border-red-500/20'}
                        `}
                      >
                        {draft.isActive ? <Eye size={11} /> : <EyeOff size={11} />}
                        <span>{draft.isActive ? 'In Stock' : 'Out'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Card Middle: Direct Front Rate Editors (Buying Cost Shown Only If Permitted) */}
                <div className={`max-w-full overflow-x-hidden p-2.5 rounded-xl border grid ${canSeeBuyingCosts ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5 text-xs ${
                  darkMode ? 'bg-[#101813] border-[#1D2C22]' : 'bg-slate-50 border-slate-100'
                }`}>
                  {/* 1. Buying Price (Confidential unless Admin grants permission) */}
                  {canSeeBuyingCosts && (
                    <div className="min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-amber-500 dark:text-amber-400">
                          Buying Price
                        </label>
                        <span className="text-[10px] opacity-60">Cost</span>
                      </div>
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[11px] font-bold opacity-60 shrink-0">Rs.</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          value={draft.purchasePrice ?? ''}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value));
                            setDraftRates(prev => ({
                              ...prev,
                              [prod.id]: {
                                ...(prev[prod.id] || draft),
                                purchasePrice: val
                              }
                            }));
                          }}
                          onBlur={() => handleAutoCommit(prod.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.currentTarget.blur();
                            }
                          }}
                          className={`
                            w-full min-w-0 px-2.5 py-2 min-h-[40px] rounded-xl border font-mono font-bold text-base sm:text-xs tabular-nums focus:outline-none focus:border-amber-500 ${
                            darkMode ? 'bg-[#16231A] border-[#25392B] text-amber-300' : 'bg-white border-slate-300 text-amber-800'
                          }`}
                          placeholder="Cost Rate"
                          title="Mandi Buying Cost"
                        />
                      </div>
                    </div>
                  )}

                  {/* 2. Selling Price */}
                  <div className="min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-[#16834A] dark:text-[#22C55E]">
                        Selling Price
                      </label>
                      <span className="text-[10px] font-bold text-[#22C55E] tabular-nums">
                        Rs. {draft.sellingPrice}
                      </span>
                    </div>
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[11px] font-bold opacity-60 shrink-0">Rs.</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          value={draft.sellingPrice ?? ''}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value));
                            setDraftRates(prev => ({
                              ...prev,
                              [prod.id]: {
                                ...(prev[prod.id] || draft),
                                sellingPrice: val
                              }
                            }));
                          }}
                          onBlur={() => handleAutoCommit(prod.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.currentTarget.blur();
                            }
                          }}
                          className={`
                            w-full min-w-0 px-2.5 py-2 min-h-[40px] rounded-xl border font-mono font-bold text-base sm:text-xs tabular-nums focus:outline-none focus:border-[#22C55E] ${
                            darkMode ? 'bg-[#16231A] border-[#25392B] text-emerald-300 font-extrabold' : 'bg-white border-slate-300 text-emerald-800 font-extrabold'
                          }`}
                          placeholder="Selling Rate"
                          title="Retail Selling Price"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Sub-Row: Live Profit Margin + Admin-Only Smart Rate Alert & Yesterday vs Today Delta */}
                  {canSeeBuyingCosts && (
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-1 px-0.5 text-[11px] text-slate-400 tabular-nums min-w-0">
                      {draft.purchasePrice > 0 ? (
                        <span>
                          Profit: <strong className={profit > 0 ? 'text-[#22C55E] font-bold' : 'text-rose-400 font-bold'}>
                            Rs. {profit}
                          </strong>
                          <span className={`ml-1 font-bold ${profit <= 0 ? 'text-rose-400' : profitPercent < 10 ? 'text-amber-400' : 'text-[#22C55E]'}`}>
                            ({profitPercent}%)
                          </span>
                        </span>
                      ) : (
                        <span className="opacity-60">Enter buying price</span>
                      )}

                      {/* Yesterday vs Today Rate Comparison (Admin Only) */}
                      {isOwner && (() => {
                        const prevBuy = Number(prod.previousPurchasePrice) || 0;
                        const prevSell = Number(prod.previousSellingPrice) || 0;
                        const buyDelta = prevBuy > 0 && draft.purchasePrice !== prevBuy ? draft.purchasePrice - prevBuy : 0;
                        const sellDelta = prevSell > 0 && draft.sellingPrice !== prevSell ? draft.sellingPrice - prevSell : 0;
                        if (buyDelta === 0 && sellDelta === 0) return null;
                        return (
                          <span className="text-[10px] font-bold text-sky-400 truncate">
                            {buyDelta !== 0 ? `Mandi ${buyDelta > 0 ? `+Rs.${buyDelta}` : `-Rs.${Math.abs(buyDelta)}`}` : ''}
                            {buyDelta !== 0 && sellDelta !== 0 ? ' · ' : ''}
                            {sellDelta !== 0 ? `Sell ${sellDelta > 0 ? `+Rs.${sellDelta}` : `-Rs.${Math.abs(sellDelta)}`}` : ''}
                          </span>
                        );
                      })()}
                    </div>

                    {/* Red Loss Alert or Low Margin Warning (Admin Only) */}
                    {isOwner && draft.purchasePrice > 0 && draft.sellingPrice <= draft.purchasePrice && (
                      <div className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-[11px] font-black flex items-center gap-1.5 tabular-nums">
                        <AlertTriangle size={13} className="shrink-0" />
                        <span>
                          {draft.sellingPrice < draft.purchasePrice
                            ? `LOSS ALERT: Selling Rs. ${Math.abs(profit)} below buying cost!`
                            : 'ZERO PROFIT ALERT: Selling equals buying cost!'}
                        </span>
                      </div>
                    )}

                    {isOwner && draft.purchasePrice > 0 && draft.sellingPrice > draft.purchasePrice && profitPercent < 10 && (
                      <div className="px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 text-[11px] font-bold flex items-center gap-1.5 tabular-nums">
                        <AlertTriangle size={12} className="shrink-0" />
                        <span>Low Margin Warning: Only {profitPercent}% markup</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Card Bottom: Unit Selector & Quick Action Buttons */}
                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  {/* Unit Selector & KG Gram Field */}
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="opacity-60 text-[11px]">Unit:</span>
                      <select
                        value={draft.baseUnit}
                        onChange={(e) => {
                          const newUnit = e.target.value as BaseUnitType;
                          const nextGram = isKgBaseUnit(newUnit)
                            ? clampGram(Number(draft.gram) || 0)
                            : 0;
                          setDraftRates(prev => ({
                            ...prev,
                            [prod.id]: { ...(prev[prod.id] || draft), baseUnit: newUnit, gram: nextGram }
                          }));
                          updateProduct(prod.id, { baseUnit: newUnit, gram: nextGram });
                        }}
                        className={`
                          px-2.5 min-h-[38px] rounded-xl border text-xs font-semibold focus:outline-none cursor-pointer
                          ${darkMode ? 'bg-[#101813] border-[#223326] text-slate-200' : 'bg-white border-slate-300 text-slate-800'}
                        `}
                      >
                        <option value="KG">KG</option>
                        <option value="250 Gram">250 Gram</option>
                        <option value="500 Gram">500 Gram</option>
                        <option value="Piece">Piece</option>
                        <option value="50 Dana">50 Dana (50 دانہ)</option>
                        <option value="60 Dana">60 Dana (60 دانہ)</option>
                        <option value="80 Dana">80 Dana (80 دانہ)</option>
                        <option value="Dozen">Dozen</option>
                        <option value="Pack">Pack</option>
                        <option value="Bundle">Bundle</option>
                      </select>
                    </div>

                    {isKgBaseUnit(draft.baseUnit) && (
                      <div className="flex items-center gap-1">
                        <label htmlFor={`edit-rate-gram-${prod.id}`} className="opacity-60 text-[11px]">
                          Gram:
                        </label>
                        <input
                          id={`edit-rate-gram-${prod.id}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={999}
                          step={1}
                          value={draft.gram}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : clampGram(parseInt(e.target.value, 10));
                            setDraftRates(prev => ({
                              ...prev,
                              [prod.id]: { ...(prev[prod.id] || draft), gram: val }
                            }));
                          }}
                          onBlur={() => handleAutoCommit(prod.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.currentTarget.blur();
                            }
                          }}
                          className={`
                            w-[68px] px-2 min-h-[38px] rounded-xl border font-mono font-bold text-base sm:text-xs tabular-nums focus:outline-none focus:border-[#22C55E]
                            ${darkMode ? 'bg-[#101813] border-[#223326] text-slate-200' : 'bg-white border-slate-300 text-slate-800'}
                          `}
                          title="Gram (0-999)"
                        />
                      </div>
                    )}
                  </div>

                  {/* Buttons: Quick Save, Edit Details, Delete */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => handleSaveSingleRate(prod.id)}
                      className={`
                        px-3 min-h-[38px] rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1
                        ${isSaved 
                          ? 'bg-emerald-600 text-white' 
                          : 'bg-[#22C55E]/15 text-[#16834A] dark:text-[#22C55E] hover:bg-[#22C55E] hover:text-slate-950'}
                      `}
                      title="Save Rates"
                    >
                      {isSaved ? <Check size={13} /> : <Save size={13} />}
                      <span>{isSaved ? 'Saved!' : 'Save'}</span>
                    </button>

                    <button
                      onClick={() => handleOpenEditModal(prod)}
                      className="w-[38px] h-[38px] rounded-xl bg-blue-500/15 text-blue-400 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer flex items-center justify-center"
                      title="Edit Product Details"
                    >
                      <Edit3 size={15} />
                    </button>

                    {isOwner && (
                      <button
                        onClick={() => setProductToDelete(prod)}
                        className="w-[38px] h-[38px] rounded-xl bg-red-500/15 text-red-400 hover:bg-red-600 hover:text-white transition-colors cursor-pointer flex items-center justify-center"
                        title="Delete Product"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 4. MOBILE-FRIENDLY ADD / EDIT MODAL (BOTTOM SHEET / DRAWER) */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div 
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setIsEditModalOpen(false)}
          />

          <div className={`
            relative w-full max-w-lg min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[88vh] z-10 transition-colors
            ${darkMode ? 'bg-[#101813] text-[#E7EFEA] border border-[#223328]' : 'bg-white text-slate-900 border border-slate-200'}
          `}>
            {/* Drawer Pull Handle (Mobile) */}
            <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mt-2.5 sm:hidden" />

            {/* Modal Header */}
            <div className={`
              px-4 sm:px-6 py-3.5 border-b flex items-center justify-between shrink-0
              ${darkMode ? 'border-[#1F2E24] bg-[#142018]' : 'border-slate-100 bg-slate-50'}
            `}>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#22C55E]/10 text-[#22C55E] flex items-center justify-center">
                  {editingProduct ? <Edit3 size={15} /> : <Plus size={15} />}
                </div>
                <h3 className="font-bold text-sm sm:text-base">
                  {editingProduct ? 'Edit Vegetable' : 'Add New Vegetable'}
                </h3>
              </div>

              <button
                onClick={() => setIsEditModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 text-xs">
              {/* 1. Vegetable Name */}
              <div>
                <label className="block font-bold mb-1 opacity-90 text-[11px]">
                  Vegetable Name (e.g. Aloo, Tamatar) *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Aloo"
                  className={`w-full px-3 py-2.5 min-h-[42px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-slate-50 border-slate-300'
                  }`}
                />
              </div>

              {/* 2. Category & Base Unit */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1 opacity-90 text-[11px]">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ProductCategory)}
                    className={`w-full px-2.5 py-2.5 min-h-[42px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    {categories.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1 opacity-90 text-[11px]">
                    Base Unit
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={formBaseUnit}
                      onChange={(e) => {
                        const nextUnit = e.target.value as BaseUnitType;
                        setFormBaseUnit(nextUnit);
                        if (!isKgBaseUnit(nextUnit)) {
                          setFormGram(0);
                        }
                      }}
                      className={`flex-1 min-w-[110px] px-2.5 py-2.5 min-h-[42px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                        darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      <option value="KG">KG</option>
                      <option value="250 Gram">250 Gram</option>
                      <option value="500 Gram">500 Gram</option>
                      <option value="Piece">Piece</option>
                      <option value="50 Dana">50 Dana (50 دانہ)</option>
                      <option value="60 Dana">60 Dana (60 دانہ)</option>
                      <option value="80 Dana">80 Dana (80 دانہ)</option>
                      <option value="Dozen">Dozen</option>
                      <option value="Pack">Pack</option>
                      <option value="Bundle">Bundle</option>
                    </select>

                    {isKgBaseUnit(formBaseUnit) && (
                      <div className="flex items-center gap-1 shrink-0">
                        <label htmlFor="edit-modal-gram" className="opacity-70 text-[11px] font-bold">
                          Gram
                        </label>
                        <input
                          id="edit-modal-gram"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={999}
                          step={1}
                          value={formGram}
                          onChange={(e) =>
                            setFormGram(e.target.value === '' ? 0 : clampGram(parseInt(e.target.value, 10)))
                          }
                          className={`w-[68px] px-2 py-2.5 min-h-[42px] rounded-xl border font-mono font-bold text-base sm:text-xs tabular-nums focus:outline-none focus:border-[#22C55E] ${
                            darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-slate-50 border-slate-300'
                          }`}
                          title="Gram (0-999)"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. Pricing: Selling, Mandi Cost (Only If Permitted) */}
              <div className="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 space-y-2">
                <div className={`grid ${canSeeBuyingCosts ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
                  <div>
                    <label className="block font-bold mb-1 text-[#22C55E] text-[11px]">
                      Selling Price (Rs.) *
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      required
                      value={formSellingPrice}
                      onChange={(e) => setFormSellingPrice(Number(e.target.value))}
                      className={`w-full px-3 py-2 min-h-[42px] rounded-xl border font-mono font-bold text-base sm:text-xs tabular-nums focus:outline-none focus:border-[#22C55E] ${
                        darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>

                  {canSeeBuyingCosts && (
                    <div>
                      <label className="block font-bold mb-1 opacity-80 text-[11px]">
                        Buying Cost (Mandi Rs.)
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        value={formPurchasePrice}
                        onChange={(e) => setFormPurchasePrice(Number(e.target.value))}
                        className={`w-full px-3 py-2 min-h-[42px] rounded-xl border font-mono font-bold text-base sm:text-xs tabular-nums focus:outline-none focus:border-[#22C55E] ${
                          darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-white border-slate-300'
                        }`}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* 4. Product Image Selection: 1st Priority URL Link + Uploaded Backup */}
              <div className="space-y-3">
                {/* 1st Priority: External Image URL Link */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="font-bold text-[11px] text-[#16834A] dark:text-[#22C55E]">
                      1st Priority: Image URL Link (اول ترجیح لنک)
                    </label>
                    {customImageUrl.trim() && (
                      <button
                        type="button"
                        onClick={() => setCustomImageUrl('')}
                        className="text-[10px] font-bold text-rose-500 hover:underline cursor-pointer"
                      >
                        Clear Link
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    placeholder="https://example.com/vegetable-photo.jpg"
                    value={customImageUrl}
                    onChange={(e) => setCustomImageUrl(e.target.value)}
                    className={`w-full px-3 py-2 min-h-[42px] rounded-xl border text-base sm:text-xs font-mono focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#142018] border-[#223327] text-emerald-300' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  />
                  <p className="text-[10px] opacity-70 mt-1">
                    جب لنک موجود ہوگا تو سب سے پہلے یہی تصویر نظر آئے گی؛ لنک خالی یا ناکام ہونے پر اپلوڈ شدہ تصویر دکھائی جائے گی۔
                  </p>
                </div>

                {/* 2. Optional Gallery Upload (Saved ONLY if uploaded; otherwise lightweight 0 KB placeholder is used) */}
                <div>
                  <label className="block font-bold mb-1 opacity-90 text-[11px]">
                    2nd Priority (Optional): Gallery Photo (گیلری سے اپلوڈ — ورنہ ہلکا پلیس ہولڈر)
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-black/20 border border-white/10 shrink-0 flex items-center justify-center">
                      <img
                        src={resolveProductImage({ imageUrl: customImageUrl, uploadedImage: formImage })}
                        alt="Preview"
                        referrerPolicy="no-referrer"
                        onError={(e) => handleImageFallback(e, formImage ? getProductImageUrl(formImage) : undefined)}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 flex flex-wrap items-center gap-2">
                      <label className={`
                        inline-flex items-center gap-1.5 px-3.5 min-h-[40px] py-2 rounded-xl border text-xs sm:text-[11px] font-semibold cursor-pointer transition-all
                        ${darkMode ? 'bg-[#18261D] border-[#273B2C] hover:bg-[#203327]' : 'bg-slate-100 border-slate-200 hover:bg-slate-200'}
                      `}>
                        <Upload size={13} />
                        <span>{isUploadingImage ? 'Uploading...' : formImage ? 'Change Photo' : 'Upload from Gallery'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={isUploadingImage}
                          className="hidden"
                        />
                      </label>
                      {formImage && (
                        <button
                          type="button"
                          onClick={() => setFormImage('')}
                          className="px-3 min-h-[38px] py-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-[11px] font-bold cursor-pointer"
                        >
                          Remove Photo (Free Space)
                        </button>
                      )}
                      {customImageUrl.trim() ? (
                        <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-[#22C55E]/15 text-[#16834A] dark:text-[#22C55E]">
                          Active: URL Link (Zero Image Bloat)
                        </span>
                      ) : formImage ? (
                        <span className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-amber-500/15 text-amber-400">
                          Active: Gallery Photo (~{Math.max(1, Math.round(formImage.length / 1024))} KB)
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-400">
                          Active: Lightweight Placeholder (0 KB)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 5. In Stock Active Status Toggle */}
              <div className={`p-2.5 rounded-2xl border flex items-center justify-between ${
                darkMode ? 'bg-[#142018] border-[#223327]' : 'bg-slate-50 border-slate-200'
              }`}>
                <div>
                  <div className="font-bold text-xs">Available on Catalogue (In Stock)</div>
                  <div className="text-[10px] opacity-70">
                    Turn off when out of stock
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="w-5 h-5 accent-[#22C55E] cursor-pointer"
                />
              </div>

              {/* Bottom Sticky Action Buttons */}
              <div className="pt-2 pb-safe flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 min-h-[44px] rounded-xl text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] py-3 px-4 rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs shadow-md transition-all cursor-pointer text-center"
                >
                  {editingProduct ? 'Save Changes' : 'Add Vegetable'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. DELETE CONFIRMATION MODAL */}
      {productToDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div 
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setProductToDelete(null)}
          />
          <div className={`
            relative w-full sm:max-w-xs min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-2xl p-5 pb-safe shadow-2xl z-10 space-y-3.5 text-center transition-colors
            ${darkMode ? 'bg-[#101813] text-white border border-[#223328]' : 'bg-white text-slate-900 border border-slate-200'}
          `}>
            <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mb-1 sm:hidden" />
            <div className="w-11 h-11 rounded-full bg-red-500/10 text-red-500 mx-auto flex items-center justify-center">
              <AlertTriangle size={22} />
            </div>

            <h3 className="font-bold text-base sm:text-sm">
              Delete Product?
            </h3>

            <p className="text-xs text-slate-400">
              Are you sure you want to delete <strong className="text-slate-900 dark:text-white">{productToDelete.name}</strong>?
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-2 pb-2 sm:pb-0">
              <button
                onClick={() => setProductToDelete(null)}
                className="min-h-[44px] py-2 px-3 rounded-xl text-xs font-semibold text-slate-400 border border-slate-300 dark:border-slate-700 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="min-h-[44px] py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. CATEGORY MANAGEMENT MODAL */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div 
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setIsCategoryModalOpen(false)}
          />
          <div className={`
            relative w-full sm:max-w-sm min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-2xl p-5 pb-safe shadow-2xl z-10 space-y-4 transition-colors max-h-[90vh] flex flex-col
            ${darkMode ? 'bg-[#101813] text-white border border-[#223328]' : 'bg-white text-slate-900 border border-slate-200'}
          `}>
            <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto -mt-1 sm:hidden shrink-0" />
            <div className="flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-[#22C55E] flex items-center justify-center">
                  <FolderPlus size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Manage Categories</h3>
                  <p className="text-[11px] text-slate-400">Add or remove product categories</p>
                </div>
              </div>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Add New Category Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (addCategory(newCategoryName)) {
                  setNewCategoryName('');
                }
              }}
              className="flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                placeholder="New Category (e.g. Fresh Meat)..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className={`flex-1 min-w-0 px-3 py-2 min-h-[42px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                  darkMode ? 'bg-[#142018] border-[#223327] text-white placeholder-slate-500' : 'bg-slate-50 border-slate-300'
                }`}
              />
              <button
                type="submit"
                className="px-4 min-h-[42px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-bold text-xs shrink-0 cursor-pointer shadow-xs"
              >
                Add
              </button>
            </form>

            {/* Existing Categories List */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1 flex-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Existing Categories ({categories.length})
              </label>
              {categories.map((cat) => {
                const count = products.filter(p => p.category === cat).length;
                return (
                  <div 
                    key={cat}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-xs ${
                      darkMode ? 'bg-[#152119] border-[#203024]' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold truncate">{cat}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-400 shrink-0 tabular-nums">
                        {count} items
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCategory(cat)}
                      className="text-red-400 hover:text-red-300 w-9 h-9 flex items-center justify-center rounded-xl hover:bg-red-500/10 cursor-pointer transition-colors"
                      title={`Remove ${cat}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 pb-2 sm:pb-0 border-t border-slate-100 dark:border-white/5 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="w-full sm:w-auto px-5 min-h-[42px] rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. TODAY'S RATE LIST SHARE MODAL */}
      <DailyRateListModal
        isOpen={isRateListModalOpen}
        onClose={() => setIsRateListModalOpen(false)}
      />
    </div>
  );
};
