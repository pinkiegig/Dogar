import React, { useState } from 'react';
import { 
  Users, 
  Plus, 
  Search, 
  Phone, 
  MapPin, 
  MessageCircle, 
  History, 
  Receipt, 
  DollarSign, 
  CheckCircle2, 
  AlertCircle,
  CreditCard,
  FileText,
  Printer,
  RotateCcw,
  Copy,
  Send
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Customer, Order, PaymentMethod } from '../../types';
import { LAHORE_AREAS } from '../../data/initialData';

export const CustomerManagement: React.FC = () => {
  const { 
    customers, 
    orders, 
    settings,
    addCustomer, 
    recordCustomerPayment,
    setSelectedOrderForInvoice,
    loadCustomerPastBasket,
    setActiveTab,
    showToast
  } = useStore();

  const [search, setSearch] = useState('');
  const [selectedArea, setSelectedArea] = useState<string>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Ledger statement modal
  const [statementCustomer, setStatementCustomer] = useState<Customer | null>(null);

  // Record customer payment modal
  const [paymentModalCustomer, setPaymentModalCustomer] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('JazzCash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // New Customer form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState(LAHORE_AREAS[0]);
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone) return;

    addCustomer({
      name,
      phone,
      whatsapp: whatsapp || phone,
      address,
      area,
      notes
    });

    setIsModalOpen(false);
    setName('');
    setPhone('');
    setWhatsapp('');
    setAddress('');
    setNotes('');
  };

  const handleRecordPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalCustomer || payAmount <= 0) return;

    recordCustomerPayment(paymentModalCustomer.id, payAmount, payMethod, payRef, payNotes);
    setPaymentModalCustomer(null);
  };

  const filtered = customers.filter(c => {
    const matchesArea = selectedArea === 'All' || c.area === selectedArea;
    const matchesSearch = !search || 
      c.name.toLowerCase().includes(search.toLowerCase()) || 
      c.phone.includes(search) || 
      c.address.toLowerCase().includes(search.toLowerCase());
    return matchesArea && matchesSearch;
  });

  const getCustomerOrders = (customerId: string): Order[] => {
    return orders.filter(o => o.customerId === customerId);
  };

  const cleanPhone = (phoneStr: string) => {
    let clean = phoneStr.replace(/\D/g, '');
    if (clean.startsWith('0')) {
      clean = '92' + clean.slice(1);
    }
    return clean;
  };

  // Khata reminder modal state & handlers
  const [reminderCustomer, setReminderCustomer] = useState<Customer | null>(null);
  const [reminderCustomMsg, setReminderCustomMsg] = useState('');

  const openKhataReminder = (c: Customer) => {
    setReminderCustomer(c);
    const bankName = settings.bankName || 'MCB Bank';
    const bankTitle = settings.bankAccountTitle || 'Alam Sher';
    const bankAcc = settings.bankAccountNumber || '1166043241000889';
    const jcNum = settings.jazzCashNumber || '03008540545';
    const msg = `السلام علیکم ${c.name} صاحب/صاحبہ!
امید ہے آپ خیریت سے ہوں گے۔ ڈوگر سبزی (Dogar Sabzi) کی طرف سے سلام۔

آپ کے سبزی کے آرڈرز کا بقایا کھاتہ درج ذیل ہے:
📌 واجب الادا رقم: Rs. ${c.outstandingBalance.toLocaleString()}
📍 پتہ: ${c.address} (${c.area})

براہ کرم ادائیگی درج ذیل اکاؤنٹ پر ٹرانسفر فرما دیں (${bankTitle}):
🏦 ${bankName}: ${bankAcc}
📱 JazzCash: ${jcNum}

ادائیگی کے بعد ٹرانزیکشن رسید یا اسکرین شاٹ لازمی شیئر کر دیں۔
شکریہ!
Dogar Sabzi - Multan Chungi Sabzi Mandi 🥦🍅`;
    setReminderCustomMsg(msg);
  };

  const handleSendWhatsAppReminder = () => {
    if (!reminderCustomer) return;
    const p = cleanPhone(reminderCustomer.whatsapp || reminderCustomer.phone);
    const url = `https://wa.me/${p}?text=${encodeURIComponent(reminderCustomMsg)}`;
    window.open(url, '_blank');
    showToast('واٹس ایپ چیٹ اوپن ہو گئی ہے');
    setReminderCustomer(null);
  };

  const handleCopyReminderMsg = () => {
    navigator.clipboard.writeText(reminderCustomMsg);
    showToast('کھاتہ ریمائنڈر میسج کاپی ہو گیا!');
  };

  const handleReorderAtPos = (c: Customer) => {
    const res = loadCustomerPastBasket(c.id);
    if (res.success) {
      setActiveTab('pos');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <Users size={15} />
            <span>Customer Accounts & Credit Directory</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Customer Management & Accounts
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Maintain customer delivery addresses across Lahore, order histories, account statements, and doorstep collections.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus size={16} />
          <span>Add New Customer</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative w-full md:max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search customer by name, mobile, address..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#F4F7F5] border border-transparent focus:border-[#16834A] rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            className="bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 outline-none"
          >
            <option value="All">All Lahore Sectors</option>
            {LAHORE_AREAS.map(a => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
          <div className="text-xs text-slate-400 font-semibold hidden sm:block">
            {filtered.length} customers
          </div>
        </div>
      </div>

      {/* Customers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(cust => {
          const custOrders = getCustomerOrders(cust.id);
          const hasBalance = cust.outstandingBalance > 0;

          return (
            <div 
              key={cust.id}
              className="bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs flex flex-col justify-between space-y-4 hover:border-[#16834A]/40 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-[#16834A]">
                    {cust.area}
                  </span>
                  <a
                    href={`https://wa.me/${cleanPhone(cust.whatsapp || cust.phone)}?text=Hello%20${encodeURIComponent(cust.name)},%20Greetings%20from%20Dogar%20Sabzi!`}
                    className="text-emerald-600 hover:text-emerald-700 p-1 flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                    title="Direct WhatsApp Message"
                  >
                    <MessageCircle size={15} />
                    <span>WhatsApp</span>
                  </a>
                </div>

                <h3 className="font-bold text-[#202923] text-sm leading-snug">{cust.name}</h3>

                <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-2">
                  <Phone size={13} className="text-[#16834A]" />
                  <span className="font-mono">{cust.phone}</span>
                </div>

                <div className="flex items-start gap-1.5 text-xs text-slate-600 mt-1.5 bg-[#F4F7F5] p-2.5 rounded-xl">
                  <MapPin size={14} className="text-slate-400 shrink-0 mt-0.5" />
                  <span className="text-[11px] leading-tight">{cust.address}</span>
                </div>

                {cust.notes && (
                  <p className="text-[11px] text-slate-500 mt-2 italic">
                    "{cust.notes}"
                  </p>
                )}
              </div>

              {/* Statistics & Balance */}
              <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>Total Purchases:</span>
                  <span className="font-extrabold text-[#16834A] tabular-nums">
                    Rs. {cust.totalSpent.toLocaleString()} ({cust.totalOrders} orders)
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className={hasBalance ? 'text-[#E7473D] font-bold' : 'text-slate-500'}>
                    Outstanding Balance:
                  </span>
                  <span className={`tabular-nums font-bold ${hasBalance ? 'text-[#E7473D]' : 'text-slate-700'}`}>
                    Rs. {cust.outstandingBalance.toLocaleString()}
                  </span>
                </div>

                <div className="pt-2 flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setStatementCustomer(cust)}
                      className="flex-1 py-2 rounded-xl border border-[#E2E8E5] hover:bg-[#F4F7F5] text-slate-700 font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <FileText size={13} />
                      <span>Statement</span>
                    </button>

                    {hasBalance && (
                      <>
                        <button
                          onClick={() => openKhataReminder(cust)}
                          className="px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                          title="واٹس ایپ پر ادھار کھاتے کی یاد دہانی بھیجیں"
                        >
                          <MessageCircle size={13} />
                          <span>یاد دہانی</span>
                        </button>

                        <button
                          onClick={() => {
                            setPaymentModalCustomer(cust);
                            setPayAmount(cust.outstandingBalance);
                            setPayRef('');
                            setPayNotes('Doorstep settlement');
                          }}
                          className="px-3 py-2 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <CreditCard size={13} />
                          <span>Settle</span>
                        </button>
                      </>
                    )}
                  </div>

                  {cust.totalOrders > 0 && (
                    <button
                      onClick={() => handleReorderAtPos(cust)}
                      className="w-full py-1.5 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#16834A] font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                      title="اس کسٹمر کا پچھلا آرڈر فوری POS کارٹ میں لوڈ کریں"
                    >
                      <RotateCcw size={12} />
                      <span>پچھلا آرڈر دہرائیں (Re-Order at POS)</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Record Customer Payment Modal */}
      {paymentModalCustomer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <CreditCard size={16} className="text-[#16834A]" />
                <span>Record Customer Payment: {paymentModalCustomer.name}</span>
              </h3>
              <button onClick={() => setPaymentModalCustomer(null)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleRecordPaymentSubmit} className="space-y-3.5 text-xs">
              <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-amber-900 flex justify-between font-bold">
                <span>Current Outstanding Balance:</span>
                <span className="tabular-nums">Rs. {paymentModalCustomer.outstandingBalance.toLocaleString()}</span>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Payment Received (PKR) *</label>
                <input
                  type="number"
                  min="1"
                  max={paymentModalCustomer.outstandingBalance}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-900 font-extrabold outline-none text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Payment Channel *</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
                >
                  <option value="Bank Transfer">MCB Bank (1166043241000889)</option>
                  <option value="JazzCash">JazzCash (03008540545)</option>
                  <option value="Cash">Cash at Doorstep</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Reference / Note</label>
                <input
                  type="text"
                  placeholder="e.g. Received via JazzCash transaction #..."
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPaymentModalCustomer(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold cursor-pointer"
                >
                  Confirm & Deduct Balance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Account Statement Modal */}
      {statementCustomer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5] max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E5]">
              <div>
                <h3 className="text-base font-bold text-[#202923]">
                  Account Statement: {statementCustomer.name}
                </h3>
                <span className="text-xs text-slate-500">{statementCustomer.phone} · {statementCustomer.area}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl border border-[#E2E8E5] text-slate-700 hover:bg-[#F4F7F5] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print</span>
                </button>
                <button onClick={() => setStatementCustomer(null)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F4F7F5] text-xs">
              <div>
                <span className="text-slate-500 block">Total Lifetime Purchases:</span>
                <span className="font-extrabold text-[#16834A] text-sm tabular-nums">Rs. {statementCustomer.totalSpent.toLocaleString()}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 block">Current Outstanding Balance:</span>
                <span className="font-extrabold text-[#E7473D] text-sm tabular-nums">Rs. {statementCustomer.outstandingBalance.toLocaleString()}</span>
              </div>
            </div>

            {/* Chronological Ledger Table */}
            <div className="flex-1 overflow-y-auto border border-slate-100 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F4F7F5] text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#E2E8E5]">
                    <th className="py-2.5 px-3 font-bold">Date</th>
                    <th className="py-2.5 px-3 font-bold">Transaction</th>
                    <th className="py-2.5 px-3 font-bold text-right">Debit (Rs.)</th>
                    <th className="py-2.5 px-3 font-bold text-right">Credit (Rs.)</th>
                    <th className="py-2.5 px-3 font-bold text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statementCustomer.ledger && statementCustomer.ledger.length > 0 ? (
                    statementCustomer.ledger.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 text-slate-500">
                          {new Date(entry.date).toLocaleDateString('en-PK')}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-800">{entry.description}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums text-slate-800">
                          {entry.debit > 0 ? entry.debit : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#16834A]">
                          {entry.credit > 0 ? entry.credit : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums text-slate-900">
                          Rs. {entry.balanceAfter}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        No transactions recorded in customer ledger yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setStatementCustomer(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close Statement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <Users size={16} className="text-[#16834A]" />
                <span>Add New Customer</span>
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Customer Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mrs. Farhan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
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
                  <label className="block text-slate-600 font-semibold mb-1">WhatsApp Number</label>
                  <input
                    type="tel"
                    placeholder="03001234567"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Lahore Sector / Area *</label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-semibold"
                >
                  {LAHORE_AREAS.map(a => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Complete Home Delivery Address</label>
                <textarea
                  rows={2}
                  placeholder="House number, Street, Phase / Block, Landmark"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Customer Preferences & Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Prefers morning delivery before 8 AM; pays via JazzCash"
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
                  Create Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Khata Reminder WhatsApp Modal */}
      {reminderCustomer && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#16834A] flex items-center justify-center">
                  <MessageCircle size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#202923]">
                    واٹس ایپ کھاتہ یاد دہانی (Khata Reminder)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {reminderCustomer.name} • {reminderCustomer.phone} • {reminderCustomer.area}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setReminderCustomer(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Current Balance Banner */}
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-medium text-red-700 block">واجب الادا بقایا رقم (Due Balance):</span>
                <span className="text-lg font-extrabold text-[#E7473D] tabular-nums">
                  Rs. {reminderCustomer.outstandingBalance.toLocaleString()}
                </span>
              </div>
              <div className="text-right text-[11px] text-red-600 font-medium">
                کل آرڈرز: {reminderCustomer.totalOrders}
              </div>
            </div>

            {/* Message Preview and Editor */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">
                  واٹس ایپ میسج متن (Message Text Preview):
                </label>
                <button
                  type="button"
                  onClick={handleCopyReminderMsg}
                  className="text-[11px] text-[#16834A] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Copy size={12} />
                  <span>میسج کاپی کریں</span>
                </button>
              </div>
              <textarea
                rows={9}
                value={reminderCustomMsg}
                onChange={(e) => setReminderCustomMsg(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl p-3 text-xs text-slate-800 outline-none leading-relaxed font-sans resize-none"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                آپ میسج بھیجنے سے پہلے اس میں کوئی بھی تبدیلی یا مزید نوٹ درج کر سکتے ہیں۔
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReminderCustomer(null)}
                className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                بند کریں (Cancel)
              </button>

              <button
                type="button"
                onClick={handleCopyReminderMsg}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Copy size={14} />
                <span>کاپی کریں</span>
              </button>

              <button
                type="button"
                onClick={handleSendWhatsAppReminder}
                className="px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Send size={14} />
                <span>واٹس ایپ پر بھیجیں (Send WhatsApp)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
