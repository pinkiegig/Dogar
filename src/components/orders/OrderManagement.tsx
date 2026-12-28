import React, { useState } from 'react';
import { 
  Receipt, 
  Search, 
  Filter, 
  Clock, 
  Truck, 
  CheckCircle2, 
  XCircle, 
  Printer, 
  MessageCircle, 
  Edit3, 
  Eye, 
  Phone, 
  MapPin, 
  ChevronRight,
  DollarSign,
  AlertTriangle,
  History,
  CreditCard,
  ChevronLeft,
  Trash2
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Order, OrderStatus, PaymentStatus, PaymentMethod } from '../../types';
import { InvoiceModal } from '../invoice/InvoiceModal';
import {
  formatWeightedBillLine,
  getItemRatePerKg,
  isWeightedKgItem
} from '../../utils/weightBilling';

const ORDER_STATUSES: ('All' | OrderStatus)[] = [
  'All',
  'New Order',
  'Confirmed',
  'Preparing',
  'Ready for Delivery',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned'
];

export const OrderManagement: React.FC = () => {
  const { 
    orders, 
    currentUser,
    updateOrderStatus, 
    cancelOrder,
    deleteOrder,
    recordOrderPayment,
    updateOrderDetails,
    selectedOrderForInvoice, 
    setSelectedOrderForInvoice,
    showToast
  } = useStore();
  const isOwnerAdmin = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';

  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<'All' | OrderStatus>('All');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<'All' | PaymentStatus>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  
  // Edit Order modal state
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editNotes, setEditNotes] = useState('');

  // Cancel order modal
  const [cancelModalOrder, setCancelModalOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('Customer changed requirements');
  const [deleteTargetOrder, setDeleteTargetOrder] = useState<Order | null>(null);

  // Record payment modal
  const [paymentModalOrder, setPaymentModalOrder] = useState<Order | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('JazzCash');
  const [paymentRef, setPaymentRef] = useState('');

  // Status timeline modal
  const [timelineOrder, setTimelineOrder] = useState<Order | null>(null);

  const openEditModal = (order: Order) => {
    setEditingOrder(order);
    setEditNotes(order.notes || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    updateOrderDetails(editingOrder.id, {
      notes: editNotes
    });
    setEditingOrder(null);
  };

  const handleConfirmCancel = () => {
    if (!cancelModalOrder) return;
    cancelOrder(cancelModalOrder.id, cancelReason);
    setCancelModalOrder(null);
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalOrder || paymentAmount <= 0) return;
    recordOrderPayment(paymentModalOrder.id, paymentAmount, paymentMethod, paymentRef);
    setPaymentModalOrder(null);
  };

  const filteredOrders = orders.filter(o => {
    const matchesStatus = selectedStatus === 'All' || o.orderStatus === selectedStatus;
    const matchesPayment = selectedPaymentStatus === 'All' || o.paymentStatus === selectedPaymentStatus;
    const matchesSearch = !search || 
      o.id.toLowerCase().includes(search.toLowerCase()) || 
      o.customerName.toLowerCase().includes(search.toLowerCase()) ||
      o.customerPhone.includes(search) ||
      o.deliveryArea.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesPayment && matchesSearch;
  });

  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage) || 1;
  const paginatedOrders = filteredOrders.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16834A] mb-1">
            <Receipt size={15} />
            <span>Order Processing & Dispatch Station</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">
            Order Management & Billing
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track order lifecycle, record post-delivery payments, restore stock on cancellation, and inspect audit histories.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-xs bg-[#F4F7F5] border border-[#E2E8E5] px-3.5 py-2 rounded-xl text-slate-700 font-semibold">
            Total Orders: <span className="font-extrabold text-[#16834A]">{orders.length}</span>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 space-y-3 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Order ID (e.g. DS-2026-1001), customer, phone..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full bg-[#F4F7F5] border border-transparent focus:border-[#16834A] rounded-xl pl-10 pr-3 py-2 text-xs text-slate-800 outline-none"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-semibold text-slate-400">Payment:</span>
            <select
              value={selectedPaymentStatus}
              onChange={(e) => {
                setSelectedPaymentStatus(e.target.value as any);
                setCurrentPage(1);
              }}
              className="bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="All">All Payments</option>
              <option value="Paid">Paid Full</option>
              <option value="Unpaid">Unpaid (Post-Check)</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Pending Collection">Pending Collection</option>
            </select>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none pt-1 border-t border-slate-100">
          {ORDER_STATUSES.map(st => (
            <button
              key={st}
              onClick={() => {
                setSelectedStatus(st);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedStatus === st ? 'bg-[#16834A] text-white shadow-2xs' : 'bg-[#F4F7F5] text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden shadow-2xs">
        {filteredOrders.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            No orders match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F4F7F5]/60 text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#E2E8E5]">
                  <th className="py-3 px-4 font-bold">Order ID & Date</th>
                  <th className="py-3 px-4 font-bold">Customer Details</th>
                  <th className="py-3 px-4 font-bold">Vegetables Ordered</th>
                  <th className="py-3 px-4 font-bold">Amounts</th>
                  <th className="py-3 px-4 font-bold">Order Status</th>
                  <th className="py-3 px-4 font-bold">Payment Status</th>
                  <th className="py-3 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedOrders.map(order => {
                  const isCancelled = order.orderStatus === 'Cancelled';
                  const remainingDue = Math.max(0, order.vegetableTotal - order.paidAmount);

                  return (
                    <tr key={order.id} className={`hover:bg-[#F4F7F5]/40 transition-colors ${isCancelled ? 'opacity-60 bg-red-50/20' : ''}`}>
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-[#16834A] flex items-center gap-1.5">
                          <span>{order.id}</span>
                          <button
                            onClick={() => setTimelineOrder(order)}
                            className="text-slate-400 hover:text-slate-700"
                            title="View status audit history"
                          >
                            <History size={12} />
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {new Date(order.orderDate).toLocaleString('en-PK', { timeZone: 'Asia/Karachi', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#202923]">{order.customerName}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Phone size={10} className="text-[#16834A]" /> {order.customerPhone}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[160px]">
                          {order.deliveryArea}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5 max-w-[260px]">
                          {order.items.map((item, idx) =>
                            isWeightedKgItem(item) ? (
                              <div key={idx} className="text-[11px] text-slate-700 leading-snug">
                                {formatWeightedBillLine(
                                  item.productName,
                                  item.customWeight!,
                                  getItemRatePerKg(item),
                                  item.total
                                )}
                              </div>
                            ) : (
                              <div key={idx} className="text-[11px] text-slate-700 truncate">
                                <span className="font-semibold">{item.quantity}x</span> {item.productName} ({item.selectedUnit})
                              </div>
                            )
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 tabular-nums">
                        <div className="font-extrabold text-[#16834A] text-sm">
                          Rs. {order.vegetableTotal}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          + Rs. {order.deliveryCharges} (Delivery)
                        </div>
                        {order.paidAmount > 0 && order.paidAmount < order.vegetableTotal && (
                          <div className="text-[10px] text-amber-700 font-bold">
                            Paid: Rs. {order.paidAmount} (Due: Rs. {remainingDue})
                          </div>
                        )}
                      </td>

                      {/* Order Status selector dropdown */}
                      <td className="py-3.5 px-4">
                        <select
                          disabled={isCancelled}
                          value={order.orderStatus}
                          onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                          className={`text-[11px] font-bold rounded-lg px-2.5 py-1 border outline-none cursor-pointer ${
                            order.orderStatus === 'Delivered'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : order.orderStatus === 'Out for Delivery'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : order.orderStatus === 'Cancelled'
                                  ? 'bg-red-50 text-red-800 border-red-200 cursor-not-allowed'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {ORDER_STATUSES.filter(s => s !== 'All').map(st => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </td>

                      {/* Payment Status selector dropdown & Record Payment trigger */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            order.paymentStatus === 'Paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : order.paymentStatus === 'Partially Paid'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}>
                            {order.paymentStatus}
                          </span>

                          {order.paymentStatus !== 'Paid' && !isCancelled && (
                            <button
                              onClick={() => {
                                setPaymentModalOrder(order);
                                setPaymentAmount(remainingDue);
                                setPaymentMethod(order.paymentMethod);
                                setPaymentRef('');
                              }}
                              className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#16834A] text-white hover:bg-[#126B3C] cursor-pointer"
                              title="Record full or partial payment"
                            >
                              + Pay
                            </button>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {order.paymentMethod}
                        </div>
                      </td>

                      {/* Action buttons */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedOrderForInvoice(order)}
                            className="p-1.5 rounded-lg border border-[#E2E8E5] text-slate-700 hover:text-[#16834A] hover:bg-emerald-50 transition-colors cursor-pointer"
                            title="View & Print Invoice"
                          >
                            <Printer size={14} />
                          </button>
                          <button
                            onClick={() => openEditModal(order)}
                            className="p-1.5 rounded-lg border border-[#E2E8E5] text-slate-700 hover:text-slate-900 hover:bg-[#F4F7F5] transition-colors cursor-pointer"
                            title="Edit Dispatch Details"
                          >
                            <Edit3 size={14} />
                          </button>
                          {!isCancelled && (
                            <button
                              onClick={() => {
                                setCancelModalOrder(order);
                                setCancelReason('Customer cancelled morning delivery');
                              }}
                              className="p-1.5 rounded-lg border border-amber-200 text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                              title="Cancel Order & Restore Stock"
                            >
                              <XCircle size={14} />
                            </button>
                          )}
                          {isOwnerAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTargetOrder(order)}
                              className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Delete Bill Permanently & Update Khata (Admin Only)"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {filteredOrders.length > itemsPerPage && (
          <div className="p-3 border-t border-[#E2E8E5] flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredOrders.length)} of {filteredOrders.length} orders
            </span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="px-2.5 py-1 rounded-lg border border-[#E2E8E5] disabled:opacity-40 hover:bg-[#F4F7F5] cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="font-bold tabular-nums">Page {currentPage} of {totalPages}</span>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="px-2.5 py-1 rounded-lg border border-[#E2E8E5] disabled:opacity-40 hover:bg-[#F4F7F5] cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cancel Order Confirmation Modal */}
      {cancelModalOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-red-200">
            <div className="flex items-center gap-2 text-red-600">
              <AlertTriangle size={20} />
              <h3 className="text-sm font-bold text-slate-900">Cancel Order #{cancelModalOrder.id}?</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Cancelling this order will <b>automatically restore inventory stock</b> for all items, reverse outstanding receivable balance on the customer's account, and adjust net sales figures.
            </p>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Reason for cancellation *</label>
              <input
                type="text"
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full bg-[#F4F7F5] border border-[#E2E8E5] rounded-xl px-3 py-2 text-xs text-slate-800 outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setCancelModalOrder(null)}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Keep Order Active
              </button>
              <button
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-xl bg-[#E7473D] hover:bg-red-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Confirm Cancellation & Restore Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Bill Confirmation Modal (Admin Only) */}
      {isOwnerAdmin && deleteTargetOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-red-200">
            <div className="flex items-center gap-2 text-red-600">
              <Trash2 size={20} />
              <h3 className="text-sm font-bold text-slate-900">Delete Bill #{deleteTargetOrder.id}?</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Deleting this bill for <b>{deleteTargetOrder.customerName}</b> (Rs. {deleteTargetOrder.grandTotal.toLocaleString()}) will permanently remove the order, <b>update customer Khata balance</b>, and restore stock.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTargetOrder(null)}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = deleteTargetOrder.id;
                  setDeleteTargetOrder(null);
                  deleteOrder(id);
                }}
                className="px-4 py-2 rounded-xl bg-[#E7473D] hover:bg-red-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Delete Bill & Update Khata
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentModalOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <CreditCard size={16} className="text-[#16834A]" />
                <span>Record Payment: {paymentModalOrder.id}</span>
              </h3>
              <button onClick={() => setPaymentModalOrder(null)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleConfirmPayment} className="space-y-3.5 text-xs">
              <div className="bg-[#F4F7F5] p-3 rounded-xl space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Vegetable Bill:</span>
                  <span className="font-bold">Rs. {paymentModalOrder.vegetableTotal}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Already Paid:</span>
                  <span className="font-bold text-[#16834A]">Rs. {paymentModalOrder.paidAmount}</span>
                </div>
                <div className="flex justify-between text-amber-900 font-bold pt-1 border-t border-slate-200">
                  <span>Remaining Due:</span>
                  <span>Rs. {Math.max(0, paymentModalOrder.vegetableTotal - paymentModalOrder.paidAmount)}</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Amount to Record (PKR) *</label>
                <input
                  type="number"
                  min="1"
                  max={Math.max(1, paymentModalOrder.vegetableTotal - paymentModalOrder.paidAmount)}
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-900 font-extrabold outline-none text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Payment Method *</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-bold"
                >
                  <option value="JazzCash">JazzCash</option>
                  <option value="EasyPaisa">EasyPaisa</option>
                  <option value="Cash">Cash at Doorstep</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Payment Reference / Transaction ID</label>
                <input
                  type="text"
                  placeholder="e.g. JC-992104 or EasyPaisa TID"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPaymentModalOrder(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white text-xs font-bold cursor-pointer"
                >
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Status History Timeline Modal */}
      {timelineOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <History size={16} className="text-[#16834A]" />
                <span>Audit Timeline: Order #{timelineOrder.id}</span>
              </h3>
              <button onClick={() => setTimelineOrder(null)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {timelineOrder.statusHistory && timelineOrder.statusHistory.length > 0 ? (
                timelineOrder.statusHistory.map((h, i) => (
                  <div key={i} className="flex items-start gap-3 text-xs">
                    <div className="w-2 h-2 rounded-full bg-[#16834A] mt-1.5 shrink-0" />
                    <div className="flex-1 bg-[#F4F7F5] p-2.5 rounded-xl">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{h.status}</span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(h.timestamp).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{h.changedBy}</div>
                      {h.notes && <div className="text-[10px] text-slate-500 italic mt-0.5">"{h.notes}"</div>}
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-4 text-center text-xs text-slate-400">
                  Initial created status: {timelineOrder.orderStatus}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setTimelineOrder(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Dispatch / Order Modal */}
      {editingOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-[#E2E8E5]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5]">
              <h3 className="text-sm font-bold text-[#202923] flex items-center gap-2">
                <Edit3 size={16} className="text-[#16834A]" />
                <span>Edit Order {editingOrder.id}</span>
              </h3>
              <button 
                onClick={() => setEditingOrder(null)}
                className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Order Notes / Delivery Instructions</label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full bg-[#F4F7F5] border border-[#E2E8E5] focus:border-[#16834A] rounded-xl px-3 py-2 text-slate-800 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#126B3C] text-white font-bold cursor-pointer"
                >
                  Save Dispatch Notes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Modal */}
      {selectedOrderForInvoice && (
        <InvoiceModal
          order={selectedOrderForInvoice}
          onClose={() => setSelectedOrderForInvoice(null)}
        />
      )}
    </div>
  );
};
