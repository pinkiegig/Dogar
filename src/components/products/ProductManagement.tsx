import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  Carrot, 
  AlertTriangle, 
  Check, 
  X, 
  Image as ImageIcon,
  CheckCircle2,
  Package,
  Layers,
  ArrowUpDown,
  Upload,
  Camera,
  RefreshCw
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Product, ProductCategory, BaseUnitType } from '../../types';
import { 
  getProductImageUrl,
  getStoredGalleryImage,
  resolveProductImage,
  resolveProductFallbackImage,
  handleImageFallback, 
  uploadImageToServerOrCompress, 
  PRESET_IMAGE_OPTIONS 
} from '../../utils/imageUtils';

const CATEGORIES: ProductCategory[] = [
  'Vegetables',
  'Fruits',
  'Dry Vegetables',
  'Leafy Vegetables',
  'Spices',
  'Grocery',
  'Pickles',
  'Other Products'
];

const PRESET_IMAGES = PRESET_IMAGE_OPTIONS;
import { sortProductsBySales, getProductSalesCount, formatSalesLabel } from '../../utils/productUtils';

export const ProductManagement: React.FC = () => {
  const { products, orders, addProduct, updateProduct, deleteProduct, currentUser, adjustStock, showToast } = useStore();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  
  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [quickStockProduct, setQuickStockProduct] = useState<Product | null>(null);
  const [quickStockQty, setQuickStockQty] = useState<number>(10);
  const [quickStockType, setQuickStockType] = useState<'Stock In' | 'Wastage'>('Stock In');

  // Form states
  const [name, setName] = useState('');
  const [urduName, setUrduName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Vegetables');
  const [sku, setSku] = useState('');
  const [purchasePrice, setPurchasePrice] = useState<number>(50);
  const [sellingPrice, setSellingPrice] = useState<number>(80);
  const [baseUnit, setBaseUnit] = useState<BaseUnitType>('KG');
  const [currentStock, setCurrentStock] = useState<number>(50);
  const [minStockAlert, setMinStockAlert] = useState<number>(15);
  const [image, setImage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState<boolean>(true);

  const openCreateModal = () => {
    setEditingProduct(null);
    setName('');
    setUrduName('');
    setCategory('Vegetables');
    setSku(`DS-PROD-${Math.floor(100 + Math.random() * 900)}`);
    setPurchasePrice(50);
    setSellingPrice(80);
    setBaseUnit('KG');
    setCurrentStock(50);
    setMinStockAlert(15);
    setImage('');
    setImageUrl('');
    setDescription('');
    setIsActive(true);
    setIsModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setUrduName(p.urduName || '');
    setCategory(p.category);
    setSku(p.sku);
    setPurchasePrice(p.purchasePrice);
    setSellingPrice(p.sellingPrice);
    setBaseUnit(p.baseUnit);
    setCurrentStock(p.currentStock);
    setMinStockAlert(p.minStockAlert);
    setImage(getStoredGalleryImage(p));
    setImageUrl(p.imageUrl || '');
    setDescription(p.description);
    setIsActive(p.isActive !== false);
    setIsModalOpen(true);
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('براہ کرم تصویر والی فائل منتخب کریں (Please select an image file)', 'error');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      showToast('تصویر کا سائز 15MB سے کم ہونا چاہیے', 'error');
      return;
    }

    uploadImageToServerOrCompress(file, name || editingProduct?.name || 'product')
      .then((uploadedPath) => {
        setImage(uploadedPath);
        showToast('کسٹم تصویر کامیابی سے لوڈ ہو گئی! (Custom image uploaded)');
      })
      .catch((err) => {
        console.error('Image upload error:', err);
        showToast('تصویر اپلوڈ کرنے میں مسئلہ پیش آیا', 'error');
      });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const galleryPhoto = image.trim();
    const cleanLink = imageUrl.trim();
    if (editingProduct) {
      updateProduct(editingProduct.id, {
        name,
        urduName,
        category,
        sku,
        purchasePrice,
        sellingPrice,
        baseUnit,
        currentStock,
        minStockAlert,
        imageUrl: cleanLink,
        image: '',
        uploadedImage: galleryPhoto,
        description,
        isActive
      });
    } else {
      addProduct({
        name,
        urduName,
        category,
        sku,
        purchasePrice,
        sellingPrice,
        baseUnit,
        currentStock,
        minStockAlert,
        imageUrl: cleanLink,
        image: '',
        uploadedImage: galleryPhoto,
        description,
        isActive
      });
    }
    setIsModalOpen(false);
  };

  const handleDeleteClick = (prod: Product) => {
    if (!currentUser || currentUser.role === 'Staff' || currentUser.role === 'Customer') {
      showToast('Staff accounts do not have permission to delete catalog items.', 'error');
      return;
    }
    setProductToDelete(prod);
  };

  const confirmDelete = () => {
    if (productToDelete) {
      deleteProduct(productToDelete.id);
      setProductToDelete(null);
    }
  };

  const handleQuickStockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickStockProduct || quickStockQty <= 0) return;
    const diff = quickStockType === 'Stock In' ? quickStockQty : -quickStockQty;
    adjustStock(quickStockProduct.id, diff, quickStockType, `Quick inventory adjustment: ${quickStockType}`);
    setQuickStockProduct(null);
  };

  const handleToggleActive = (prod: Product) => {
    updateProduct(prod.id, { isActive: !prod.isActive });
    showToast(`${prod.name} marked as ${!prod.isActive ? 'Active' : 'Archived'}`);
  };

  const salesSorted = sortProductsBySales(products, orders);
  const filtered = salesSorted.filter(p => {
    const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesSearch = !search || 
      p.name.toLowerCase().includes(search.toLowerCase()) || 
      (p.urduName && p.urduName.includes(search)) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Product Catalog & Management
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage Dogar Sabzi vegetable catalog, categories, pricing, stock thresholds, and live availability.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus size={16} />
          <span>Add New Product</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative w-full md:max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search product by name, Urdu title, or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#F4F7F5] border border-transparent focus:border-[#16834A] rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto scrollbar-none pb-1 md:pb-0">
          <button
            onClick={() => setSelectedCategory('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === 'All' ? 'bg-[#16834A] text-white' : 'bg-[#F4F7F5] text-slate-600 hover:bg-slate-200'
            }`}
          >
            All ({products.length})
          </button>
          {CATEGORIES.map(c => (
            <button
              key={c}
              onClick={() => setSelectedCategory(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === c ? 'bg-[#16834A] text-white' : 'bg-[#F4F7F5] text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F4F7F5]/60 text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#E2E8E5]">
                <th className="py-3 px-4 font-bold">Product</th>
                <th className="py-3 px-4 font-bold">Category</th>
                <th className="py-3 px-4 font-bold">SKU</th>
                <th className="py-3 px-4 font-bold">Purchase Rate</th>
                <th className="py-3 px-4 font-bold">Selling Price</th>
                <th className="py-3 px-4 font-bold">Current Stock</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(prod => {
                const isLow = prod.currentStock <= prod.minStockAlert;
                return (
                  <tr key={prod.id} className="hover:bg-[#F4F7F5]/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img 
                          src={resolveProductImage(prod)} 
                          alt={prod.name} 
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-xl object-cover bg-slate-100 shrink-0" 
                          onError={(e) => handleImageFallback(e, resolveProductFallbackImage(prod))}
                        />
                        <div>
                          <div className="font-bold text-[#202923]">{prod.name}</div>
                          {prod.urduName && (
                            <div className="text-[11px] text-slate-500 font-medium">{prod.urduName}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-medium">{prod.category}</td>
                    <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">{prod.sku}</td>
                    <td className="py-3 px-4 font-semibold text-slate-600 tabular-nums">Rs. {prod.purchasePrice}</td>
                    <td className="py-3 px-4 font-bold text-[#16834A] tabular-nums">
                      Rs. {prod.sellingPrice} /{prod.baseUnit}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 font-bold">
                          <span className={isLow ? 'text-[#E7473D]' : 'text-slate-800'}>
                            {prod.currentStock} {prod.baseUnit}
                          </span>
                          {isLow && <AlertTriangle size={13} className="text-[#E7473D]" />}
                        </div>
                        <button
                          onClick={() => {
                            setQuickStockProduct(prod);
                            setQuickStockQty(10);
                            setQuickStockType('Stock In');
                          }}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-[#16834A] hover:bg-emerald-100 font-semibold cursor-pointer"
                          title="Quick Stock Adjustment"
                        >
                          ± Adjust
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleActive(prod)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                          prod.isActive ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                        title="Click to toggle status"
                      >
                        {prod.isActive ? 'Active' : 'Archived'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEditModal(prod)}
                          className="p-1.5 rounded-lg border border-[#E2E8E5] text-slate-600 hover:text-[#16834A] hover:bg-emerald-50 transition-colors cursor-pointer"
                          title="Edit Product"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(prod)}
                          className="p-1.5 rounded-lg border border-[#E2E8E5] text-slate-600 hover:text-[#E7473D] hover:bg-red-50 transition-colors cursor-pointer"
                          title="Delete Product"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5] my-8">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E5]">
              <h3 className="text-base font-bold text-[#202923] flex items-center gap-2">
                <Carrot size={18} className="text-[#16834A]" />
                <span>{editingProduct ? 'Edit Vegetable' : 'Add New Vegetable / Product'}</span>
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Product Name (English) *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Red Tomatoes (Tamatar)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Urdu Name (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. ٹماٹر"
                    value={urduName}
                    onChange={(e) => setUrduName(e.target.value)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                  >
                    {CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">SKU / Code *</label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Base Unit *</label>
                  <select
                    value={baseUnit}
                    onChange={(e) => setBaseUnit(e.target.value as any)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                  >
                    <option value="KG">KG (Kilogram)</option>
                    <option value="1 Gram">1 Gram</option>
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Purchase Rate / Cost (PKR) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(Number(e.target.value))}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Customer Selling Price (PKR) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Number(e.target.value))}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-[#16834A] font-extrabold outline-none tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Initial Stock ({baseUnit}) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={currentStock}
                    onChange={(e) => setCurrentStock(Number(e.target.value))}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Low Stock Warning Alert ({baseUnit})</label>
                  <input
                    type="number"
                    min="1"
                    value={minStockAlert}
                    onChange={(e) => setMinStockAlert(Number(e.target.value))}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                  />
                </div>
              </div>

              {/* Produce Photo: 1st Priority URL Link, 2nd Uploaded Backup, 3rd Presets */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-slate-700 font-bold">
                    Produce Photo / سبزی یا پروڈکٹ کی تصویر
                  </label>
                  {imageUrl.trim() ? (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      1st Priority: URL Link (0 KB DB)
                    </span>
                  ) : image ? (
                    <span className="text-[10px] text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      Gallery Photo (~{Math.max(1, Math.round(image.length / 1024))} KB)
                    </span>
                  ) : (
                    <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Lightweight Placeholder (0 KB)
                    </span>
                  )}
                </div>

                {/* 1. First Priority External URL Link */}
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-[#16834A]">
                      1st Priority: Image URL Link (اول ترجیح لنک)
                    </label>
                    {imageUrl.trim() && (
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Clear Link
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    placeholder="https://example.com/your-image.jpg"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="w-full bg-white border border-emerald-300 focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-mono text-xs"
                  />
                  <p className="text-[10px] text-slate-500">
                    جب لنک موجود ہوگا تو صرف یہی تصویر لوڈ ہوگی؛ لنک نہ ہونے پر گیلری تصویر یا ہلکا پلیس ہولڈر دکھے گا۔
                  </p>
                </div>

                {/* 2. Optional Gallery Upload */}
                <div className="bg-[#F4F7F5] border border-dashed border-[#16834A]/40 hover:border-[#16834A] rounded-2xl p-3.5 transition-colors">
                  <div className="flex flex-col sm:flex-row items-center gap-3.5">
                    {/* Live Preview Thumbnail */}
                    <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-white border border-[#E2E8E5] shrink-0 shadow-2xs flex items-center justify-center">
                      <img 
                        src={resolveProductImage({ imageUrl, uploadedImage: image })} 
                        alt="Product preview" 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => handleImageFallback(e, image ? getProductImageUrl(image) : undefined)}
                      />
                    </div>

                    {/* Upload Controls */}
                    <div className="flex-1 text-center sm:text-left space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                        <label 
                          htmlFor="product-image-upload"
                          className="px-3.5 py-1.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                        >
                          <Upload size={14} />
                          <span>{image ? 'Change Gallery Image' : 'Upload from Gallery (Optional)'}</span>
                        </label>
                        <input
                          id="product-image-upload"
                          type="file"
                          accept="image/*"
                          onChange={handleImageFileUpload}
                          className="hidden"
                        />

                        {image && (
                          <button
                            type="button"
                            onClick={() => setImage('')}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                          >
                            Remove & Use Placeholder
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        موبائل گیلری سے صرف ضرورت پڑنے پر اپلوڈ کریں؛ ورنہ ہلکا پلیس ہولڈر زیرو اسپیس میں کام کرے گا۔
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3. Preset High-Res Photos */}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 mb-1.5 block">
                    Or pick backup from Dogar Sabzi catalog presets:
                  </span>
                  <div className="grid grid-cols-4 gap-2 mb-2">
                    {PRESET_IMAGES.map((preset) => (
                      <button
                        type="button"
                        key={preset.label}
                        onClick={() => setImage(preset.path)}
                        className={`p-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                          image === preset.path ? 'border-[#16834A] bg-emerald-50 ring-2 ring-[#16834A]' : 'border-[#E2E8E5] hover:bg-slate-50'
                        }`}
                      >
                        <img src={getProductImageUrl(preset.path)} alt={preset.label} className="w-full h-12 object-cover rounded-lg mb-1" />
                        <span className="text-[10px] font-semibold text-slate-700 block truncate">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Description & Quality Notes</label>
                <textarea
                  rows={2}
                  placeholder="Fresh farm produce specifications..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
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
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (Replaces native confirm()) */}
      {productToDelete && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-[#E7473D] flex items-center justify-center mx-auto">
              <Trash2 size={24} />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900">Remove from Catalog?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to delete <b className="text-slate-800">{productToDelete.name}</b> ({productToDelete.sku})? Past sales and order records referencing this item will remain intact.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setProductToDelete(null)}
                className="flex-1 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Keep Item
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 py-2.5 rounded-xl bg-[#E7473D] hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Stock Adjustment Modal */}
      {quickStockProduct && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-slate-900">Quick Stock Adjustment</h3>
              <button 
                onClick={() => setQuickStockProduct(null)} 
                className="w-7 h-7 rounded-lg border border-[#E2E8E5] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#F4F7F5] p-3 rounded-xl text-xs space-y-1">
              <div className="font-bold text-slate-800">{quickStockProduct.name}</div>
              <div className="text-slate-500 flex justify-between">
                <span>Current Stock:</span>
                <span className="font-bold text-[#16834A]">{quickStockProduct.currentStock} {quickStockProduct.baseUnit}</span>
              </div>
            </div>

            <form onSubmit={handleQuickStockSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Adjustment Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickStockType('Stock In')}
                    className={`py-2 rounded-xl font-bold cursor-pointer transition-all ${
                      quickStockType === 'Stock In' ? 'bg-[#16834A] text-white shadow-xs' : 'bg-[#F4F7F5] text-slate-700'
                    }`}
                  >
                    + Stock In (Mandi)
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickStockType('Wastage')}
                    className={`py-2 rounded-xl font-bold cursor-pointer transition-all ${
                      quickStockType === 'Wastage' ? 'bg-[#E7473D] text-white shadow-xs' : 'bg-[#F4F7F5] text-slate-700'
                    }`}
                  >
                    - Wastage / Spoilage
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Quantity ({quickStockProduct.baseUnit}) *</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  required
                  value={quickStockQty}
                  onChange={(e) => setQuickStockQty(Number(e.target.value))}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-sm font-bold text-slate-900 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuickStockProduct(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold cursor-pointer"
                >
                  Apply Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
