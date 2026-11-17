import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  Search,
  Phone,
  MapPin,
  Edit3,
  Trash2,
  X,
  Check,
  Building2
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Customer } from '../../types';

export const RegularCustomersView: React.FC = () => {
  const { customers, addCustomer, updateCustomer, deleteCustomer, darkMode, showToast } = useStore();
  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('Lahore');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.area.toLowerCase().includes(q) ||
        (c.notes && c.notes.toLowerCase().includes(q))
    );
  }, [customers, search]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setName('');
    setPhone('');
    setArea('Lahore');
    setAddress('');
    setNotes('');
    setIsFormOpen(true);
  };

  const openEditModal = (cust: Customer) => {
    setEditingCustomer(cust);
    setName(cust.name);
    setPhone(cust.phone);
    setArea(cust.area || 'Lahore');
    setAddress(cust.address || '');
    setNotes(cust.notes || '');
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      showToast('Please enter customer name and mobile number', 'error');
      return;
    }

    if (editingCustomer) {
      updateCustomer(editingCustomer.id, {
        name: name.trim(),
        phone: phone.trim(),
        whatsapp: phone.trim(),
        area: area.trim() || 'Lahore',
        address: address.trim() || area.trim() || 'Lahore',
        notes: notes.trim()
      });
    } else {
      addCustomer({
        name: name.trim(),
        phone: phone.trim(),
        whatsapp: phone.trim(),
        area: area.trim() || 'Lahore',
        address: address.trim() || area.trim() || 'Lahore',
        notes: notes.trim()
      });
    }

    setIsFormOpen(false);
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden min-w-0 space-y-4">
      {/* Header & Add Action */}
      <div className={`
        w-full max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3
        ${darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'}
      `}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-[#22C55E] flex items-center justify-center shrink-0">
            <Building2 size={20} />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-black tracking-tight truncate">
              Regular Customers &amp; Hotels ({customers.length})
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-400">
              Saved customers auto-fill their Name, Number &amp; Address when creating a new bill.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs shadow-sm transition-all cursor-pointer shrink-0"
        >
          <UserPlus size={15} />
          <span>Add Regular Customer</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search regular customers by name, hotel, phone, or area..."
          className={`w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
            darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}
        />
      </div>

      {/* Customer Cards Grid */}
      {filteredCustomers.length === 0 ? (
        <div className={`w-full max-w-full overflow-x-hidden min-w-0 p-10 rounded-2xl border text-center text-xs text-slate-400 ${
          darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200'
        }`}>
          No regular customers found. Click &quot;Add Regular Customer&quot; to save frequent hotels or clients.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
          {filteredCustomers.map((cust) => (
            <div
              key={cust.id}
              className={`w-full max-w-full overflow-x-hidden min-w-0 p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
              }`}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-black text-sm truncate text-slate-900 dark:text-white">
                      {cust.name}
                    </h4>
                    <div className="flex items-center gap-1.5 text-xs text-[#16834A] dark:text-[#22C55E] font-mono font-bold mt-0.5">
                      <Phone size={12} />
                      <span>{cust.phone}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-[11px] font-bold text-slate-400">
                      {cust.totalOrders || 0} Orders
                    </div>
                    <div className="text-xs font-black text-emerald-500">
                      Rs. {Number(cust.totalSpent || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <MapPin size={13} className="shrink-0 mt-0.5" />
                  <span className="line-clamp-2">
                    {cust.address}{cust.area && !cust.address.toLowerCase().includes(cust.area.toLowerCase()) ? `, ${cust.area}` : ''}
                  </span>
                </div>

                {cust.notes && (
                  <p className="text-[11px] text-slate-400 italic line-clamp-1">
                    {cust.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => openEditModal(cust)}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border font-bold text-xs cursor-pointer ${
                    darkMode
                      ? 'border-[#25382B] bg-[#17231B] hover:border-[#22C55E]/50 text-slate-200'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Edit3 size={13} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteCustomer(cust.id)}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold text-xs cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Regular Customer Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => setIsFormOpen(false)}
        >
          <div
            className={`w-full max-w-md min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden ${
              darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mt-2.5 sm:hidden" />

            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-base font-black">
                {editingCustomer ? 'Edit Regular Customer' : 'Add Regular Customer / Hotel'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-5 pb-safe space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Customer / Hotel Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Al-Noor Hotel / Haji Aslam"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Phone / WhatsApp *</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    placeholder="0300-1234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border font-mono text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Area / Location</label>
                  <input
                    type="text"
                    placeholder="e.g. Multan Chungi / Johar Town"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Full Delivery Address *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Shop / House #, Street, Block, Lahore"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] resize-none ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Daily morning 7 AM hotel order"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 min-h-[40px] rounded-xl border border-white/15 text-slate-400 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Check size={14} />
                  <span>{editingCustomer ? 'Update Customer' : 'Save Customer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
