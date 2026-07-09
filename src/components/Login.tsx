/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { User } from '../types';
import {
  ShieldCheck,
  UserCheck,
  Key,
  LogIn,
  Lock,
  Smartphone,
  Sparkles,
  Server,
  ArrowLeft,
  CheckCircle,
  Eye,
  EyeOff
} from 'lucide-react';

interface LoginProps {
  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  onLoginSuccess: (user: User) => void;
  addNotification: (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
  triggerConfirmation: (title: string, message: string, nextStepLabel: string, redirectTab?: string, subTab?: 'monitor' | 'users' | 'payroll' | 'qrs', onRedirect?: () => void) => void;
}

export default function Login({
  users,
  setUsers,
  onLoginSuccess,
  addNotification,
  triggerConfirmation
}: LoginProps) {
  // Login Form States
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [keepMeLoggedIn, setKeepMeLoggedIn] = useState(() => {
    return localStorage.getItem('it_infotech_keep_logged_in') === 'true';
  });

  // Reset Password States
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetLoginId, setResetLoginId] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [showResetNewPassword, setShowResetNewPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const foundUser = users.find(
      u => u.loginId.toLowerCase() === loginId.trim().toLowerCase() && u.passwordHash === password
    );

    if (foundUser) {
      if (!foundUser.active) {
        setError('Your profile is currently deactivated. Please contact your administrator.');
        addNotification('Access Blocked', 'Profile is deactivated.', 'error');
        return;
      }
      localStorage.setItem('it_infotech_keep_logged_in', keepMeLoggedIn ? 'true' : 'false');
      addNotification('Welcome Back!', `Signed in successfully as ${foundUser.name}.`, 'success');
      triggerConfirmation(
        'Authentication Success',
        `Welcome back, ${foundUser.name}. You have successfully authenticated into the IT-InfoTech Central Console.`,
        foundUser.role === 'admin' ? 'Proceed to Admin Dashboard' : 'Proceed to QR Code Scanner',
        foundUser.role === 'admin' ? 'admin' : 'checkin',
        undefined,
        () => onLoginSuccess(foundUser)
      );
    } else {
      setError('The login ID or password you entered is incorrect. Please check and try again.');
      addNotification('Sign In Failed', 'Incorrect login credentials.', 'error');
    }
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetSuccessMessage(null);

    if (!resetLoginId.trim()) {
      setResetError('Please enter your Login ID.');
      return;
    }

    if (resetNewPassword.length < 4) {
      setResetError('For security, your password must be at least 4 characters long.');
      return;
    }

    if (resetNewPassword !== resetConfirmPassword) {
      setResetError('The passwords you entered do not match. Please verify both fields.');
      return;
    }

    const userIndex = users.findIndex(
      u => u.loginId.toLowerCase() === resetLoginId.trim().toLowerCase()
    );

    if (userIndex === -1) {
      setResetError('We could not find an account with that Login ID. Please verify your ID or contact admin.');
      addNotification('Reset Failed', 'Login ID not found.', 'error');
      return;
    }

    // Found user! Update their password in memory & trigger persistence
    const targetUser = users[userIndex];
    setUsers(prev => prev.map(u => u.loginId.toLowerCase() === resetLoginId.trim().toLowerCase() ? {
      ...u,
      passwordHash: resetNewPassword
    } : u));

    addNotification('Password Reset', `Password updated for ${targetUser.name}.`, 'success');
    
    // Auto populate the login ID for convenience
    setLoginId(targetUser.loginId);
    setPassword('');
    
    // Reset forms
    setResetLoginId('');
    setResetNewPassword('');
    setResetConfirmPassword('');

    triggerConfirmation(
      'Security Code Updated',
      `Your account security code has been restructured successfully for ${targetUser.name}.`,
      'Sign in with your new credentials',
      undefined,
      undefined,
      () => {
        setIsResetMode(false);
        setError(null);
      }
    );
  };

  const handleQuickLogin = (demoId: string, demoPass: string) => {
    setLoginId(demoId);
    // Find current password in list in case it was reset!
    const activeUser = users.find(u => u.loginId === demoId);
    const passToUse = activeUser ? activeUser.passwordHash : demoPass;
    setPassword(passToUse);
    setError(null);

    const foundUser = users.find(u => u.loginId === demoId);
    if (foundUser) {
      onLoginSuccess(foundUser);
      addNotification('Demo Auto-Login', `Switched to role: ${foundUser.role.toUpperCase()}`, 'success');
    }
  };

  return (
    <div id="login-screen" className="max-w-md w-full mx-auto my-8 p-1">
      {/* Brand Header */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center h-12 w-12 bg-[#0F2027] rounded-2xl shadow-xl text-white mb-3">
          <Smartphone className="h-6 w-6 text-indigo-400" />
        </div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
          IT-InfoTech Attendance App
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 uppercase font-semibold tracking-wider">
          GEOFENCED PORTAL • SECURE GATEWAY
        </p>
      </div>

      {/* Main Login Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 md:p-8">
        {!isResetMode ? (
          <>
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-200 text-center mb-6">
              Sign In to Your Account
            </h2>

            {error && (
              <div className="bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 p-3.5 rounded-xl text-xs font-medium mb-5 border border-rose-100 dark:border-rose-900/50 flex items-start gap-2.5">
                <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            {resetSuccessMessage && (
              <div className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 p-3.5 rounded-xl text-xs font-medium mb-5 border border-emerald-100 dark:border-emerald-900/50 flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500" />
                <p>{resetSuccessMessage}</p>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
                  Login ID:
                </label>
                <div className="relative">
                  <UserCheck className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-id-input"
                    type="text"
                    placeholder="Enter your Student ID or Employee ID"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 pl-10 pr-4 py-3 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-slate-700 dark:text-slate-300 font-semibold">
                    Password:
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetMode(true);
                      setResetError(null);
                      setResetSuccessMessage(null);
                    }}
                    className="text-indigo-600 hover:text-indigo-500 font-bold hover:underline cursor-pointer"
                  >
                    Reset Password?
                  </button>
                </div>
                <div className="relative">
                  <Key className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your security password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 pl-10 pr-12 py-3 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-xs"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 p-1.5 text-slate-400 hover:text-indigo-600 dark:text-slate-500 dark:hover:text-indigo-400 transition-colors focus:outline-none cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center pt-1">
                <input
                  id="keep-logged-in-checkbox"
                  type="checkbox"
                  checked={keepMeLoggedIn}
                  onChange={(e) => setKeepMeLoggedIn(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 dark:bg-slate-800 cursor-pointer"
                />
                <label
                  htmlFor="keep-logged-in-checkbox"
                  className="ml-2 block text-xs text-slate-600 dark:text-slate-400 font-medium cursor-pointer select-none"
                >
                  Keep me logged in
                </label>
              </div>

              <button
                id="btn-login-submit"
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-4 rounded-xl cursor-pointer text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/10 active:scale-[0.98] mt-2"
              >
                <LogIn className="h-4 w-4" /> Sign In to System
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 mb-4">
              <button
                type="button"
                onClick={() => setIsResetMode(false)}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-700 cursor-pointer transition-all"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">
                Reset Your Password
              </h2>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-5 leading-relaxed">
              To update your security credentials, enter your designated Login ID below along with your new password.
            </p>

            {resetError && (
              <div className="bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 p-3.5 rounded-xl text-xs font-medium mb-5 border border-rose-100 dark:border-rose-900/50 flex items-start gap-2.5">
                <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                <p>{resetError}</p>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
                  Your Login ID:
                </label>
                <div className="relative">
                  <UserCheck className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Enter your student or staff Login ID"
                    value={resetLoginId}
                    onChange={(e) => setResetLoginId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 pl-10 pr-4 py-3 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
                  New Security Password:
                </label>
                <div className="relative">
                  <Key className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type={showResetNewPassword ? 'text' : 'password'}
                    placeholder="At least 4 characters recommended"
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 pl-10 pr-12 py-3 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-xs"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetNewPassword(!showResetNewPassword)}
                    className="absolute right-3 top-2.5 p-1.5 text-slate-400 hover:text-indigo-600 dark:text-slate-500 dark:hover:text-indigo-400 transition-colors focus:outline-none cursor-pointer"
                    title={showResetNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showResetNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
                  Confirm New Password:
                </label>
                <div className="relative">
                  <Key className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type={showResetConfirmPassword ? 'text' : 'password'}
                    placeholder="Re-type your new password"
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 pl-10 pr-12 py-3 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-xs"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetConfirmPassword(!showResetConfirmPassword)}
                    className="absolute right-3 top-2.5 p-1.5 text-slate-400 hover:text-indigo-600 dark:text-slate-500 dark:hover:text-indigo-400 transition-colors focus:outline-none cursor-pointer"
                    title={showResetConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showResetConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsResetMode(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold py-3 px-4 rounded-xl cursor-pointer text-xs text-center border border-slate-200 dark:border-slate-700 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-4 rounded-xl cursor-pointer text-xs text-center transition-all shadow-lg shadow-indigo-600/10 active:scale-[0.98]"
                >
                  Reset Password
                </button>
              </div>
            </form>
          </>
        )}

        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
          <span className="text-[10px] text-slate-400 font-mono flex items-center justify-center gap-1">
            <Server className="h-3 w-3" /> Offline Caching Enabled • IT-InfoTech Systems
          </span>
        </div>
      </div>

      {/* Demo Account Quick Switcher */}
      <div className="mt-6 bg-slate-100/50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/50 dark:border-slate-800/80 p-4.5 shadow-sm text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-1.5 font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide mb-3">
          <Sparkles className="h-4 w-4 text-indigo-500" />
          <span>Demo Quick Login Bypasses</span>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3 leading-relaxed">
          Evaluate and test the respective Student, Faculty, Staff or Admin portals instantly:
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            id="btn-demo-admin"
            type="button"
            onClick={() => handleQuickLogin('admin', 'admin123')}
            className="bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-800 dark:text-slate-100 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center gap-1.5 font-semibold text-[11px]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-rose-500 shrink-0" />
            <div className="text-left">
              <p className="font-bold">Admin Portal</p>
              <p className="text-[9px] font-mono text-slate-400">ID: admin</p>
            </div>
          </button>

          <button
            id="btn-demo-faculty"
            type="button"
            onClick={() => handleQuickLogin('faculty_richard', 'faculty123')}
            className="bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-800 dark:text-slate-100 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center gap-1.5 font-semibold text-[11px]"
          >
            <UserCheck className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
            <div className="text-left">
              <p className="font-bold">Faculty Portal</p>
              <p className="text-[9px] font-mono text-slate-400">ID: faculty_richard</p>
            </div>
          </button>

          <button
            id="btn-demo-staff"
            type="button"
            onClick={() => handleQuickLogin('staff_sarah', 'staff123')}
            className="bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-800 dark:text-slate-100 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center gap-1.5 font-semibold text-[11px]"
          >
            <UserCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <div className="text-left">
              <p className="font-bold">Staff Portal</p>
              <p className="text-[9px] font-mono text-slate-400">ID: staff_sarah</p>
            </div>
          </button>

          <button
            id="btn-demo-student"
            type="button"
            onClick={() => handleQuickLogin('student_alex', 'student123')}
            className="bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-800 dark:text-slate-100 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center gap-1.5 font-semibold text-[11px]"
          >
            <UserCheck className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <div className="text-left">
              <p className="font-bold">Student Portal</p>
              <p className="text-[9px] font-mono text-slate-400">ID: student_alex</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
