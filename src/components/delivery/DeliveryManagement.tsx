import React, { useState } from 'react';
import { 
  Truck, 
  MapPin, 
  Phone, 
  Clock, 
  CheckCircle2, 
  User, 
  Navigation, 
  FileText, 
  Search,
  Filter,
  DollarSign
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Order, OrderStatus, DeliveryPartner } from '../../types';
import { LAHORE_AREAS } from '../../data/initialData';

export const DeliveryManagement: React.FC = () => {
  const { orders, updateOrderStatus, updateOrderDetails, setSelectedOrderForInvoice } = useStore();
  const [selectedArea, setSelectedArea] = useState<string>('All');
  const [selectedPartner, setSelectedPartner] = useState<string>('All');
  const [search, setSearch] = useState('');

  // Rider assignment inline modal
  const [assigningOrder, setAssigningOrder] = useState<Order | null>(null);
  const [partner, setPartner] = useState<DeliveryPartner>('Yango');
  const [riderName, setRiderName] = useState('');
  const [riderPhone, setRiderPhone] = useState('');

  const openAssignModal = (order: Order) => {
    setAssigningOrder(order);
    setPartner(order.deliveryPartner);
    setRiderName(order.riderName || '');
    setRiderPhone(order.riderPhone || '');
  };

  const handleSaveRider = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningOrder) return;

    updateOrderDetails(assigningOrder.id, {
      deliveryPartner: partner,
      riderName: riderName || undefined,
      riderPhone: riderPhone || undefined,
      orderStatus: assigningOrder.orderStatus === 'New Order' ? 'Preparing' : assigningOrder.orderStatus
    });

    setAssigningOrder(null);
  };

  // Filter deliveries
  const filteredDeliveries = orders.filter(o => {
    const matchesArea = selectedArea === 'All' || o.deliveryArea === selectedArea;
    const matchesPartner = selectedPartner === 'All' || o.deliveryPartner === selectedPartner;
    const matchesSearch = !search || 
      o.id.toLowerCase().includes(search.toLowerCase()) || 
      o.customerName.toLowerCase().includes(search.toLowerCase()) ||
      o.deliveryAddress.toLowerCase().includes(search.toLowerCase()) ||
      (o.riderName && o.riderName.toLowerCase().includes(search.toLowerCase()));
    return matchesArea && matchesPartner && matchesSearch;
  });

  // Calculate morning dispatch statistics
  const totalRiderCharges = orders.reduce((sum, o) => sum + o.deliveryCharges, 0);
  const outForDeliveryCount = orders.filter(o => o.orderStatus === 'Out for Delivery').length;
  const deliveredCount = orders.filter(o => o.orderStatus === 'Delivered').length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <Clock size={15} />
            <span>Regular Dispatch Window: 5:00 AM – 11:00 AM Daily</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Lahore Delivery & Rider Management
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Assign morning routes to Yango, inDrive, or in-house delivery riders. Rider fees are collected separately.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-xs bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl text-[#16834A] font-bold">
            Delivered Today: {deliveredCount}
          </div>
          <div className="text-xs bg-blue-50 border border-blue-200 px-3.5 py-2 rounded-xl text-blue-800 font-bold">
            Out on Road: {outForDeliveryCount}
          </div>
        </div>
      </div>

      {/* Dogar Sabzi Post-Delivery Notice */}
      <div className="bg-[#16834A]/5 border border-[#16834A]/20 p-4 rounded-2xl flex items-start gap-3 text-xs text-slate-700">
        <Truck size={18} className="text-[#16834A] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-[#16834A]">Dogar Sabzi Home Delivery Business Rule: </span>
          Dogar Sabzi riders deliver fresh produce directly to customers' doors between 5:00 AM and 11:00 AM. 
          Customers inspect freshness and weight, then transfer the vegetable bill via JazzCash or EasyPaisa.
          The rider delivery fee is paid directly to the rider upon drop-off.
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative w-full md:max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search address, rider name, order ID..."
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
            <option value="All">All Lahore Areas</option>
            {LAHORE_AREAS.map(a => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          <select
            value={selectedPartner}
            onChange={(e) => setSelectedPartner(e.target.value)}
            className="bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 outline-none"
          >
            <option value="All">All Delivery Partners</option>
            <option value="Dogar Sabzi Own Rider">Dogar Sabzi Own Rider</option>
            <option value="Yango">Yango Delivery</option>
            <option value="inDrive">inDrive Courier</option>
            <option value="Other Riders">Other 3P Riders</option>
          </select>
        </div>
      </div>

      {/* Deliveries Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredDeliveries.map(order => {
          const isDelivered = order.orderStatus === 'Delivered';
          const isOut = order.orderStatus === 'Out for Delivery';
          
          return (
            <div 
              key={order.id}
              className="bg-white rounded-2xl border border-[#E2E8E5] p-5 shadow-2xs flex flex-col justify-between space-y-4 hover:border-[#16834A]/40 transition-colors"
            >
              {/* Top Row: Order ID & Status */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-extrabold text-[#16834A] text-sm">{order.id}</span>
                  <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold ${
                    isDelivered 
                      ? 'bg-emerald-100 text-emerald-800' 
                      : isOut 
                        ? 'bg-blue-100 text-blue-800' 
                        : 'bg-amber-100 text-amber-800'
                  }`}>
                    {order.orderStatus}
                  </span>
                </div>

                {/* Customer & Address */}
                <h4 className="font-bold text-[#202923] text-sm">{order.customerName}</h4>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                  <Phone size={12} className="text-[#16834A]" />
                  <span>{order.customerPhone}</span>
                </div>
                <div className="flex items-start gap-1.5 text-xs text-slate-600 mt-1.5 bg-[#F4F7F5] p-2 rounded-xl">
                  <MapPin size={14} className="text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-800 block">{order.deliveryArea}</span>
                    <span className="text-[11px] text-slate-500 leading-tight">{order.deliveryAddress}</span>
                  </div>
                </div>
              </div>

              {/* Rider Assignment & Charges */}
              <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span className="flex items-center gap-1">
                    <Truck size={13} className="text-[#16834A]" />
                    <span className="font-semibold">{order.deliveryPartner}</span>
                  </span>
                  <span className="font-bold text-slate-800">
                    {order.riderName || 'Rider Unassigned'}
                  </span>
                </div>

                {order.riderPhone && (
                  <div className="text-[11px] text-slate-500">
                    Rider Mobile: <span className="font-mono">{order.riderPhone}</span>
                  </div>
                )}

                <div className="flex items-center justify-between bg-slate-50 p-2 rounded-xl font-bold">
                  <span className="text-slate-500">Rider Delivery Fee:</span>
                  <span className="text-[#16834A] tabular-nums">Rs. {order.deliveryCharges}</span>
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Vegetable Bill (To Dogar Sabzi):</span>
                  <span className="font-bold text-slate-800 tabular-nums">Rs. {order.vegetableTotal} ({order.paymentStatus})</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => openAssignModal(order)}
                  className="flex-1 py-2 rounded-xl border border-[#E2E8E5] hover:bg-[#F4F7F5] text-slate-700 font-semibold text-xs transition-colors"
                >
                  Assign Rider
                </button>

                {!isDelivered ? (
                  <button
                    onClick={() => updateOrderStatus(order.id, 'Delivered')}
                    className="flex-1 py-2 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold text-xs transition-colors shadow-2xs"
                  >
                    Mark Delivered
                  </button>
                ) : (
                  <button
                    onClick={() => setSelectedOrderForInvoice(order)}
                    className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1"
                  >
                    <FileText size={13} />
                    <span>Invoice</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Assign Rider Modal */}
      {assigningOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <Truck size={16} className="text-[#16834A]" />
                <span>Assign Delivery Rider ({assigningOrder.id})</span>
              </h3>
              <button 
                onClick={() => setAssigningOrder(null)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveRider} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Delivery Partner Company *</label>
                <select
                  value={partner}
                  onChange={(e) => setPartner(e.target.value as DeliveryPartner)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
                >
                  <option value="Yango">Yango</option>
                  <option value="inDrive">inDrive</option>
                  <option value="Dogar Sabzi Own Rider">Dogar Sabzi Own Rider</option>
                  <option value="Other Riders">Other Delivery Rider</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Rider Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tariq Mehmood"
                  value={riderName}
                  onChange={(e) => setRiderName(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Rider Mobile Number</label>
                <input
                  type="tel"
                  placeholder="03124589921"
                  value={riderPhone}
                  onChange={(e) => setRiderPhone(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssigningOrder(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold"
                >
                  Confirm & Dispatch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
