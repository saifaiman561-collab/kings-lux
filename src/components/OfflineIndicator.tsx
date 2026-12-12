import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export default function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-2 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-2xl border border-[#FF1744]/70 bg-[#140C12]/95 px-4 py-2 text-xs font-bold text-[#FFF6E8] shadow-[0_8px_24px_rgba(0,0,0,0.85)]"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#FF1744]" />
      <span>أنت غير متصل بالإنترنت حالياً</span>
    </div>
  );
}
