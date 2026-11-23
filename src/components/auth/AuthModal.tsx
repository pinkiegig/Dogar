import React, { useState } from 'react';
import { 
  X, 
  LogIn, 
  UserPlus, 
  User, 
  Phone, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ShieldCheck
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({ 
  isOpen, 
  onClose,
  initialMode = 'login'
}) => {
  const { login, register, darkMode, currentUser, logout, showToast, setActiveTab, ensureAuthDirectoryLoaded } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state (Customer accounts only)
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  // Handle Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginIdentifier.trim()) {
      showToast('Please enter your mobile number or email', 'error');
      return;
    }

    setIsLoading(true);
    try {
      await ensureAuthDirectoryLoaded();
      let res = login({
        identifier: loginIdentifier.trim(),
        password: loginPassword
      });

      if (!res.success && !res.deviceStatus && res.error?.includes('Account not found')) {
        await ensureAuthDirectoryLoaded(true);
        res = login({
          identifier: loginIdentifier.trim(),
          password: loginPassword
        });
      }

      if (res.success) {
        onClose();
      } else {
        showToast(res.error || 'Login failed. Please check credentials.', 'error');
        if (res.deviceStatus === 'pending' || res.deviceStatus === 'blocked') {
          onClose();
          setActiveTab('admin');
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Register (Strictly Customer role only)
  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) {
      showToast('Please enter your full name', 'error');
      return;
    }
    if (!regPhone.trim()) {
      showToast('Please enter your mobile phone number', 'error');
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      const res = register({
        name: regName.trim(),
        phone: regPhone.trim(),
        email: regEmail.trim(),
        password: regPassword || '123456',
        role: 'Customer'
      });
      setIsLoading(false);
      if (res.success) {
        onClose();
      } else if (res.error) {
        showToast(res.error, 'error');
      }
    }, 300);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className={`
          relative w-full max-w-md min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden transition-all flex flex-col max-h-[92vh]
          ${darkMode ? 'bg-[#101913] border-[#1F3325] text-[#E7EFEA]' : 'bg-white border-slate-200 text-slate-900'}
        `}
      >
        {/* Pull Handle (Mobile) */}
        <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Modal Top Header */}
        <div className={`
          px-5 py-3.5 sm:py-4 border-b flex items-center justify-between shrink-0
          ${darkMode ? 'bg-[#131F17] border-[#1F3325]' : 'bg-slate-50 border-slate-100'}
        `}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-linear-to-br from-[#16834A] to-[#25A55F] flex items-center justify-center text-white font-black text-xs shadow-xs shrink-0">
              DS
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold leading-tight truncate">
                {currentUser ? 'User Account' : (mode === 'login' ? 'Sign In to Dogar Sabzi' : 'Create New Account')}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {currentUser ? `Signed in as ${currentUser.name}` : 'Access rates, orders & billing'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`
              w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0
              ${darkMode ? 'hover:bg-white/10 text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-500'}
            `}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 pb-safe overflow-y-auto overflow-x-hidden min-w-0 space-y-4">
          {/* If already logged in, show profile card and option to switch or logout */}
          {currentUser ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-16 h-16 mx-auto rounded-full bg-[#16834A]/15 border-2 border-[#22C55E] flex items-center justify-center text-[#22C55E] text-xl font-bold">
                {currentUser.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">{currentUser.name}</h4>
                <p className="text-xs text-slate-400">{currentUser.phone} · {currentUser.email}</p>
                <div className="mt-1.5 inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-[#16834A]/10 text-[#16834A] dark:text-[#22C55E]">
                  <ShieldCheck size={13} />
                  <span>Role: {currentUser.role}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-white/10 flex flex-col gap-2.5 pb-2 sm:pb-0">
                <button
                  onClick={() => {
                    logout();
                    setMode('login');
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl font-bold text-xs bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <LogIn size={15} className="rotate-180" />
                  <span>Log Out of this Account</span>
                </button>

                <button
                  onClick={onClose}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl font-semibold text-xs border border-slate-200 dark:border-white/10 hover:bg-white/5 transition-all cursor-pointer"
                >
                  Continue Shopping / Working
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Login / Register Tab Switcher */}
              <div className={`p-1 rounded-2xl border flex items-center gap-1 ${
                darkMode ? 'bg-[#152119] border-[#223326]' : 'bg-slate-100 border-slate-200'
              }`}>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className={`
                    flex-1 min-h-[42px] py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer
                    ${mode === 'login'
                      ? 'bg-[#16834A] text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}
                  `}
                >
                  <LogIn size={14} />
                  <span>Log In</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className={`
                    flex-1 min-h-[42px] py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer
                    ${mode === 'register'
                      ? 'bg-[#16834A] text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}
                  `}
                >
                  <UserPlus size={14} />
                  <span>Register</span>
                </button>
              </div>

              {/* Staff & Owner Portal Notice */}
              <div className="max-w-full overflow-x-hidden min-w-0 p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-[11px] text-slate-400 leading-snug min-w-0">
                  <strong className="text-slate-800 dark:text-slate-200 block">Staff or Admin?</strong>
                  Staff accounts are created by Admin &amp; require device approval.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setActiveTab('admin');
                  }}
                  className="px-3.5 min-h-[38px] rounded-xl bg-[#16834A]/15 hover:bg-[#16834A]/25 text-[#16834A] dark:text-[#22C55E] text-xs font-bold border border-[#16834A]/30 shrink-0 cursor-pointer transition-all text-center"
                >
                  Staff / Admin Portal
                </button>
              </div>

              {/* Form Area */}
              {mode === 'login' ? (
                /* LOGIN FORM */
                <form onSubmit={handleLoginSubmit} className="space-y-3.5 pb-2 sm:pb-0">
                  <div>
                    <label className="block text-[11px] font-bold mb-1 opacity-90">
                      Mobile Number or Email *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Phone size={15} />
                      </div>
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        placeholder="0321-8823388 or email"
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        className={`
                          w-full pl-10 pr-3 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] font-medium transition-all
                          ${darkMode ? 'bg-[#152119] border-[#223326] text-white' : 'bg-white border-slate-300 text-slate-800'}
                        `}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1 opacity-90">
                      Password *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Lock size={15} />
                      </div>
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className={`
                          w-full pl-10 pr-11 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] font-mono transition-all
                          ${darkMode ? 'bg-[#152119] border-[#223326] text-white' : 'bg-white border-slate-300 text-slate-800'}
                        `}
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-200 cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showLoginPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-sm sm:text-xs shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                  >
                    <LogIn size={15} />
                    <span>{isLoading ? 'Signing In...' : 'Log In'}</span>
                  </button>

                  <div className="text-center pt-1 text-xs text-slate-400">
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => setMode('register')}
                      className="text-[#22C55E] font-bold hover:underline cursor-pointer"
                    >
                      Register here
                    </button>
                  </div>
                </form>
              ) : (
                /* REGISTER FORM */
                <form onSubmit={handleRegisterSubmit} className="space-y-3 pb-2 sm:pb-0">
                  <div>
                    <label className="block text-[11px] font-bold mb-1 opacity-90">
                      Full Name *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <User size={15} />
                      </div>
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        placeholder="e.g. Muhammad Usman"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        className={`
                          w-full pl-10 pr-3 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] font-medium transition-all
                          ${darkMode ? 'bg-[#152119] border-[#223326] text-white' : 'bg-white border-slate-300 text-slate-800'}
                        `}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1 opacity-90">
                      Mobile Number (WhatsApp) *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Phone size={15} />
                      </div>
                      <input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        required
                        placeholder="0321-8823388"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        className={`
                          w-full pl-10 pr-3 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] font-medium transition-all
                          ${darkMode ? 'bg-[#152119] border-[#223326] text-white' : 'bg-white border-slate-300 text-slate-800'}
                        `}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1 opacity-90">
                      Email Address (Optional)
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Mail size={15} />
                      </div>
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder="name@example.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        className={`
                          w-full pl-10 pr-3 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] font-medium transition-all
                          ${darkMode ? 'bg-[#152119] border-[#223326] text-white' : 'bg-white border-slate-300 text-slate-800'}
                        `}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1 opacity-90">
                      Password *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Lock size={15} />
                      </div>
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        placeholder="Min 4 characters"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className={`
                          w-full pl-10 pr-11 py-2.5 min-h-[44px] rounded-xl border text-base sm:text-xs focus:outline-none focus:border-[#22C55E] font-mono transition-all
                          ${darkMode ? 'bg-[#152119] border-[#223326] text-white' : 'bg-white border-slate-300 text-slate-800'}
                        `}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-200 cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showRegPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div className="max-w-full overflow-x-hidden min-w-0 p-2.5 rounded-xl bg-slate-500/10 border border-white/10 text-[11px] text-slate-400">
                    Public registration creates a <strong className="text-slate-800 dark:text-slate-200">Customer</strong> account for ordering &amp; viewing your bills. Staff accounts are created exclusively by Store Admin.
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full min-h-[46px] mt-2 py-2.5 px-4 rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-sm sm:text-xs shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                  >
                    <UserPlus size={15} />
                    <span>{isLoading ? 'Creating Account...' : 'Register & Sign In'}</span>
                  </button>

                  <div className="text-center pt-1 text-xs text-slate-400">
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="text-[#22C55E] font-bold hover:underline cursor-pointer"
                    >
                      Sign In here
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
