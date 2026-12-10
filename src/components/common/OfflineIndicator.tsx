import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 md:bottom-4 left-3 z-50 max-w-[calc(100vw-24px)] overflow-x-hidden flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 shadow-lg">
      <WifiOff size={14} className="shrink-0" />
      <span className="truncate">Offline — Connect to internet for live Firestore rates</span>
    </div>
  );
};
