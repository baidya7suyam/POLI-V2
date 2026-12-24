import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-sm items-center justify-center gap-2 rounded-xl bg-[#230418] px-4 py-2.5 text-xs font-medium text-white shadow-lg lg:bottom-6"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#F8C0D6]" />
      <span>Offline mode — showing saved bookings</span>
    </div>
  );
};
