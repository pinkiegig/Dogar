import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Eye,
  EyeOff,
  LogIn,
  Store,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Phone,
  Users,
  Laptop,
  ShieldAlert,
  Clock,
  Ban,
  UserCheck,
  Send,
  RefreshCw
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface AdminLoginGateProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

export const AdminLoginGate: React.FC<AdminLoginGateProps> = ({ onSuccess, onCancel }) => {
  const {
    login,
    darkMode,
    setActiveTab,
    getDeviceApprovalState,
    requestDeviceApproval,
    ensureAuthDirectoryLoaded,
    staffDevices,
    currentDeviceId
  } = useStore();

  // Device state for Staff (synced live from Firestore staffDevices)
  const deviceState = getDeviceApprovalState();

  // Two Portals: 'admin' (Owner) vs 'staff' (Admin-created Staff + Approved Device Gate)
  const [activePortal, setActivePortal] = useState<'admin' | 'staff'>(() =>
    deviceState.status === 'pending' || deviceState.status === 'blocked' ? 'staff' : 'admin'
  );

  // Admin form state (no exposed passwords or autofill)
  const [adminIdentifier, setAdminIdentifier] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // Staff form state
  const [staffIdentifier, setStaffIdentifier] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [showStaffPassword, setShowStaffPassword] = useState(false);

  const [customDeviceName, setCustomDeviceName] = useState(() => {
    return deviceState.device?.deviceName || '';
  });
  const [isUpdatingRequest, setIsUpdatingRequest] = useState(false);
  const [isCheckingApproval, setIsCheckingApproval] = useState(false);
  const [pendingStaffCreds, setPendingStaffCreds] = useState<{
    identifier: string;
    password: string;
    deviceName?: string;
  } | null>(null);

  // Notifications & loading
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setErrorMsg('');
    setSuccessMsg('');
  }, [activePortal]);

  // Sync device name when Firestore updates
  useEffect(() => {
    if (deviceState.device?.deviceName && !customDeviceName) {
      setCustomDeviceName(deviceState.device.deviceName);
    }
  }, [staffDevices, deviceState.device?.deviceName, customDeviceName]);

  // Switch to Staff Portal automatically if this device is pending/blocked (e.g. redirected from AuthModal)
  useEffect(() => {
    if (deviceState.status === 'pending' || deviceState.status === 'blocked') {
      setActivePortal('staff');
    }
  }, [deviceState.status]);

  // Auto-sign in Staff as soon as Admin approves their pending device while waiting
  useEffect(() => {
    if (deviceState.status !== 'active' || !pendingStaffCreds) return;
    const creds = pendingStaffCreds;
    setPendingStaffCreds(null);
    const res = login(creds);
    if (res.success && res.user?.role === 'Staff') {
      setErrorMsg('');
      setSuccessMsg('Device approved! Signing you in...');
      if (onSuccess) onSuccess();
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  }, [deviceState.status, pendingStaffCreds, login, onSuccess]);

  // Handle Admin Portal Login
  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!adminIdentifier.trim()) {
      setErrorMsg('Please enter your admin mobile number or username.');
      return;
    }
    if (!adminPassword.trim()) {
      setErrorMsg('Please enter your admin password.');
      return;
    }

    setIsLoading(true);
    try {
      await ensureAuthDirectoryLoaded();
      let res = login({
        identifier: adminIdentifier.trim(),
        password: adminPassword.trim()
      });

      if (!res.success && res.error?.includes('Account not found')) {
        await ensureAuthDirectoryLoaded(true);
        res = login({
          identifier: adminIdentifier.trim(),
          password: adminPassword.trim()
        });
      }

      if (!res.success) {
        setErrorMsg(res.error || 'Admin login failed. Please verify credentials.');
        return;
      }

      const role = res.user?.role;
      if (role !== 'Admin' && role !== 'Manager') {
        setErrorMsg('Access Denied: Please use the Staff Portal tab for staff accounts.');
        return;
      }

      if (onSuccess) onSuccess();
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Staff Portal Login (Checks account + device approval in Firestore)
  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (deviceState.status === 'blocked') {
      setErrorMsg('Access Blocked: Admin has blocked this device. Login is denied.');
      return;
    }

    if (!staffIdentifier.trim()) {
      setErrorMsg('Please enter your staff mobile number.');
      return;
    }
    if (!staffPassword.trim()) {
      setErrorMsg('Please enter your staff password.');
      return;
    }

    const creds = {
      identifier: staffIdentifier.trim(),
      password: staffPassword.trim(),
      deviceName: customDeviceName.trim() || undefined
    };

    setIsLoading(true);
    try {
      await ensureAuthDirectoryLoaded(true);
      const res = login(creds);

      if (!res.success) {
        if (res.deviceStatus === 'pending') {
          setPendingStaffCreds(creds);
          setSuccessMsg(
            'Approval request sent to Admin Panel. Stay on this screen — you will be signed in automatically as soon as Admin approves this device.'
          );
          setErrorMsg('');
        } else {
          setErrorMsg(res.error || 'Staff login failed.');
        }
        return;
      }

      if (res.user?.role !== 'Staff') {
        setErrorMsg('Please use the Admin Portal tab for Owner / Manager credentials.');
        return;
      }

      setPendingStaffCreds(null);
      if (onSuccess) onSuccess();
    } finally {
      setIsLoading(false);
    }
  };

  // Update pending device name & resend request notification
  const handleResendDeviceRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsUpdatingRequest(true);
    const res = await requestDeviceApproval({
      deviceName: customDeviceName.trim() || undefined,
      userPhone: staffIdentifier.trim() || undefined
    });
    setIsUpdatingRequest(false);

    if (res.status === 'blocked') {
      setErrorMsg(res.error || 'This device is blocked by Admin.');
    } else if (res.status === 'active') {
      setSuccessMsg('Good news! This device is already approved. Enter your staff mobile & password below to sign in.');
    } else if (res.success) {
      setSuccessMsg('Device approval request sent to Admin Panel! Login will unlock as soon as Admin approves this device.');
    } else {
      setErrorMsg(res.error || 'Could not submit request.');
    }
  };

  // Manually refresh device approval status from Firestore server
  const handleCheckApprovalStatus = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsCheckingApproval(true);
    try {
      await ensureAuthDirectoryLoaded(true);
      const latest = getDeviceApprovalState();
      if (latest.status === 'active') {
        if (staffIdentifier.trim() && staffPassword.trim()) {
          const res = login({
            identifier: staffIdentifier.trim(),
            password: staffPassword.trim(),
            deviceName: customDeviceName.trim() || undefined
          });
          if (res.success && res.user?.role === 'Staff') {
            setPendingStaffCreds(null);
            if (onSuccess) onSuccess();
            return;
          }
        }
        setSuccessMsg('This device is now approved! Click Sign In below to enter Staff Portal.');
      } else if (latest.status === 'blocked') {
        setErrorMsg('This device was blocked by Admin.');
      } else {
        setSuccessMsg('Still waiting for Admin approval in Admin Panel -> Staff & Security -> Device Approvals.');
      }
    } finally {
      setIsCheckingApproval(false);
    }
  };

  return (
    <div className={`w-full max-w-full overflow-x-hidden min-w-0 min-h-[calc(100dvh-10rem)] flex items-center justify-center p-3 sm:p-6 transition-colors ${
      darkMode ? 'bg-[#0B130E] text-[#E7EFEA]' : 'bg-[#F4F7F5] text-slate-900'
    }`}>
      <div className={`
        w-full max-w-lg min-w-0 overflow-x-hidden rounded-2xl sm:rounded-3xl border p-4 sm:p-8 shadow-2xl relative overflow-hidden transition-all
        ${darkMode ? 'bg-[#121E16] border-[#1F3325]' : 'bg-white border-slate-200'}
      `}>
        {/* Ambient Glow */}
        <div className={`absolute -top-16 -right-16 w-40 h-40 rounded-full blur-3xl pointer-events-none ${
          activePortal === 'admin' ? 'bg-[#22C55E]/15' : 'bg-blue-500/15'
        }`} />

        {/* Header */}
        <div className="text-center space-y-1.5 mb-5 sm:mb-6">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse shrink-0" />
            <span className="text-[11px] font-bold tracking-wider sm:tracking-widest text-[#16834A] dark:text-[#22C55E] uppercase">
              Dogar Sabzi · Secure Portal
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Control Panel Login Gate
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Admin Portal for Store Owner and Staff Portal with Admin device approval verification.
          </p>
        </div>

        {/* Dual Portal Switcher */}
        <div className={`max-w-full min-w-0 p-1 rounded-2xl border grid grid-cols-2 gap-1 mb-5 sm:mb-6 ${
          darkMode ? 'bg-[#0E1711] border-[#1D2E21]' : 'bg-slate-100 border-slate-200'
        }`}>
          <button
            type="button"
            onClick={() => setActivePortal('admin')}
            className={`
              min-w-0 min-h-[48px] py-2 px-2.5 sm:px-3 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2
              ${activePortal === 'admin'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}
            `}
          >
            <ShieldCheck size={16} className="shrink-0" />
            <div className="text-left leading-tight min-w-0">
              <span className="block font-black truncate">Admin Portal</span>
              <span className="text-[9px] opacity-80 hidden sm:block">Owner Full Control</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActivePortal('staff')}
            className={`
              min-w-0 min-h-[48px] py-2 px-2.5 sm:px-3 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 relative
              ${activePortal === 'staff'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}
            `}
          >
            <Users size={16} className="shrink-0" />
            <div className="text-left leading-tight min-w-0">
              <span className="block font-black truncate">Staff Portal</span>
              <span className="text-[9px] opacity-80 hidden sm:block">Approved Devices Only</span>
            </div>
            <span className={`w-2 h-2 rounded-full absolute top-2 right-2 ${
              deviceState.status === 'active'
                ? 'bg-emerald-400'
                : deviceState.status === 'blocked'
                  ? 'bg-red-500'
                  : 'bg-amber-400 animate-pulse'
            }`} />
          </button>
        </div>

        {/* Notifications */}
        {errorMsg && (
          <div className="max-w-full overflow-x-hidden min-w-0 mb-4 p-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-start gap-2">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span className="font-semibold leading-relaxed break-words min-w-0">{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="max-w-full overflow-x-hidden min-w-0 mb-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-start gap-2">
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
            <span className="font-semibold leading-relaxed break-words min-w-0">{successMsg}</span>
          </div>
        )}

        {/* ========================================================
            PORTAL 1: ADMIN (STORE OWNER)
        ======================================================== */}
        {activePortal === 'admin' ? (
          <form onSubmit={handleAdminSubmit} className="space-y-4 min-w-0">
            <div className="max-w-full overflow-x-hidden min-w-0 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2.5 text-xs">
              <ShieldCheck size={18} className="text-[#22C55E] shrink-0" />
              <div className="min-w-0">
                <div className="font-bold text-slate-900 dark:text-white">Owner Portal Access</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 break-words">
                  Aleem Ch (Store Owner) — Full access to financial reports, staff accounts &amp; device approvals.
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1 opacity-90">
                Admin Mobile Number / Username *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Phone size={15} />
                </div>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="Enter admin phone number"
                  value={adminIdentifier}
                  onChange={(e) => setAdminIdentifier(e.target.value)}
                  className={`
                    w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-sm font-medium transition-all focus:outline-none focus:border-[#22C55E]
                    ${darkMode ? 'bg-[#152319] border-[#223828] text-white' : 'bg-slate-50 border-slate-300 text-slate-900'}
                  `}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1 opacity-90">
                Admin Password *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <KeyRound size={15} />
                </div>
                <input
                  type={showAdminPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter admin password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className={`
                    w-full pl-9 pr-11 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-sm font-mono transition-all focus:outline-none focus:border-[#22C55E]
                    ${darkMode ? 'bg-[#152319] border-[#223828] text-white' : 'bg-slate-50 border-slate-300 text-slate-900'}
                  `}
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPassword(!showAdminPassword)}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-200 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showAdminPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.99]"
            >
              <LogIn size={15} />
              <span>{isLoading ? 'Verifying Admin...' : 'Sign In to Admin Portal'}</span>
            </button>
          </form>
        ) : (
          /* ========================================================
             PORTAL 2: STAFF (ADMIN-APPROVED DEVICE GATE)
          ======================================================== */
          <div className="space-y-4 min-w-0">
            {/* Live Device Approval Status Banner */}
            {deviceState.status === 'active' ? (
              <div className="max-w-full overflow-x-hidden min-w-0 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2.5">
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-bold text-emerald-500 flex items-center justify-between gap-2">
                    <span>Approved Device</span>
                    <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/20 font-black uppercase shrink-0">
                      Active
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    Device Name: <span className="font-bold text-slate-200">{deviceState.device?.deviceName}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    Approved By: {deviceState.device?.authorizedBy || 'Admin'}
                  </div>
                </div>
              </div>
            ) : deviceState.status === 'blocked' ? (
              <div className="max-w-full overflow-x-hidden min-w-0 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-start gap-3">
                <Ban size={20} className="text-red-500 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1 min-w-0">
                  <div className="font-black text-red-400">Device Blocked — Access Denied</div>
                  <p className="text-[11px] text-slate-300 leading-relaxed break-words">
                    This device ({deviceState.device?.deviceName || currentDeviceId}) has been blocked by Admin. Staff login is disabled on this device.
                  </p>
                </div>
              </div>
            ) : deviceState.status === 'pending' ? (
              <div className="max-w-full overflow-x-hidden min-w-0 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Clock size={20} className="text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1 flex-1 min-w-0">
                    <div className="font-black text-amber-400 flex flex-wrap items-center justify-between gap-2">
                      <span>Waiting for Admin Approval</span>
                      <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/20 uppercase shrink-0">Pending</span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed break-words">
                      Device is not approved yet. An approval request has been sent to Admin Panel. Once Admin approves this device, you can sign in immediately.
                    </p>
                    <div className="text-[10px] font-mono text-slate-400 break-all">
                      Device ID: {currentDeviceId} · Name: {deviceState.device?.deviceName}
                    </div>
                  </div>
                </div>

                <form onSubmit={handleResendDeviceRequest} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 min-w-0">
                  <input
                    type="text"
                    placeholder="Device name (e.g. Bilal Mobile)"
                    value={customDeviceName}
                    onChange={(e) => setCustomDeviceName(e.target.value)}
                    className={`flex-1 min-w-0 px-3 py-2 min-h-[42px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-amber-400 ${
                      darkMode ? 'bg-[#18261C] border-[#2A3E2F] text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={isUpdatingRequest}
                    className="px-4 min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send size={13} />
                    <span>{isUpdatingRequest ? 'Sending...' : 'Update Name'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckApprovalStatus}
                    disabled={isCheckingApproval}
                    className="px-3.5 min-h-[42px] rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    <RefreshCw size={13} className={isCheckingApproval ? 'animate-spin' : ''} />
                    <span>{isCheckingApproval ? 'Checking...' : 'Check Approval'}</span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="max-w-full overflow-x-hidden min-w-0 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5">
                <ShieldAlert size={18} className="text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1 min-w-0">
                  <div className="font-black text-amber-400">New Device Verification Required</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed break-words">
                    Staff can only sign in from Admin-approved devices. Signing in from an unapproved device will block access and send an approval request to Admin Panel.
                  </p>
                </div>
              </div>
            )}

            {/* Staff Login Form */}
            <form onSubmit={handleStaffSubmit} className="space-y-3.5 min-w-0">
              <div className="max-w-full overflow-x-hidden min-w-0 p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center gap-2 text-xs">
                <UserCheck size={16} className="text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white">Staff Login Only</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 break-words">
                    Assigned work access only. Staff accounts are created by Store Admin.
                  </div>
                </div>
              </div>

              {deviceState.status !== 'active' && deviceState.status !== 'blocked' && (
                <div>
                  <label className="block text-xs font-bold mb-1 opacity-90">
                    Your Device Name (Shown to Admin for Approval)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Laptop size={14} />
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Counter Tablet / Bilal Samsung Mobile"
                      value={customDeviceName}
                      onChange={(e) => setCustomDeviceName(e.target.value)}
                      className={`
                        w-full pl-9 pr-3 py-2 min-h-[44px] rounded-xl border text-base sm:text-xs font-medium transition-all focus:outline-none focus:border-blue-500
                        ${darkMode ? 'bg-[#152319] border-[#223828] text-white' : 'bg-slate-50 border-slate-300 text-slate-900'}
                      `}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1 opacity-90">
                  Staff Mobile Number *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Phone size={15} />
                  </div>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    disabled={deviceState.status === 'blocked'}
                    placeholder="Enter your staff mobile number"
                    value={staffIdentifier}
                    onChange={(e) => setStaffIdentifier(e.target.value)}
                    className={`
                      w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-sm font-medium transition-all focus:outline-none focus:border-blue-500 disabled:opacity-50
                      ${darkMode ? 'bg-[#152319] border-[#223828] text-white' : 'bg-slate-50 border-slate-300 text-slate-900'}
                    `}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1 opacity-90">
                  Staff Password *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <KeyRound size={15} />
                  </div>
                  <input
                    type={showStaffPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    disabled={deviceState.status === 'blocked'}
                    placeholder="Enter staff password"
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    className={`
                      w-full pl-9 pr-11 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-sm font-mono transition-all focus:outline-none focus:border-blue-500 disabled:opacity-50
                      ${darkMode ? 'bg-[#152319] border-[#223828] text-white' : 'bg-slate-50 border-slate-300 text-slate-900'}
                    `}
                  />
                  <button
                    type="button"
                    onClick={() => setShowStaffPassword(!showStaffPassword)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-200 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showStaffPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || deviceState.status === 'blocked'}
                className={`
                  w-full min-h-[46px] py-3 px-4 rounded-xl font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer
                  ${deviceState.status === 'blocked'
                    ? 'bg-red-900/40 text-red-300 cursor-not-allowed opacity-70'
                    : deviceState.status === 'active'
                      ? 'bg-blue-600 hover:bg-blue-500 text-white'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'}
                `}
              >
                <LogIn size={15} />
                <span className="text-center">
                  {deviceState.status === 'blocked'
                    ? 'Device Blocked by Admin'
                    : isLoading
                      ? 'Checking Account & Device...'
                      : deviceState.status === 'active'
                        ? 'Sign In to Staff Portal'
                        : 'Request Device Approval & Sign In'}
                </span>
              </button>
            </form>
          </div>
        )}

        {/* Back to Catalogue */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-white/10 text-center">
          <button
            type="button"
            onClick={onCancel || (() => setActiveTab('storefront'))}
            className="w-full min-h-[42px] py-2.5 px-4 rounded-xl border border-slate-300 dark:border-white/10 hover:bg-white/5 font-semibold text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Store size={14} />
            <span>Return to Shop / Catalogue</span>
          </button>
        </div>
      </div>
    </div>
  );
};
