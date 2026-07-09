/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, ArrowRight, X, Clock, AlertTriangle } from 'lucide-react';

interface ConfirmationModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  nextStepLabel: string;
  autoRedirectSeconds?: number;
  onConfirm: () => void;
  onCancel: () => void;
  type?: 'success' | 'danger' | 'info';
  confirmText?: string;
  cancelText?: string;
  showTimer?: boolean;
}

export default function ConfirmationModal({
  isOpen,
  title,
  message,
  nextStepLabel,
  autoRedirectSeconds = 5,
  onConfirm,
  onCancel,
  type = 'success',
  confirmText,
  cancelText,
  showTimer = true
}: ConfirmationModalProps) {
  const [timeLeft, setTimeLeft] = useState(autoRedirectSeconds);

  // Reset timer when modal opens
  useEffect(() => {
    if (isOpen) {
      setTimeLeft(autoRedirectSeconds);
    }
  }, [isOpen, autoRedirectSeconds]);

  // Handle countdown timer
  useEffect(() => {
    if (!isOpen || !showTimer) return;
    if (timeLeft <= 0) {
      onConfirm();
      return;
    }

    const interval = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, timeLeft, onConfirm, showTimer]);

  const percentageLeft = (timeLeft / autoRedirectSeconds) * 100;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', duration: 0.4 }}
            className="relative bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl shadow-2xl p-6 md:p-8 max-w-md w-full overflow-hidden text-center z-10"
          >
            {/* Close Button */}
            <button
              onClick={onCancel}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-all cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Success/Danger/Info Icon Animation */}
            <div className="flex justify-center mb-6 relative items-center">
              {type === 'success' && (
                <>
                  <motion.div
                    initial={{ opacity: 1, scale: 1 }}
                    animate={{ opacity: 0, scale: 2 }}
                    transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                    className="absolute bg-emerald-500/30 rounded-full h-20 w-20 pointer-events-none"
                  />
                  <motion.div
                    initial={{ opacity: 1, scale: 1 }}
                    animate={{ opacity: 0, scale: 2.5 }}
                    transition={{ duration: 0.8, ease: "easeOut", delay: 0.4 }}
                    className="absolute bg-emerald-500/20 rounded-full h-20 w-20 pointer-events-none"
                  />
                  <motion.div
                    initial={{ scale: 0, rotate: -90 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ duration: 0.6, ease: 'easeOut', type: "spring", bounce: 0.5 }}
                    className="bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-full text-emerald-500 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/50 relative z-10 shadow-lg shadow-emerald-500/20"
                  >
                    <CheckCircle2 className="h-12 w-12" />
                  </motion.div>
                </>
              )}
              {type === 'danger' && (
                <>
                  <motion.div
                    initial={{ opacity: 1, scale: 1 }}
                    animate={{ opacity: 0, scale: 2 }}
                    transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                    className="absolute bg-rose-500/30 rounded-full h-20 w-20 pointer-events-none"
                  />
                  <motion.div
                    initial={{ opacity: 1, scale: 1 }}
                    animate={{ opacity: 0, scale: 2.5 }}
                    transition={{ duration: 0.8, ease: "easeOut", delay: 0.4 }}
                    className="absolute bg-rose-500/20 rounded-full h-20 w-20 pointer-events-none"
                  />
                  <motion.div
                    initial={{ scale: 0, rotate: -90 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ duration: 0.6, ease: 'easeOut', type: "spring", bounce: 0.5 }}
                    className="bg-rose-50 dark:bg-rose-950/40 p-4 rounded-full text-rose-500 dark:text-rose-400 border border-rose-100 dark:border-rose-900/50 relative z-10 shadow-lg shadow-rose-500/20"
                  >
                    <AlertTriangle className="h-12 w-12" />
                  </motion.div>
                </>
              )}
              {type === 'info' && (
                <>
                  <motion.div
                    initial={{ opacity: 1, scale: 1 }}
                    animate={{ opacity: 0, scale: 2 }}
                    transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                    className="absolute bg-indigo-500/30 rounded-full h-20 w-20 pointer-events-none"
                  />
                  <motion.div
                    initial={{ scale: 0, rotate: -90 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ duration: 0.6, ease: 'easeOut', type: "spring", bounce: 0.5 }}
                    className="bg-indigo-50 dark:bg-indigo-950/40 p-4 rounded-full text-indigo-500 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/50 relative z-10 shadow-lg shadow-indigo-500/20"
                  >
                    <Clock className="h-12 w-12" />
                  </motion.div>
                </>
              )}
            </div>

            <motion.div
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.2 } },
              }}
            >
              {/* Title & Message */}
              <motion.h3 variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }} className="text-xl font-black text-slate-900 dark:text-white leading-tight">
                {title}
              </motion.h3>
              <motion.p variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }} className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                {message}
              </motion.p>

              {/* Next Step Card */}
              {showTimer && nextStepLabel && (
                <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }} className="mt-6 bg-indigo-50/50 dark:bg-slate-850 border border-indigo-100/50 dark:border-slate-800 rounded-2xl p-4 text-left">
                  <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block font-mono">
                    Next Scheduled Step
                  </span>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-1 flex items-center gap-2">
                    {nextStepLabel}
                    <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </p>
                </motion.div>
              )}

              {/* Countdown / Progress Bar Indicator */}
              {showTimer && (
                <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }} className="mt-6 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400 dark:text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-indigo-500" />
                      Auto-routing
                    </span>
                    <span>Redirecting in {timeLeft}s...</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full"
                      animate={{ width: `${percentageLeft}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                </motion.div>
              )}

              {/* Buttons */}
              <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }} className="mt-8 grid grid-cols-2 gap-3">
                <button
                  onClick={onCancel}
                  className="px-4 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-slate-200/40 dark:border-slate-700/50 active:scale-95"
                >
                  {cancelText || (type === 'danger' ? 'No, Cancel' : 'Stay on page')}
                </button>
                <button
                  onClick={onConfirm}
                  className={`px-4 py-3 text-white rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shadow-lg ${
                    type === 'danger'
                      ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/25 dark:shadow-rose-500/10'
                      : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/25 dark:shadow-indigo-500/10'
                  }`}
                >
                  {confirmText || (type === 'danger' ? 'Yes, Delete' : 'Proceed Now')}
                </button>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
