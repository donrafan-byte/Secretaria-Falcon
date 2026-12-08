import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 right-4 md:right-auto z-50 flex items-center gap-2 rounded-md bg-amber-600/95 px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-amber-300/50"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>
        Modo Offline Activo — Los registros y cierres se guardan localmente y se sincronizarán automáticamente al recuperar señal.
      </span>
    </div>
  );
};
