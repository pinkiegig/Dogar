import React, { useState } from 'react';
import { 
  Boxes, 
  Search, 
  Plus, 
  Minus, 
  AlertTriangle, 
  Trash2, 
  ArrowDownRight, 
  ArrowUpRight, 
  History, 
  CheckCircle2, 
  RefreshCw 
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { InventoryMovementType } from '../../types';

export const InventoryManagement: React.FC = () => {
  const { products, inventoryMovements, adjustStock } = useStore();
  const [search, setSearch] = useState('');
  const [viewTab, setViewTab] = useState<'stock' | 'movements' | 'lowStock'>('stock');

  // Manual Adjustment Modal
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || '');
  const [adjustType, setAdjustType] = useState<InventoryMovementType>('Stock In');
  const [adjustQty, setAdjustQty] = useState<number>(5);
  const [adjustNotes, setAdjustNotes] = useState<string>('');

  const selectedProduct = products.find(p => p.id === selectedProductId);

  const lowStockProducts = products.filter(p => p.currentStock <= p.minStockAlert);

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || adjustQty <= 0) return;

    // Positive or negative based on type
    const multiplier = (adjustType === 'Damaged' || adjustType === 'Wastage' || adjustType === 'Sale') ? -1 : 1;
    adjustStock(selectedProductId, adjustQty * multiplier, adjustType, adjustNotes);

    setIsAdjustModalOpen(false);
    setAdjustNotes('');
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    (p.urduName && p.urduName.includes(search)) ||
    p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <Boxes size={15} />
            <span>Warehouse & Dispatch Inventory</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Inventory & Stock Control
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time stock balance, mandi harvest replenishment, wastage logs, and automatic POS deductions.
          </p>
        </div>

        <button
          onClick={() => {
            if (products.length > 0) setSelectedProductId(products[0].id);
            setIsAdjustModalOpen(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus size={16} />
          <span>Record Stock In / Wastage</span>
        </button>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#E2E8E5]">
          <button
            onClick={() => setViewTab('stock')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              viewTab === 'stock' ? 'bg-[#16834A] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Current Stock ({products.length})
          </button>
          <button
            onClick={() => setViewTab('lowStock')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              viewTab === 'lowStock' ? 'bg-[#E7473D] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Low Stock Alerts</span>
            {lowStockProducts.length > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${viewTab === 'lowStock' ? 'bg-white text-[#E7473D]' : 'bg-red-100 text-[#E7473D]'}`}>
                {lowStockProducts.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setViewTab('movements')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              viewTab === 'movements' ? 'bg-[#16834A] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History size={14} />
            <span>Audit History ({inventoryMovements.length})</span>
          </button>
        </div>

        {viewTab === 'stock' && (
          <div className="relative max-w-xs w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search stock..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-white border border-[#E2E8E5] focus:border-[#16834A] rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 outline-none"
            />
          </div>
        )}
      </div>

      {/* Main Stock Table */}
      {viewTab === 'stock' && (
        <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F4F7F5]/60 text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#E2E8E5]">
                  <th className="py-3 px-4 font-bold">Vegetable Name</th>
                  <th className="py-3 px-4 font-bold">SKU</th>
                  <th className="py-3 px-4 font-bold">Category</th>
                  <th className="py-3 px-4 font-bold">Current Balance</th>
                  <th className="py-3 px-4 font-bold">Minimum Alert Level</th>
                  <th className="py-3 px-4 font-bold">Stock Status</th>
                  <th className="py-3 px-4 font-bold text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map(prod => {
                  const isLow = prod.currentStock <= prod.minStockAlert;
                  return (
                    <tr key={prod.id} className="hover:bg-[#F4F7F5]/40 transition-colors">
                      <td className="py-3 px-4 font-bold text-[#202923]">
                        {prod.name}
                        {prod.urduName && (
                          <span className="text-slate-400 font-normal ml-1.5">({prod.urduName})</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">{prod.sku}</td>
                      <td className="py-3 px-4 text-slate-600">{prod.category}</td>
                      <td className="py-3 px-4 font-extrabold text-sm tabular-nums text-slate-800">
                        {prod.currentStock} {prod.baseUnit}
                      </td>
                      <td className="py-3 px-4 text-slate-500 tabular-nums">
                        {prod.minStockAlert} {prod.baseUnit}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold ${
                          prod.currentStock <= 0 
                            ? 'bg-red-100 text-red-800' 
                            : isLow 
                              ? 'bg-amber-100 text-amber-800' 
                              : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {prod.currentStock <= 0 ? 'Out of Stock' : isLow ? 'Low Stock' : 'Optimal'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => {
                            setSelectedProductId(prod.id);
                            setIsAdjustModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#E2E8E5] text-slate-700 hover:text-[#16834A] hover:bg-[#F4F7F5] font-semibold text-xs transition-colors"
                        >
                          Adjust
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Low Stock View */}
      {viewTab === 'lowStock' && (
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-[#E7473D] flex items-center gap-2">
                <AlertTriangle size={18} />
                <span>Vegetables Requiring Replenishment</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                These vegetables are below minimum safe operating levels for morning dispatches.
              </p>
            </div>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              <CheckCircle2 size={36} className="mx-auto text-emerald-500 mb-2" />
              <p className="font-semibold text-slate-700">All vegetables have healthy inventory levels!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {lowStockProducts.map(p => (
                <div key={p.id} className="p-4 rounded-xl border border-red-200 bg-red-50/50 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 block mb-1">
                      Critical Threshold
                    </span>
                    <h4 className="font-bold text-[#202923] text-sm">{p.name}</h4>
                    <p className="text-xs text-slate-600 mt-1">
                      Current stock: <b className="text-[#E7473D]">{p.currentStock} {p.baseUnit}</b> (Minimum alert set at {p.minStockAlert} {p.baseUnit})
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedProductId(p.id);
                      setAdjustType('Stock In');
                      setIsAdjustModalOpen(true);
                    }}
                    className="mt-3 w-full py-2 rounded-lg bg-[#16834A] hover:bg-[#126B3C] text-white font-bold text-xs"
                  >
                    + Replenish Stock
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Audit History Log */}
      {viewTab === 'movements' && (
        <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden shadow-2xs">
          <div className="p-4 border-b border-[#E2E8E5] flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#202923]">Stock Movement Audit Log</h3>
            <span className="text-xs text-slate-400">Tracking sales, purchases, and wastage</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F4F7F5]/60 text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#E2E8E5]">
                  <th className="py-3 px-4 font-bold">Timestamp</th>
                  <th className="py-3 px-4 font-bold">Vegetable</th>
                  <th className="py-3 px-4 font-bold">Movement Type</th>
                  <th className="py-3 px-4 font-bold">Quantity</th>
                  <th className="py-3 px-4 font-bold">Reference / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventoryMovements.map(mov => (
                  <tr key={mov.id} className="hover:bg-[#F4F7F5]/40 transition-colors">
                    <td className="py-3 px-4 text-slate-500">
                      {new Date(mov.date).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-800">{mov.productName}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        mov.type === 'Sale' 
                          ? 'bg-blue-100 text-blue-800' 
                          : mov.type === 'Purchase' || mov.type === 'Initial Stock' || mov.type === 'Stock In'
                            ? 'bg-emerald-100 text-emerald-800' 
                            : 'bg-red-100 text-red-800'
                      }`}>
                        {mov.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold tabular-nums">
                      <span className={mov.quantity < 0 ? 'text-[#E7473D]' : 'text-[#16834A]'}>
                        {mov.quantity > 0 ? `+${mov.quantity}` : mov.quantity} {mov.unit}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">{mov.notes || mov.referenceId || 'Manual Adjustment'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {isAdjustModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <Boxes size={16} className="text-[#16834A]" />
                <span>Adjust Vegetable Inventory</span>
              </h3>
              <button 
                onClick={() => setIsAdjustModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Select Product *</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Current: {p.currentStock} {p.baseUnit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Adjustment Type *</label>
                <select
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value as InventoryMovementType)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-semibold"
                >
                  <option value="Stock In">Stock In (+ Replenish from farm/mandi)</option>
                  <option value="Stock Out">Stock Out (- Manual Deduction)</option>
                  <option value="Wastage">Wastage (- Trimming / Rotten Loss)</option>
                  <option value="Damaged">Damaged Produce (- Transit Damage)</option>
                  <option value="Adjustment">Audit Count Adjustment</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">
                  Quantity ({selectedProduct?.baseUnit || 'KG'}) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(Number(e.target.value))}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Reason / Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Badami bagh morning van extra crates, or leafy greens wilted"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAdjustModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold"
                >
                  Confirm Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
