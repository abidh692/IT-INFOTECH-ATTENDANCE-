/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { UserCheck, Search, Calendar, Check, AlertCircle, Users, User, ShieldAlert, Award, FileText } from 'lucide-react';
import { User as UserType, AttendanceLog, Worksite } from '../types';

interface ManualAttendanceProps {
  currentUser: UserType;
  users: UserType[];
  attendanceLogs: AttendanceLog[];
  worksites: Worksite[];
  onAddManualLog: (log: AttendanceLog) => void;
  addNotification: (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
  triggerConfirmation: (title: string, message: string, nextStepLabel: string, redirectTab?: string, subTab?: 'monitor' | 'users' | 'payroll' | 'qrs', onRedirect?: () => void) => void;
}

export default function ManualAttendance({
  currentUser,
  users,
  attendanceLogs,
  worksites,
  onAddManualLog,
  addNotification,
  triggerConfirmation
}: ManualAttendanceProps) {
  const isUserAdmin = currentUser.role === 'admin';

  // Toggle between marking students or employees (faculty & staff)
  const [targetGroup, setTargetGroup] = useState<'student' | 'employee'>('student');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<AttendanceLog['status']>('present');
  const [selectedWorksite, setSelectedWorksite] = useState(worksites[0]?.name || '');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Enforce targetGroup to 'student' for non-admins to prevent visual/state bypass
  React.useEffect(() => {
    if (!isUserAdmin && targetGroup !== 'student') {
      setTargetGroup('student');
    }
  }, [isUserAdmin, targetGroup]);

  // Filter users based on selected target group
  const filteredGroupUsers = users.filter(u => {
    if (targetGroup === 'student') {
      return u.role === 'student';
    } else {
      // Only administrators can filter or view Faculty & Staff
      return isUserAdmin && (u.role === 'faculty' || u.role === 'staff');
    }
  });

  // Filter by search query
  const searchableUsers = filteredGroupUsers.filter(u =>
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (u.studentId && u.studentId.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (u.loginId && u.loginId.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Set default worksite when target group changes
  const handleGroupChange = (group: 'student' | 'employee') => {
    // Non-admins can't toggle to employee
    if (group === 'employee' && !isUserAdmin) {
      addNotification('Unauthorized', 'Only Administrators can mark manual attendance for Staff and Faculty.', 'error');
      return;
    }

    setTargetGroup(group);
    setSelectedUserId('');
    setSearchQuery('');
    
    const suitableWorksite = worksites.find(ws => 
      group === 'student' ? ws.type === 'student_class' : ws.type !== 'student_class'
    );
    if (suitableWorksite) {
      setSelectedWorksite(suitableWorksite.name);
    }
    
    // Default status to present
    setSelectedStatus('present');
  };

  const handleManualMark = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedUserId) {
      addNotification('Error', `Please select a ${targetGroup === 'student' ? 'student' : 'staff/faculty member'}.`, 'error');
      return;
    }

    const targetUser = users.find(u => u.id === selectedUserId);
    if (!targetUser) return;

    // Strict validation: Staff and Faculty can mark manually ONLY for students. Only Admin can mark Staff and Faculty.
    if (targetUser.role !== 'student' && !isUserAdmin) {
      addNotification('Unauthorized Access', 'You are only authorized to log attendance for Students. Faculty and Staff overrides require Admin credentials.', 'error');
      return;
    }

    // Check if log already exists for this date and user
    const alreadyLoggedIndex = attendanceLogs.findIndex(
      log => log.userId === targetUser.id && log.date === selectedDate
    );

    const defaultWorksite = worksites.find(w => w.name === selectedWorksite) || worksites[0];

    const newLog: AttendanceLog = {
      id: alreadyLoggedIndex >= 0 ? attendanceLogs[alreadyLoggedIndex].id : `man_${Date.now()}`,
      userId: targetUser.id,
      userName: targetUser.name,
      userRole: targetUser.role,
      timestamp: `${selectedDate}T09:00:00.000Z`,
      date: selectedDate,
      time: '09:00:00',
      latitude: defaultWorksite.latitude,
      longitude: defaultWorksite.longitude,
      status: selectedStatus,
      verifiedMethod: 'Manual',
      workSiteName: selectedWorksite,
      verifiedGps: true, // Manual is override-approved
      device: `Manual Override (${currentUser.name})`
    };

    onAddManualLog(newLog);
    setSelectedUserId('');
    setSearchQuery('');
    addNotification(
      'Attendance Logged',
      `Successfully marked ${targetUser.name} as ${selectedStatus.toUpperCase()} on ${selectedDate}.`,
      'success'
    );

    triggerConfirmation(
      'Attendance Override Logged',
      `Manual attendance override for ${targetUser.name} has been processed successfully.`,
      currentUser.role === 'admin' ? 'Inspect Active Monitoring Board' : 'Check My ID Profile & History',
      currentUser.role === 'admin' ? 'admin' : 'profile',
      currentUser.role === 'admin' ? 'monitor' : undefined
    );
  };

  // Get user's status for selectedDate
  const getStatusForDate = (userId: string, date: string) => {
    const found = attendanceLogs.find(log => log.userId === userId && log.date === date);
    return found ? found.status : null;
  };

  const getStatusBadge = (status: AttendanceLog['status'] | null) => {
    switch (status) {
      case 'present':
        return {
          badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold',
          label: 'Present'
        };
      case 'late':
        return {
          badgeClass: 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 font-bold',
          label: 'Late'
        };
      case 'halfDay':
        return {
          badgeClass: 'bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400 font-bold',
          label: 'Half Day'
        };
      case 'leave':
        return {
          badgeClass: 'bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 font-bold',
          label: 'On Leave'
        };
      case 'absent':
        return {
          badgeClass: 'bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 font-bold',
          label: 'Absent'
        };
      default:
        return {
          badgeClass: 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500',
          label: 'Unlogged'
        };
    }
  };

  return (
    <div id="manual-attendance-card" className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800/80 p-6">
      <div className="flex flex-wrap justify-between items-start gap-4 border-b border-slate-100 dark:border-slate-800 pb-5 mb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <UserCheck className="h-5.5 w-5.5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              Manual Attendance Overrides
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isUserAdmin
                ? 'Authorized utility for administrators to override logs and manage leaves or half-days.'
                : 'Authorized utility for staff/faculty to manually log attendance for students.'}
            </p>
          </div>
        </div>

        {/* Category toggles - Only visible to administrators */}
        {isUserAdmin && (
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
            <button
              onClick={() => handleGroupChange('student')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                targetGroup === 'student'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Students
            </button>
            <button
              onClick={() => handleGroupChange('employee')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                targetGroup === 'employee'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Faculty & Staff
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left Column: Log Form */}
        <form onSubmit={handleManualMark} className="lg:col-span-2 space-y-4 bg-slate-50/50 dark:bg-slate-900/30 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/60">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2 mb-2">
            <FileText className="h-3.5 w-3.5 text-indigo-500" />
            Mark {targetGroup === 'student' ? 'Student' : 'Staff / Faculty'}
          </h3>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              1. Search & Select Name:
            </label>
            <div className="relative mb-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder={`Search by name, ID or role...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 pl-9 pr-4 py-2 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
              />
            </div>

            <select
              id="select-manual-student"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-2.5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
              required
            >
              <option value="">-- Choose {targetGroup === 'student' ? 'student' : 'staff/faculty'} --</option>
              {searchableUsers.map(user => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.role.toUpperCase()}) {user.studentId ? `[ID: ${user.studentId}]` : `[Login: ${user.loginId}]`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              2. Select Designated Location:
            </label>
            <select
              value={selectedWorksite}
              onChange={(e) => setSelectedWorksite(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-2.5 focus:border-indigo-500 outline-none"
            >
              {worksites.filter(ws => 
                targetGroup === 'student' ? ws.type === 'student_class' : ws.type !== 'student_class'
              ).map(ws => (
                <option key={ws.id} value={ws.name}>{ws.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                3. Select Date:
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 pl-9 pr-3 py-2 focus:border-indigo-500 outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                4. Select Status:
              </label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as any)}
                className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-2.5 focus:border-indigo-500 outline-none font-bold text-indigo-600 dark:text-indigo-400"
              >
                <option value="present">Present</option>
                <option value="late">Late</option>
                {targetGroup === 'employee' && (
                  <>
                    <option value="halfDay">Half Day</option>
                    <option value="leave">On Leave</option>
                  </>
                )}
                <option value="absent">Absent</option>
              </select>
            </div>
          </div>

          <button
            id="btn-submit-manual-log"
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 px-4 rounded-xl cursor-pointer text-xs flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95"
          >
            <UserCheck className="h-4 w-4" /> Save Override Record
          </button>
        </form>

        {/* Right Column: Attendance Matrix for Grid Status */}
        <div className="lg:col-span-3 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {targetGroup === 'student' ? 'Student' : 'Staff & Faculty'} Attendance Matrix
            </h3>
            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-2 py-1 rounded-lg font-mono font-bold border border-slate-200/40 dark:border-slate-700/40">
              Date: {selectedDate}
            </span>
          </div>

          <div className="border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm bg-white dark:bg-slate-900">
            <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredGroupUsers.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  No users found in this category.
                </div>
              ) : (
                filteredGroupUsers.map(user => {
                  const status = getStatusForDate(user.id, selectedDate);
                  const { badgeClass, label } = getStatusBadge(status);
                  
                  return (
                    <div key={user.id} className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          {user.name}
                          {user.role !== 'student' && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 tracking-wider">
                              {user.role}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                          {user.studentId ? `ID: ${user.studentId}` : `Login: ${user.loginId}`} • {user.email}
                          {user.role !== 'student' && user.salary && ` • Salary: $${user.salary}/mo`}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-wider ${badgeClass}`}>
                          {label}
                        </span>
                        {status === null ? (
                          <div className="flex gap-1">
                            <button
                              onClick={() => {
                                setSelectedUserId(user.id);
                                setSelectedStatus('present');
                              }}
                              className="p-1 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-emerald-600 rounded border border-slate-200 dark:border-slate-800 cursor-pointer"
                              title="Mark Present Quick"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setSelectedUserId(user.id);
                                setSelectedStatus('absent');
                              }}
                              className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 rounded border border-slate-200 dark:border-slate-800 cursor-pointer"
                              title="Mark Absent Quick"
                            >
                              <AlertCircle className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setSelectedUserId(user.id);
                              const currentLog = attendanceLogs.find(log => log.userId === user.id && log.date === selectedDate);
                              if (currentLog) {
                                setSelectedWorksite(currentLog.workSiteName);
                                setSelectedStatus(currentLog.status);
                                setSelectedDate(currentLog.date);
                              }
                            }}
                            className="text-[10px] font-bold text-slate-400 hover:text-indigo-500 hover:underline cursor-pointer"
                          >
                            Modify
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
