import React, { useState } from 'react';
import { 
  Store, 
  Plus, 
  Phone, 
  MapPin, 
  Search, 
  DollarSign, 
  FileText,
  CreditCard,
  Printer,
  X,
  CheckCircle2,
  Calendar,
  AlertTriangle
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Supplier, PaymentMethod } from '../../types';

export const SupplierManagement: React.FC = () => {
  const { suppliers, addSupplier, recordSupplierPayment } = useStore();
  const [search, setSearch] = useState('');
  
  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [payoutSupplier, setPayoutSupplier] = useState<Supplier | null>(null);
  const [statementSupplier, setStatementSupplier] = useState<Supplier | null>(null);

  // New Supplier form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [mandiLocation, setMandiLocation] = useState('Badami Bagh Sabzi Mandi, Lahore');
  const [notes, setNotes] = useState('');

  // Payout form
  const [payoutAmount, setPayoutAmount] = useState<number>(0);
  const [payoutMethod, setPayoutMethod] = useState<PaymentMethod>('Cash');
  const [payoutRef, setPayoutRef] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone) return;

    addSupplier({
      name,
      phone,
      mandiLocation,
      notes
    });

    setIsAddModalOpen(false);
    setName('');
    setPhone('');
    setNotes('');
  };

  const handleOpenPayout = (supplier: Supplier) => {
    setPayoutSupplier(supplier);
    setPayoutAmount(supplier.outstandingPayable > 0 ? supplier.outstandingPayable : 0);
    setPayoutMethod('Cash');
    setPayoutRef(`MANDI-PAY-${Date.now().toString().slice(-4)}`);
    setPayoutNotes('Consignment settlement');
  };

  const handlePayoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutSupplier || payoutAmount <= 0) return;

    recordSupplierPayment(
      payoutSupplier.id,
      payoutAmount,
      payoutMethod,
      payoutRef,
      payoutNotes
    );

    setPayoutSupplier(null);
  };

  const filtered = suppliers.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.phone.includes(search) || 
    s.mandiLocation.toLowerCase().includes(search.toLowerCase())
  );

  // Aggregated totals
  const totalPurchases = suppliers.reduce((sum, s) => sum + s.totalPurchasedAmount, 0);
  const totalPayables = suppliers.reduce((sum, s) => sum + s.outstandingPayable, 0);
  const totalPaid = suppliers.reduce((sum, s) => sum + s.totalPaidAmount, 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <Store size={15} />
            <span>Mandi Wholesale Network</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Suppliers & Commission Agents (Arati)
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Directory of Badami Bagh Mandi stalls, Okara farm growers, and wholesale spice importers with double-entry payables.
          </p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus size={16} />
          <span>Add New Supplier</span>
        </button>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Active Mandi Agents
          </span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">
            {suppliers.length}
          </span>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Badami Bagh & Okara stalls</span>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Total Purchased
          </span>
          <span className="text-2xl font-black text-[#16834A] mt-1 block tabular-nums">
            Rs. {totalPurchases.toLocaleString()}
          </span>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Wholesale vegetable bulk</span>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Outstanding Payable
          </span>
          <span className="text-2xl font-black text-[#E7473D] mt-1 block tabular-nums">
            Rs. {totalPayables.toLocaleString()}
          </span>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Pending arat settlements</span>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Total Paid Out
          </span>
          <span className="text-2xl font-black text-slate-800 mt-1 block tabular-nums">
            Rs. {totalPaid.toLocaleString()}
          </span>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Settled via Cash / Bank</span>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 flex items-center justify-between gap-3 shadow-2xs">
        <div className="relative w-full max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search supplier name, phone, or mandi shed..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#F4F7F5] border border-transparent focus:border-[#16834A] rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 outline-none"
          />
        </div>
        <div className="text-xs text-slate-500 font-semibold">
          Matching Suppliers: {filtered.length} of {suppliers.length}
        </div>
      </div>

      {/* Supplier Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(supplier => (
          <div key={supplier.id} className="bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs flex flex-col justify-between space-y-4 hover:border-emerald-300 transition-colors">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#16834A] flex items-center justify-center font-bold text-sm shrink-0">
                  <Store size={20} />
                </div>
                {supplier.outstandingPayable > 0 ? (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-red-50 text-[#E7473D] border border-red-200">
                    Payable: Rs. {supplier.outstandingPayable.toLocaleString()}
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#16834A] border border-emerald-200">
                    Account Clear
                  </span>
                )}
              </div>

              <h3 className="font-bold text-[#202923] text-sm leading-snug mt-3">
                {supplier.name}
              </h3>
              
              <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-2">
                <Phone size={13} className="text-[#16834A]" />
                <span className="font-mono">{supplier.phone}</span>
              </div>

              <div className="flex items-start gap-1.5 text-xs text-slate-500 mt-1.5">
                <MapPin size={13} className="text-slate-400 shrink-0 mt-0.5" />
                <span>{supplier.mandiLocation}</span>
              </div>

              {supplier.notes && (
                <p className="text-[11px] text-slate-500 mt-2.5 bg-[#F4F7F5] p-2 rounded-lg">
                  {supplier.notes}
                </p>
              )}
            </div>

            {/* Financial Status & Actions */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Total Purchased:</span>
                <span className="font-extrabold text-[#16834A] tabular-nums">
                  Rs. {supplier.totalPurchasedAmount.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Paid to Date:</span>
                <span className="font-bold text-slate-700 tabular-nums">
                  Rs. {supplier.totalPaidAmount.toLocaleString()}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => handleOpenPayout(supplier)}
                  className="flex-1 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#16834A] font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <DollarSign size={14} />
                  <span>Record Payout</span>
                </button>
                <button
                  onClick={() => setStatementSupplier(supplier)}
                  className="px-3 py-2 rounded-xl border border-[#E2E8E5] hover:bg-[#F4F7F5] text-slate-600 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                  title="View Mandi Ledger Statement"
                >
                  <FileText size={14} />
                  <span>Statement</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Supplier Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <Store size={16} className="text-[#16834A]" />
                <span>Add Mandi Supplier / Commission Agent</span>
              </h3>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Supplier / Agent Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Haji Aslam Sabzi Arat"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Mobile Phone *</label>
                <input
                  type="tel"
                  required
                  placeholder="03001234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Mandi Stall / Location *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Shed 14, Badami Bagh Sabzi Mandi, Lahore"
                  value={mandiLocation}
                  onChange={(e) => setMandiLocation(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Specialties & Notes</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Main supplier for Aloo and Pyaz sack consignments"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold cursor-pointer"
                >
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payout Modal */}
      {payoutSupplier && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E5]">
              <div>
                <h3 className="text-sm font-bold text-[#202923]">
                  Record Payout to Mandi Supplier
                </h3>
                <span className="text-xs text-slate-500 font-semibold">{payoutSupplier.name}</span>
              </div>
              <button
                onClick={() => setPayoutSupplier(null)}
                className="w-7 h-7 rounded-lg border border-[#E2E8E5] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="bg-[#F4F7F5] p-3 rounded-xl text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Current Outstanding:</span>
                <span className="font-extrabold text-[#E7473D] tabular-nums">
                  Rs. {payoutSupplier.outstandingPayable.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Purchased:</span>
                <span className="font-bold text-slate-700 tabular-nums">
                  Rs. {payoutSupplier.totalPurchasedAmount.toLocaleString()}
                </span>
              </div>
            </div>

            <form onSubmit={handlePayoutSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">
                  Payout Amount (PKR) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">Rs.</span>
                  <input
                    type="number"
                    min="1"
                    max={payoutSupplier.outstandingPayable > 0 ? payoutSupplier.outstandingPayable * 2 : 1000000}
                    required
                    value={payoutAmount || ''}
                    onChange={(e) => setPayoutAmount(Number(e.target.value))}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl pl-9 pr-3 py-2 text-sm font-bold text-slate-900 outline-none"
                  />
                </div>
                {payoutSupplier.outstandingPayable > 0 && (
                  <button
                    type="button"
                    onClick={() => setPayoutAmount(payoutSupplier.outstandingPayable)}
                    className="text-[11px] text-[#16834A] font-semibold mt-1 hover:underline cursor-pointer"
                  >
                    Pay full outstanding (Rs. {payoutSupplier.outstandingPayable.toLocaleString()})
                  </button>
                )}
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Payment Method *</label>
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value as PaymentMethod)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 outline-none"
                >
                  <option value="Cash">Cash (Mandi Settlement)</option>
                  <option value="Bank Transfer">Bank Transfer (HBL / Meezan)</option>
                  <option value="JazzCash">JazzCash (0321-8823388)</option>
                  <option value="EasyPaisa">EasyPaisa (0321-8823388)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Payment Reference / Cheque No.</label>
                <input
                  type="text"
                  placeholder="e.g. Cash voucher #492, HBL Ref 9210"
                  value={payoutRef}
                  onChange={(e) => setPayoutRef(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Paid in cash at Badami Bagh stall #14"
                  value={payoutNotes}
                  onChange={(e) => setPayoutNotes(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPayoutSupplier(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 size={15} />
                  <span>Confirm Payout</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Statement & Ledger Modal */}
      {statementSupplier && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-[#E2E8E5] space-y-4 my-6 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E5]">
              <div>
                <div className="text-[10px] font-bold text-[#16834A] uppercase tracking-wider">
                  Mandi Vendor Ledger Statement
                </div>
                <h3 className="text-base font-bold text-[#202923]">
                  {statementSupplier.name}
                </h3>
                <span className="text-xs text-slate-500 font-medium">
                  {statementSupplier.phone} · {statementSupplier.mandiLocation}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl border border-[#E2E8E5] hover:bg-[#F4F7F5] text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer size={14} />
                  <span>Print</span>
                </button>
                <button
                  onClick={() => setStatementSupplier(null)}
                  className="w-8 h-8 rounded-xl border border-[#E2E8E5] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Financial Summary */}
            <div className="grid grid-cols-3 gap-3 bg-[#F4F7F5] p-3 rounded-xl text-xs">
              <div>
                <span className="text-slate-500 block">Total Purchases:</span>
                <span className="font-extrabold text-[#16834A] text-sm tabular-nums">
                  Rs. {statementSupplier.totalPurchasedAmount.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Total Payouts:</span>
                <span className="font-extrabold text-slate-800 text-sm tabular-nums">
                  Rs. {statementSupplier.totalPaidAmount.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Current Balance Payable:</span>
                <span className="font-extrabold text-[#E7473D] text-sm tabular-nums">
                  Rs. {statementSupplier.outstandingPayable.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Ledger Table */}
            <div className="flex-1 overflow-y-auto border border-[#E2E8E5] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F4F7F5] text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#E2E8E5]">
                    <th className="py-2.5 px-3 font-bold">Date</th>
                    <th className="py-2.5 px-3 font-bold">Description / Ref</th>
                    <th className="py-2.5 px-3 font-bold text-right">Debit (Bill)</th>
                    <th className="py-2.5 px-3 font-bold text-right">Credit (Paid)</th>
                    <th className="py-2.5 px-3 font-bold text-right">Payable Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E5]">
                  {(!statementSupplier.ledger || statementSupplier.ledger.length === 0) ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No recorded transactions in this supplier's ledger yet.
                      </td>
                    </tr>
                  ) : (
                    statementSupplier.ledger.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                          {new Date(entry.date).toLocaleDateString('en-PK')}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">
                          {entry.description}
                          {entry.referenceId && (
                            <span className="block text-[10px] text-slate-400 font-mono">
                              Ref: {entry.referenceId}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-900 tabular-nums">
                          {entry.debit > 0 ? `Rs. ${entry.debit.toLocaleString()}` : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-[#16834A] tabular-nums">
                          {entry.credit > 0 ? `Rs. ${entry.credit.toLocaleString()}` : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-[#E7473D] tabular-nums">
                          Rs. {entry.balanceAfter.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setStatementSupplier(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close Statement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
