import React, { useState } from 'react';
import { 
  Wallet, 
  Plus, 
  Trash2, 
  Search, 
  DollarSign, 
  Calendar, 
  Tag, 
  FileText 
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Expense, ExpenseCategory, PaymentMethod } from '../../types';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Packaging',
  'Fuel',
  'Labour',
  'Delivery Expenses',
  'Vegetable Purchasing',
  'Electricity',
  'Rent',
  'Marketing',
  'Other Expenses'
];

export const ExpenseManagement: React.FC = () => {
  const { expenses, addExpense, deleteExpense } = useStore();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);

  // New Expense form
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState<ExpenseCategory>('Packaging');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<number>(1000);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [reference, setReference] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || amount <= 0) return;

    addExpense({
      date: new Date(date).toISOString(),
      category,
      description,
      amount,
      paymentMethod,
      reference
    });

    setIsModalOpen(false);
    setDescription('');
    setAmount(1000);
    setReference('');
  };

  const filtered = expenses.filter(e => {
    const matchesCat = selectedCategory === 'All' || e.category === selectedCategory;
    const matchesSearch = !search || 
      e.description.toLowerCase().includes(search.toLowerCase()) || 
      (e.reference && e.reference.toLowerCase().includes(search.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  const totalExpenseSum = expenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#E7473D] mb-1">
            <Wallet size={15} />
            <span>Operational Outflow & Overhead Control</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Expense Management
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track daily operating expenses including packaging kraft bags, delivery fuel, sorter labour, and store rent.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus size={16} />
          <span>Record New Expense</span>
        </button>
      </div>

      {/* Expense KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#E2E8E5] shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">Total Expenses Recorded</span>
          <div className="text-2xl font-black text-[#E7473D] mt-1 tabular-nums">
            Rs. {totalExpenseSum.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Deducted directly from Net Profit</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#E2E8E5] shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">Total Entries</span>
          <div className="text-2xl font-black text-slate-800 mt-1 tabular-nums">
            {expenses.length} Records
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Audited business expense receipts</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#E2E8E5] shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">Top Cost Category</span>
          <div className="text-2xl font-black text-slate-800 mt-1 truncate">
            {expenses[0]?.category || 'Packaging'}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Packaging kraft bags & transport</span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative w-full md:max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search expense description, receipt reference..."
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
            All Categories
          </button>
          {EXPENSE_CATEGORIES.map(c => (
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

      {/* Expenses Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F4F7F5]/60 text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#E2E8E5]">
                <th className="py-3 px-4 font-bold">Date</th>
                <th className="py-3 px-4 font-bold">Category</th>
                <th className="py-3 px-4 font-bold">Description</th>
                <th className="py-3 px-4 font-bold">Amount (PKR)</th>
                <th className="py-3 px-4 font-bold">Payment Method</th>
                <th className="py-3 px-4 font-bold">Reference #</th>
                <th className="py-3 px-4 font-bold text-right">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(exp => (
                <tr key={exp.id} className="hover:bg-[#F4F7F5]/40 transition-colors">
                  <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                    {new Date(exp.date).toLocaleDateString('en-PK')}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                      {exp.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-800">{exp.description}</td>
                  <td className="py-3.5 px-4 font-black text-sm text-[#E7473D] tabular-nums">
                    Rs. {exp.amount.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 font-medium">{exp.paymentMethod}</td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                    {exp.reference || '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => setExpenseToDelete(exp)}
                      className="p-1.5 rounded-lg border border-[#E2E8E5] text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      title="Delete entry"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <Wallet size={16} className="text-[#16834A]" />
                <span>Record Business Expense</span>
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Expense Date *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
                  >
                    {EXPENSE_CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 500 Kraft paper produce delivery bags"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Amount (PKR) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-black text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-2 text-slate-800 outline-none font-medium"
                  >
                    <option value="Cash">Cash Outflow</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="EasyPaisa">EasyPaisa</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Receipt / Invoice Ref #</label>
                <input
                  type="text"
                  placeholder="e.g. PSO-Receipt-109"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-2 text-slate-800 outline-none font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold cursor-pointer"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Expense Confirmation Modal */}
      {expenseToDelete && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-[#E7473D] flex items-center justify-center mx-auto">
              <Trash2 size={24} />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900">Delete Expense Entry?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to remove <b className="text-slate-800">{expenseToDelete.description}</b> (Rs. {expenseToDelete.amount.toLocaleString()})?
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setExpenseToDelete(null)}
                className="flex-1 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Keep
              </button>
              <button
                onClick={() => {
                  deleteExpense(expenseToDelete.id);
                  setExpenseToDelete(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#E7473D] hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
