import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownUp,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  Lock,
  MessageCircle,
  Printer,
  Search,
  User,
  Wallet,
  X
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Customer, Order, PaymentMethod } from '../../types';
import { cleanPhoneNumber, generateMonthlyStatementImage } from '../../lib/receiptCanvas';
import { shareImageWithTextOnWhatsApp } from '../../utils/whatsappShare';

interface DebtorAccount {
  key: string;
  customerId?: string;
  name: string;
  phone: string;
  whatsapp: string;
  area: string;
  address: string;
  unpaidOrders: Order[];
  totalOrdersCount: number;
  totalBilled: number;
  totalDue: number;
  oldestUnpaidDate: string;
  daysPending: number;
  customerRecord?: Customer;
}

const getLocalMonthKey = (d: Date = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const toOrderMonthKey = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return getLocalMonthKey(d);
};

const getOrderRemainingDue = (order: Order): number => {
  if (order.orderStatus === 'Cancelled' || order.paymentStatus === 'Paid') return 0;
  const total = Number(order.grandTotal) || 0;
  const paid = Number(order.paidAmount) || 0;
  return Math.max(0, total - paid);
};

interface AdminUdhaarRecoveryViewProps {
  onBackToOverview?: () => void;
}

export const AdminUdhaarRecoveryView: React.FC<AdminUdhaarRecoveryViewProps> = ({ onBackToOverview: _onBackToOverview }) => {
  const {
    orders,
    customers,
    settings,
    currentUser,
    darkMode,
    recordOrderPayment,
    recordCustomerPayment,
    showToast
  } = useStore();

  const isOwner = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';

  const [subTab, setSubTab] = useState<'recovery' | 'statement'>('recovery');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'highest' | 'oldest' | 'name'>('highest');

  // Payment settlement modal state
  const [settlingAccount, setSettlingAccount] = useState<DebtorAccount | null>(null);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payRef, setPayRef] = useState('');

  // Monthly Statement state
  const [selectedAccountKey, setSelectedAccountKey] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getLocalMonthKey());
  const [isDownloadingJpg, setIsDownloadingJpg] = useState(false);
  const [isSharingStatementWa, setIsSharingStatementWa] = useState(false);
  const [statementWaFallbackUrl, setStatementWaFallbackUrl] = useState<string | null>(null);

  // Build unified list of ALL customer accounts (from regular customers + order history)
  const allAccounts = useMemo<DebtorAccount[]>(() => {
    const map = new Map<string, DebtorAccount>();

    const normalizePhoneKey = (p?: string) => (p || '').replace(/\D/g, '').slice(-10);

    customers.forEach((cust) => {
      const phoneKey = normalizePhoneKey(cust.phone);
      const key = cust.id || (phoneKey ? `phone:${phoneKey}` : `name:${cust.name.toLowerCase()}`);
      map.set(key, {
        key,
        customerId: cust.id,
        name: cust.name,
        phone: cust.phone,
        whatsapp: cust.whatsapp || cust.phone,
        area: cust.area || 'Lahore',
        address: cust.address || cust.area || 'Lahore',
        unpaidOrders: [],
        totalOrdersCount: 0,
        totalBilled: 0,
        totalDue: 0,
        oldestUnpaidDate: '',
        daysPending: 0,
        customerRecord: cust
      });
    });

    orders.forEach((ord) => {
      if (ord.orderStatus === 'Cancelled') return;
      const phoneKey = normalizePhoneKey(ord.customerPhone);

      // Try matching existing customer by ID first, then by normalized phone
      let matchedKey: string | undefined;
      if (ord.customerId && map.has(ord.customerId)) {
        matchedKey = ord.customerId;
      } else if (phoneKey) {
        for (const [k, acc] of map.entries()) {
          if (normalizePhoneKey(acc.phone) === phoneKey) {
            matchedKey = k;
            break;
          }
        }
      }

      if (!matchedKey) {
        matchedKey = phoneKey ? `phone:${phoneKey}` : `walkin:${(ord.customerName || 'Customer').toLowerCase()}`;
        map.set(matchedKey, {
          key: matchedKey,
          customerId: ord.customerId || undefined,
          name: ord.customerName || 'Customer',
          phone: ord.customerPhone || '',
          whatsapp: ord.customerWhatsapp || ord.customerPhone || '',
          area: ord.deliveryArea || 'Lahore',
          address: ord.deliveryAddress || ord.deliveryArea || 'Lahore',
          unpaidOrders: [],
          totalOrdersCount: 0,
          totalBilled: 0,
          totalDue: 0,
          oldestUnpaidDate: '',
          daysPending: 0
        });
      }

      const acc = map.get(matchedKey)!;
      acc.totalOrdersCount += 1;
      acc.totalBilled += Number(ord.grandTotal) || 0;

      const remaining = getOrderRemainingDue(ord);
      if (remaining > 0) {
        acc.unpaidOrders.push(ord);
        acc.totalDue += remaining;
        const ordDate = ord.orderDate || ord.createdAt;
        if (!acc.oldestUnpaidDate || new Date(ordDate).getTime() < new Date(acc.oldestUnpaidDate).getTime()) {
          acc.oldestUnpaidDate = ordDate;
        }
      }
    });

    const nowMs = Date.now();
    return Array.from(map.values()).map((acc) => {
      // If regular customer has manual ledger balance with no open orders, honor customer.outstandingBalance
      if (acc.totalDue === 0 && acc.customerRecord && acc.customerRecord.outstandingBalance > 0) {
        acc.totalDue = acc.customerRecord.outstandingBalance;
        acc.oldestUnpaidDate = acc.customerRecord.createdAt;
      }
      acc.unpaidOrders.sort(
        (a, b) =>
          new Date(a.orderDate || a.createdAt).getTime() - new Date(b.orderDate || b.createdAt).getTime()
      );
      if (acc.oldestUnpaidDate) {
        acc.daysPending = Math.max(
          0,
          Math.floor((nowMs - new Date(acc.oldestUnpaidDate).getTime()) / (1000 * 60 * 60 * 24))
        );
      }
      return acc;
    });
  }, [customers, orders]);

  const pendingDebtors = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allAccounts.filter((acc) => {
      if (acc.totalDue <= 0) return false;
      if (!q) return true;
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.phone.toLowerCase().includes(q) ||
        acc.area.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'highest') return b.totalDue - a.totalDue;
      if (sortBy === 'oldest') {
        const ta = a.oldestUnpaidDate ? new Date(a.oldestUnpaidDate).getTime() : Date.now();
        const tb = b.oldestUnpaidDate ? new Date(b.oldestUnpaidDate).getTime() : Date.now();
        return ta - tb;
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [allAccounts, search, sortBy]);

  const recoveryStats = useMemo(() => {
    const totalPending = allAccounts.reduce((s, a) => s + a.totalDue, 0);
    const debtorsCount = allAccounts.filter((a) => a.totalDue > 0).length;
    const overdue7Days = allAccounts.filter((a) => a.totalDue > 0 && a.daysPending >= 7).length;
    return { totalPending, debtorsCount, overdue7Days };
  }, [allAccounts]);

  // Statement account & monthly breakdown
  const statementAccount = useMemo(() => {
    if (selectedAccountKey) {
      const found = allAccounts.find((a) => a.key === selectedAccountKey);
      if (found) return found;
    }
    return pendingDebtors[0] || allAccounts[0] || null;
  }, [selectedAccountKey, allAccounts, pendingDebtors]);

  const statementData = useMemo(() => {
    if (!statementAccount) {
      return {
        monthLabel: selectedMonth,
        openingBalance: 0,
        monthBilled: 0,
        monthPaid: 0,
        closingBalance: 0,
        orderRows: [],
        paymentRows: []
      };
    }

    const normPhone = (p?: string) => (p || '').replace(/\D/g, '').slice(-10);
    const accPhone = normPhone(statementAccount.phone);

    const accountOrders = orders
      .filter((o) => {
        if (o.orderStatus === 'Cancelled') return false;
        if (statementAccount.customerId && o.customerId === statementAccount.customerId) return true;
        if (accPhone && normPhone(o.customerPhone) === accPhone) return true;
        return (o.customerName || '').toLowerCase() === statementAccount.name.toLowerCase();
      })
      .sort(
        (a, b) =>
          new Date(a.orderDate || a.createdAt).getTime() - new Date(b.orderDate || b.createdAt).getTime()
      );

    const priorOrders = accountOrders.filter((o) => {
      const m = toOrderMonthKey(o.orderDate || o.createdAt);
      return m && m < selectedMonth;
    });
    const monthOrders = accountOrders.filter((o) => toOrderMonthKey(o.orderDate || o.createdAt) === selectedMonth);

    const openingBalance = priorOrders.reduce((s, o) => s + getOrderRemainingDue(o), 0);
    const monthBilled = monthOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
    const monthOrderPaid = monthOrders.reduce(
      (s, o) => s + (o.paymentStatus === 'Paid' ? Number(o.grandTotal) || 0 : Number(o.paidAmount) || 0),
      0
    );

    const ledgerPayments = (statementAccount.customerRecord?.ledger || []).filter((entry) => {
      if (entry.type !== 'Payment') return false;
      return toOrderMonthKey(entry.date) === selectedMonth;
    });

    const ledgerDirectPaid = ledgerPayments.reduce((s, p) => s + (Number(p.credit) || 0), 0);
    const monthPaid = monthOrderPaid > 0 ? monthOrderPaid : ledgerDirectPaid;
    const monthRemainingDue = monthOrders.reduce((s, o) => s + getOrderRemainingDue(o), 0);
    const closingBalance = Math.max(0, openingBalance + monthRemainingDue);

    const [yrStr, moStr] = selectedMonth.split('-');
    const monthDate = new Date(Number(yrStr), Number(moStr) - 1, 1);
    const monthLabel = Number.isNaN(monthDate.getTime())
      ? selectedMonth
      : monthDate.toLocaleDateString('en-PK', { month: 'long', year: 'numeric' });

    const orderRows = monthOrders.map((o) => {
      const total = Number(o.grandTotal) || 0;
      const paid = o.paymentStatus === 'Paid' ? total : Number(o.paidAmount) || 0;
      const balanceDue = Math.max(0, total - paid);
      return {
        dateStr: new Date(o.orderDate || o.createdAt).toLocaleDateString('en-PK', {
          day: '2-digit',
          month: 'short'
        }),
        orderId: o.id,
        itemsSummary: o.items.map((i) => `${i.productName} x${i.quantity}`).join(', '),
        total,
        paid,
        balanceDue,
        paymentStatus: o.paymentStatus
      };
    });

    const paymentRows = ledgerPayments.map((p) => ({
      dateStr: new Date(p.date).toLocaleDateString('en-PK', { day: '2-digit', month: 'short' }),
      method: p.description,
      reference: p.referenceId,
      amount: Number(p.credit) || 0
    }));

    return {
      monthLabel,
      openingBalance,
      monthBilled,
      monthPaid,
      closingBalance,
      orderRows,
      paymentRows
    };
  }, [statementAccount, orders, selectedMonth]);

  if (!isOwner) {
    return (
      <div className="p-8 rounded-3xl border border-rose-500/30 bg-rose-500/10 text-center space-y-2">
        <Lock size={28} className="mx-auto text-rose-400" />
        <h3 className="text-base font-black text-white">Admin Access Only</h3>
        <p className="text-xs text-slate-400">
          Udhaar Recovery and Monthly Customer Statements are strictly restricted to Store Admin.
        </p>
      </div>
    );
  }

  const buildWhatsAppReminderUrl = (acc: DebtorAccount) => {
    const bankName = settings.bankName || 'MCB Bank';
    const bankTitle = settings.bankAccountTitle || 'Alam Sher';
    const bankAcc = settings.bankAccountNumber || '1166043241000889';
    const jcNum = settings.jazzCashNumber || '03008540545';
    const jcTitle = settings.jazzCashAccountTitle || 'Alam Sher';
    const oldestInfo = acc.oldestUnpaidDate
      ? ` (Oldest pending since ${new Date(acc.oldestUnpaidDate).toLocaleDateString('en-PK', {
          day: 'numeric',
          month: 'short'
        })})`
      : '';
    const msg =
      `Assalam-o-Alaikum ${acc.name}!\n\n` +
      `Dogar Sabzi (Multan Chungi Sabzi Mandi) ki taraf se guzarish hai ke aap ke account par *Rs. ${acc.totalDue.toLocaleString()}* udhaar/baqaya wajib-ul-ada hain${oldestInfo}.\n\n` +
      `Total Pending Bills: ${acc.unpaidOrders.length || 1}\n` +
      `*For Payment (${bankTitle}):*\n` +
      `🏦 ${bankName}: ${bankAcc}\n` +
      `📱 JazzCash: ${jcNum}\n\n` +
      `Barah-e-meharbani payment transfer kar ke screenshot share kar dein. JazakAllah!`;
    return `https://wa.me/${cleanPhoneNumber(acc.whatsapp || acc.phone)}?text=${encodeURIComponent(msg)}`;
  };

  const buildStatementWhatsAppText = () => {
    if (!statementAccount) return '';
    const bankName = settings.bankName || 'MCB Bank';
    const bankTitle = settings.bankAccountTitle || 'Alam Sher';
    const bankAcc = settings.bankAccountNumber || '1166043241000889';
    const jcNum = settings.jazzCashNumber || '03008540545';
    return (
      `Assalam-o-Alaikum ${statementAccount.name}!\n\n` +
      `*Dogar Sabzi — Monthly Statement (${statementData.monthLabel})*\n` +
      `• Previous Balance: Rs. ${statementData.openingBalance.toLocaleString()}\n` +
      `• Month Billed (${statementData.orderRows.length} Bills): Rs. ${statementData.monthBilled.toLocaleString()}\n` +
      `• Paid / Received: Rs. ${statementData.monthPaid.toLocaleString()}\n` +
      `• *Closing Balance Due: Rs. ${statementData.closingBalance.toLocaleString()}*\n\n` +
      `For Payment (${bankTitle}):\n` +
      `🏦 ${bankName}: ${bankAcc}\n` +
      `📱 JazzCash: ${jcNum}\nJazakAllah!`
    );
  };

  const handleOpenSettleModal = (acc: DebtorAccount) => {
    setSettlingAccount(acc);
    setPayAmount(String(acc.totalDue));
    setPayMethod('Cash');
    setPayRef('');
  };

  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingAccount) return;
    let remainingPay = Math.max(0, Math.round(Number(payAmount) || 0));
    if (remainingPay <= 0) {
      showToast('Enter a valid recovery amount', 'error');
      return;
    }

    if (settlingAccount.unpaidOrders.length > 0) {
      for (const ord of settlingAccount.unpaidOrders) {
        if (remainingPay <= 0) break;
        const due = getOrderRemainingDue(ord);
        if (due <= 0) continue;
        const payNow = Math.min(due, remainingPay);
        recordOrderPayment(ord.id, payNow, payMethod, payRef.trim() || 'Udhaar Recovery');
        remainingPay -= payNow;
      }
      if (remainingPay > 0 && settlingAccount.customerId) {
        recordCustomerPayment(settlingAccount.customerId, remainingPay, payMethod, payRef.trim(), 'Advance/Extra Recovery');
      }
    } else if (settlingAccount.customerId) {
      recordCustomerPayment(settlingAccount.customerId, remainingPay, payMethod, payRef.trim(), 'Udhaar Recovery Settlement');
    }

    setSettlingAccount(null);
  };

  const handleDownloadStatementJpg = async () => {
    if (!statementAccount) return;
    try {
      setIsDownloadingJpg(true);
      const res = await generateMonthlyStatementImage({
        customerName: statementAccount.name,
        customerPhone: statementAccount.phone,
        customerArea: statementAccount.area,
        customerAddress: statementAccount.address,
        monthLabel: statementData.monthLabel,
        openingBalance: statementData.openingBalance,
        monthBilled: statementData.monthBilled,
        monthPaid: statementData.monthPaid,
        closingBalance: statementData.closingBalance,
        orders: statementData.orderRows,
        payments: statementData.paymentRows,
        settings
      });
      const safeName = statementAccount.name.replace(/[^a-z0-9]/gi, '_').slice(0, 24);
      const link = document.createElement('a');
      link.href = res.dataUrl;
      link.download = `Dogar_Sabzi_Statement_${safeName}_${selectedMonth}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Statement JPG downloaded for ${statementAccount.name}!`);
    } catch (err) {
      console.error('Statement JPG error:', err);
      showToast('Could not generate statement image', 'error');
    } finally {
      setIsDownloadingJpg(false);
    }
  };

  const handleShareStatementWhatsApp = async () => {
    if (!statementAccount) return;
    try {
      setIsSharingStatementWa(true);
      const res = await generateMonthlyStatementImage({
        customerName: statementAccount.name,
        customerPhone: statementAccount.phone,
        customerArea: statementAccount.area,
        customerAddress: statementAccount.address,
        monthLabel: statementData.monthLabel,
        openingBalance: statementData.openingBalance,
        monthBilled: statementData.monthBilled,
        monthPaid: statementData.monthPaid,
        closingBalance: statementData.closingBalance,
        orders: statementData.orderRows,
        payments: statementData.paymentRows,
        settings
      });
      const safeName = statementAccount.name.replace(/[^a-z0-9]/gi, '_').slice(0, 24);
      const fileName = `Dogar_Sabzi_Statement_${safeName}_${selectedMonth}.jpg`;
      const result = await shareImageWithTextOnWhatsApp({
        blob: res.blob,
        dataUrl: res.dataUrl,
        fileName,
        title: `Dogar Sabzi Monthly Statement - ${statementAccount.name}`,
        text: buildStatementWhatsAppText(),
        phone: statementAccount.whatsapp || statementAccount.phone,
        downloadOnFallback: true
      });
      if (result.method === 'cancelled') return;
      setStatementWaFallbackUrl(result.waUrl);
      if (result.method === 'native_share_file_and_text') {
        showToast(`Statement image + summary opened for ${statementAccount.name}!`);
      } else if (result.method === 'wa_me_opened') {
        showToast(
          result.imageCopiedToClipboard
            ? `WhatsApp opened! Statement image copied — paste (Ctrl+V) or attach ${fileName}.`
            : `WhatsApp opened! Attach ${fileName} from Downloads.`
        );
      } else {
        showToast(`Statement ready! Tap "Open Customer WhatsApp" below to send.`, 'info');
      }
    } catch (err) {
      console.error('Statement WhatsApp share error:', err);
      showToast('Could not share statement on WhatsApp', 'error');
    } finally {
      setIsSharingStatementWa(false);
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-4 min-w-0">
      {/* Header + Admin-Only Sub-View Switcher */}
      <div
        className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print ${
          darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
        }`}
      >
        <div className="space-y-1 min-w-0">
          <div className="text-[11px] font-bold text-amber-400 flex items-center gap-1.5">
            <Lock size={12} className="shrink-0" />
            <span className="truncate">Admin Only · Udhaar Recovery &amp; Monthly Billing</span>
          </div>
          <h3 className="text-base sm:text-lg font-black tracking-tight break-words">
            Udhaar Recovery &amp; Monthly Statements (ادھار وصولی اور ماہانہ بل)
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-400">
            Track pending customer udhaar sorted by highest or oldest balance, send 1-click WhatsApp reminders, and export Monthly Statement JPG / PDF.
          </p>
        </div>

        <div
          className={`w-full sm:w-auto max-w-full grid grid-cols-2 sm:inline-flex p-1 rounded-xl border gap-1 shrink-0 ${
            darkMode ? 'bg-[#0A110D] border-[#1E3125]' : 'bg-slate-100 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setSubTab('recovery')}
            className={`min-w-0 px-2 sm:px-3.5 min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
              subTab === 'recovery'
                ? 'bg-[#22C55E] text-slate-950 font-black'
                : 'text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Wallet size={14} className="shrink-0" />
            <span className="truncate">Udhaar List ({recoveryStats.debtorsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('statement')}
            className={`min-w-0 px-2 sm:px-3.5 min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
              subTab === 'statement'
                ? 'bg-[#22C55E] text-slate-950 font-black'
                : 'text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText size={14} className="shrink-0" />
            <span className="truncate">Monthly Statement</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 no-print">
        <div
          className={`max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-5 rounded-2xl border flex items-center justify-between gap-2 ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">Total Udhaar Due</div>
            <div className="text-lg sm:text-2xl font-black text-rose-500 dark:text-rose-400 tabular-nums mt-0.5 truncate">
              Rs. {recoveryStats.totalPending.toLocaleString()}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
            <AlertCircle size={18} />
          </div>
        </div>

        <div
          className={`max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-5 rounded-2xl border flex items-center justify-between gap-2 ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">Pending Customers</div>
            <div className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {recoveryStats.debtorsCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
            <User size={18} />
          </div>
        </div>

        <div
          className={`max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-5 rounded-2xl border flex items-center justify-between gap-2 ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">Overdue 7+ Days</div>
            <div className="text-lg sm:text-2xl font-black text-amber-400 tabular-nums mt-0.5">
              {recoveryStats.overdue7Days}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
            <Clock size={18} />
          </div>
        </div>
      </div>

      {/* =====================================================================
          SUB-VIEW 1: PENDING UDHAAR RECOVERY LIST + 1-CLICK WHATSAPP REMINDER
         ===================================================================== */}
      {subTab === 'recovery' ? (
        <div className="space-y-3 no-print">
          {/* Search + Sort Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search debtor by customer name, hotel, phone, or area..."
                className={`w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                  darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900'
                }`}
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto scrollbar-none">
              <ArrowDownUp size={14} className="text-slate-400 shrink-0" />
              {[
                { id: 'highest', label: 'Highest Udhaar' },
                { id: 'oldest', label: 'Oldest Pending' },
                { id: 'name', label: 'A–Z Name' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id as typeof sortBy)}
                  className={`px-3 min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                    sortBy === opt.id
                      ? 'bg-[#22C55E] border-[#22C55E] text-slate-950 font-black'
                      : darkMode
                        ? 'bg-[#121B15] border-[#223328] text-slate-300'
                        : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {pendingDebtors.length === 0 ? (
            <div
              className={`p-10 rounded-2xl border text-center space-y-2 ${
                darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200'
              }`}
            >
              <CheckCircle2 size={28} className="mx-auto text-[#22C55E]" />
              <div className="text-sm font-black">All Customer Accounts Cleared!</div>
              <p className="text-xs text-slate-400">
                No unpaid bills or pending udhaar balances found matching your filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingDebtors.map((acc) => {
                const isOverdue = acc.daysPending >= 7;
                return (
                  <div
                    key={acc.key}
                    className={`max-w-full overflow-x-hidden min-w-0 p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                      darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <h4 className="font-black text-sm text-slate-900 dark:text-white truncate">{acc.name}</h4>
                        <div className="text-xs text-slate-400 font-mono break-words">
                          {acc.phone || 'No phone'} · {acc.area}
                        </div>
                        <div className="text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                          <span className="text-slate-400">
                            {acc.unpaidOrders.length} unpaid {acc.unpaidOrders.length === 1 ? 'bill' : 'bills'}
                          </span>
                          {acc.oldestUnpaidDate && (
                            <>
                              <span className="text-slate-500">·</span>
                              <span className={isOverdue ? 'text-rose-400 font-bold' : 'text-amber-400 font-semibold'}>
                                {acc.daysPending === 0
                                  ? 'Since today'
                                  : `Pending ${acc.daysPending} ${acc.daysPending === 1 ? 'day' : 'days'}`}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">Balance Due</div>
                        <div className="text-lg font-black text-rose-500 dark:text-rose-400">
                          Rs. {acc.totalDue.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                      <a
                        href={buildWhatsAppReminderUrl(acc)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 basis-full min-[400px]:basis-auto flex-1 inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs transition-all cursor-pointer whitespace-nowrap"
                      >
                        <MessageCircle size={14} className="shrink-0" />
                        <span className="truncate">WhatsApp Reminder</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleOpenSettleModal(acc)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-bold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <CreditCard size={14} />
                        <span>Settle</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAccountKey(acc.key);
                          setSubTab('statement');
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl border font-bold text-xs cursor-pointer whitespace-nowrap ${
                          darkMode
                            ? 'border-[#25382B] bg-[#17231B] text-slate-200 hover:border-[#22C55E]/40'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <FileText size={14} />
                        <span>Statement</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ===================================================================
           SUB-VIEW 2: MONTHLY CUSTOMER STATEMENT (JPG & PRINT/PDF)
           =================================================================== */
        <div className="space-y-4">
          {/* Controls Bar */}
          <div
            className={`max-w-full overflow-x-hidden min-w-0 p-4 rounded-2xl border grid grid-cols-1 md:grid-cols-12 gap-3 items-end no-print ${
              darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
            }`}
          >
            <div className="md:col-span-5 min-w-0">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Select Customer / Hotel Account
              </label>
              <select
                value={statementAccount?.key || ''}
                onChange={(e) => {
                  setSelectedAccountKey(e.target.value);
                  setStatementWaFallbackUrl(null);
                }}
                className={`w-full min-w-0 min-h-[42px] px-3 rounded-xl border text-xs font-bold focus:outline-none focus:border-[#22C55E] ${
                  darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                {allAccounts.length === 0 ? (
                  <option value="">No customers found</option>
                ) : (
                  allAccounts.map((acc) => (
                    <option key={acc.key} value={acc.key}>
                      {acc.name} ({acc.phone || 'No Phone'}) {acc.totalDue > 0 ? `— Due Rs. ${acc.totalDue.toLocaleString()}` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="md:col-span-3 min-w-0">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Statement Month
              </label>
              <div className="relative">
                <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    setStatementWaFallbackUrl(null);
                  }}
                  className={`w-full min-w-0 min-h-[42px] pl-9 pr-3 rounded-xl border text-xs font-bold focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>
            </div>

            <div className="md:col-span-4 min-w-0 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={!statementAccount || isDownloadingJpg}
                onClick={handleDownloadStatementJpg}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Download size={14} />
                <span>{isDownloadingJpg ? 'Generating...' : 'Download JPG'}</span>
              </button>

              <button
                type="button"
                disabled={!statementAccount}
                onClick={() => window.print()}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl border font-bold text-xs cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                  darkMode
                    ? 'border-[#25382B] bg-[#17231B] hover:border-[#22C55E]/50 text-white'
                    : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-900'
                }`}
              >
                <Printer size={14} />
                <span>Print / Save PDF</span>
              </button>

              {statementAccount && (
                <button
                  type="button"
                  disabled={isSharingStatementWa || isDownloadingJpg}
                  onClick={handleShareStatementWhatsApp}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[42px] rounded-xl border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 font-bold text-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <MessageCircle size={14} />
                  <span>{isSharingStatementWa ? 'Preparing...' : 'WhatsApp'}</span>
                </button>
              )}
            </div>
          </div>

          {statementWaFallbackUrl && statementAccount && (
            <div className="no-print rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={`font-semibold ${darkMode ? 'text-emerald-200' : 'text-emerald-900'}`}>
                Statement image &amp; summary prepared for {statementAccount.name}.
              </span>
              <a
                href={statementWaFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold"
              >
                <MessageCircle size={13} />
                <span>Open Customer WhatsApp</span>
              </a>
            </div>
          )}

          {/* Printable & Visual Statement Preview Sheet */}
          {statementAccount ? (
            <div
              id="printable-statement"
              className="max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-sm overflow-hidden"
            >
              {/* Statement Header */}
              <div className="bg-[#16834A] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                    Dogar Sabzi · Multan Chungi Sabzi Mandi, Lahore
                  </div>
                  <h4 className="text-lg sm:text-xl font-black tracking-tight mt-0.5">
                    MONTHLY ACCOUNT STATEMENT
                  </h4>
                  <div className="text-xs text-emerald-100 mt-0.5">
                    WhatsApp / Call: {settings.phone || '0321-8823388'}
                  </div>
                </div>
                <div className="sm:text-right shrink-0">
                  <div className="text-sm font-black uppercase">{statementData.monthLabel}</div>
                  <div className="text-xs text-emerald-100">
                    Generated: {new Date().toLocaleDateString('en-PK')}
                  </div>
                </div>
              </div>

              {/* Customer Details & 4 Summary KPIs */}
              <div className="p-4 sm:p-6 space-y-5 min-w-0">
                <div className="max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Customer / Hotel Account</div>
                    <div className="text-base font-black text-slate-900 break-words">
                      {statementAccount.name} ({statementAccount.phone || 'No Phone'})
                    </div>
                    <div className="text-xs text-slate-600 break-words">
                      {statementAccount.address}
                      {statementAccount.area ? ` · ${statementAccount.area}` : ''}
                    </div>
                  </div>
                  <div className="sm:text-right tabular-nums shrink-0">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Current Closing Udhaar</div>
                    <div
                      className={`text-xl font-black ${
                        statementData.closingBalance > 0 ? 'text-rose-600' : 'text-[#16834A]'
                      }`}
                    >
                      Rs. {statementData.closingBalance.toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 tabular-nums">
                  <div className="max-w-full overflow-x-hidden min-w-0 p-3 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="text-[10px] font-bold uppercase text-slate-500 truncate">Previous Balance</div>
                    <div className="text-base font-black text-slate-800 mt-0.5 truncate">
                      Rs. {statementData.openingBalance.toLocaleString()}
                    </div>
                  </div>
                  <div className="max-w-full overflow-x-hidden min-w-0 p-3 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="text-[10px] font-bold uppercase text-slate-500 truncate">Month Billed</div>
                    <div className="text-base font-black text-slate-900 mt-0.5 truncate">
                      Rs. {statementData.monthBilled.toLocaleString()}
                    </div>
                  </div>
                  <div className="max-w-full overflow-x-hidden min-w-0 p-3 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="text-[10px] font-bold uppercase text-slate-500 truncate">Paid / Received</div>
                    <div className="text-base font-black text-[#16834A] mt-0.5 truncate">
                      Rs. {statementData.monthPaid.toLocaleString()}
                    </div>
                  </div>
                  <div
                    className={`max-w-full overflow-x-hidden min-w-0 p-3 rounded-xl border ${
                      statementData.closingBalance > 0
                        ? 'border-rose-200 bg-rose-50'
                        : 'border-emerald-200 bg-emerald-50'
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase text-slate-500 truncate">Closing Due</div>
                    <div
                      className={`text-base font-black mt-0.5 truncate ${
                        statementData.closingBalance > 0 ? 'text-rose-600' : 'text-[#16834A]'
                      }`}
                    >
                      Rs. {statementData.closingBalance.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Orders Table (Responsive scroll wrapper for narrow screens) */}
                <div className="max-w-full overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs min-w-[540px]">
                    <thead>
                      <tr className="bg-slate-900 text-white uppercase text-[10px]">
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Bill ID</th>
                        <th className="py-2.5 px-3">Items Summary</th>
                        <th className="py-2.5 px-3 text-right">Bill Total</th>
                        <th className="py-2.5 px-3 text-right">Paid</th>
                        <th className="py-2.5 px-3 text-right">Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {statementData.orderRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-500">
                            No bills recorded for {statementData.monthLabel}.
                          </td>
                        </tr>
                      ) : (
                        statementData.orderRows.map((row) => (
                          <tr key={row.orderId} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{row.dateStr}</td>
                            <td className="py-2.5 px-3 font-mono font-bold text-[#16834A] whitespace-nowrap">
                              {row.orderId}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 max-w-[260px] truncate">
                              {row.itemsSummary}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold whitespace-nowrap">
                              Rs. {row.total.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#16834A] whitespace-nowrap">
                              Rs. {row.paid.toLocaleString()}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-black whitespace-nowrap ${
                                row.balanceDue > 0 ? 'text-rose-600' : 'text-[#16834A]'
                              }`}
                            >
                              {row.balanceDue > 0 ? `Rs. ${row.balanceDue.toLocaleString()}` : 'PAID'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="pt-2 border-t border-slate-200 text-center text-xs text-slate-600 space-y-0.5">
                  <div className="font-bold text-[#16834A]">
                    For Payment ({settings.bankAccountTitle || 'Alam Sher'}): {settings.bankName || 'MCB Bank'} {settings.bankAccountNumber || '1166043241000889'} · JazzCash {settings.jazzCashNumber || '03008540545'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Thank you for your business with Dogar Sabzi!
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-2xl border border-slate-200/20 text-center text-xs text-slate-400">
              No customers available to generate a statement yet.
            </div>
          )}
        </div>
      )}

      {/* Settle Udhaar Modal */}
      {settlingAccount && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs no-print"
          onClick={() => setSettlingAccount(null)}
        >
          <div
            className={`w-full max-w-md min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden ${
              darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mt-2.5 sm:hidden" />
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">Receive Udhaar Payment</h3>
                <p className="text-xs text-slate-400">
                  {settlingAccount.name} · Pending: Rs. {settlingAccount.totalDue.toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettlingAccount(null)}
                className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmSettle} className="p-4 sm:p-5 pb-safe space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">
                  Amount Received (PKR) *
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className={`w-full min-h-[44px] px-3 rounded-xl border font-mono font-bold text-base sm:text-sm tabular-nums focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-bold focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <option value="Cash">Cash</option>
                  <option value="JazzCash">JazzCash</option>
                  <option value="EasyPaisa">EasyPaisa</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">
                  Reference / Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Tid # / Collected by Aleem"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className={`w-full min-h-[42px] px-3 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettlingAccount(null)}
                  className="px-4 min-h-[42px] rounded-xl border border-white/15 text-slate-400 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 min-h-[42px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black cursor-pointer"
                >
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
