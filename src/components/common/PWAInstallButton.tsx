import React, { useState } from 'react';
import { Download, Smartphone, X, Share } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useStore } from '../../context/StoreContext';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { darkMode, showToast } = useStore();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        showToast('Dogar Sabzi App installed on Home Screen!');
      }
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          darkMode
            ? 'bg-[#142419] border-[#223B2A] hover:bg-[#1A3021] text-[#4ADE80]'
            : 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100 text-[#16834A]'
        }`}
        title="Add Dogar Sabzi App icon to your mobile home screen"
      >
        <Download size={14} className="shrink-0" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">App</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className={`w-full max-w-sm min-w-0 overflow-x-hidden rounded-t-3xl sm:rounded-3xl border p-5 pb-safe shadow-2xl space-y-4 ${
              darkMode ? 'bg-[#121E16] border-[#1F3325] text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-1.5 rounded-full bg-slate-600/40 mx-auto sm:hidden" />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#16834A] text-white flex items-center justify-center font-black text-sm shrink-0">
                  DS
                </div>
                <div>
                  <h3 className="text-sm font-black">Add Dogar Sabzi App Icon</h3>
                  <p className="text-[11px] text-slate-400">Install on Home Screen for 1-tap access</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-9 h-9 rounded-xl border border-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {isIOS ? (
              <div className={`max-w-full overflow-x-hidden min-w-0 p-3.5 rounded-2xl border text-xs space-y-2 ${
                darkMode ? 'bg-[#0D1610] border-[#1F3325] text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}>
                <p className="font-bold text-[#22C55E] flex items-center gap-1.5">
                  <Share size={14} className="shrink-0" />
                  <span>iPhone / iPad (Safari):</span>
                </p>
                <p>1. Tap the <strong>Share</strong> icon at the bottom/top of Safari.</p>
                <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                <p>3. Tap <strong>Add</strong> — the DS icon will appear on your home screen.</p>
              </div>
            ) : (
              <div className={`max-w-full overflow-x-hidden min-w-0 p-3.5 rounded-2xl border text-xs space-y-2 ${
                darkMode ? 'bg-[#0D1610] border-[#1F3325] text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}>
                <p className="font-bold text-[#22C55E] flex items-center gap-1.5">
                  <Smartphone size={14} className="shrink-0" />
                  <span>Android Chrome / Desktop:</span>
                </p>
                <p>1. Open the app in your mobile browser (outside preview frame if needed).</p>
                <p>2. Tap Chrome menu (<strong>⋮</strong>) at the top-right corner.</p>
                <p>3. Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#22C55E] hover:bg-[#1fa950] text-slate-950 font-black text-xs cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
