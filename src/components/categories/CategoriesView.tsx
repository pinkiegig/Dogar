import React from 'react';
import { Tag, Carrot, Apple, Sparkles, Layers, ShoppingBag, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ProductCategory } from '../../types';

export const CategoriesView: React.FC = () => {
  const { products, setActiveTab } = useStore();

  const CATEGORY_LIST: { name: ProductCategory; description: string; icon: any; color: string }[] = [
    { name: 'Vegetables', description: 'Daily fresh farm cooking vegetables: tomatoes, potatoes, onions, cucumbers, gourds', icon: Carrot, color: 'bg-emerald-50 text-[#16834A]' },
    { name: 'Leafy Vegetables', description: 'Fresh green bundles: organic spinach (palak), coriander (dhaniya), mint (podina), fenugreek (methi)', icon: Sparkles, color: 'bg-green-50 text-green-700' },
    { name: 'Dry Vegetables', description: 'Storable dry vegetables: onions, garlic, ginger, shallots, dry chilies', icon: Layers, color: 'bg-amber-50 text-amber-700' },
    { name: 'Spices', description: 'Desi spices and fresh aromatics: green chilies, ginger, garlic bulbs, whole spices', icon: Tag, color: 'bg-red-50 text-red-600' },
    { name: 'Fruits', description: 'Seasonal Pakistani orchard fruits: seasonal citrus, apples, bananas, pomegranates', icon: Apple, color: 'bg-orange-50 text-orange-600' },
    { name: 'Pickles', description: 'Traditional homemade Punjabi mango, lemon, and mixed pickles (Achar) in mustard oil', icon: ShoppingBag, color: 'bg-yellow-50 text-yellow-800' },
    { name: 'Grocery', description: 'Pantry essentials and grocery items for household restocking', icon: ShoppingBag, color: 'bg-blue-50 text-blue-700' },
    { name: 'Other Products', description: 'Seasonal and specialty food products', icon: Layers, color: 'bg-slate-50 text-slate-700' },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <Tag size={15} />
            <span>Product Catalog Architecture</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Categories
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Produce categories designed for fast morning retail POS search and customer selection.
          </p>
        </div>

        <button
          onClick={() => setActiveTab('products')}
          className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer shrink-0"
        >
          <span>View All Products</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Categories Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {CATEGORY_LIST.map((cat) => {
          const count = products.filter(p => p.category === cat.name).length;
          const Icon = cat.icon;

          return (
            <div 
              key={cat.name}
              className="bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs flex flex-col justify-between space-y-4 hover:border-[#16834A]/40 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${cat.color}`}>
                    <Icon size={22} />
                  </div>
                  <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#F4F7F5] text-slate-700">
                    {count} {count === 1 ? 'Product' : 'Products'}
                  </span>
                </div>

                <h3 className="font-bold text-[#202923] text-base">{cat.name}</h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  {cat.description}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  onClick={() => setActiveTab('pos')}
                  className="text-xs font-bold text-[#16834A] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Open in POS</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
