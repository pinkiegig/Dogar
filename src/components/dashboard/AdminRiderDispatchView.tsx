import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  MapPin,
  Phone,
  Search,
  Trash2,
  Truck,
  UserCheck,
  Wallet,
  X
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DeliveryPartner, Order, OrderStatus, PaymentMethod } from '../../types';
import { LAHORE_AREAS } from '../../data/initialData';
import { generateRiderDeliverySheetImage } from '../../lib/receiptCanvas';

const toLocalDateKey = (dateInput: string | Date): string => {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return dateInput;
  }
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

interface AdminRiderDispatchViewProps {
  onBackToOverview?: () => void;
}

export const AdminRiderDispatchView: React.FC<AdminRiderDispatchViewProps> = ({ onBackToOverview: _onBackToOverview }) => {
  const {
    orders,
    riderSettlements,
    settings,
    currentUser,
    darkMode,
    updateOrderDetails,
    updateOrderStatus,
    updatePaymentStatus,
    recordRiderSettlement,
    deleteRiderSettlement,
    showToast
  } = useStore();

  const isOwner = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';

  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterdayDate);
  const weekDate = new Date(now);
  weekDate.setDate(weekDate.getDate() - 6);
  const weekStartKey = toLocalDateKey(weekDate);

  const [datePreset, setDatePreset] = useState<'today' | 'yesterday' | 'week' | 'all' | 'custom'>('today');
  const [customDate, setCustomDate] = useState<string>(todayKey);
  const [areaFilter, setAreaFilter] = useState<string>('All');
  const [partnerFilter, setPartnerFilter] = useState<string>('All');
  const [riderFilter, setRiderFilter] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [isDownloadingSheet, setIsDownloadingSheet] = useState(false);

  // Assign Rider modal state
  const [assigningOrder, setAssigningOrder] = useState<Order | null>(null);
  const [assignPartner, setAssignPartner] = useState<DeliveryPartner>('Dogar Sabzi Own Rider');
  const [assignRiderName, setAssignRiderName] = useState('');
  const [assignRiderPhone, setAssignRiderPhone] = useState('');

  // Record Settlement modal state
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [settleRiderName, setSettleRiderName] = useState('');
  const [settleRiderPhone, setSettleRiderPhone] = useState('');
  const [settlePartner, setSettlePartner] = useState<DeliveryPartner>('Dogar Sabzi Own Rider');
  const [settleAmount, setSettleAmount] = useState('');
  const [settleOrdersCount, setSettleOrdersCount] = useState('1');
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('Cash');
  const [settleDateKey, setSettleDateKey] = useState(todayKey);
  const [settleNotes, setSettleNotes] = useState('');

  const availableAreas = useMemo(() => {
    const set = new Set<string>(LAHORE_AREAS);
    orders.forEach((o) => {
      if (o.deliveryArea) set.add(o.deliveryArea);
    });
    return Array.from(set);
  }, [orders]);

  const availableRiders = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (o.riderName && o.riderName.trim()) set.add(o.riderName.trim());
    });
    riderSettlements.forEach((s) => {
      if (s.riderName && s.riderName.trim()) set.add(s.riderName.trim());
    });
    return Array.from(set).sort();
  }, [orders, riderSettlements]);

  const matchesDateKey = (dateStr: string) => {
    const k = toLocalDateKey(dateStr);
    if (datePreset === 'today') return k === todayKey;
    if (datePreset === 'yesterday') return k === yesterdayKey;
    if (datePreset === 'week') return k >= weekStartKey;
    if (datePreset === 'custom') return !customDate || k === customDate;
    return true;
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (o.orderStatus === 'Cancelled') return false;
      if (!matchesDateKey(o.orderDate || o.createdAt)) return false;
      if (areaFilter !== 'All' && (o.deliveryArea || 'Lahore') !== areaFilter) return false;
      if (partnerFilter !== 'All' && o.deliveryPartner !== partnerFilter) return false;
      if (riderFilter !== 'All' && (o.riderName || '').trim() !== riderFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.customerPhone || '').toLowerCase().includes(q) ||
        (o.deliveryAddress || '').toLowerCase().includes(q) ||
        (o.riderName || '').toLowerCase().includes(q)
      );
    });
  }, [orders, datePreset, customDate, areaFilter, partnerFilter, riderFilter, search, todayKey, yesterdayKey, weekStartKey]);

  const filteredSettlements = useMemo(() => {
    return riderSettlements.filter((s) => {
      if (!matchesDateKey(s.dateKey)) return false;
      if (partnerFilter !== 'All' && s.deliveryPartner !== partnerFilter) return false;
      if (riderFilter !== 'All' && s.riderName.trim() !== riderFilter) return false;
      return true;
    });
  }, [riderSettlements, datePreset, customDate, partnerFilter, riderFilter, todayKey, yesterdayKey, weekStartKey]);

  // Per-rider summary (Orders Assigned, Delivered, Cash to Collect / Collected, Settled, Pending Cash)
  const riderSummaries = useMemo(() => {
    interface RiderAcc {
      riderKey: string;
      riderName: string;
      riderPhone: string;
      partner: DeliveryPartner;
      assignedOrders: number;
      deliveredOrders: number;
      expectedCashCollect: number;
      deliveryFees: number;
      settledCash: number;
    }

    const map = new Map<string, RiderAcc>();

    filteredOrders.forEach((o) => {
      const rName = (o.riderName || '').trim() || o.deliveryPartner || 'Unassigned Rider';
      const key = rName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          riderKey: key,
          riderName: rName,
          riderPhone: o.riderPhone || '',
          partner: o.deliveryPartner,
          assignedOrders: 0,
          deliveredOrders: 0,
          expectedCashCollect: 0,
          deliveryFees: 0,
          settledCash: 0
        });
      }
      const entry = map.get(key)!;
      entry.assignedOrders += 1;
      if (o.orderStatus === 'Delivered') {
        entry.deliveredOrders += 1;
      }
      if (o.riderPhone && !entry.riderPhone) {
        entry.riderPhone = o.riderPhone;
      }
      // Cash handled by rider = Cash method orders or unpaid COD bills
      const isCashHandled = o.paymentMethod === 'Cash' || o.paymentStatus !== 'Paid';
      if (isCashHandled) {
        entry.expectedCashCollect += Number(o.grandTotal) || 0;
      }
      entry.deliveryFees += Number(o.deliveryCharges) || 0;
    });

    filteredSettlements.forEach((s) => {
      const key = s.riderName.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          riderKey: key,
          riderName: s.riderName.trim(),
          riderPhone: s.riderPhone || '',
          partner: s.deliveryPartner,
          assignedOrders: 0,
          deliveredOrders: 0,
          expectedCashCollect: 0,
          deliveryFees: 0,
          settledCash: 0
        });
      }
      map.get(key)!.settledCash += Number(s.amountCollected) || 0;
    });

    return Array.from(map.values()).sort((a, b) => {
      const pendA = Math.max(0, a.expectedCashCollect - a.settledCash);
      const pendB = Math.max(0, b.expectedCashCollect - b.settledCash);
      return pendB - pendA || b.assignedOrders - a.assignedOrders;
    });
  }, [filteredOrders, filteredSettlements]);

  const kpiTotals = useMemo(() => {
    const totalStops = filteredOrders.length;
    const deliveredCount = filteredOrders.filter((o) => o.orderStatus === 'Delivered').length;
    const totalExpectedCash = riderSummaries.reduce((s, r) => s + r.expectedCashCollect, 0);
    const totalSettledCash = filteredSettlements.reduce((s, x) => s + (Number(x.amountCollected) || 0), 0);
    const pendingWithRiders = Math.max(0, totalExpectedCash - totalSettledCash);
    return { totalStops, deliveredCount, totalExpectedCash, totalSettledCash, pendingWithRiders };
  }, [filteredOrders, riderSummaries, filteredSettlements]);

  if (!isOwner) {
    return (
      <div className="p-8 rounded-3xl border border-rose-500/30 bg-rose-500/10 text-center space-y-2">
        <Lock size={28} className="mx-auto text-rose-400" />
        <h3 className="text-base font-black text-white">Admin Access Only</h3>
        <p className="text-xs text-slate-400">
          Rider Delivery Sheets and Rider Cash Settlements are strictly restricted to Store Admin.
        </p>
      </div>
    );
  }

  const handleDownloadDispatchSheet = async () => {
    try {
      setIsDownloadingSheet(true);
      const dateLabel =
        datePreset === 'today'
          ? `Today (${todayKey})`
          : datePreset === 'yesterday'
            ? `Yesterday (${yesterdayKey})`
            : datePreset === 'week'
              ? 'Last 7 Days'
              : datePreset === 'custom'
                ? customDate
                : 'All Dates';

      const res = await generateRiderDeliverySheetImage({
        title: 'Rider Delivery & Cash Sheet',
        dateLabel,
        areaLabel: areaFilter === 'All' ? 'All Lahore Areas' : areaFilter,
        riderLabel: riderFilter !== 'All' ? riderFilter : partnerFilter === 'All' ? 'All Riders' : partnerFilter,
        orders: filteredOrders,
        settings
      });

      const link = document.createElement('a');
      link.href = res.dataUrl;
      link.download = `Dogar_Sabzi_Rider_Sheet_${datePreset === 'custom' ? customDate : datePreset}_${todayKey}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Rider Delivery Sheet JPG downloaded (${filteredOrders.length} orders)!`);
    } catch (err) {
      console.error('Rider sheet JPG error:', err);
      showToast('Could not generate Rider Delivery Sheet image', 'error');
    } finally {
      setIsDownloadingSheet(false);
    }
  };

  const openAssignModal = (order: Order) => {
    setAssigningOrder(order);
    setAssignPartner(order.deliveryPartner || 'Dogar Sabzi Own Rider');
    setAssignRiderName(order.riderName || '');
    setAssignRiderPhone(order.riderPhone || '');
  };

  const handleSaveRiderAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningOrder) return;
    updateOrderDetails(assigningOrder.id, {
      deliveryPartner: assignPartner,
      riderName: assignRiderName.trim(),
      riderPhone: assignRiderPhone.trim(),
      orderStatus: assigningOrder.orderStatus === 'New Order' ? 'Out for Delivery' : assigningOrder.orderStatus
    });
    setAssigningOrder(null);
  };

  const openSettleModal = (prefill?: {
    riderName: string;
    riderPhone: string;
    partner: DeliveryPartner;
    pendingAmount: number;
    ordersCount: number;
  }) => {
    setSettleRiderName(prefill?.riderName || '');
    setSettleRiderPhone(prefill?.riderPhone || '');
    setSettlePartner(prefill?.partner || 'Dogar Sabzi Own Rider');
    setSettleAmount(prefill && prefill.pendingAmount > 0 ? String(prefill.pendingAmount) : '');
    setSettleOrdersCount(prefill ? String(Math.max(1, prefill.ordersCount)) : '1');
    setSettleMethod('Cash');
    setSettleDateKey(datePreset === 'custom' && customDate ? customDate : todayKey);
    setSettleNotes('');
    setIsSettleModalOpen(true);
  };

  const handleSubmitSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await recordRiderSettlement({
      dateKey: settleDateKey || todayKey,
      riderName: settleRiderName,
      riderPhone: settleRiderPhone.trim(),
      deliveryPartner: settlePartner,
      amountCollected: Number(settleAmount) || 0,
      ordersCount: Math.max(1, Number(settleOrdersCount) || 1),
      paymentMethod: settleMethod,
      notes: settleNotes.trim()
    });
    if (res) {
      setIsSettleModalOpen(false);
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-4 min-w-0">
      {/* Header & Top Actions */}
      <div
        className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
          darkMode ? 'bg-[#121B15] border-[#223328] text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
        }`}
      >
        <div className="space-y-1 min-w-0">
          <div className="text-[11px] font-bold text-amber-400 flex items-center gap-1.5">
            <Lock size={12} className="shrink-0" />
            <span className="truncate">Admin Only · Rider Dispatch &amp; Cash Settlement</span>
          </div>
          <h3 className="text-base sm:text-lg font-black tracking-tight break-words">
            Rider Delivery Sheet &amp; Cash Settlement (رائیڈر ڈیلیوری شیٹ اور کیش حساب)
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-400">
            Filter orders by Area or Rider, download the Rider Delivery Sheet JPG, and settle cash collected by each rider.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isDownloadingSheet}
            onClick={handleDownloadDispatchSheet}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download size={14} />
            <span>{isDownloadingSheet ? 'Generating...' : 'Download Sheet JPG'}</span>
          </button>

          <button
            type="button"
            onClick={() => openSettleModal()}
            className={`inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl border font-bold text-xs cursor-pointer whitespace-nowrap ${
              darkMode
                ? 'border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                : 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#16834A]'
            }`}
          >
            <Wallet size={14} />
            <span>Receive Cash from Rider</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 tabular-nums">
        <div
          className={`max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-4 rounded-2xl border ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
          }`}
        >
          <div className="text-[10px] font-bold uppercase text-slate-400 truncate">Orders / Delivered</div>
          <div className="text-lg sm:text-2xl font-black mt-0.5 text-slate-900 dark:text-white break-words">
            {kpiTotals.totalStops}{' '}
            <span className="text-xs font-bold text-[#22C55E]">({kpiTotals.deliveredCount} Deliv.)</span>
          </div>
        </div>

        <div
          className={`max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-4 rounded-2xl border ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
          }`}
        >
          <div className="text-[10px] font-bold uppercase text-slate-400 truncate">Expected COD Cash</div>
          <div className="text-lg sm:text-2xl font-black mt-0.5 text-slate-900 dark:text-white truncate">
            Rs. {kpiTotals.totalExpectedCash.toLocaleString()}
          </div>
        </div>

        <div
          className={`max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-4 rounded-2xl border ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
          }`}
        >
          <div className="text-[10px] font-bold uppercase text-slate-400 truncate">Cash Settled to Admin</div>
          <div className="text-lg sm:text-2xl font-black mt-0.5 text-[#22C55E] truncate">
            Rs. {kpiTotals.totalSettledCash.toLocaleString()}
          </div>
        </div>

        <div
          className={`max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-4 rounded-2xl border ${
            darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
          }`}
        >
          <div className="text-[10px] font-bold uppercase text-slate-400 truncate">Pending with Riders</div>
          <div
            className={`text-lg sm:text-2xl font-black mt-0.5 truncate ${
              kpiTotals.pendingWithRiders > 0 ? 'text-amber-400' : 'text-[#22C55E]'
            }`}
          >
            Rs. {kpiTotals.pendingWithRiders.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div
        className={`max-w-full overflow-x-hidden min-w-0 p-3.5 sm:p-4 rounded-2xl border space-y-2.5 ${
          darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: 'week', label: 'Last 7 Days' },
            { id: 'all', label: 'All Dates' },
            { id: 'custom', label: 'Pick Date' }
          ].map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDatePreset(d.id as typeof datePreset)}
              className={`px-3 min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                datePreset === d.id
                  ? 'bg-[#22C55E] border-[#22C55E] text-slate-950 font-black'
                  : darkMode
                    ? 'bg-[#0E1611] border-[#223828] text-slate-300'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {d.label}
            </button>
          ))}

          {datePreset === 'custom' && (
            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-bold ${
                darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order, customer, address, rider..."
              className={`w-full min-h-[40px] pl-9 pr-3 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold ${
              darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <option value="All">All Lahore Areas</option>
            {availableAreas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            value={partnerFilter}
            onChange={(e) => setPartnerFilter(e.target.value)}
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold ${
              darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <option value="All">All Partners</option>
            <option value="Dogar Sabzi Own Rider">Dogar Sabzi Own Rider</option>
            <option value="Yango">Yango</option>
            <option value="inDrive">inDrive</option>
            <option value="Other Riders">Other Riders</option>
          </select>

          <select
            value={riderFilter}
            onChange={(e) => setRiderFilter(e.target.value)}
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold ${
              darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <option value="All">All Specific Riders</option>
            {availableRiders.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Rider Cash Accountability Cards */}
      {riderSummaries.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Rider-Wise Cash Collection &amp; Pending Settlement
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {riderSummaries.map((r) => {
              const pendingCash = Math.max(0, r.expectedCashCollect - r.settledCash);
              return (
                <div
                  key={r.riderKey}
                  className={`max-w-full overflow-x-hidden min-w-0 p-4 rounded-2xl border space-y-3 ${
                    darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-black text-sm text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                        <Truck size={14} className="text-[#22C55E] shrink-0" />
                        <span className="truncate">{r.riderName}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {r.partner}
                        {r.riderPhone ? ` · ${r.riderPhone}` : ''}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-slate-400 tabular-nums shrink-0">
                      {r.deliveredOrders}/{r.assignedOrders} Deliv.
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center p-2.5 rounded-xl bg-black/15 dark:bg-[#0D1510] border border-white/5 tabular-nums">
                    <div className="min-w-0">
                      <div className="text-[9px] text-slate-400 uppercase font-bold truncate">COD Cash</div>
                      <div className="text-xs font-black text-white break-words">
                        Rs. {r.expectedCashCollect.toLocaleString()}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[9px] text-slate-400 uppercase font-bold truncate">Deposited</div>
                      <div className="text-xs font-black text-[#22C55E] break-words">
                        Rs. {r.settledCash.toLocaleString()}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[9px] text-slate-400 uppercase font-bold truncate">Pending</div>
                      <div className={`text-xs font-black break-words ${pendingCash > 0 ? 'text-amber-400' : 'text-[#22C55E]'}`}>
                        Rs. {pendingCash.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      openSettleModal({
                        riderName: r.riderName,
                        riderPhone: r.riderPhone,
                        partner: r.partner,
                        pendingAmount: pendingCash,
                        ordersCount: r.deliveredOrders || r.assignedOrders
                      })
                    }
                    className="w-full min-h-[38px] rounded-xl bg-[#22C55E]/15 hover:bg-[#22C55E]/25 border border-[#22C55E]/35 text-[#22C55E] font-black text-xs cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 size={14} />
                    <span>Settle / Receive Cash</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Orders Dispatch List */}
      <div
        className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3 ${
          darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-black">
            Dispatch Orders ({filteredOrders.length})
          </h4>
          <span className="text-[11px] text-slate-400">
            Assign rider names and mark Delivered to track cash handover
          </span>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No orders matched the selected date, area, or rider filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredOrders.map((order) => {
              const isPaid = order.paymentStatus === 'Paid';
              return (
                <div
                  key={order.id}
                  className={`max-w-full overflow-x-hidden min-w-0 p-3.5 rounded-2xl border space-y-2.5 ${
                    darkMode ? 'bg-[#0E1611] border-[#1E3125]' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-black text-[#22C55E] shrink-0">{order.id}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-bold text-slate-300 truncate">{order.deliveryArea || 'Lahore'}</span>
                      </div>
                      <div className="font-black text-sm text-slate-900 dark:text-white truncate mt-0.5">
                        {order.customerName}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <Phone size={11} className="shrink-0" />
                        <span className="font-mono truncate">{order.customerPhone}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        Rs. {order.grandTotal.toLocaleString()}
                      </div>
                      <button
                        type="button"
                        onClick={() => updatePaymentStatus(order.id, isPaid ? 'Unpaid' : 'Paid')}
                        className={`mt-1 px-2.5 min-h-[28px] rounded-lg text-[10px] font-black border cursor-pointer ${
                          isPaid
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                        }`}
                      >
                        {isPaid ? 'Paid' : `COD (${order.paymentMethod})`}
                      </button>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 flex items-start gap-1.5 min-w-0">
                    <MapPin size={12} className="shrink-0 mt-0.5 text-slate-500" />
                    <span className="line-clamp-2 break-words">{order.deliveryAddress}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                    <select
                      value={order.orderStatus}
                      onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                      className={`min-w-0 flex-1 basis-[130px] min-h-[38px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        darkMode ? 'bg-[#152319] border-white/15 text-slate-100' : 'bg-white border-slate-300 text-slate-800'
                      }`}
                    >
                      <option value="New Order">New Order</option>
                      <option value="Confirmed">Confirmed</option>
                      <option value="Preparing">Preparing</option>
                      <option value="Out for Delivery">Out for Delivery</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => openAssignModal(order)}
                      className={`max-w-full min-w-0 inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap ${
                        order.riderName
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : darkMode
                            ? 'border-[#25382B] bg-[#16231A] text-slate-200'
                            : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      <UserCheck size={13} className="shrink-0" />
                      <span className="truncate">{order.riderName ? order.riderName : `Assign (${order.deliveryPartner})`}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Rider Cash Settlement History */}
      <div
        className={`max-w-full overflow-x-hidden min-w-0 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border space-y-3 ${
          darkMode ? 'bg-[#121B15] border-[#223328]' : 'bg-white border-slate-200 shadow-2xs'
        }`}
      >
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-black">
            Rider Cash Handovers History ({filteredSettlements.length})
          </h4>
        </div>

        {filteredSettlements.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            No rider cash settlements recorded for the selected period yet.
          </div>
        ) : (
          <div className="space-y-2">
            {filteredSettlements.map((s) => (
              <div
                key={s.id}
                className={`max-w-full overflow-x-hidden min-w-0 p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                  darkMode ? 'bg-[#0E1611] border-[#1E3125]' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-black text-slate-900 dark:text-white break-words">
                    {s.riderName}{' '}
                    <span className="font-semibold text-slate-400">
                      ({s.deliveryPartner} · {s.ordersCount} orders)
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums break-words">
                    {s.dateKey} · Method: {s.paymentMethod}
                    {s.notes ? ` · ${s.notes}` : ''} · Recorded by {s.recordedBy}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-sm font-black text-[#22C55E] tabular-nums">
                    + Rs. {s.amountCollected.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteRiderSettlement(s.id)}
                    className="w-8 h-8 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 flex items-center justify-center cursor-pointer"
                    title="Delete settlement record"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assign Rider Modal */}
      {assigningOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setAssigningOrder(null)}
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
                <h3 className="text-base font-black">Assign Rider · {assigningOrder.id}</h3>
                <p className="text-xs text-slate-400">
                  {assigningOrder.customerName} ({assigningOrder.deliveryArea})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssigningOrder(null)}
                className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveRiderAssign} className="p-4 sm:p-5 pb-safe space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Delivery Partner</label>
                <select
                  value={assignPartner}
                  onChange={(e) => setAssignPartner(e.target.value as DeliveryPartner)}
                  className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-bold ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <option value="Dogar Sabzi Own Rider">Dogar Sabzi Own Rider</option>
                  <option value="Yango">Yango</option>
                  <option value="inDrive">inDrive</option>
                  <option value="Other Riders">Other Riders</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Rider Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bilal Rider / Asif"
                  value={assignRiderName}
                  onChange={(e) => setAssignRiderName(e.target.value)}
                  className={`w-full min-h-[42px] px-3 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Rider Phone</label>
                <input
                  type="tel"
                  inputMode="tel"
                  placeholder="03XX-XXXXXXX"
                  value={assignRiderPhone}
                  onChange={(e) => setAssignRiderPhone(e.target.value)}
                  className={`w-full min-h-[42px] px-3 rounded-xl border font-mono text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssigningOrder(null)}
                  className="px-4 min-h-[40px] rounded-xl border border-white/15 text-slate-400 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 min-h-[40px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black cursor-pointer"
                >
                  Save Rider
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receive Cash Settlement Modal */}
      {isSettleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setIsSettleModalOpen(false)}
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
                <h3 className="text-base font-black">Receive Cash from Rider</h3>
                <p className="text-xs text-slate-400">Record cash deposited by rider to Admin</p>
              </div>
              <button
                type="button"
                onClick={() => setIsSettleModalOpen(false)}
                className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitSettlement} className="p-4 sm:p-5 pb-safe space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Rider Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bilal Rider"
                    value={settleRiderName}
                    onChange={(e) => setSettleRiderName(e.target.value)}
                    className={`w-full min-h-[42px] px-3 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Date</label>
                  <input
                    type="date"
                    required
                    value={settleDateKey}
                    onChange={(e) => setSettleDateKey(e.target.value)}
                    className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-bold ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Cash Received (PKR) *</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    required
                    placeholder="5000"
                    value={settleAmount}
                    onChange={(e) => setSettleAmount(e.target.value)}
                    className={`w-full min-h-[42px] px-3 rounded-xl border font-mono font-bold text-base sm:text-xs tabular-nums focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Orders Count</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={settleOrdersCount}
                    onChange={(e) => setSettleOrdersCount(e.target.value)}
                    className={`w-full min-h-[42px] px-3 rounded-xl border font-mono font-bold text-base sm:text-xs tabular-nums focus:outline-none focus:border-[#22C55E] ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Partner</label>
                  <select
                    value={settlePartner}
                    onChange={(e) => setSettlePartner(e.target.value as DeliveryPartner)}
                    className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-bold ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="Dogar Sabzi Own Rider">Dogar Sabzi Own Rider</option>
                    <option value="Yango">Yango</option>
                    <option value="inDrive">inDrive</option>
                    <option value="Other Riders">Other Riders</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-[11px] text-slate-400">Method</label>
                  <select
                    value={settleMethod}
                    onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)}
                    className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-bold ${
                      darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="Cash">Cash</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="EasyPaisa">EasyPaisa</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px] text-slate-400">Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Morning round full cash received"
                  value={settleNotes}
                  onChange={(e) => setSettleNotes(e.target.value)}
                  className={`w-full min-h-[42px] px-3 rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] ${
                    darkMode ? 'bg-[#0E1611] border-[#223828] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSettleModalOpen(false)}
                  className="px-4 min-h-[42px] rounded-xl border border-white/15 text-slate-400 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 min-h-[42px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black cursor-pointer"
                >
                  Save Cash Settlement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
