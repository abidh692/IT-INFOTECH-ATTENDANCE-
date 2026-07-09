/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

interface OfflineManagerProps {
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;
  pendingCount: number;
  onSync: () => void;
  isSyncing: boolean;
}

export default function OfflineManager({
  isOnline,
  setIsOnline,
  pendingCount,
  onSync,
  isSyncing
}: OfflineManagerProps) {
  return (
    <div id="offline-manager" className="bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-800 text-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="relative flex h-2.5 w-2.5">
            {isOnline ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </>
            ) : (
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
            )}
          </span>
          <span className="font-mono uppercase tracking-wider font-semibold">
            {isOnline ? 'Network: Online' : 'Network: Offline Mode'}
          </span>
        </div>

        {pendingCount > 0 && (
          <div className="flex items-center gap-2 bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-mono">
            <span>{pendingCount} logs cached offline</span>
            {isOnline && (
              <button
                id="btn-sync-offline"
                onClick={onSync}
                disabled={isSyncing}
                className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 active:scale-95 transition-all font-semibold cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                Sync Now
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-4">
        <label className="text-slate-400 select-none">Test Caching System:</label>
        <button
          id="btn-toggle-network"
          onClick={() => setIsOnline(!isOnline)}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium cursor-pointer transition-all active:scale-95 ${
            isOnline
              ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/30'
              : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
          }`}
        >
          {isOnline ? (
            <>
              <WifiOff className="h-3.5 w-3.5" />
              Go Offline
            </>
          ) : (
            <>
              <Wifi className="h-3.5 w-3.5" />
              Go Online
            </>
          )}
        </button>
      </div>
    </div>
  );
}
