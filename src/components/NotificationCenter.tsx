/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Bell, ShieldAlert, CheckCircle, Info, X, Sparkles } from 'lucide-react';
import { NotificationItem } from '../types';

interface NotificationCenterProps {
  notifications: NotificationItem[];
  setNotifications: React.Dispatch<React.SetStateAction<NotificationItem[]>>;
  addNotification: (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
}

export default function NotificationCenter({
  notifications,
  setNotifications,
  addNotification
}: NotificationCenterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const clearAll = () => {
    setNotifications([]);
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  return (
    <div id="notification-center-container" className="relative">
      {/* Trigger Button */}
      <button
        id="btn-notification-bell"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-slate-400 dark:text-slate-300 hover:text-slate-200 hover:bg-slate-800/50 rounded-full transition-all active:scale-95 cursor-pointer"
        aria-label="View notifications"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Panel overlay */}
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div
            id="notifications-dropdown-panel"
            className="absolute right-0 mt-2 w-80 md:w-96 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 overflow-hidden text-sm"
          >
            {/* Header */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/50">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Bell className="h-4 w-4 text-indigo-500" />
                <span>Simulated Push Notifications</span>
              </div>
              <div className="flex gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    onClick={clearAll}
                    className="text-xs text-slate-500 hover:text-red-500 cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>

            {/* Simulated Notification Trigger Panel */}
            <div className="p-3 bg-indigo-50/50 dark:bg-indigo-950/20 border-b border-slate-100 dark:border-slate-800 flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> Test App Alerts & Push Reminders
              </span>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                <button
                  onClick={() => addNotification('Shift Check-In Alert', 'Your Computer Science lab starts in 10 minutes. Scan the board QR code now to check in!', 'warning')}
                  className="bg-amber-100/80 dark:bg-amber-900/30 hover:bg-amber-200/80 text-amber-800 dark:text-amber-300 py-1 px-2 rounded border border-amber-200 dark:border-amber-900/50 cursor-pointer text-left truncate"
                >
                  ⏳ Check-In Reminder
                </button>
                <button
                  onClick={() => addNotification('GPS Verified Check-In', 'Attendance logged successfully! Worksites verify your presence within 150m radius.', 'success')}
                  className="bg-emerald-100/80 dark:bg-emerald-900/30 hover:bg-emerald-200/80 text-emerald-800 dark:text-emerald-300 py-1 px-2 rounded border border-emerald-200 dark:border-emerald-900/50 cursor-pointer text-left truncate"
                >
                  📍 GPS Verification
                </button>
                <button
                  onClick={() => addNotification('Payroll Statement Ready', 'Admin has approved your payroll for June. Download statement inside.', 'info')}
                  className="bg-blue-100/80 dark:bg-blue-900/30 hover:bg-blue-200/80 text-blue-800 dark:text-blue-300 py-1 px-2 rounded border border-blue-200 dark:border-blue-900/50 cursor-pointer text-left truncate"
                >
                  💵 Payroll Issued
                </button>
                <button
                  onClick={() => addNotification('Offline Mode Sync Queue', 'Connection lost, but we got you covered! Attendance saved to device cache.', 'error')}
                  className="bg-rose-100/80 dark:bg-rose-900/30 hover:bg-rose-200/80 text-rose-800 dark:text-rose-300 py-1 px-2 rounded border border-rose-200 dark:border-rose-900/50 cursor-pointer text-left truncate"
                >
                  📡 Offline Warning
                </button>
              </div>
            </div>

            {/* List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-slate-400 dark:text-slate-500">
                  <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p>No recent notification alerts</p>
                  <p className="text-xs mt-1">Use the quick-triggers above to test them!</p>
                </div>
              ) : (
                notifications.map(item => {
                  const Icon =
                    item.type === 'success'
                      ? CheckCircle
                      : item.type === 'warning'
                      ? ShieldAlert
                      : item.type === 'error'
                      ? ShieldAlert
                      : Info;

                  const colorClass =
                    item.type === 'success'
                      ? 'text-emerald-500'
                      : item.type === 'warning'
                      ? 'text-amber-500'
                      : item.type === 'error'
                      ? 'text-rose-500'
                      : 'text-indigo-500';

                  return (
                    <div
                      key={item.id}
                      className={`p-4 transition-colors flex gap-3 relative ${
                        item.read ? 'bg-transparent' : 'bg-slate-50/70 dark:bg-slate-800/40'
                      }`}
                    >
                      <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${colorClass}`} />
                      <div className="flex-1 min-w-0 pr-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`font-semibold truncate text-slate-800 dark:text-slate-200 ${item.read ? 'font-normal' : ''}`}>
                            {item.title}
                          </p>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 font-mono">
                            {item.timestamp}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 text-xs mt-1 leading-relaxed">
                          {item.message}
                        </p>
                      </div>
                      <button
                        onClick={() => removeNotification(item.id)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-full absolute right-2 top-3 transition-colors cursor-pointer"
                        title="Delete alert"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
