/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { User, AttendanceLog, Payroll, NotificationItem, Worksite, LeaveRequest } from './types';
import { INITIAL_USERS, generateSeedLogs, generateSeedPayroll, WORKSITES, calculateDistance } from './data';
import { fetchCollectionFromFirestore, syncCollectionToFirestore } from './firebaseSync';
import Login from './components/Login';
import ProfileView from './components/ProfileView';
import QRScanner from './components/QRScanner';
import ManualAttendance from './components/ManualAttendance';
import AdminDashboard from './components/AdminDashboard';
import OfflineManager from './components/OfflineManager';
import NotificationCenter from './components/NotificationCenter';
import ConfirmationModal from './components/ConfirmationModal';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sun,
  Moon,
  LogOut,
  Smartphone,
  CheckCircle,
  Scan,
  UserCheck,
  ShieldCheck,
  Bell,
  Menu,
  X,
  User as UserIcon,
  HelpCircle,
  Activity
} from 'lucide-react';

export default function App() {
  // Global States loaded from localStorage with seeded fallback
  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('it_infotech_users');
    return saved ? JSON.parse(saved) : INITIAL_USERS;
  });

  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>(() => {
    const saved = localStorage.getItem('it_infotech_attendance_logs');
    const logs: AttendanceLog[] = saved ? JSON.parse(saved) : generateSeedLogs();
    
    // Deduplicate logs by ID to clean up any past corrupted data
    const uniqueLogs: AttendanceLog[] = [];
    const seenIds = new Set<string>();
    for (const log of logs) {
      if (log && log.id && !seenIds.has(log.id)) {
        seenIds.add(log.id);
        uniqueLogs.push(log);
      }
    }
    return uniqueLogs;
  });

  const [payrolls, setPayrolls] = useState<Payroll[]>(() => {
    const saved = localStorage.getItem('it_infotech_payrolls');
    return saved ? JSON.parse(saved) : generateSeedPayroll();
  });

  const [worksites, setWorksites] = useState<Worksite[]>(() => {
    const saved = localStorage.getItem('it_infotech_worksites');
    return saved ? JSON.parse(saved) : WORKSITES;
  });

  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(() => {
    const saved = localStorage.getItem('it_infotech_leave_requests');
    if (saved) return JSON.parse(saved);
    return [
      {
        id: 'leave_1',
        userId: 'usr_fac_1',
        userName: 'Prof. Richard Feynman',
        userRole: 'faculty',
        startDate: '2026-07-10',
        endDate: '2026-07-12',
        reason: 'Attending research conference on machine learning.',
        status: 'Pending',
        appliedDate: '2026-07-08'
      },
      {
        id: 'leave_2',
        userId: 'usr_stf_1',
        userName: 'Sarah Connor',
        userRole: 'staff',
        startDate: '2026-07-15',
        endDate: '2026-07-15',
        reason: 'Personal family emergency.',
        status: 'Approved',
        appliedDate: '2026-07-07',
        approvedBy: 'usr_admin_1'
      }
    ] as LeaveRequest[];
  });

  // Save worksites to localStorage on change
  useEffect(() => {
    localStorage.setItem('it_infotech_worksites', JSON.stringify(worksites));
  }, [worksites]);

  // Save leave requests to localStorage on change
  useEffect(() => {
    localStorage.setItem('it_infotech_leave_requests', JSON.stringify(leaveRequests));
  }, [leaveRequests]);

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const keepLoggedIn = localStorage.getItem('it_infotech_keep_logged_in') === 'true';
    if (keepLoggedIn) {
      const saved = localStorage.getItem('it_infotech_current_user');
      return saved ? JSON.parse(saved) : null;
    } else {
      const saved = sessionStorage.getItem('it_infotech_current_user');
      return saved ? JSON.parse(saved) : null;
    }
  });

  // Offline Simulator States
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingOfflineLogs, setPendingOfflineLogs] = useState<AttendanceLog[]>(() => {
    const saved = localStorage.getItem('it_infotech_pending_logs');
    return saved ? JSON.parse(saved) : [];
  });

  // Dark Mode
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('it_infotech_dark_mode');
    return saved ? JSON.parse(saved) === 'true' : false;
  });

  const [isFirebaseLoaded, setIsFirebaseLoaded] = useState(false);

  // Initialize and load/seed Firestore collections on boot
  useEffect(() => {
    const initFirebase = async () => {
      if (!isOnline) return;

      try {
        console.log('Fetching users from Firestore...');
        const dbUsers = await fetchCollectionFromFirestore<User>('users');
        
        if (dbUsers.length === 0) {
          // Empty DB -> Seed with default data!
          console.log('Firestore is empty. Seeding initial data...');
          addNotification(
            'Database Initialization',
            'Provisioning Firestore collections with initial seed data...',
            'info'
          );
          
          await syncCollectionToFirestore<User>('users', users);
          await syncCollectionToFirestore<AttendanceLog>('attendance_logs', attendanceLogs);
          await syncCollectionToFirestore<Payroll>('payrolls', payrolls);
          await syncCollectionToFirestore<Worksite>('worksites', worksites);
          await syncCollectionToFirestore<LeaveRequest>('leave_requests', leaveRequests);
          
          addNotification(
            'Database Configured',
            'All collections populated and synchronized to central Firestore successfully.',
            'success'
          );
        } else {
          // DB has data -> Load and sync local states!
          console.log('Loading existing data from Firestore...');
          const dbLogs = await fetchCollectionFromFirestore<AttendanceLog>('attendance_logs');
          const dbPayrolls = await fetchCollectionFromFirestore<Payroll>('payrolls');
          const dbWorksites = await fetchCollectionFromFirestore<Worksite>('worksites');
          const dbLeaveRequests = await fetchCollectionFromFirestore<LeaveRequest>('leave_requests');

          if (dbUsers.length > 0) setUsers(dbUsers);
          if (dbLogs.length > 0) setAttendanceLogs(dbLogs);
          if (dbPayrolls.length > 0) setPayrolls(dbPayrolls);
          if (dbWorksites.length > 0) setWorksites(dbWorksites);
          if (dbLeaveRequests.length > 0) setLeaveRequests(dbLeaveRequests);

          addNotification(
            'Cloud Sync Successful',
            'Synchronized attendance logs, payrolls, and geofences from Firestore.',
            'success'
          );
        }
        setIsFirebaseLoaded(true);
      } catch (err) {
        console.error('Error during Firebase initialization/sync:', err);
        addNotification(
          'Cloud Sync Error',
          'Failed to sync with Firebase Firestore database. Falling back to local device memory.',
          'error'
        );
      }
    };

    initFirebase();
  }, [isOnline]);

  // Push state updates to Firestore
  useEffect(() => {
    if (isFirebaseLoaded && isOnline) {
      syncCollectionToFirestore<User>('users', users);
    }
  }, [users, isFirebaseLoaded, isOnline]);

  useEffect(() => {
    if (isFirebaseLoaded && isOnline) {
      syncCollectionToFirestore<AttendanceLog>('attendance_logs', attendanceLogs);
    }
  }, [attendanceLogs, isFirebaseLoaded, isOnline]);

  useEffect(() => {
    if (isFirebaseLoaded && isOnline) {
      syncCollectionToFirestore<Payroll>('payrolls', payrolls);
    }
  }, [payrolls, isFirebaseLoaded, isOnline]);

  useEffect(() => {
    if (isFirebaseLoaded && isOnline) {
      syncCollectionToFirestore<Worksite>('worksites', worksites);
    }
  }, [worksites, isFirebaseLoaded, isOnline]);

  useEffect(() => {
    if (isFirebaseLoaded && isOnline) {
      syncCollectionToFirestore<LeaveRequest>('leave_requests', leaveRequests);
    }
  }, [leaveRequests, isFirebaseLoaded, isOnline]);

  // Navigation Panel Tab State (Internal views)
  const [activeTab, setActiveTab] = useState<string>('checkin');

  // Sub-tabs in the Admin Dashboard
  const [adminActiveSubTab, setAdminActiveSubTab] = useState<'monitor' | 'users' | 'payroll' | 'qrs' | 'leaves'>('monitor');

  // Central confirmation modal state
  const [confirmation, setConfirmation] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    nextStepLabel: string;
    redirectTab?: string;
    subTab?: 'monitor' | 'users' | 'payroll' | 'qrs' | 'leaves';
    onRedirect?: () => void;
    type?: 'success' | 'danger' | 'info';
    confirmText?: string;
    cancelText?: string;
    showTimer?: boolean;
  }>({
    isOpen: false,
    title: '',
    message: '',
    nextStepLabel: '',
  });

  const triggerConfirmation = (
    title: string,
    message: string,
    nextStepLabel: string,
    redirectTab?: string,
    subTab?: 'monitor' | 'users' | 'payroll' | 'qrs' | 'leaves',
    onRedirect?: () => void,
    type?: 'success' | 'danger' | 'info',
    confirmText?: string,
    cancelText?: string,
    showTimer?: boolean
  ) => {
    setConfirmation({
      isOpen: true,
      title,
      message,
      nextStepLabel,
      redirectTab,
      subTab,
      onRedirect,
      type,
      confirmText,
      cancelText,
      showTimer,
    });
  };

  // Mobile Sidebar Open/Closed
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Push notification lists
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Cache to localStorage
  useEffect(() => {
    localStorage.setItem('it_infotech_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem('it_infotech_attendance_logs', JSON.stringify(attendanceLogs));
  }, [attendanceLogs]);

  useEffect(() => {
    localStorage.setItem('it_infotech_payrolls', JSON.stringify(payrolls));
  }, [payrolls]);

  useEffect(() => {
    const keepLoggedIn = localStorage.getItem('it_infotech_keep_logged_in') === 'true';
    if (currentUser) {
      if (keepLoggedIn) {
        localStorage.setItem('it_infotech_current_user', JSON.stringify(currentUser));
        sessionStorage.removeItem('it_infotech_current_user');
      } else {
        sessionStorage.setItem('it_infotech_current_user', JSON.stringify(currentUser));
        localStorage.removeItem('it_infotech_current_user');
      }
      // Set default tab based on logged-in role
      if (currentUser.role === 'admin') {
        setActiveTab('admin');
      } else {
        setActiveTab('checkin');
      }
    } else {
      localStorage.removeItem('it_infotech_current_user');
      sessionStorage.removeItem('it_infotech_current_user');
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('it_infotech_pending_logs', JSON.stringify(pendingOfflineLogs));
  }, [pendingOfflineLogs]);

  useEffect(() => {
    localStorage.setItem('it_infotech_dark_mode', darkMode ? 'true' : 'false');
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Push notifications helper
  const addNotification = (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error') => {
    const newNotif: NotificationItem = {
      id: `notif_${Date.now()}`,
      title,
      message,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false,
      type
    };
    setNotifications(prev => [newNotif, ...prev]);
  };

  // Seed default system notification alerts upon loading first time
  useEffect(() => {
    addNotification(
      'System Ready',
      'IT-InfoTech Attendance client online. Geofencing parameters loaded successfully.',
      'info'
    );
  }, []);

  // Automatic sync when connection returns
  useEffect(() => {
    if (isOnline && pendingOfflineLogs.length > 0) {
      handleSyncLogs();
    }
  }, [isOnline]);

  const handleSyncLogs = () => {
    if (pendingOfflineLogs.length === 0) return;
    setIsSyncing(true);

    setTimeout(() => {
      // Mark all pending offline logs as synced
      setAttendanceLogs(prev => {
        const syncedLogs = prev.map(log => {
          if (pendingOfflineLogs.some(pending => pending.id === log.id)) {
            return { ...log, isSynced: true };
          }
          return log;
        });
        return syncedLogs;
      });

      addNotification(
        'Server Sync Complete',
        `Successfully uploaded ${pendingOfflineLogs.length} attendance logs to central system.`,
        'success'
      );
      setPendingOfflineLogs([]);
      setIsSyncing(false);
    }, 1500);
  };

  // Background check for late check-in
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'admin') return;

    let checkedLateToday = false;

    const interval = setInterval(() => {
      if (checkedLateToday) return;

      const now = new Date();
      const todayDateStr = now.toISOString().split('T')[0];

      const hasLoggedToday = attendanceLogs.some(log => log.userId === currentUser.id && log.date === todayDateStr);
      if (hasLoggedToday) {
        checkedLateToday = true;
        return;
      }

      const timing = currentUser.role === 'student' ? currentUser.batchTiming : currentUser.jobTiming;
      if (!timing) return;

      const parts = timing.split('-');
      if (parts.length < 2) return;

      const startTimeStr = parts[0].trim();
      
      const match = startTimeStr.match(/(\d+):(\d+)\s+(AM|PM)/i);
      if (!match) return;

      let h = parseInt(match[1]);
      const m = parseInt(match[2]);
      const isPM = match[3].toUpperCase() === 'PM';
      if (isPM && h < 12) h += 12;
      if (!isPM && h === 12) h = 0;

      const startDt = new Date(now);
      startDt.setHours(h, m, 0, 0);

      const diffMs = now.getTime() - startDt.getTime();
      const diffMins = diffMs / 1000 / 60;

      if (diffMins >= 15) {
         addNotification('Late Check-In Alert', `You are over 15 minutes late for your scheduled start time (${startTimeStr}). Please check in immediately.`, 'warning');
         checkedLateToday = true;
      }
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, [currentUser, attendanceLogs]);

  // Track which worksites we've already notified for
  const notifiedWorksitesRef = useRef<Set<string>>(new Set());

  // Geofence detection for silent check-in suggestion
  useEffect(() => {
    if (!currentUser || currentUser.role === 'admin') return;
    if (!('geolocation' in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const todayDateStr = new Date().toISOString().split('T')[0];

        worksites.forEach((worksite) => {
          const dist = calculateDistance(latitude, longitude, worksite.latitude, worksite.longitude);

          if (dist <= worksite.radius) {
            // User is inside the geofence
            if (!notifiedWorksitesRef.current.has(worksite.id)) {
              // Check if they already checked in today at this worksite
              const hasCheckedIn = attendanceLogs.some(
                (log) => log.userId === currentUser.id && log.date === todayDateStr && log.workSiteName === worksite.name
              );

              if (!hasCheckedIn) {
                addNotification(
                  'Geofence Entered',
                  `You have entered ${worksite.name}. Remember to check in!`,
                  'info'
                );
                notifiedWorksitesRef.current.add(worksite.id);
              }
            }
          } else {
            // User left the geofence, reset notification state so they can be notified again if they re-enter
            notifiedWorksitesRef.current.delete(worksite.id);
          }
        });
      },
      (error) => {
        console.warn('Geofence watch error:', error);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 5000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [currentUser, worksites, attendanceLogs]);

  // Log in user
  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setMobileMenuOpen(false);
  };

  // Log out user
  const handleSignOut = () => {
    setCurrentUser(null);
    setMobileMenuOpen(false);
    addNotification('Signed Out', 'You have signed out of your attendance workspace.', 'info');
  };

  // Attendance logged successfully via scanner
  const handleAttendanceSuccess = (newLog: AttendanceLog) => {
    if (isOnline) {
      setAttendanceLogs(prev => [newLog, ...prev]);
      addNotification(
        'Attendance Logged',
        `Successfully checked into: ${newLog.workSiteName}`,
        'success'
      );
    } else {
      // Offline mode caching! Save to pending queue
      setPendingOfflineLogs(prev => [...prev, newLog]);
      setAttendanceLogs(prev => [newLog, ...prev]); // Add to timeline but with warning flag
      addNotification(
        'Log Saved Locally',
        `Internet intermittent. Log saved on device memory queue.`,
        'warning'
      );
    }
  };

  // Manual logs from Faculty
  const handleAddManualLog = (manualLog: AttendanceLog) => {
    setAttendanceLogs(prev => {
      const exists = prev.some(log => log.id === manualLog.id);
      if (exists) {
        return prev.map(log => log.id === manualLog.id ? manualLog : log);
      }
      return [manualLog, ...prev];
    });
  };

  // Profile picture camera capture update
  const handleUpdateProfilePicture = (userId: string, base64Image: string) => {
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, profilePicture: base64Image } : u));
    setCurrentUser(prev => prev && prev.id === userId ? { ...prev, profilePicture: base64Image } : prev);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors flex flex-col md:flex-row font-sans">
      
      {/* Sidebar - Persistent on desktop, responsive slide drawer on mobile */}
      {currentUser && (
        <>
          {/* Mobile navigation header */}
          <div className="md:hidden flex items-center justify-between bg-[#0B1325] text-white px-4 py-3 border-b border-[#1E293B] sticky top-0 z-30 w-full print:hidden">
            <div className="flex items-center gap-2">
              <div className="bg-indigo-600 p-1.5 rounded-lg text-white">
                <Smartphone className="h-4 w-4" />
              </div>
              <span className="font-extrabold tracking-tight text-sm">
                IT-InfoTech Attendance App
              </span>
            </div>
            <div className="flex items-center gap-3">
              <NotificationCenter
                notifications={notifications}
                setNotifications={setNotifications}
                addNotification={addNotification}
              />
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>

          {/* Actual Sidebar Container */}
          <div
            className={`fixed inset-y-0 left-0 transform ${
              mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
            } md:relative md:translate-x-0 transition-transform duration-300 ease-in-out z-40 w-72 bg-[#0B1325] text-slate-200 border-r border-[#1E293B] flex flex-col justify-between h-screen md:sticky md:top-0 shadow-2xl md:shadow-none print:hidden`}
          >
            {/* Sidebar Upper Half */}
            <div className="flex flex-col overflow-y-auto">
              {/* App Title Header */}
              <div className="p-6 border-b border-[#1E293B] flex items-center gap-3">
                <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-lg shadow-indigo-600/30 shrink-0">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="font-black tracking-tight text-[15px] text-white uppercase">
                    IT-InfoTech
                  </h1>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    Attendance App
                  </p>
                </div>
                {/* Mobile close button inside panel */}
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="md:hidden ml-auto p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* User Bio Widget */}
              <div className="p-5 border-b border-[#1E293B] bg-[#0E1B35]/40">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 overflow-hidden">
                    {currentUser.profilePicture ? (
                      <img src={currentUser.profilePicture} alt="Profile" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <UserIcon className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-xs text-white truncate">{currentUser.name}</h3>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate uppercase">
                      ID: {currentUser.loginId}
                    </p>
                  </div>
                </div>
                <div className="mt-3">
                  <span className={`inline-flex px-2 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider ${
                    currentUser.role === 'admin'
                      ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      : currentUser.role === 'faculty'
                      ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                      : currentUser.role === 'staff'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                  }`}>
                    {currentUser.role} Account
                  </span>
                </div>
              </div>

              {/* Sidebar Navigation Links */}
              <nav className="p-4 space-y-1.5 flex-grow">
                <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest pl-3 mb-2 font-mono">
                  Primary Console
                </p>

                {currentUser.role === 'admin' ? (
                  <>
                    <button
                      onClick={() => {
                        setActiveTab('admin');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer ${
                        activeTab === 'admin'
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/15'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-[#15233C]'
                      }`}
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      Admin Control Hub
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab('manual');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer ${
                        activeTab === 'manual'
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/15'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-[#15233C]'
                      }`}
                    >
                      <UserCheck className="h-4 w-4 shrink-0" />
                      Manual Attendance
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab('profile');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer ${
                        activeTab === 'profile'
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/15'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-[#15233C]'
                      }`}
                    >
                      <UserIcon className="h-4 w-4 shrink-0" />
                      My Profile & ID
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        setActiveTab('checkin');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer ${
                        activeTab === 'checkin'
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/15'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-[#15233C]'
                      }`}
                    >
                      <Scan className="h-4 w-4 shrink-0" />
                      QR Code Check-In
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab('profile');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer ${
                        activeTab === 'profile'
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/15'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-[#15233C]'
                      }`}
                    >
                      <UserIcon className="h-4 w-4 shrink-0" />
                      My ID & History
                    </button>

                    {(currentUser.role === 'faculty' || currentUser.role === 'staff') && (
                      <button
                        onClick={() => {
                          setActiveTab('manual');
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer ${
                          activeTab === 'manual'
                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/15'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-[#15233C]'
                      }`}
                      >
                        <UserCheck className="h-4 w-4 shrink-0" />
                        Manual Attendance
                      </button>
                    )}
                  </>
                )}
              </nav>
            </div>

            {/* Sidebar Bottom Half */}
            <div className="p-4 border-t border-[#1E293B] space-y-3.5">
              {/* Theme toggle & Notification summary */}
              <div className="flex items-center justify-between text-slate-400 px-2 text-xs">
                <span className="font-medium">Dark Theme</span>
                <button
                  id="btn-toggle-darkmode"
                  onClick={() => setDarkMode(!darkMode)}
                  className="p-1.5 text-slate-300 hover:text-white bg-[#15233C] rounded-lg transition-all active:scale-95 cursor-pointer border border-[#1E293B]"
                >
                  {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
              </div>

              {/* Sign Out Button */}
              <button
                id="btn-signout"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 py-2.5 px-4 rounded-xl text-xs font-bold cursor-pointer transition-all border border-rose-500/20"
              >
                <LogOut className="h-4 w-4" />
                Sign Out Workspace
              </button>

              <div className="text-center text-[9px] text-slate-500 font-mono">
                IT-InfoTech Systems • v2.5
              </div>
            </div>
          </div>

          {/* Overlay when mobile menu is open */}
          {mobileMenuOpen && (
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/50 z-30 md:hidden"
            />
          )}
        </>
      )}

      {/* Main Content Area Container */}
      <div className="flex-grow flex flex-col min-w-0 bg-slate-50 dark:bg-slate-950 transition-colors">
        
        {/* Connection Synchronization Bar */}
        <OfflineManager
          isOnline={isOnline}
          setIsOnline={setIsOnline}
          pendingCount={pendingOfflineLogs.length}
          onSync={handleSyncLogs}
          isSyncing={isSyncing}
        />

        {/* Top bar for desktop with notification center */}
        {currentUser && (
          <div className="hidden md:flex items-center justify-between px-8 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800/80 transition-colors">
            <div>
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Welcome back, {currentUser.name}!
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Current Role Permission Status:{' '}
                <span className="font-mono font-bold text-indigo-500 uppercase">
                  {currentUser.role}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <NotificationCenter
                notifications={notifications}
                setNotifications={setNotifications}
                addNotification={addNotification}
              />
            </div>
          </div>
        )}

        {/* Workspace Display Area */}
        <main className="flex-grow p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait">
            {!currentUser ? (
              // Signed-Out View (Login Screen)
              <motion.div
                key="login"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="py-6"
              >
                <Login
                  users={users}
                  setUsers={setUsers}
                  onLoginSuccess={handleLoginSuccess}
                  addNotification={addNotification}
                  triggerConfirmation={triggerConfirmation}
                />
              </motion.div>
            ) : (
              // Authenticated Role Workspace
              <motion.div
                key="portal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                {/* Switcher Content */}
                <div className="mt-2">
                  {activeTab === 'admin' && currentUser.role === 'admin' && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <AdminDashboard
                        currentUser={currentUser}
                        users={users}
                        setUsers={setUsers}
                        attendanceLogs={attendanceLogs}
                        setAttendanceLogs={setAttendanceLogs}
                        payrolls={payrolls}
                        setPayrolls={setPayrolls}
                        worksites={worksites}
                        setWorksites={setWorksites}
                        leaveRequests={leaveRequests}
                        setLeaveRequests={setLeaveRequests}
                        addNotification={addNotification}
                        activeSubTab={adminActiveSubTab}
                        setActiveSubTab={setAdminActiveSubTab}
                        triggerConfirmation={triggerConfirmation}
                      />
                    </motion.div>
                  )}

                  {activeTab === 'checkin' && currentUser.role !== 'admin' && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <QRScanner
                        currentUser={currentUser}
                        isOnline={isOnline}
                        onAttendanceSuccess={handleAttendanceSuccess}
                        worksites={worksites}
                        addNotification={addNotification}
                        triggerConfirmation={triggerConfirmation}
                      />
                    </motion.div>
                  )}

                  {activeTab === 'profile' && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <ProfileView
                        currentUser={currentUser}
                        attendanceLogs={attendanceLogs}
                        leaveRequests={leaveRequests}
                        setLeaveRequests={setLeaveRequests}
                        addNotification={addNotification}
                        onUpdateProfilePicture={handleUpdateProfilePicture}
                        triggerConfirmation={triggerConfirmation}
                      />
                    </motion.div>
                  )}

                  {activeTab === 'manual' &&
                    (currentUser.role === 'admin' || currentUser.role === 'faculty' || currentUser.role === 'staff') && (
                      <motion.div
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        <ManualAttendance
                          currentUser={currentUser}
                          users={users}
                          attendanceLogs={attendanceLogs}
                          worksites={worksites}
                          onAddManualLog={handleAddManualLog}
                          addNotification={addNotification}
                          triggerConfirmation={triggerConfirmation}
                        />
                      </motion.div>
                    )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Global Footer */}
        <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800/80 py-5 text-center text-[11px] text-slate-400 dark:text-slate-500 transition-colors mt-auto">
          <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono">
            <div>
              © 2026 IT-InfoTech. Attendance Logs Secured via Local Geofence Verifiers.
            </div>
            <div className="flex gap-4">
              <span className="flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                Active Monitoring Online
              </span>
              <span>Encrypted Local Sandbox</span>
            </div>
          </div>
        </footer>
      </div>

      <ConfirmationModal
        isOpen={confirmation.isOpen}
        title={confirmation.title}
        message={confirmation.message}
        nextStepLabel={confirmation.nextStepLabel}
        type={confirmation.type}
        confirmText={confirmation.confirmText}
        cancelText={confirmation.cancelText}
        showTimer={confirmation.showTimer}
        onConfirm={() => {
          if (confirmation.redirectTab) {
            setActiveTab(confirmation.redirectTab);
          }
          if (confirmation.subTab) {
            setAdminActiveSubTab(confirmation.subTab);
          }
          if (confirmation.onRedirect) {
            confirmation.onRedirect();
          }
          setConfirmation(prev => ({ ...prev, isOpen: false }));
        }}
        onCancel={() => {
          setConfirmation(prev => ({ ...prev, isOpen: false }));
        }}
      />
    </div>
  );
}
