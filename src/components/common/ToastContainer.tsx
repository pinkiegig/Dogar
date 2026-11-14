import React from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast, darkMode } = useStore();

  if (toasts.length === 0) return null;

  // Only display the latest single toast to prevent stacking and screen clutter
  const latestToast = toasts[toasts.length - 1];

  return (
    <div className="fixed top-15 left-3 right-3 sm:left-auto sm:top-4 sm:right-4 z-50 pointer-events-none flex flex-col items-center sm:items-end">
      <div
        key={latestToast.id}
        onClick={() => removeToast(latestToast.id)}
        className={`
          pointer-events-auto cursor-pointer max-w-xs w-auto flex items-center gap-2 py-2 px-3.5 rounded-full shadow-lg border backdrop-blur-md transition-all duration-200 animate-in fade-in slide-in-from-top-2
          ${latestToast.type === 'success'
            ? darkMode
              ? 'bg-[#122318]/95 border-emerald-500/40 text-emerald-300 shadow-emerald-950/40'
              : 'bg-white/95 border-emerald-300 text-emerald-800 shadow-slate-300/60'
            : latestToast.type === 'error'
              ? darkMode
                ? 'bg-[#251313]/95 border-red-500/40 text-red-300 shadow-red-950/40'
                : 'bg-white/95 border-red-300 text-red-800 shadow-slate-300/60'
              : darkMode
                ? 'bg-[#131B25]/95 border-blue-500/40 text-blue-300 shadow-blue-950/40'
                : 'bg-white/95 border-blue-300 text-blue-800 shadow-slate-300/60'
          }
        `}
        title="Tap to dismiss"
      >
        {latestToast.type === 'success' && (
          <CheckCircle2 size={13} className="text-[#22C55E] shrink-0" />
        )}
        {latestToast.type === 'error' && (
          <AlertTriangle size={13} className="text-red-500 shrink-0" />
        )}
        {latestToast.type === 'info' && (
          <Info size={13} className="text-blue-500 shrink-0" />
        )}

        <span className="text-[11px] font-bold truncate leading-tight">
          {latestToast.message}
        </span>

        <button
          onClick={(e) => {
            e.stopPropagation();
            removeToast(latestToast.id);
          }}
          className="ml-1 opacity-60 hover:opacity-100 transition-opacity p-0.5 rounded-full"
          title="Dismiss"
        >
          <X size={11} />
        </button>
      </div>
    </div>
  );
};
