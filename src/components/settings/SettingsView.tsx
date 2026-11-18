import React, { useState } from 'react';
import { 
  Settings, 
  Store, 
  Phone, 
  ShieldCheck, 
  Truck, 
  Receipt, 
  RotateCcw, 
  Download, 
  Upload, 
  CheckCircle2, 
  UserCheck, 
  DollarSign 
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { UserRole } from '../../types';

export const SettingsView: React.FC = () => {
  const { 
    settings, 
    updateSettings, 
    currentUser, 
    setCurrentRole, 
    resetToDemoData, 
    exportDatabase, 
    importDatabase,
    showToast
  } = useStore();

  const [businessName, setBusinessName] = useState(settings.businessName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [phone, setPhone] = useState(settings.phone);
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp);
  const [jazzCashNumber, setJazzCashNumber] = useState(settings.jazzCashNumber || '03008540545');
  const [jazzCashAccountTitle, setJazzCashAccountTitle] = useState(settings.jazzCashAccountTitle || 'Alam Sher');
  const [bankName, setBankName] = useState(settings.bankName || 'MCB Bank');
  const [bankAccountTitle, setBankAccountTitle] = useState(settings.bankAccountTitle || 'Alam Sher');
  const [bankAccountNumber, setBankAccountNumber] = useState(settings.bankAccountNumber || '1166043241000889');
  const [address, setAddress] = useState(settings.address);
  const [city, setCity] = useState(settings.city);
  const [currency, setCurrency] = useState(settings.currency);
  const [defaultDeliveryFee, setDefaultDeliveryFee] = useState(settings.defaultDeliveryFee);
  const [standardDeliverySlot, setStandardDeliverySlot] = useState(settings.standardDeliverySlot);
  const [invoiceFooterMessage, setInvoiceFooterMessage] = useState(settings.invoiceFooterMessage);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [importError, setImportError] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      businessName,
      tagline,
      phone,
      whatsapp,
      jazzCashNumber,
      jazzCashAccountTitle,
      easyPaisaNumber: '',
      bankName,
      bankAccountTitle,
      bankAccountNumber,
      address,
      city,
      currency,
      defaultDeliveryFee,
      standardDeliverySlot,
      invoiceFooterMessage
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleExport = () => {
    const dataStr = exportDatabase();
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Dogar_Sabzi_Database_Backup_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      const success = await importDatabase(content);
      if (success) {
        showToast('Database backup restored successfully!');
      } else {
        setImportError(true);
        showToast('Failed to import database file. Invalid JSON format.', 'error');
        setTimeout(() => setImportError(false), 4000);
      }
    };
    reader.readAsText(file);
  };

  const confirmResetToDemo = () => {
    resetToDemoData();
    setIsResetModalOpen(false);
    showToast('Factory demo database restored!');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <Settings size={15} />
            <span>Application Preferences & Master Configuration</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Settings & Role Access
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Configure store branding, MCB Bank &amp; JazzCash payment credentials, delivery parameters, and user permissions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="px-4 py-2.5 rounded-xl border border-[#E2E8E5] hover:bg-[#F4F7F5] text-slate-700 text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Download size={14} />
            <span>Backup JSON</span>
          </button>
        </div>
      </div>

      {savedSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-[#16834A] flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>Settings saved successfully! Invoices and POS will now use these updated details.</span>
        </div>
      )}

      {/* Role Management Card */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E5]">
          <div>
            <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
              <ShieldCheck size={18} className="text-[#16834A]" />
              <span>User Role & Access Permissions (RBAC)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Simulate or switch between user access profiles.
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-100 text-[#16834A]">
            Current: {currentUser?.role || 'Guest'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(['Admin', 'Manager', 'Staff'] as UserRole[]).map((r) => {
            const isSelected = currentUser?.role === r;
            return (
              <div
                key={r}
                onClick={() => setCurrentRole(r)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  isSelected 
                    ? 'border-[#16834A] bg-[#16834A]/5 shadow-xs' 
                    : 'border-[#E2E8E5] hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-bold text-sm text-[#202923]">{r}</span>
                  {isSelected && <span className="w-2 h-2 rounded-full bg-[#16834A]" />}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {r === 'Admin' && 'Full administrative authority: Catalog CRUD, Mandi pricing, financial Net Profit P&L.'}
                  {r === 'Manager' && 'Store operations: Order fulfillment, inventory adjustments, expenses, reports.'}
                  {r === 'Staff' && 'Frontline station: Fast POS cart entry, customer lookup, and order dispatch.'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Settings Form */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Business & Brand Details */}
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-6 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2 pb-3 border-b border-[#E2E8E5]">
            <Store size={16} className="text-[#16834A]" />
            <span>Store Brand & Contact Information</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Business Name *</label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Brand Tagline *</label>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Store Official Phone *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">WhatsApp Order Support Hotline *</label>
              <input
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Hub Location</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">City & Base Currency</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
                <input
                  type="text"
                  value={currency}
                  readOnly
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-2 text-slate-600 font-bold outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Digital Payment Channels */}
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-6 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2 pb-3 border-b border-[#E2E8E5]">
            <DollarSign size={16} className="text-[#16834A]" />
            <span>Payment Channels (Shown on Billing Invoices)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Bank Name</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="MCB Bank"
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Bank Account Title</label>
              <input
                type="text"
                value={bankAccountTitle}
                onChange={(e) => setBankAccountTitle(e.target.value)}
                placeholder="Alam Sher"
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-600 font-semibold mb-1">Bank Account Number</label>
              <input
                type="text"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                placeholder="1166043241000889"
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">JazzCash Mobile Number</label>
              <input
                type="text"
                value={jazzCashNumber}
                onChange={(e) => setJazzCashNumber(e.target.value)}
                placeholder="03008540545"
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">JazzCash Account Title</label>
              <input
                type="text"
                value={jazzCashAccountTitle}
                onChange={(e) => setJazzCashAccountTitle(e.target.value)}
                placeholder="Alam Sher"
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
              />
            </div>
          </div>
        </div>

        {/* Delivery & Invoicing Parameters */}
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-6 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2 pb-3 border-b border-[#E2E8E5]">
            <Truck size={16} className="text-[#16834A]" />
            <span>Delivery & Invoice Parameters</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Default Rider Delivery Fee (PKR)</label>
              <input
                type="number"
                min="0"
                value={defaultDeliveryFee}
                onChange={(e) => setDefaultDeliveryFee(Number(e.target.value))}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Standard Delivery Window</label>
              <input
                type="text"
                value={standardDeliverySlot}
                onChange={(e) => setStandardDeliverySlot(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-600 font-semibold mb-1">Receipt Footer Note</label>
              <input
                type="text"
                value={invoiceFooterMessage}
                onChange={(e) => setInvoiceFooterMessage(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end">
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold text-xs shadow-xs cursor-pointer"
          >
            Save All Preferences
          </button>
        </div>
      </form>

      {/* Database Maintenance & Reset */}
      <div className="bg-white rounded-2xl border border-red-200 p-6 shadow-2xs space-y-4">
        <h3 className="text-sm font-bold text-[#E7473D] flex items-center gap-2 pb-3 border-b border-red-100">
          <RotateCcw size={16} />
          <span>Database Maintenance & Restore</span>
        </h3>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-bold text-slate-800 block">Restore Clean Initial Demo Database</span>
            <span className="text-slate-500">
              Resets all catalogs, sample orders, customers, and inventory to pristine factory defaults.
            </span>
          </div>

          <button
            onClick={() => setIsResetModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-[#E7473D] font-bold border border-red-200 transition-colors shrink-0 cursor-pointer"
          >
            Reset to Demo State
          </button>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {isResetModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-[#E7473D] flex items-center justify-center mx-auto">
              <RotateCcw size={24} />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900">Reset Factory Demo Data?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to reset all products, inventory, customers, and order history back to initial clean demo data?
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsResetModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmResetToDemo}
                className="flex-1 py-2.5 rounded-xl bg-[#E7473D] hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Yes, Reset All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
