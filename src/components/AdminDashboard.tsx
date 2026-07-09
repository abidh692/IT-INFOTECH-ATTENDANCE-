/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { User, AttendanceLog, Payroll, Role, Worksite, LeaveRequest } from '../types';

import {
  Users,
  UserPlus,
  Edit,
  Trash2,
  DollarSign,
  Download,
  Search,
  CheckCircle,
  Clock,
  AlertCircle,
  Calendar,
  FileText,
  Plus,
  RefreshCw,
  QrCode,
  Printer,
  MapPin,
  Activity,
  Check,
  X
} from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import LiveLocationMap from './LiveLocationMap';

interface AdminDashboardProps {
  currentUser: User;
  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  attendanceLogs: AttendanceLog[];
  setAttendanceLogs: React.Dispatch<React.SetStateAction<AttendanceLog[]>>;
  payrolls: Payroll[];
  setPayrolls: React.Dispatch<React.SetStateAction<Payroll[]>>;
  worksites: Worksite[];
  setWorksites: React.Dispatch<React.SetStateAction<Worksite[]>>;
  leaveRequests: LeaveRequest[];
  setLeaveRequests: React.Dispatch<React.SetStateAction<LeaveRequest[]>>;
  addNotification: (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
  activeSubTab: 'monitor' | 'users' | 'payroll' | 'qrs' | 'leaves';
  setActiveSubTab: (tab: 'monitor' | 'users' | 'payroll' | 'qrs' | 'leaves') => void;
  triggerConfirmation: (title: string, message: string, nextStepLabel: string, redirectTab?: string, subTab?: 'monitor' | 'users' | 'payroll' | 'qrs' | 'leaves', onRedirect?: () => void, type?: 'success' | 'danger' | 'info', confirmText?: string, cancelText?: string, showTimer?: boolean) => void;
}

export default function AdminDashboard({
  currentUser,
  users,
  setUsers,
  attendanceLogs,
  setAttendanceLogs,
  payrolls,
  setPayrolls,
  worksites,
  setWorksites,
  leaveRequests,
  setLeaveRequests,
  addNotification,
  activeSubTab,
  setActiveSubTab,
  triggerConfirmation
}: AdminDashboardProps) {
  // Heatmap mode
  const [heatmapMode, setHeatmapMode] = useState<'days' | 'hours'>('days');

  const userFormRef = useRef<HTMLDivElement>(null);

  // Leave requests search & filters
  const [leaveSearch, setLeaveSearch] = useState('');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<'all' | 'Pending' | 'Approved' | 'Rejected'>('all');
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // User directory tabs and search
  const [directoryTab, setDirectoryTab] = useState<'all' | 'student' | 'faculty' | 'staff'>('all');
  const [directorySearch, setDirectorySearch] = useState('');

  const handleApproveLeave = (request: LeaveRequest) => {
    // 1. Update Leave Request status
    const updatedRequests = leaveRequests.map(req => {
      if (req.id === request.id) {
        return { ...req, status: 'Approved' as const };
      }
      return req;
    });
    setLeaveRequests(updatedRequests);

    // 2. Generate attendance logs for each day in the range
    const dates = getDatesInRange(request.startDate, request.endDate);
    const newLogs: AttendanceLog[] = [];

    dates.forEach(dateStr => {
      // Check if user already has a log for this date
      const alreadyHasLog = attendanceLogs.some(l => l.userId === request.userId && l.date === dateStr);
      if (!alreadyHasLog) {
        newLogs.push({
          id: `log_leave_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          userId: request.userId,
          userName: request.userName,
          userRole: request.userRole,
          timestamp: new Date().toISOString(),
          date: dateStr,
          time: '09:00 AM',
          status: 'leave',
          workSiteName: 'Approved Leave',
          latitude: 0,
          longitude: 0,
          verifiedMethod: 'Manual',
          verifiedGps: true,
          device: 'System Administration Proxy'
        });
      }
    });

    if (newLogs.length > 0) {
      setAttendanceLogs(prev => [...newLogs, ...prev]);
    }

    addNotification(
      'Leave Approved',
      `Leave request for ${request.userName} has been approved, and ${dates.length} days have been marked as 'leave' in their attendance record.`,
      'success'
    );
  };

  const handleRejectLeave = (requestId: string) => {
    if (!rejectionReason.trim()) {
      addNotification('Validation Error', 'Please specify a feedback message or rejection reason.', 'warning');
      return;
    }

    const updatedRequests = leaveRequests.map(req => {
      if (req.id === requestId) {
        return {
          ...req,
          status: 'Rejected' as const,
          rejectionReason: rejectionReason.trim()
        };
      }
      return req;
    });

    setLeaveRequests(updatedRequests);
    setRejectId(null);
    setRejectionReason('');
    addNotification('Leave Rejected', 'The application has been rejected and the feedback note sent to employee.', 'info');
  };

  // Search & Filter state for Tracker
  const [logSearch, setLogSearch] = useState('');
  const [logRoleFilter, setLogRoleFilter] = useState<string>('all');
  const [logRangeFilter, setLogRangeFilter] = useState<'today' | 'custom' | 'last_30_days' | 'last_2_years' | 'all'>('today');
  const [logDateFilter, setLogDateFilter] = useState(new Date().toISOString().split('T')[0]);

  // User Management Forms state
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  
  // Form input fields
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<Role>('student');
  const [formLoginId, setFormLoginId] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRate, setFormRate] = useState(400);
  const [formDepartment, setFormDepartment] = useState('');
  const [formStudentId, setFormStudentId] = useState('');

  // New Student & Employee fields
  const [formCourse, setFormCourse] = useState('');
  const [formBatchTiming, setFormBatchTiming] = useState('09:00 AM - 10:00 AM');
  const [formMobileNumber, setFormMobileNumber] = useState('');
  const [formParentMobileNumber, setFormParentMobileNumber] = useState('');
  const [formCourseStatus, setFormCourseStatus] = useState<'Active' | 'Completed' | 'On Leave'>('Active');
  const [formJobTiming, setFormJobTiming] = useState('09:00 AM - 05:00 PM');
  const [formSalary, setFormSalary] = useState(30000);
  const [formFacultyType, setFormFacultyType] = useState<'Junior Faculty' | 'Senior Faculty'>('Junior Faculty');
  const [formStaffType, setFormStaffType] = useState<'Counsellor Staff' | 'Marketing Staff'>('Counsellor Staff');
  const [formAlternateMobileNumber, setFormAlternateMobileNumber] = useState('');

  // Auto-generation helper for IDs
  const getNextId = (role: Role, existingUsers: User[]): string => {
    const prefix = role === 'student' ? 'STU' : role === 'faculty' ? 'FAC' : role === 'staff' ? 'STF' : 'ADM';
    let maxNum = 0;
    
    existingUsers.forEach(u => {
      const idsToCheck = [u.loginId, u.studentId || ''].filter(Boolean);
      idsToCheck.forEach(id => {
        // Parse numbers from formats like STU-001, STU-2026-001, etc.
        const regex = new RegExp(`^${prefix}(?:-\\d+)?-(\\d+)$`, 'i');
        const match = id.trim().match(regex);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        } else {
          const simpleRegex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
          const simpleMatch = id.trim().match(simpleRegex);
          if (simpleMatch) {
            const num = parseInt(simpleMatch[1], 10);
            if (num > maxNum) maxNum = num;
          }
        }
      });
    });

    const nextNum = maxNum > 0 ? maxNum + 1 : 1;
    const paddedNum = String(nextNum).padStart(3, '0');
    return `${prefix}-${paddedNum}`;
  };

  // Auto-generate Unique IDs on Role change for new users
  useEffect(() => {
    if (!editingUserId) {
      const nextId = getNextId(formRole, users);
      setFormLoginId(nextId);
      if (formRole === 'student') {
        setFormStudentId(nextId);
      } else {
        setFormStudentId('');
      }
    }
  }, [formRole, editingUserId, users]);

  // Payroll cycle & policies states
  const [payrollCycle, setPayrollCycle] = useState<'monthly' | 'biweekly' | 'weekly' | 'custom'>('monthly');
  const [payrollMonth, setPayrollMonth] = useState(new Date().toISOString().substring(0, 7));
  const [cycleStartDate, setCycleStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [cycleEndDate, setCycleEndDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    d.setDate(0);
    return d.toISOString().split('T')[0];
  });

  // Policy rules: Flat fee deductions per infraction occurrence/day
  const [deductLate, setDeductLate] = useState(150);      // ₹150 per late check-in
  const [deductHalfDay, setDeductHalfDay] = useState(250);  // ₹250 per half day
  const [deductLeave, setDeductLeave] = useState(0);       // Unpaid leaves
  const [deductAbsent, setDeductAbsent] = useState(500);    // ₹500 penalty per unlogged/unverified day absent

  // Helper to construct descriptive cycle range label
  const getCycleLabel = () => {
    if (payrollCycle === 'monthly') {
      return `${payrollMonth} (Monthly)`;
    }
    return `${cycleStartDate} to ${cycleEndDate} (${payrollCycle.charAt(0).toUpperCase() + payrollCycle.slice(1)})`;
  };

  // Auto-recalculate start/end dates when cycle type or month changes
  useEffect(() => {
    if (payrollCycle === 'monthly') {
      const parts = payrollMonth.split('-');
      if (parts.length === 2) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        const start = `${payrollMonth}-01`;
        const endDay = new Date(year, month, 0).getDate();
        const end = `${payrollMonth}-${String(endDay).padStart(2, '0')}`;
        setCycleStartDate(start);
        setCycleEndDate(end);
      }
    } else if (payrollCycle === 'biweekly') {
      const d = new Date(cycleStartDate + 'T00:00:00');
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + 13);
        setCycleEndDate(d.toISOString().split('T')[0]);
      }
    } else if (payrollCycle === 'weekly') {
      const d = new Date(cycleStartDate + 'T00:00:00');
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + 6);
        setCycleEndDate(d.toISOString().split('T')[0]);
      }
    }
  }, [payrollCycle, payrollMonth, cycleStartDate]);

  // Worksite Geofence Management state
  const [isAddingWorksite, setIsAddingWorksite] = useState(false);
  const [editingWorksiteId, setEditingWorksiteId] = useState<string | null>(null);
  const [wsFormName, setWsFormName] = useState('');
  const [wsFormType, setWsFormType] = useState<'student_class' | 'faculty_lounge' | 'staff_office'>('student_class');
  const [wsFormLatitude, setWsFormLatitude] = useState('37.7749');
  const [wsFormLongitude, setWsFormLongitude] = useState('-122.4194');
  const [wsFormRadius, setWsFormRadius] = useState('150');
  const [wsFormQrPayload, setWsFormQrPayload] = useState('');

  const generateRandomPayload = (type: 'student_class' | 'faculty_lounge' | 'staff_office') => {
    const prefix = type === 'student_class' ? 'STU' : type === 'faculty_lounge' ? 'FAC' : 'STF';
    const num = Math.floor(100 + Math.random() * 900); // 3-digit random number
    return `IT-INFOTECH-${prefix}-QR-${num}`;
  };

  const handleSaveWorksite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wsFormName.trim()) {
      addNotification('Validation Error', 'Worksite name is required.', 'error');
      return;
    }
    const lat = parseFloat(wsFormLatitude);
    const lng = parseFloat(wsFormLongitude);
    const rad = parseInt(wsFormRadius, 10);

    if (isNaN(lat) || isNaN(lng)) {
      addNotification('Validation Error', 'Latitude and longitude must be valid coordinates (decimals).', 'error');
      return;
    }
    if (isNaN(rad) || rad <= 0) {
      addNotification('Validation Error', 'Radius must be a positive number of meters.', 'error');
      return;
    }
    if (!wsFormQrPayload.trim()) {
      addNotification('Validation Error', 'QR Code Payload is required.', 'error');
      return;
    }

    if (editingWorksiteId) {
      // Edit
      setWorksites(prev => prev.map(ws => {
        if (ws.id === editingWorksiteId) {
          return {
            ...ws,
            name: wsFormName.trim(),
            type: wsFormType,
            latitude: lat,
            longitude: lng,
            radius: rad,
            qrCodePayload: wsFormQrPayload.trim()
          };
        }
        return ws;
      }));
      addNotification('Success', 'Worksite geofence config updated successfully.', 'success');
      triggerConfirmation(
        'Geofence Configuration Updated',
        `The security parameters for worksite "${wsFormName.trim()}" have been successfully modified.`,
        'Return to Geofence Zone Manager List',
        'admin',
        'qrs'
      );
    } else {
      // Add new
      const newWs: Worksite = {
        id: `ws_${Date.now()}`,
        name: wsFormName.trim(),
        type: wsFormType,
        latitude: lat,
        longitude: lng,
        radius: rad,
        qrCodePayload: wsFormQrPayload.trim()
      };
      setWorksites(prev => [...prev, newWs]);
      addNotification('Success', 'New worksite geofence registered successfully.', 'success');
      triggerConfirmation(
        'Geofence Zone Registered',
        `A new worksite geofence zone has been successfully established at "${newWs.name}".`,
        'Verify zone in active Geofences table',
        'admin',
        'qrs'
      );
    }

    // Reset
    setIsAddingWorksite(false);
    setEditingWorksiteId(null);
    setWsFormName('');
    setWsFormType('student_class');
    setWsFormLatitude('37.7749');
    setWsFormLongitude('-122.4194');
    setWsFormRadius('150');
    setWsFormQrPayload('');
  };

  const handleEditWorksiteClick = (ws: Worksite) => {
    setEditingWorksiteId(ws.id);
    setWsFormName(ws.name);
    setWsFormType(ws.type);
    setWsFormLatitude(ws.latitude.toString());
    setWsFormLongitude(ws.longitude.toString());
    setWsFormRadius(ws.radius.toString());
    setWsFormQrPayload(ws.qrCodePayload);
    setIsAddingWorksite(true);
  };

  const handleDeleteWorksite = (id: string) => {
    if (worksites.length <= 1) {
      addNotification('Operation Blocked', 'At least one worksite geofence must remain in the system.', 'warning');
      return;
    }
    triggerConfirmation(
      'Delete Worksite?',
      'Are you sure you want to delete this worksite? Students/Employees will no longer be able to check in with this geofence.',
      'Delete Worksite',
      'admin',
      'qrs',
      () => {
        setWorksites(prev => prev.filter(ws => ws.id !== id));
        addNotification('Removed', 'Worksite geofence deleted.', 'info');
      },
      'danger',
      'Yes, Delete',
      'No, Cancel',
      false
    );
  };

  // --- STATISTICS CALCULATIONS ---
  const todayDateStr = new Date().toISOString().split('T')[0];
  const todayLogs = attendanceLogs.filter(log => log.date === todayDateStr);
  
  // Total Counts
  const studentCount = users.filter(u => u.role === 'student').length;
  const facultyCount = users.filter(u => u.role === 'faculty').length;
  const staffCount = users.filter(u => u.role === 'staff').length;

  const filteredUsers = users.filter(u => {
    const matchesRole = directoryTab === 'all' || u.role === directoryTab;
    const searchLower = directorySearch.toLowerCase();
    const matchesSearch =
      u.name.toLowerCase().includes(searchLower) ||
      u.email.toLowerCase().includes(searchLower) ||
      u.loginId.toLowerCase().includes(searchLower) ||
      (u.role === 'student' && (u.studentId || '').toLowerCase().includes(searchLower)) ||
      (u.role === 'student' && (u.course || '').toLowerCase().includes(searchLower)) ||
      (u.role !== 'student' && (u.department || '').toLowerCase().includes(searchLower));
    return matchesRole && matchesSearch;
  });

  const todayPresent = todayLogs.filter(log => log.status === 'present').length;
  const todayLate = todayLogs.filter(log => log.status === 'late').length;
  const todayAbsent = todayLogs.filter(log => log.status === 'absent').length;
  const todayUnlogged = Math.max(0, users.length - todayLogs.length);

  // Recharts: Daily Status Breakdown Data
  const dailyBreakdownData = [
    { name: 'Present', count: todayPresent, color: '#10b981' },
    { name: 'Late', count: todayLate, color: '#f59e0b' },
    { name: 'Absent', count: todayAbsent, color: '#ef4444' },
    { name: 'Unlogged', count: todayUnlogged, color: '#64748b' }
  ];

  // Recharts: Role Attendance Ratio Data
  const roleAttendanceData = [
    { name: 'Students', count: studentCount, fill: '#6366f1' },
    { name: 'Faculty', count: facultyCount, fill: '#ec4899' },
    { name: 'Staff', count: staffCount, fill: '#14b8a6' }
  ];

  // Recharts: 30-Day Daily Attendance Trend Data
  const last30DaysList = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (29 - i));
    return d.toISOString().split('T')[0];
  });

  const dailyTrendData = last30DaysList.map(dateStr => {
    const dayLogs = attendanceLogs.filter(log => log.date === dateStr);
    const present = dayLogs.filter(log => log.status === 'present').length;
    const late = dayLogs.filter(log => log.status === 'late').length;
    const halfDay = dayLogs.filter(log => log.status === 'halfDay').length;
    const leave = dayLogs.filter(log => log.status === 'leave').length;
    const absent = dayLogs.filter(log => log.status === 'absent').length;
    
    const d = new Date(dateStr + 'T00:00:00');
    const formattedDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    return {
      date: dateStr,
      formattedDate,
      'Present': present,
      'Late': late,
      'Half Day': halfDay,
      'Leave': leave,
      'Absent': absent,
      'Total Checkins': dayLogs.length
    };
  });

  const COLORS = ['#10b981', '#f59e0b', '#ef4444', '#64748b'];

  // --- HEATMAP COMPUTATION ---
  const heatmapWorksites = Array.from(new Set([
    ...worksites.map(w => w.name),
    ...attendanceLogs.map(l => l.workSiteName)
  ]));

  const last7DaysList = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split('T')[0];
  });

  const formatDayHeader = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
    const dayMonth = dateStr.slice(5).replace('-', '/');
    return { weekday, dayMonth };
  };

  const hourBlocks = [
    { label: '7-9 AM', start: 7, end: 9 },
    { label: '9-11 AM', start: 9, end: 11 },
    { label: '11 AM-1 PM', start: 11, end: 13 },
    { label: '1-3 PM', start: 13, end: 15 },
    { label: '3-5 PM', start: 15, end: 17 },
    { label: '5-7 PM', start: 17, end: 19 },
    { label: '7-10 PM', start: 19, end: 22 }
  ];

  const getLogHour = (log: AttendanceLog): number => {
    if (log.time) {
      const h = parseInt(log.time.split(':')[0]);
      if (!isNaN(h)) return h;
    }
    const d = new Date(log.timestamp);
    return d.getHours();
  };

  const getCellBg = (count: number, max: number) => {
    if (count === 0) {
      return 'bg-slate-50 dark:bg-slate-900/40 text-slate-300 dark:text-slate-700 border-slate-100 dark:border-slate-800/50';
    }
    const ratio = count / max;
    if (ratio <= 0.25) {
      return 'bg-indigo-50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/30';
    }
    if (ratio <= 0.5) {
      return 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/50';
    }
    if (ratio <= 0.75) {
      return 'bg-indigo-300 dark:bg-indigo-700 text-slate-900 dark:text-slate-100 border-indigo-400 dark:border-indigo-600';
    }
    return 'bg-indigo-600 dark:bg-indigo-500 text-white border-indigo-700 dark:border-indigo-400 font-bold';
  };

  const getWorksiteIcon = (name: string) => {
    if (name.toLowerCase().includes('auditorium') || name.toLowerCase().includes('student')) {
      return '🎓';
    }
    if (name.toLowerCase().includes('lounge') || name.toLowerCase().includes('faculty')) {
      return '☕';
    }
    if (name.toLowerCase().includes('hub') || name.toLowerCase().includes('staff') || name.toLowerCase().includes('admin')) {
      return '💼';
    }
    return '📍';
  };

  const countsMatrix: { [key: string]: { [key: string]: number } } = {};
  let maxCount = 0;

  heatmapWorksites.forEach(wsName => {
    countsMatrix[wsName] = {};
    if (heatmapMode === 'days') {
      last7DaysList.forEach(day => {
        const count = attendanceLogs.filter(log => log.workSiteName === wsName && log.date === day).length;
        countsMatrix[wsName][day] = count;
        if (count > maxCount) maxCount = count;
      });
    } else {
      hourBlocks.forEach(block => {
        const count = attendanceLogs.filter(log => {
          if (log.workSiteName !== wsName) return false;
          const hr = getLogHour(log);
          return hr >= block.start && hr < block.end;
        }).length;
        countsMatrix[wsName][block.label] = count;
        if (count > maxCount) maxCount = count;
      });
    }
  });

  const computedMaxCount = maxCount === 0 ? 1 : maxCount;

  // --- EXPORT FUNCTIONS ---
  const handleExportAllLogs = () => {
    if (attendanceLogs.length === 0) {
      addNotification('No Records', 'No attendance logs to export.', 'warning');
      return;
    }

    const headers = ['Log ID', 'User ID', 'Name', 'Role', 'Timestamp', 'Date', 'Time', 'Worksite', 'Status', 'Method', 'GPS Verified', 'Device'];
    const rows = attendanceLogs.map(log => [
      log.id,
      log.userId,
      `"${log.userName.replace(/"/g, '""')}"`,
      log.userRole.toUpperCase(),
      log.timestamp,
      log.date,
      log.time,
      `"${log.workSiteName.replace(/"/g, '""')}"`,
      log.status.toUpperCase(),
      log.verifiedMethod,
      log.verifiedGps ? 'TRUE' : 'FALSE',
      `"${log.device.replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `IT_InfoTech_Master_Attendance_${todayDateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addNotification('Export Complete', 'Downloaded master CSV report.', 'success');
  };

  // --- USER MANAGEMENT FUNCTIONS ---
  const resetForm = () => {
    setFormName('');
    setFormEmail('');
    setFormRole('student');
    setFormLoginId('');
    setFormPassword('');
    setFormRate(40);
    setFormDepartment('');
    setFormStudentId('');
    
    // Reset new fields
    setFormCourse('');
    setFormBatchTiming('09:00 AM - 10:00 AM');
    setFormMobileNumber('');
    setFormParentMobileNumber('');
    setFormCourseStatus('Active');
    setFormJobTiming('09:00 AM - 05:00 PM');
    setFormSalary(3000);
    setFormFacultyType('Junior Faculty');
    setFormStaffType('Counsellor Staff');
    setFormAlternateMobileNumber('');

    setEditingUserId(null);
    setIsAddingUser(false);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();

    // Verify login ID unique
    if (users.some(u => u.loginId.toLowerCase() === formLoginId.trim().toLowerCase() && u.id !== editingUserId)) {
      addNotification('Input Error', 'This Login ID is already in use by another account.', 'error');
      return;
    }

    const autoEmail = formEmail.trim() || `${formLoginId.trim().toLowerCase()}@it-infotech.com`;

    if (editingUserId) {
      // Edit mode
      setUsers(prev => prev.map(u => u.id === editingUserId ? {
        ...u,
        name: formName,
        email: autoEmail,
        role: formRole,
        loginId: formLoginId.trim(),
        passwordHash: formPassword || u.passwordHash,
        hourlyRate: formRole === 'student' ? 0 : (formRate || u.hourlyRate || 400),
        department: formRole === 'student' ? undefined : (formDepartment || u.department || (formRole === 'faculty' ? 'Faculty' : 'Staff')),
        studentId: formRole === 'student' ? formLoginId.trim() : undefined,

        // New fields
        course: formRole === 'student' ? formCourse : undefined,
        batchTiming: formRole === 'student' ? formBatchTiming : undefined,
        mobileNumber: formMobileNumber || undefined,
        parentMobileNumber: formRole === 'student' ? formParentMobileNumber : undefined,
        courseStatus: formRole === 'student' ? formCourseStatus : undefined,
        jobTiming: (formRole === 'faculty' || formRole === 'staff') ? formJobTiming : undefined,
        salary: (formRole === 'faculty' || formRole === 'staff') ? formSalary : undefined,
        facultyType: formRole === 'faculty' ? formFacultyType : undefined,
        staffType: formRole === 'staff' ? formStaffType : undefined,
        alternateMobileNumber: (formRole === 'faculty' || formRole === 'staff') ? formAlternateMobileNumber || undefined : undefined
      } : u));
      addNotification('User Saved', `Successfully updated profile details for ${formName}.`, 'success');
      triggerConfirmation(
        'User Profile Updated',
        `Successfully modified security and credentials parameters for ${formName.trim()}.`,
        'Return to central User Directory',
        'admin',
        'users'
      );
    } else {
      // Create mode
      const newUser: User = {
        id: `usr_${Date.now()}`,
        name: formName,
        email: autoEmail,
        role: formRole,
        loginId: formLoginId.trim(),
        passwordHash: formPassword || 'password123',
        hourlyRate: formRole === 'student' ? 0 : (formRole === 'faculty' ? 750 : 400),
        department: formRole === 'student' ? undefined : (formRole === 'faculty' ? 'Faculty' : 'Staff'),
        studentId: formRole === 'student' ? formLoginId.trim() : undefined,
        active: true,

        // New fields
        course: formRole === 'student' ? formCourse : undefined,
        batchTiming: formRole === 'student' ? formBatchTiming : undefined,
        mobileNumber: formMobileNumber || undefined,
        parentMobileNumber: formRole === 'student' ? formParentMobileNumber : undefined,
        courseStatus: formRole === 'student' ? formCourseStatus : undefined,
        jobTiming: (formRole === 'faculty' || formRole === 'staff') ? formJobTiming : undefined,
        salary: (formRole === 'faculty' || formRole === 'staff') ? formSalary : undefined,
        facultyType: formRole === 'faculty' ? formFacultyType : undefined,
        staffType: formRole === 'staff' ? formStaffType : undefined,
        alternateMobileNumber: (formRole === 'faculty' || formRole === 'staff') ? formAlternateMobileNumber || undefined : undefined
      };
      setUsers(prev => [...prev, newUser]);
      addNotification('User Added', `Successfully created student/employee profile for ${formName}.`, 'success');
      triggerConfirmation(
        'User Account Provisioned',
        `A new digital ID badge credential file has been generated and validated for ${newUser.name}.`,
        'Verify new user inside the database directory',
        'admin',
        'users'
      );
    }

    resetForm();
  };

  const startEditUser = (user: User) => {
    setEditingUserId(user.id);
    setFormName(user.name);
    setFormEmail(user.email || '');
    setFormRole(user.role);
    setFormLoginId(user.loginId);
    setFormPassword(user.passwordHash);
    setFormRate(user.hourlyRate || 400);
    setFormDepartment(user.department || '');
    setFormStudentId(user.studentId || '');

    // Set new fields
    setFormCourse(user.course || '');
    setFormBatchTiming(user.batchTiming || '09:00 AM - 10:00 AM');
    setFormMobileNumber(user.mobileNumber || '');
    setFormParentMobileNumber(user.parentMobileNumber || '');
    setFormCourseStatus(user.courseStatus || 'Active');
    setFormJobTiming(user.jobTiming || '09:00 AM - 05:00 PM');
    setFormSalary(user.salary || 3000);
    setFormFacultyType(user.facultyType || 'Junior Faculty');
    setFormStaffType(user.staffType || 'Counsellor Staff');
    setFormAlternateMobileNumber(user.alternateMobileNumber || '');

    setIsAddingUser(true);

    // Scroll up the user editing section/page smoothly
    setTimeout(() => {
      userFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const handleDeleteUser = (id: string, name: string) => {
    triggerConfirmation(
      'Delete User?',
      `Are you absolutely sure you want to remove ${name} from IT-InfoTech?`,
      'Delete User',
      'admin',
      'users',
      () => {
        setUsers(prev => prev.filter(u => u.id !== id));
        addNotification('User Deleted', `${name} has been removed.`, 'warning');
      },
      'danger',
      'Yes, Delete',
      'No, Cancel',
      false
    );
  };

  // Helper to list all dates between two date strings (YYYY-MM-DD)
  const getDatesInRange = (startStr: string, endStr: string): string[] => {
    const dates: string[] = [];
    const start = new Date(startStr + 'T00:00:00');
    const end = new Date(endStr + 'T00:00:00');
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return [];
    
    const temp = new Date(start);
    while (temp <= end) {
      dates.push(temp.toISOString().split('T')[0]);
      temp.setDate(temp.getDate() + 1);
    }
    return dates;
  };

  // --- AUTOMATED PAYROLL GENERATION ---
  const handleGeneratePayroll = () => {
    const staffAndFaculty = users.filter(u => u.role === 'faculty' || u.role === 'staff') as User[];
    
    if (staffAndFaculty.length === 0) {
      addNotification('No Eligible Users', 'No staff or faculty users found.', 'warning');
      return;
    }

    const cycleLabel = getCycleLabel();

    const newPayrolls: Payroll[] = staffAndFaculty.map(emp => {
      // Get all logs of employee in selected range
      const rangeLogs = attendanceLogs.filter(log =>
        log.userId === emp.id &&
        log.date >= cycleStartDate &&
        log.date <= cycleEndDate
      );

      // Distinguish logs by status
      const presentCount = rangeLogs.filter(l => l.status === 'present').length;
      const lateCount = rangeLogs.filter(l => l.status === 'late').length;
      const halfDayCount = rangeLogs.filter(l => l.status === 'halfDay').length;
      const leaveCount = rangeLogs.filter(l => l.status === 'leave').length;
      const explicitAbsentCount = rangeLogs.filter(l => l.status === 'absent').length;

      // Compute unlogged absences: weekdays (Mon-Fri) in range that have no logs at all and are not approved leaves
      const datesInCycle = getDatesInRange(cycleStartDate, cycleEndDate);
      let unloggedAbsences = 0;
      datesInCycle.forEach(dateStr => {
        const dayOfWeek = new Date(dateStr + 'T00:00:00').getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // 0 Sunday, 6 Saturday
        if (!isWeekend) {
          const hasLog = rangeLogs.some(l => l.date === dateStr);
          const hasApprovedLeave = leaveRequests.some(req => 
            req.userId === emp.id && 
            req.status === 'Approved' && 
            dateStr >= req.startDate && 
            dateStr <= req.endDate
          );
          if (!hasLog && !hasApprovedLeave) {
            unloggedAbsences++;
          }
        }
      });

      const totalAbsentDays = explicitAbsentCount + unloggedAbsences;

      // Compute hours worked: present (8h), late (8h), halfDay (4h)
      const hoursWorked = (presentCount * 8) + (lateCount * 8) + (halfDayCount * 4);
      
      const hourlyRate = emp.hourlyRate || (emp.role === 'faculty' ? 750 : 400);
      const grossPay = hoursWorked * hourlyRate;
      
      // Determine individual monthly salary (fallback based on standard or hourly rate if undefined)
      const monthlySalary = emp.salary || (emp.role === 'faculty' ? 120000 : 64000);
      const dailySalaryRate = monthlySalary / 30;

      // Compute infraction deductions based on individual monthly salary automatically
      const lateDeductionAmount = lateCount * deductLate;
      const halfDayDeductionAmount = Math.round(halfDayCount * (dailySalaryRate * 0.5));
      const leaveDeductionAmount = leaveCount * deductLeave;
      const absentDeductionAmount = Math.round(totalAbsentDays * dailySalaryRate);

      const totalDeductions = lateDeductionAmount + halfDayDeductionAmount + leaveDeductionAmount + absentDeductionAmount;
      const netPay = Math.max(0, grossPay - totalDeductions);

      return {
        id: `pay_${emp.id}_${cycleStartDate}_${cycleEndDate}`,
        userId: emp.id,
        userName: emp.name,
        role: emp.role as 'faculty' | 'staff',
        month: cycleLabel, // Descriptive cycle range descriptor
        hoursWorked,
        hourlyRate,
        grossPay,
        deductions: totalDeductions,
        netPay,
        status: 'Draft',
        generatedDate: new Date().toISOString().split('T')[0],
        baseSalary: emp.salary || grossPay, // For fallback
        lateDays: lateCount,
        lateDeduction: lateDeductionAmount,
        halfDays: halfDayCount,
        halfDayDeduction: halfDayDeductionAmount,
        leaveDays: leaveCount,
        leaveDeduction: leaveDeductionAmount,
        absentDays: totalAbsentDays,
        absentDeduction: absentDeductionAmount
      };
    });

    // Merge or replace existing payrolls for that exact cycle label
    setPayrolls(prev => {
      const filtered = prev.filter(p => p.month !== cycleLabel);
      return [...filtered, ...newPayrolls];
    });

    addNotification('Payroll Generated', `Payroll reports compiled for cycle: ${cycleLabel}.`, 'success');
    triggerConfirmation(
      'Payroll Ledger Compiled',
      `Automatic payroll records for the cycle "${cycleLabel}" have been successfully compiled based on logged hours, custom rules, and automatic unlogged absence filters.`,
      'Open compiled payroll ledger to execute approvals/payouts',
      'admin',
      'payroll'
    );
  };

  const handleUpdatePayrollStatus = (id: string, newStatus: 'Approved' | 'Paid') => {
    setPayrolls(prev => prev.map(p => p.id === id ? { ...p, status: newStatus } : p));
    addNotification('Payroll Modified', `Record status set to ${newStatus}.`, 'success');
    triggerConfirmation(
      'Ledger Statement Approved',
      `The status of the selected payroll statement has been set to ${newStatus.toUpperCase()} successfully.`,
      'Inspect updated financial ledger sheet',
      'admin',
      'payroll'
    );
  };

  // Bulk Actions
  const handleBulkApprove = () => {
    const activeLabel = getCycleLabel();
    const cyclePayrolls = payrolls.filter(p => p.month === activeLabel);
    if (cyclePayrolls.length === 0) {
      addNotification('Bulk Approve Failed', 'No compiled payroll records in this cycle.', 'warning');
      return;
    }
    setPayrolls(prev => prev.map(p => p.month === activeLabel && p.status === 'Draft' ? { ...p, status: 'Approved' } : p));
    addNotification('Bulk Approval Complete', `Approved all compiled payroll sheets for cycle: ${activeLabel}.`, 'success');
    triggerConfirmation(
      'Bulk Approval Completed',
      `All draft payroll sheets for cycle "${activeLabel}" have been set to APPROVED. You can now execute payouts.`,
      'Refresh Ledger',
      'admin',
      'payroll'
    );
  };

  const handleBulkPay = () => {
    const activeLabel = getCycleLabel();
    const cyclePayrolls = payrolls.filter(p => p.month === activeLabel);
    if (cyclePayrolls.length === 0) {
      addNotification('Bulk Payout Failed', 'No compiled payroll records in this cycle.', 'warning');
      return;
    }
    const approvedCount = cyclePayrolls.filter(p => p.status === 'Approved').length;
    if (approvedCount === 0) {
      addNotification('Bulk Payout Failed', 'No Approved (but unpaid) payroll records in this cycle.', 'warning');
      return;
    }
    setPayrolls(prev => prev.map(p => p.month === activeLabel && p.status === 'Approved' ? { ...p, status: 'Paid' } : p));
    addNotification('Bulk Payout Initiated', `Released funds and marked all approved statements as Paid.`, 'success');
    triggerConfirmation(
      'Bulk Funds Disbursed',
      `Financial bank transfer orders issued. Released compensation for ${approvedCount} approved employee statements.`,
      'Refresh Ledger',
      'admin',
      'payroll'
    );
  };

  // Export payroll report to CSV with advanced breakdowns
  const handleExportPayrollCSV = () => {
    const cycleLabel = getCycleLabel();
    const filteredPayrolls = payrolls.filter(p => p.month === cycleLabel);
    if (filteredPayrolls.length === 0) {
      addNotification('Export Failed', 'No payroll records compiled for the current cycle.', 'warning');
      return;
    }

    const headers = [
      'Payroll ID', 'Employee Name', 'Role', 'Cycle / Period', 'Hours Logged', 'Hourly Rate',
      'Gross Pay', 'Late Days', 'Late Deductions', 'Half Days', 'Half Day Deductions',
      'Leaves', 'Leave Deductions', 'Absences', 'Absent Deductions', 'Total Deductions',
      'Net Compensation', 'Status', 'Generated Date'
    ];
    
    const rows = filteredPayrolls.map(p => [
      p.id,
      `"${p.userName}"`,
      p.role.toUpperCase(),
      `"${p.month}"`,
      p.hoursWorked,
      p.hourlyRate,
      p.grossPay,
      p.lateDays || 0,
      p.lateDeduction || 0,
      p.halfDays || 0,
      p.halfDayDeduction || 0,
      p.leaveDays || 0,
      p.leaveDeduction || 0,
      p.absentDays || 0,
      p.absentDeduction || 0,
      p.deductions,
      p.netPay,
      p.status,
      p.generatedDate
    ]);

    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `IT_InfoTech_Payroll_Report_${cycleLabel.replace(/[\s/()]+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addNotification('CSV Generated', `Downloaded CSV payroll report for ${cycleLabel}.`, 'success');
  };

  // --- FILTER LOGS FOR MASTER TABLE ---
  const filteredLogs = attendanceLogs.filter(log => {
    const matchesSearch = log.userName.toLowerCase().includes(logSearch.toLowerCase()) ||
                          log.workSiteName.toLowerCase().includes(logSearch.toLowerCase());
    const matchesRole = logRoleFilter === 'all' ? true : log.userRole === logRoleFilter;
    
    let matchesDate = true;
    const logDate = new Date(log.timestamp);
    const now = new Date();
    
    if (logRangeFilter === 'today') {
      const todayDateStr = now.toISOString().split('T')[0];
      matchesDate = log.date === todayDateStr;
    } else if (logRangeFilter === 'custom') {
      matchesDate = logDateFilter ? log.date === logDateFilter : true;
    } else if (logRangeFilter === 'last_30_days') {
      const thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
      matchesDate = logDate >= thirtyDaysAgo;
    } else if (logRangeFilter === 'last_2_years') {
      const twoYearsAgo = new Date(now.getTime() - (2 * 365 * 24 * 60 * 60 * 1000));
      matchesDate = logDate >= twoYearsAgo;
    } else if (logRangeFilter === 'all') {
      matchesDate = true;
    }

    return matchesSearch && matchesRole && matchesDate;
  }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return (
    <div id="admin-dashboard-container" className="space-y-6 max-w-7xl mx-auto">
      {/* Upper Navigation Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-1.5 shadow-sm gap-1 overflow-x-auto print:hidden">
        <button
          id="tab-btn-monitor"
          onClick={() => setActiveSubTab('monitor')}
          className={`flex-1 py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
            activeSubTab === 'monitor'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <Calendar className="h-4 w-4" />
          Real-time Attendance Status
        </button>
        <button
          id="tab-btn-users"
          onClick={() => setActiveSubTab('users')}
          className={`flex-1 py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
            activeSubTab === 'users'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <Users className="h-4 w-4" />
          Manage Students/Staff ({users.length})
        </button>
        <button
          id="tab-btn-payroll"
          onClick={() => setActiveSubTab('payroll')}
          className={`flex-1 py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
            activeSubTab === 'payroll'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <DollarSign className="h-4 w-4" />
          Automated Payroll Reporting
        </button>
         <button
          id="tab-btn-qrs"
          onClick={() => setActiveSubTab('qrs')}
          className={`flex-1 py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
            activeSubTab === 'qrs'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <QrCode className="h-4 w-4" />
          Generate Worksite QRs
        </button>
        <button
          id="tab-btn-leaves"
          onClick={() => setActiveSubTab('leaves')}
          className={`flex-1 py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap relative ${
            activeSubTab === 'leaves'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <FileText className="h-4 w-4" />
          Leave Applications
          {leaveRequests.filter(req => req.status === 'Pending').length > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow animate-pulse">
              {leaveRequests.filter(req => req.status === 'Pending').length}
            </span>
          )}
        </button>
      </div>

      {/* ====================================
          SUB-TAB 1: REAL-TIME TRACKER & MONITOR
          ==================================== */}
      {activeSubTab === 'monitor' && (
        <div className="space-y-6">
          {/* Realtime KPI Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold font-mono">Present Today</p>
                <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{todayPresent}</h3>
              </div>
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 rounded-xl">
                <CheckCircle className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold font-mono">Late Today</p>
                <h3 className="text-2xl font-black text-amber-500 mt-1">{todayLate}</h3>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/20 text-amber-500 rounded-xl">
                <Clock className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold font-mono">Absent Today</p>
                <h3 className="text-2xl font-black text-rose-500 mt-1">{todayAbsent}</h3>
              </div>
              <div className="p-3 bg-rose-50 dark:bg-rose-950/20 text-rose-500 rounded-xl">
                <AlertCircle className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold font-mono">Pending Logins</p>
                <h3 className="text-2xl font-black text-slate-500 mt-1">{todayUnlogged}</h3>
              </div>
              <div className="p-3 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-xl">
                <Users className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:hidden">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-4 font-mono">
                Today's Daily Status Distribution
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyBreakdownData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip cursor={{ fill: 'transparent' }} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {dailyBreakdownData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-4 font-mono">
                Total Campus Population Breakdown
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={roleAttendanceData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="count"
                    >
                      {roleAttendanceData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 30-Day Attendance Trend Line Chart */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4 mb-5">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <span className="flex h-2.5 w-2.5 rounded-full bg-indigo-600 animate-pulse" />
                  30-Day Daily Attendance Trend
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Visualizing verified daily check-ins, late arrivals, absences, and active population status over the past 30 days.
                </p>
              </div>
            </div>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyTrendData} margin={{ top: 10, right: 20, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="opacity-40 dark:opacity-20" />
                  <XAxis 
                    dataKey="formattedDate" 
                    stroke="#64748b" 
                    fontSize={10} 
                    tickLine={false} 
                    axisLine={false}
                    dy={10}
                  />
                  <YAxis 
                    stroke="#64748b" 
                    fontSize={10} 
                    tickLine={false} 
                    axisLine={false} 
                    dx={-5}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'rgba(15, 23, 42, 0.95)', 
                      borderColor: '#1e293b',
                      borderRadius: '12px',
                      fontSize: '11px',
                      color: '#f8fafc',
                      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.3)'
                    }} 
                    itemStyle={{ padding: '1px 0', color: '#cbd5e1' }}
                    labelStyle={{ fontWeight: 'bold', color: '#f8fafc', marginBottom: '4px' }}
                  />
                  <Legend 
                    verticalAlign="top" 
                    height={40} 
                    iconType="circle" 
                    iconSize={8}
                    wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} 
                  />
                  <Line 
                    name="Present"
                    type="monotone" 
                    dataKey="Present" 
                    stroke="#10b981" 
                    strokeWidth={2.5} 
                    activeDot={{ r: 6 }} 
                    dot={{ r: 3, strokeWidth: 1 }} 
                  />
                  <Line 
                    name="Late"
                    type="monotone" 
                    dataKey="Late" 
                    stroke="#f59e0b" 
                    strokeWidth={2} 
                    dot={{ r: 2 }} 
                  />
                  <Line 
                    name="Half Day"
                    type="monotone" 
                    dataKey="Half Day" 
                    stroke="#6366f1" 
                    strokeWidth={2} 
                    dot={{ r: 2 }} 
                  />
                  <Line 
                    name="On Leave"
                    type="monotone" 
                    dataKey="Leave" 
                    stroke="#3b82f6" 
                    strokeWidth={1.5} 
                    strokeDasharray="4 4"
                    dot={false} 
                  />
                  <Line 
                    name="Absent"
                    type="monotone" 
                    dataKey="Absent" 
                    stroke="#ef4444" 
                    strokeWidth={2} 
                    dot={{ r: 2 }} 
                  />
                  <Line 
                    name="Total Check-ins"
                    type="monotone" 
                    dataKey="Total Checkins" 
                    stroke="#14b8a6" 
                    strokeWidth={2.5} 
                    strokeDasharray="3 3"
                    dot={{ r: 3 }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* System Overview: Worksite Attendance Heatmap */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-sm print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <div>
                <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-2">
                  <Activity className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  System Overview
                </h2>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <span className="flex h-2.5 w-2.5 rounded-full bg-indigo-600 animate-pulse" />
                  Weekly Attendance Heatmap
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Visualizing campus activity density and peak geofenced check-in times across different worksites.
                </p>
              </div>

              {/* Toggle controls */}
              <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200/55 dark:border-slate-700/50">
                <button
                  onClick={() => setHeatmapMode('days')}
                  className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    heatmapMode === 'days'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  By Day (Last 7 Days)
                </button>
                <button
                  onClick={() => setHeatmapMode('hours')}
                  className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    heatmapMode === 'hours'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  By Hour of Day
                </button>
              </div>
            </div>

            {/* Heatmap Grid */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800/80 font-mono text-[10px] text-slate-400 uppercase tracking-wider">
                    <th className="p-3 font-semibold w-72">Worksite Name</th>
                    {heatmapMode === 'days' ? (
                      last7DaysList.map(day => {
                        const { weekday, dayMonth } = formatDayHeader(day);
                        return (
                          <th key={day} className="p-3 text-center min-w-[80px] font-bold">
                            <div>{weekday}</div>
                            <div className="text-[9px] text-slate-400 font-normal mt-0.5">{dayMonth}</div>
                          </th>
                        );
                      })
                    ) : (
                      hourBlocks.map(block => (
                        <th key={block.label} className="p-3 text-center min-w-[90px] font-bold">
                          {block.label}
                        </th>
                      ))
                    )}
                  </tr>
                </thead>
                <tbody>
                  {heatmapWorksites.map(wsName => (
                    <tr key={wsName} className="border-b border-slate-100 dark:border-slate-800/40 hover:bg-slate-50/30 dark:hover:bg-slate-800/10 transition-colors">
                      <td className="p-3 font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <span className="text-sm shrink-0">{getWorksiteIcon(wsName)}</span>
                        <span className="truncate max-w-[250px] font-semibold text-[11px]">{wsName}</span>
                      </td>

                      {heatmapMode === 'days' ? (
                        last7DaysList.map(day => {
                          const count = countsMatrix[wsName]?.[day] || 0;
                          return (
                            <td key={day} className="p-1 text-center">
                              <div
                                className={`mx-auto w-11 h-11 rounded-lg border flex flex-col items-center justify-center transition-all duration-300 hover:scale-105 ${getCellBg(count, computedMaxCount)}`}
                                title={`${wsName}: ${count} logs on ${day}`}
                              >
                                <span className="text-xs font-black">{count}</span>
                                <span className="text-[8px] opacity-75 font-mono uppercase tracking-widest leading-none mt-0.5">
                                  {count === 1 ? 'log' : 'logs'}
                                </span>
                              </div>
                            </td>
                          );
                        })
                      ) : (
                        hourBlocks.map(block => {
                          const count = countsMatrix[wsName]?.[block.label] || 0;
                          return (
                            <td key={block.label} className="p-1 text-center">
                              <div
                                className={`mx-auto w-11 h-11 rounded-lg border flex flex-col items-center justify-center transition-all duration-300 hover:scale-105 ${getCellBg(count, computedMaxCount)}`}
                                title={`${wsName}: ${count} logs in block ${block.label}`}
                              >
                                <span className="text-xs font-black">{count}</span>
                                <span className="text-[8px] opacity-75 font-mono uppercase tracking-widest leading-none mt-0.5">
                                  {count === 1 ? 'log' : 'logs'}
                                </span>
                              </div>
                            </td>
                          );
                        })
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer / Legend info */}
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
              <p className="flex items-center gap-1.5 font-medium">
                <span className="flex h-2 w-2 rounded-full bg-indigo-500" />
                Cell values represent the exact counts of verified geofenced check-in operations.
              </p>

              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900/40 py-1.5 px-3 rounded-lg border border-slate-150 dark:border-slate-800">
                <span className="text-[10px] uppercase tracking-wider font-mono font-bold">Activity Intensity:</span>
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-mono text-slate-400 font-semibold mr-1">Min</span>
                  <div className="w-3.5 h-3.5 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800"></div>
                  <div className="w-3.5 h-3.5 rounded bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30"></div>
                  <div className="w-3.5 h-3.5 rounded bg-indigo-200/40 dark:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-800/50"></div>
                  <div className="w-3.5 h-3.5 rounded bg-indigo-400 dark:bg-indigo-700 border border-indigo-500 dark:border-indigo-600"></div>
                  <div className="w-3.5 h-3.5 rounded bg-indigo-600 dark:bg-indigo-500 border border-indigo-700 dark:border-indigo-400 animate-pulse"></div>
                  <span className="text-[9px] font-mono text-indigo-500 font-bold ml-1">Max ({computedMaxCount})</span>
                </div>
              </div>
            </div>
          </div>
          
          {/* System Overview: Live Location Map */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-sm print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-emerald-500" />
                  Live Active Check-ins Map
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Visualizing active geospatial logs across campus worksites for {todayDateStr}.
                </p>
              </div>
            </div>
            <LiveLocationMap todayLogs={todayLogs} />
          </div>
                 {/* Real-time Ticker Logs Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden print:border-none print:shadow-none print:rounded-none">
            <div className="hidden print:block mb-6 pb-4 border-b border-slate-200 text-center">
              <h2 className="text-2xl font-black text-slate-800">2-Year Attendance Summary Report</h2>
              <p className="text-sm text-slate-500 mt-2">Generated on {new Date().toLocaleDateString()}</p>
            </div>
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 print:hidden">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                  Master Logs Directory
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Filtering attendance registers across simulated GPS geofences.
                </p>
              </div>
              <div className="flex gap-2">
                {logRangeFilter === 'last_2_years' && (
                  <button
                    onClick={() => window.print()}
                    className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold py-1.5 px-3.5 rounded-lg flex items-center gap-1.5 shadow transition-all active:scale-95 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print 2-Year Report
                  </button>
                )}
                <button
                  id="btn-export-all-csv"
                  onClick={handleExportAllLogs}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold py-1.5 px-3.5 rounded-lg flex items-center gap-1.5 shadow transition-all active:scale-95 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Export Master CSV
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 border-b border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 print:hidden">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search user name or worksite..."
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-4 py-2"
                />
              </div>

              <select
                value={logRoleFilter}
                onChange={(e) => setLogRoleFilter(e.target.value)}
                className="text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2"
              >
                <option value="all">All Roles</option>
                <option value="student">Students</option>
                <option value="faculty">Faculty</option>
                <option value="staff">Staff</option>
              </select>

              <select
                value={logRangeFilter}
                onChange={(e) => setLogRangeFilter(e.target.value as any)}
                className="text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2"
              >
                <option value="today">Today</option>
                <option value="last_30_days">Last 30 Days</option>
                <option value="last_2_years">Last 2 Years</option>
                <option value="all">All Time History</option>
                <option value="custom">Custom Date...</option>
              </select>

              {logRangeFilter === 'custom' && (
                <input
                  type="date"
                  value={logDateFilter}
                  onChange={(e) => setLogDateFilter(e.target.value)}
                  className="text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2"
                />
              )}
            </div>

            {/* Logs Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900 text-slate-400 uppercase tracking-wider font-bold border-b border-slate-100 dark:border-slate-800 font-mono text-[10px]">
                    <th className="p-4">User</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">Date/Time</th>
                    <th className="p-4">Worksite Pin</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400 font-mono">
                        No active logs match the criteria for {logDateFilter || 'any date'}.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map(log => {
                      let statusBadge = 'bg-slate-100 text-slate-500';
                      if (log.status === 'present') statusBadge = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 font-bold';
                      else if (log.status === 'late') statusBadge = 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 font-bold';
                      else if (log.status === 'absent') statusBadge = 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-400 font-bold';

                      return (
                        <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="p-4 font-semibold text-slate-800 dark:text-slate-100">
                            {log.userName}
                          </td>
                          <td className="p-4 uppercase font-mono text-[10px] font-bold">
                            {log.userRole}
                          </td>
                          <td className="p-4 font-mono">
                            {log.date} @ {log.time}
                          </td>
                          <td className="p-4 truncate max-w-xs">
                            {log.workSiteName}
                          </td>
                          <td className="p-4">
                            <span className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-wider ${statusBadge}`}>
                              {log.status}
                            </span>
                          </td>
                          <td className="p-4 text-right font-mono text-[10px] text-slate-400">
                            {log.verifiedMethod} • {log.verifiedGps ? 'GPS-Verified' : 'Manual'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ====================================
          SUB-TAB 2: USER MANAGEMENT (ADD, EDIT, DELETE)
          ==================================== */}
      {activeSubTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* User Form Form Panel */}
          <div ref={userFormRef} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-6 shadow-sm h-fit">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider mb-4 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-1.5">
              <UserPlus className="h-4.5 w-4.5 text-indigo-500" />
              {editingUserId ? 'Edit Profile' : 'Add Campus User'}
            </h3>

            <form onSubmit={handleCreateUser} className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
              <div>
                <label className="block font-semibold mb-1">Full Name:</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Dr. Alan Turing"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">System Role:</label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as Role)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Assign Login ID (Auto):</label>
                  <input
                    type="text"
                    value={formLoginId}
                    disabled
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-2 text-indigo-600 dark:text-indigo-400 focus:ring-0 font-mono font-bold cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Assign Password:</label>
                <input
                  type="text"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Set login password..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
                  required
                />
              </div>

              {formRole === 'student' && (
                <div className="space-y-4">
                  <div>
                    <label className="block font-semibold mb-1">Assign Course Name:</label>
                    <input
                      type="text"
                      value={formCourse}
                      onChange={(e) => setFormCourse(e.target.value)}
                      placeholder="e.g. IT-InfoTech Web Developer"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Batch Timing (7 AM to 10 PM, 1-Hour Slots):</label>
                    <select
                      value={formBatchTiming}
                      onChange={(e) => setFormBatchTiming(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500 font-mono"
                    >
                      <option value="07:00 AM - 08:00 AM">07:00 AM - 08:00 AM</option>
                      <option value="08:00 AM - 09:00 AM">08:00 AM - 09:00 AM</option>
                      <option value="09:00 AM - 10:00 AM">09:00 AM - 10:00 AM</option>
                      <option value="10:00 AM - 11:00 AM">10:00 AM - 11:00 AM</option>
                      <option value="11:00 AM - 12:00 PM">11:00 AM - 12:00 PM</option>
                      <option value="12:00 PM - 01:00 PM">12:00 PM - 01:00 PM</option>
                      <option value="01:00 PM - 02:00 PM">01:00 PM - 02:00 PM</option>
                      <option value="02:00 PM - 03:00 PM">02:00 PM - 03:00 PM</option>
                      <option value="03:00 PM - 04:00 PM">03:00 PM - 04:00 PM</option>
                      <option value="04:00 PM - 05:00 PM">04:00 PM - 05:00 PM</option>
                      <option value="05:00 PM - 06:00 PM">05:00 PM - 06:00 PM</option>
                      <option value="06:00 PM - 07:00 PM">06:00 PM - 07:00 PM</option>
                      <option value="07:00 PM - 08:00 PM">07:00 PM - 08:00 PM</option>
                      <option value="08:00 PM - 09:00 PM">08:00 PM - 09:00 PM</option>
                      <option value="09:00 PM - 10:00 PM">09:00 PM - 10:00 PM</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Student Mobile:</label>
                      <input
                        type="tel"
                        value={formMobileNumber}
                        onChange={(e) => setFormMobileNumber(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500 font-mono"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Parent's Mobile:</label>
                      <input
                        type="tel"
                        value={formParentMobileNumber}
                        onChange={(e) => setFormParentMobileNumber(e.target.value)}
                        placeholder="e.g. 9876500000"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500 font-mono"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Course Status:</label>
                    <select
                      value={formCourseStatus}
                      onChange={(e) => setFormCourseStatus(e.target.value as any)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="Active">Active</option>
                      <option value="Completed">Completed</option>
                      <option value="On Leave">On Leave</option>
                    </select>
                  </div>
                </div>
              )}

              {(formRole === 'faculty' || formRole === 'staff' || formRole === 'admin') && (
                <div className="space-y-4">
                  {formRole !== 'admin' && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold mb-1">Job Timing:</label>
                          <input
                            type="text"
                            value={formJobTiming}
                            onChange={(e) => setFormJobTiming(e.target.value)}
                            placeholder="e.g. 09:00 AM - 05:00 PM"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
                            required
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1">Monthly Salary (₹):</label>
                          <input
                            type="number"
                            value={formSalary}
                            onChange={(e) => setFormSalary(parseInt(e.target.value) || 0)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500 font-mono"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold mb-1">Contact Mobile Number:</label>
                          <input
                            type="tel"
                            value={formMobileNumber}
                            onChange={(e) => setFormMobileNumber(e.target.value)}
                            placeholder="e.g. 9876543210"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500 font-mono"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1">Alternate Mobile:</label>
                          <input
                            type="tel"
                            value={formAlternateMobileNumber}
                            onChange={(e) => setFormAlternateMobileNumber(e.target.value)}
                            placeholder="e.g. 9876599999"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500 font-mono"
                          />
                        </div>
                      </div>

                      {formRole === 'faculty' && (
                        <div>
                          <label className="block font-semibold mb-1">Faculty Type:</label>
                          <select
                            value={formFacultyType}
                            onChange={(e) => setFormFacultyType(e.target.value as any)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
                          >
                            <option value="Junior Faculty">Junior Faculty</option>
                            <option value="Senior Faculty">Senior Faculty</option>
                          </select>
                        </div>
                      )}

                      {formRole === 'staff' && (
                        <div>
                          <label className="block font-semibold mb-1">Staff Type:</label>
                          <select
                            value={formStaffType}
                            onChange={(e) => setFormStaffType(e.target.value as any)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
                          >
                            <option value="Counsellor Staff">Counsellor Staff</option>
                            <option value="Marketing Staff">Marketing Staff</option>
                          </select>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                {editingUserId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 py-2 rounded-xl font-bold cursor-pointer transition-all active:scale-95"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-2 rounded-xl font-bold cursor-pointer transition-all active:scale-95 shadow-md shadow-indigo-600/10"
                >
                  {editingUserId ? 'Save Profile' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>

          {/* Users Table List */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-indigo-500" />
                Registered Directories
              </h3>
              
              {/* Search input with search icon */}
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Search className="h-3.5 w-3.5" />
                </span>
                <input
                  type="text"
                  value={directorySearch}
                  onChange={(e) => setDirectorySearch(e.target.value)}
                  placeholder="Search by name, email, ID..."
                  className="w-full sm:w-56 text-[11px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 py-2 pl-8.5 pr-3 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                />
              </div>
            </div>

            {/* Quick Segment Filter Buttons for separate directories */}
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-150 dark:border-slate-800/80 mb-5">
              <button
                type="button"
                onClick={() => setDirectoryTab('all')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  directoryTab === 'all'
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/30'
                }`}
              >
                All Users ({users.length})
              </button>
              <button
                type="button"
                onClick={() => setDirectoryTab('student')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  directoryTab === 'student'
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/30'
                }`}
              >
                Students Directory ({users.filter(u => u.role === 'student').length})
              </button>
              <button
                type="button"
                onClick={() => setDirectoryTab('faculty')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  directoryTab === 'faculty'
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/30'
                }`}
              >
                Faculty Directory ({users.filter(u => u.role === 'faculty').length})
              </button>
              <button
                type="button"
                onClick={() => setDirectoryTab('staff')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  directoryTab === 'staff'
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/30'
                }`}
              >
                Staff Directory ({users.filter(u => u.role === 'staff').length})
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900 text-slate-400 uppercase tracking-wider font-bold border-b border-slate-100 dark:border-slate-800 font-mono text-[10px]">
                    <th className="p-3">User & Contact</th>
                    <th className="p-3">Role</th>
                    <th className="p-3 font-mono">Login Credentials</th>
                    <th className="p-3">Info Details</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400 dark:text-slate-500">
                        No registered users found matching the selected directory filter or search.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-all">
                      <td className="p-3">
                        <div className="font-bold text-slate-800 dark:text-slate-100">{u.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">{u.email}</div>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider ${
                          u.role === 'admin'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/20 dark:text-rose-400'
                            : u.role === 'faculty'
                            ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/20 dark:text-indigo-400'
                            : u.role === 'staff'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/20 dark:text-amber-400'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px]">
                        ID: <span className="font-bold text-slate-700 dark:text-slate-300">{u.loginId}</span>
                        <div className="text-[10px] text-slate-400">Pass: {u.passwordHash}</div>
                      </td>
                      <td className="p-3">
                        {u.role === 'student' ? (
                          <div className="space-y-1 text-[10px]">
                            <p className="font-mono font-bold text-indigo-600 dark:text-indigo-400">ID: {u.studentId}</p>
                            <p><span className="text-slate-400 font-semibold">Course:</span> {u.course || 'N/A'}</p>
                            <p className="font-mono"><span className="text-slate-400 font-sans font-semibold">Batch:</span> {u.batchTiming || 'N/A'}</p>
                            <div className="flex gap-1.5 flex-wrap pt-0.5">
                              <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
                                u.courseStatus === 'Active'
                                  ? 'bg-emerald-500/10 text-emerald-600'
                                  : u.courseStatus === 'Completed'
                                  ? 'bg-blue-500/10 text-blue-600'
                                  : 'bg-amber-500/10 text-amber-600'
                              }`}>
                                {u.courseStatus || 'Active'}
                              </span>
                            </div>
                            <div className="font-mono text-[9px] text-slate-400 space-y-0.2">
                              <p>Stud Mob: {u.mobileNumber || 'N/A'}</p>
                              <p>Pare Mob: {u.parentMobileNumber || 'N/A'}</p>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1 text-[10px]">
                            <p><span className="text-slate-400 font-semibold">Dept:</span> {u.department || 'N/A'}</p>
                            <p className="font-mono"><span className="text-slate-400 font-sans font-semibold">Rate:</span> ₹{u.hourlyRate}/hr</p>
                            {u.role !== 'admin' && (
                              <>
                                <p className="font-mono"><span className="text-slate-400 font-sans font-semibold">Salary:</span> ₹{u.salary || 30000}/mo</p>
                                <p className="font-mono"><span className="text-slate-400 font-sans font-semibold">Job Time:</span> {u.jobTiming || 'N/A'}</p>
                                {u.role === 'faculty' && u.facultyType && (
                                  <span className="inline-block bg-indigo-500/10 text-indigo-600 px-1.5 py-0.2 rounded-full text-[9px] font-bold">
                                    {u.facultyType}
                                  </span>
                                )}
                                {u.role === 'staff' && u.staffType && (
                                  <span className="inline-block bg-emerald-500/10 text-emerald-600 px-1.5 py-0.2 rounded-full text-[9px] font-bold">
                                    {u.staffType}
                                  </span>
                                )}
                                {u.mobileNumber && (
                                  <p className="font-mono text-[9px] text-slate-400">Mob: {u.mobileNumber}</p>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex gap-1.5 justify-end">
                          <button
                            onClick={() => startEditUser(u)}
                            className="p-1 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 text-indigo-500 rounded border border-slate-200 dark:border-slate-800 cursor-pointer"
                            title="Edit User Profile"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          {u.id !== currentUser.id && (
                            <button
                              onClick={() => handleDeleteUser(u.id, u.name)}
                              className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 rounded border border-slate-200 dark:border-slate-800 cursor-pointer"
                              title="Delete User"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ====================================
          SUB-TAB 3: COMPREHENSIVE PAYROLL REPORTING
          ==================================== */}
      {activeSubTab === 'payroll' && (
        <div className="space-y-6">
          {/* CONFIGURATION & POLICIES PANEL */}
          <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 mb-5">
              <DollarSign className="h-5 w-5 text-indigo-500" />
              Automated Payroll Cycles & Infraction Policies
            </h3>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column: Cycle Settings */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
                  1. Configure Payroll Cycle Period
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Payroll Cycle Type:
                    </label>
                    <select
                      value={payrollCycle}
                      onChange={(e) => setPayrollCycle(e.target.value as any)}
                      className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-855 dark:text-slate-100 p-2.5 outline-none focus:border-indigo-500"
                    >
                      <option value="monthly">Monthly Cycle</option>
                      <option value="biweekly">Bi-weekly Cycle (14 Days)</option>
                      <option value="weekly">Weekly Cycle (7 Days)</option>
                      <option value="custom">Custom Date Range</option>
                    </select>
                  </div>

                  {payrollCycle === 'monthly' ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Select Payroll Month:
                      </label>
                      <input
                        type="month"
                        value={payrollMonth}
                        onChange={(e) => setPayrollMonth(e.target.value)}
                        className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-855 dark:text-slate-100 p-2.5 outline-none focus:border-indigo-500"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Start Date:
                        </label>
                        <input
                          type="date"
                          value={cycleStartDate}
                          onChange={(e) => setCycleStartDate(e.target.value)}
                          className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-855 dark:text-slate-100 p-2 outline-none focus:border-indigo-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          End Date:
                        </label>
                        <input
                          type="date"
                          value={cycleEndDate}
                          disabled={payrollCycle !== 'custom'}
                          onChange={(e) => setCycleEndDate(e.target.value)}
                          className={`w-full text-xs rounded-lg border p-2 outline-none font-mono ${
                            payrollCycle !== 'custom'
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700 cursor-not-allowed'
                              : 'bg-white dark:bg-slate-850 text-slate-855 dark:text-slate-100 border-slate-200 dark:border-slate-700 focus:border-indigo-500'
                          }`}
                        />
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="bg-slate-50 dark:bg-slate-850/50 rounded-xl p-3 border border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">Active Working Period Preview:</p>
                  <p className="font-mono">
                    📅 <span className="font-bold text-indigo-600 dark:text-indigo-400">{cycleStartDate}</span> to <span className="font-bold text-indigo-600 dark:text-indigo-400">{cycleEndDate}</span>
                  </p>
                  <p>
                    * Absence detector automatically audits Mon-Fri working days for unlogged hours and applies penalties.
                  </p>
                </div>
              </div>

              {/* Right Column: Penalties & Deductions */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
                  2. Infraction Deduction Rules (₹ Penalty Per Occur)
                </h4>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Late Arrival Penalty (₹):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={deductLate}
                      onChange={(e) => setDeductLate(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-855 dark:text-slate-100 p-2 outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Half-Day Penalty (₹):
                    </label>
                    <div className="w-full text-xs rounded-lg border border-indigo-200/50 dark:border-indigo-900/40 bg-indigo-50/30 dark:bg-indigo-950/10 text-indigo-600 dark:text-indigo-400 p-2 font-semibold font-mono flex items-center justify-between h-[38px]">
                      <span>Salary / 60 per occurrence</span>
                      <span className="text-[9px] bg-indigo-500/15 px-1.5 py-0.5 rounded uppercase font-sans text-indigo-700 dark:text-indigo-300 font-bold">Automated</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Unlogged Absence Penalty (₹):
                    </label>
                    <div className="w-full text-xs rounded-lg border border-indigo-200/50 dark:border-indigo-900/40 bg-indigo-50/30 dark:bg-indigo-950/10 text-indigo-600 dark:text-indigo-400 p-2 font-semibold font-mono flex items-center justify-between h-[38px]">
                      <span>Salary / 30 per day</span>
                      <span className="text-[9px] bg-indigo-500/15 px-1.5 py-0.5 rounded uppercase font-sans text-indigo-700 dark:text-indigo-300 font-bold">Automated</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Leave Penalty (₹):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={deductLeave}
                      onChange={(e) => setDeductLeave(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-855 dark:text-slate-100 p-2 outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ACTION TRIGGERS BAR */}
            <div className="flex flex-wrap items-center justify-between gap-4 mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap gap-2.5">
                <button
                  id="btn-recalc-payroll"
                  onClick={handleGeneratePayroll}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold py-2.5 px-5 rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/10 cursor-pointer transition-all active:scale-95"
                >
                  <RefreshCw className="h-4 w-4" />
                  Compute Automated Payroll
                </button>

                <button
                  id="btn-export-payroll-csv"
                  onClick={handleExportPayrollCSV}
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-800 dark:text-slate-200 text-xs font-bold py-2.5 px-4 rounded-xl flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 cursor-pointer transition-all active:scale-95"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Cycle CSV
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleBulkApprove}
                  className="bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/45 text-indigo-600 dark:text-indigo-400 text-xs font-bold py-2.5 px-4 rounded-xl border border-indigo-100 dark:border-indigo-900/30 cursor-pointer transition-colors"
                >
                  Bulk Approve Drafts
                </button>

                <button
                  onClick={handleBulkPay}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2.5 px-4 rounded-xl cursor-pointer transition-colors shadow-lg shadow-emerald-600/15"
                >
                  Bulk Disburse Funds
                </button>
              </div>
            </div>
          </div>

          {/* ACTIVE CYCLE STATS SUMMARY */}
          {(() => {
            const cycleLabel = getCycleLabel();
            const cycleSlips = payrolls.filter(p => p.month === cycleLabel);
            if (cycleSlips.length === 0) return null;

            const totalEmp = cycleSlips.length;
            const totalHours = cycleSlips.reduce((sum, s) => sum + s.hoursWorked, 0);
            const totalGross = cycleSlips.reduce((sum, s) => sum + s.grossPay, 0);
            const totalDeduct = cycleSlips.reduce((sum, s) => sum + s.deductions, 0);
            const totalNet = cycleSlips.reduce((sum, s) => sum + s.netPay, 0);

            return (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-xl p-4 shadow-sm flex flex-col justify-between">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Active Cycle</span>
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 truncate mt-1.5">{cycleLabel}</span>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-xl p-4 shadow-sm">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Staff Logged</span>
                  <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-1 font-mono">{totalEmp} employees</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-xl p-4 shadow-sm">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Work Hours</span>
                  <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-1 font-mono">{totalHours} hrs</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-xl p-4 shadow-sm">
                  <span className="text-[10px] uppercase font-bold text-rose-400 tracking-wider">Applied Penalties</span>
                  <p className="text-sm font-extrabold text-rose-500 mt-1 font-mono">-₹{totalDeduct.toLocaleString()}</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-xl p-4 shadow-sm col-span-2 md:col-span-1">
                  <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">Total Net Compensation</span>
                  <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 font-mono">₹{totalNet.toLocaleString()}</p>
                </div>
              </div>
            );
          })()}

          {/* MASTER PAYROLL LEDGER SHEET */}
          <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
              <div>
                <h4 className="font-bold text-slate-850 dark:text-slate-100 text-sm">
                  Master Financial Compensation Ledger Sheets
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Filtered active cycle ledger: <span className="font-mono text-indigo-500 dark:text-indigo-400 font-bold">{getCycleLabel()}</span>
                </p>
              </div>
            </div>

            {/* List generated payroll slips */}
            <div className="overflow-x-auto border border-slate-150 dark:border-slate-800 rounded-xl font-sans">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900 text-slate-400 uppercase tracking-wider font-bold border-b border-slate-150 dark:border-slate-800 font-mono text-[10px]">
                    <th className="p-4">Employee</th>
                    <th className="p-4">Payment Period</th>
                    <th className="p-4">Hours Computed</th>
                    <th className="p-4">Hourly Rate</th>
                    <th className="p-4">Gross Compensation</th>
                    <th className="p-4">Deductions Applied</th>
                    <th className="p-4">Net Compensation</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Approve / Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                  {payrolls.filter(p => p.month === getCycleLabel()).length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-400 font-mono">
                        No compiled payroll sheets found for current cycle. Adjust parameters and click "Compute Automated Payroll".
                      </td>
                    </tr>
                  ) : (
                    payrolls.filter(p => p.month === getCycleLabel()).map(slip => (
                      <tr key={slip.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-all font-mono">
                        <td className="p-4 font-sans font-bold text-slate-800 dark:text-slate-100">
                          {slip.userName}
                          <span className="block text-[10px] text-slate-400 font-mono font-normal uppercase mt-0.5">{slip.role}</span>
                        </td>
                        <td className="p-4 font-sans text-slate-500 dark:text-slate-400">{slip.month}</td>
                        <td className="p-4 font-bold">{slip.hoursWorked} hrs</td>
                        <td className="p-4">₹{slip.hourlyRate}/hr</td>
                        <td className="p-4 text-slate-700 dark:text-slate-300 font-bold">
                          ₹{slip.grossPay.toLocaleString()}
                          <span className="block text-[9px] text-slate-400 font-normal font-sans mt-0.5">Calculated Gross</span>
                        </td>
                        <td className="p-4 text-rose-500 font-bold">
                          -₹{slip.deductions.toLocaleString()}
                          <div className="text-[9px] text-slate-400 font-normal space-y-0.5 mt-1 font-sans">
                            {slip.lateDays ? (
                              <div className="flex justify-between max-w-[160px] border-b border-dashed border-slate-100 dark:border-slate-800 pb-0.5">
                                <span>Lates ({slip.lateDays}d):</span>
                                <span className="font-mono text-rose-600 font-bold">-₹{slip.lateDeduction?.toLocaleString()}</span>
                              </div>
                            ) : null}
                            {slip.halfDays ? (
                              <div className="flex justify-between max-w-[160px] border-b border-dashed border-slate-100 dark:border-slate-800 pb-0.5">
                                <span>Half-Days ({slip.halfDays}d):</span>
                                <span className="font-mono text-rose-600 font-bold">-₹{slip.halfDayDeduction?.toLocaleString()}</span>
                              </div>
                            ) : null}
                            {slip.leaveDays ? (
                              <div className="flex justify-between max-w-[160px] border-b border-dashed border-slate-100 dark:border-slate-800 pb-0.5">
                                <span>Leaves ({slip.leaveDays}d):</span>
                                <span className="font-mono text-rose-600 font-bold">-₹{slip.leaveDeduction?.toLocaleString()}</span>
                              </div>
                            ) : null}
                            {slip.absentDays ? (
                              <div className="flex justify-between max-w-[160px] border-b border-dashed border-slate-100 dark:border-slate-800 pb-0.5">
                                <span>Absences ({slip.absentDays}d):</span>
                                <span className="font-mono text-rose-600 font-bold">-₹{slip.absentDeduction?.toLocaleString()}</span>
                              </div>
                            ) : null}
                            {!slip.lateDays && !slip.halfDays && !slip.leaveDays && !slip.absentDays ? (
                              <span className="text-emerald-500 font-bold uppercase tracking-wider text-[8px] bg-emerald-50 dark:bg-emerald-950/20 px-1.5 py-0.5 rounded">Perfect Attendance</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="p-4 text-emerald-600 dark:text-emerald-400 font-black text-sm">
                          ₹{slip.netPay.toLocaleString()}
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider ${
                            slip.status === 'Paid'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400'
                              : slip.status === 'Approved'
                              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/20 dark:text-indigo-400'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/20 dark:text-amber-400'
                          }`}>
                            {slip.status}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex gap-1.5 justify-end font-sans font-sans">
                            {slip.status === 'Draft' && (
                              <button
                                onClick={() => handleUpdatePayrollStatus(slip.id, 'Approved')}
                                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-950/25 dark:hover:bg-indigo-950/45 dark:text-indigo-400 text-[10px] font-bold py-1 px-2.5 rounded border border-indigo-200 dark:border-indigo-900/35 cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {slip.status === 'Approved' && (
                              <button
                                onClick={() => handleUpdatePayrollStatus(slip.id, 'Paid')}
                                className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold py-1 px-2.5 rounded cursor-pointer"
                              >
                                Release funds
                              </button>
                            )}
                            <button
                              onClick={() => {
                                // Trigger print view for specific payslip
                                const printContent = `
                                  <html>
                                    <head>
                                      <title>Payslip - ${slip.userName}</title>
                                      <style>
                                        body { font-family: sans-serif; padding: 40px; color: #1e293b; line-height: 1.5; }
                                        .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; }
                                        .title { font-size: 24px; font-weight: bold; letter-spacing: -0.5px; }
                                        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 40px; }
                                        .section-title { font-weight: bold; font-size: 13px; color: #64748b; text-transform: uppercase; margin-bottom: 10px; letter-spacing: 0.5px; }
                                        .table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                                        .table th, .table td { padding: 12px; border-bottom: 1px solid #e2e8f0; text-align: left; }
                                        .table th { background-color: #f8fafc; font-weight: bold; font-size: 11px; text-transform: uppercase; color: #475569; }
                                        .total { font-size: 18px; font-weight: bold; color: #10b981; }
                                        .deduct-row { color: #ef4444; }
                                        .notice-box { background-color: #f8fafc; border-left: 4px solid #6366f1; padding: 15px; margin-top: 40px; font-size: 12px; color: #475569; border-radius: 4px; }
                                      </style>
                                    </head>
                                    <body>
                                      <div class="header">
                                        <div class="title">IT-INFOTECH SYSTEMS</div>
                                        <div>Official Compensation Earnings & Deductions Statement</div>
                                      </div>
                                      <div class="grid">
                                        <div>
                                          <div class="section-title">Employee Details</div>
                                          <div><strong>${slip.userName}</strong></div>
                                          <div>Designation Role: ${slip.role.toUpperCase()}</div>
                                        </div>
                                        <div>
                                          <div class="section-title">Payment cycle</div>
                                          <div>Statement Month: ${slip.month}</div>
                                          <div>Settlement Status: ${slip.status}</div>
                                        </div>
                                      </div>
                                      <table class="table">
                                        <thead>
                                          <tr>
                                            <th>Description / Attendance Infractions</th>
                                            <th>Count / Duration</th>
                                            <th>Deduction Policy / Rate</th>
                                            <th>Amount</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          <tr>
                                            <td>Hourly Work Compensation</td>
                                            <td>${slip.hoursWorked} logged hrs</td>
                                            <td>Hourly Rate Model (₹${slip.hourlyRate}/hr)</td>
                                            <td>₹${slip.grossPay.toLocaleString()}</td>
                                          </tr>
                                          ${slip.lateDays ? `
                                          <tr class="deduct-row">
                                            <td>Late Arrivals Deduction</td>
                                            <td>${slip.lateDays} occurrences</td>
                                            <td>Deduction policy applied</td>
                                            <td>-₹${slip.lateDeduction?.toLocaleString()}</td>
                                          </tr>` : ''}
                                          ${slip.halfDays ? `
                                          <tr class="deduct-row">
                                            <td>Half-Day Absences Deduction</td>
                                            <td>${slip.halfDays} days</td>
                                            <td>Deduction policy applied</td>
                                            <td>-₹${slip.halfDayDeduction?.toLocaleString()}</td>
                                          </tr>` : ''}
                                          ${slip.leaveDays ? `
                                          <tr class="deduct-row">
                                            <td>Unpaid Leaves Deduction</td>
                                            <td>${slip.leaveDays} days</td>
                                            <td>Deduction policy applied</td>
                                            <td>-₹${slip.leaveDeduction?.toLocaleString()}</td>
                                          </tr>` : ''}
                                          ${slip.absentDays ? `
                                          <tr class="deduct-row">
                                            <td>Full-Day Absences Deduction</td>
                                            <td>${slip.absentDays} days</td>
                                            <td>Deduction policy applied</td>
                                            <td>-₹${slip.absentDeduction?.toLocaleString()}</td>
                                          </tr>` : ''}
                                          <tr>
                                            <td colspan="3" style="text-align: right; font-weight: bold;">Gross Earnings:</td>
                                            <td>₹${slip.grossPay.toLocaleString()}</td>
                                          </tr>
                                          <tr>
                                            <td colspan="3" style="text-align: right; font-weight: bold; color: #ef4444;">Total Attendance Deductions:</td>
                                            <td style="color: #ef4444; font-weight: bold;">-₹${slip.deductions.toLocaleString()}</td>
                                          </tr>
                                          <tr>
                                            <td colspan="3" style="text-align: right; font-weight: bold;">Net Compensation:</td>
                                            <td class="total">₹${slip.netPay.toLocaleString()}</td>
                                          </tr>
                                        </tbody>
                                      </table>
                                      <div class="notice-box">
                                        <strong>IT-InfoTech Central Payroll Notice:</strong> This statement is compiled automatically using central geofenced timesheet logs. Standard working days are audited based on the active configured cycle. Unlogged or unverified working days are automatically flagged as absences. If there is a dispute, contact administrative override desks with GPS receipts.
                                      </div>
                                    </body>
                                  </html>
                                `;
                                const printWindow = window.open('', '_blank');
                                if (printWindow) {
                                  printWindow.document.write(printContent);
                                  printWindow.document.close();
                                  printWindow.print();
                                }
                              }}
                              className="text-slate-400 hover:text-indigo-500 border border-slate-200 dark:border-slate-800 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/50 cursor-pointer"
                              title="Print earnings statement as PDF"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ====================================
          SUB-TAB 4: GENERATE WORKSITE QR CODES & COORDINATES
          ==================================== */}
      {activeSubTab === 'qrs' && (
        <div className="space-y-6">
          {/* Header and Add Action */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <QrCode className="h-5 w-5 text-indigo-500" />
                IT-InfoTech Authorized Board QR & Geofence Coordinates
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Configure worksite coordinates, safe-radius geofences, and generate secure QR codes. Students/staff check in by scanning these within range.
              </p>
            </div>
            {!isAddingWorksite && (
              <button
                onClick={() => {
                  setEditingWorksiteId(null);
                  setWsFormName('');
                  setWsFormType('student_class');
                  setWsFormLatitude('37.7749');
                  setWsFormLongitude('-122.4194');
                  setWsFormRadius('150');
                  setWsFormQrPayload(generateRandomPayload('student_class'));
                  setIsAddingWorksite(true);
                }}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs py-2 px-4 rounded-xl cursor-pointer flex items-center justify-center gap-1.5 transition-all self-start md:self-auto shadow-lg shadow-indigo-600/10 active:scale-95"
              >
                <Plus className="h-4 w-4" />
                Add New Worksite
              </button>
            )}
          </div>

          {/* Add / Edit Form */}
          {isAddingWorksite && (
            <div className="bg-slate-50 dark:bg-slate-800/20 border border-indigo-100 dark:border-indigo-950/40 rounded-2xl p-6 shadow-inner animate-fade-in">
              <h4 className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400 tracking-wider mb-4 flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {editingWorksiteId ? 'Edit Worksite Geofence & QR' : 'Register New Worksite Geofence & QR'}
              </h4>
              <form onSubmit={handleSaveWorksite} className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Worksite / Room / Area Name:
                  </label>
                  <input
                    type="text"
                    required
                    value={wsFormName}
                    onChange={(e) => setWsFormName(e.target.value)}
                    placeholder="e.g. Science Laboratory B, Building 4"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-850 dark:text-slate-100 p-3 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Authorized Audience:
                  </label>
                  <select
                    value={wsFormType}
                    onChange={(e) => {
                      const newType = e.target.value as any;
                      setWsFormType(newType);
                      // Auto-update payload prefix if it matches previous random style
                      if (!wsFormQrPayload || wsFormQrPayload.startsWith('IT-INFOTECH-')) {
                        setWsFormQrPayload(generateRandomPayload(newType));
                      }
                    }}
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-850 dark:text-slate-100 p-3 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
                  >
                    <option value="student_class">Classroom (Students Only)</option>
                    <option value="faculty_lounge">Faculty Lounge (Faculty Only)</option>
                    <option value="staff_office">Administrative Hub (Staff Only)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Latitude Coordinate:
                  </label>
                  <input
                    type="text"
                    required
                    value={wsFormLatitude}
                    onChange={(e) => setWsFormLatitude(e.target.value)}
                    placeholder="e.g. 37.7749"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-850 dark:text-slate-100 p-3 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Longitude Coordinate:
                  </label>
                  <input
                    type="text"
                    required
                    value={wsFormLongitude}
                    onChange={(e) => setWsFormLongitude(e.target.value)}
                    placeholder="e.g. -122.4194"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-850 dark:text-slate-100 p-3 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Safe Radius boundary (meters):
                  </label>
                  <input
                    type="number"
                    required
                    min="5"
                    max="1000"
                    value={wsFormRadius}
                    onChange={(e) => setWsFormRadius(e.target.value)}
                    placeholder="e.g. 150"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-850 dark:text-slate-100 p-3 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all font-mono"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    QR Code Payload (Data embedded inside QR):
                  </label>
                  <div className="flex gap-2.5">
                    <input
                      type="text"
                      required
                      value={wsFormQrPayload}
                      onChange={(e) => setWsFormQrPayload(e.target.value)}
                      placeholder="e.g. IT-INFOTECH-STU-QR-123"
                      className="flex-grow text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-850 dark:text-slate-100 p-3 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setWsFormQrPayload(generateRandomPayload(wsFormType))}
                      className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-800 dark:text-slate-200 text-xs px-4 rounded-xl cursor-pointer font-bold border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Regenerate
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1.5">
                    This custom payload will be parsed by student smartphones during scanning. Safe radius will prevent check-ins if coordinates disagree.
                  </p>
                </div>

                <div className="md:col-span-3 flex justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800 pt-4 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingWorksite(false);
                      setEditingWorksiteId(null);
                    }}
                    className="bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-bold py-2.5 px-4 rounded-xl cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold py-2.5 px-5 rounded-xl cursor-pointer transition-colors shadow-lg shadow-indigo-600/10"
                  >
                    {editingWorksiteId ? 'Save Changes' : 'Register Worksite'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Worksites Config Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {worksites.map(ws => {
              let tagColor = 'bg-amber-500/10 text-amber-500 border-amber-500/20';
              let audience = 'Students Only';
              if (ws.type === 'faculty_lounge') {
                tagColor = 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20';
                audience = 'Faculty Only';
              } else if (ws.type === 'staff_office') {
                tagColor = 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
                audience = 'Staff Members Only';
              }

              return (
                <div key={ws.id} className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/60 rounded-2xl p-5 flex flex-col items-center text-center shadow-sm relative group hover:border-indigo-400 dark:hover:border-indigo-500/45 transition-all">
                  
                  {/* Floating edit/delete actions */}
                  <div className="absolute top-4 right-4 flex gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleEditWorksiteClick(ws)}
                      className="p-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950/55 text-slate-500 hover:text-indigo-600 dark:text-slate-400 border border-slate-200 dark:border-slate-750 cursor-pointer transition-colors"
                      title="Edit Geofence & QR"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteWorksite(ws.id)}
                      className="p-1.5 rounded-lg bg-slate-50 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/55 text-slate-500 hover:text-rose-600 dark:text-slate-400 border border-slate-200 dark:border-slate-750 cursor-pointer transition-colors"
                      title="Delete Worksite"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-widest self-start md:self-auto ${tagColor}`}>
                    {audience}
                  </span>
                  
                  <h4 className="font-bold text-slate-800 dark:text-slate-200 mt-3 text-sm min-h-10 leading-tight">
                    {ws.name}
                  </h4>

                  <div className="bg-white p-3 rounded-xl shadow-md border border-slate-200/50 my-4 inline-block">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(ws.qrCodePayload)}`}
                      alt={ws.name}
                      className="w-36 h-36 mx-auto"
                      referrerPolicy="no-referrer"
                    />
                    <div className="text-[10px] text-slate-500 mt-1.5 font-mono font-bold uppercase truncate max-w-[150px]">
                      {ws.qrCodePayload}
                    </div>
                  </div>

                  <div className="w-full border-t border-slate-200 dark:border-slate-800/60 pt-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono text-left space-y-1">
                    <div>Latitude: <span className="text-slate-800 dark:text-slate-300 font-bold">{ws.latitude}</span></div>
                    <div>Longitude: <span className="text-slate-800 dark:text-slate-300 font-bold">{ws.longitude}</span></div>
                    <div>Safe geofence: <span className="text-slate-800 dark:text-slate-300 font-bold">{ws.radius}m radius</span></div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 w-full mt-4">
                    <button
                      onClick={() => handleEditWorksiteClick(ws)}
                      className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 text-[11px] font-bold py-2 rounded-xl cursor-pointer border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center gap-1"
                    >
                      <Edit className="h-3 w-3" />
                      Configure
                    </button>
                    <button
                      onClick={() => {
                        const printContent = `
                          <html>
                            <head>
                              <title>Print QR Board - ${ws.name}</title>
                              <style>
                                body { font-family: sans-serif; text-align: center; padding: 50px; }
                                .title { font-size: 26px; font-weight: bold; margin-bottom: 5px; }
                                .subtitle { font-size: 14px; color: #64748b; margin-bottom: 40px; }
                                .qr-box { border: 4px solid #1e293b; padding: 30px; display: inline-block; border-radius: 20px; background-color: #fff; }
                                .qr-image { width: 350px; height: 350px; }
                                .payload { font-family: monospace; font-size: 18px; margin-top: 15px; font-weight: bold; color: #475569; }
                                .notice { margin-top: 50px; font-size: 12px; color: #94a3b8; max-width: 400px; margin-left: auto; margin-right: auto; line-height: 1.5; }
                              </style>
                            </head>
                            <body>
                              <div class="title">IT-INFOTECH CAMPUS BOARD</div>
                              <div class="subtitle">${ws.name}</div>
                              <div class="qr-box">
                                <img src="https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(ws.qrCodePayload)}" class="qr-image" />
                                <div class="payload">${ws.qrCodePayload}</div>
                              </div>
                              <div class="notice">
                                Mount securely on walls or blackboards. Geolocation tracking checks if users are inside the safe campus geofence coordinates before validating logs.
                              </div>
                            </body>
                          </html>
                        `;
                        const printWindow = window.open('', '_blank');
                        if (printWindow) {
                          printWindow.document.write(printContent);
                          printWindow.document.close();
                          setTimeout(() => {
                            printWindow.print();
                          }, 500);
                        }
                      }}
                      className="bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:hover:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-[11px] font-bold py-2 rounded-xl cursor-pointer border border-indigo-100 dark:border-indigo-950/40 transition-colors flex items-center justify-center gap-1"
                    >
                      <Printer className="h-3 w-3" />
                      Print Board
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeSubTab === 'leaves' && (
        <div className="space-y-6">
          {/* Statistics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold font-mono font-sans">Total Requests</p>
                <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">{leaveRequests.length}</h3>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800 text-slate-500 rounded-xl">
                <FileText className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold font-mono font-sans">Pending Review</p>
                <h3 className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 font-sans">
                  {leaveRequests.filter(r => r.status === 'Pending').length}
                </h3>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 rounded-xl">
                <Clock className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold font-mono font-sans">Approved Leaves</p>
                <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-sans">
                  {leaveRequests.filter(r => r.status === 'Approved').length}
                </h3>
              </div>
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 rounded-xl">
                <CheckCircle className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold font-mono font-sans">Rejected Requests</p>
                <h3 className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 font-sans">
                  {leaveRequests.filter(r => r.status === 'Rejected').length}
                </h3>
              </div>
              <div className="p-3 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 rounded-xl">
                <AlertCircle className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* Controls & Filter Panel */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-md border border-slate-100 dark:border-slate-800/80 p-5 flex flex-wrap justify-between items-center gap-4">
            <div className="relative w-full sm:w-80">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                value={leaveSearch}
                onChange={(e) => setLeaveSearch(e.target.value)}
                placeholder="Search staff or faculty name..."
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 py-2.5 pl-9 pr-4 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-400 uppercase font-mono tracking-wider">Status:</span>
              <div className="flex bg-slate-50 dark:bg-slate-800/60 p-1 rounded-xl border border-slate-200/50 dark:border-slate-800/80 gap-1 text-[11px] font-bold">
                {(['all', 'Pending', 'Approved', 'Rejected'] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => setLeaveStatusFilter(status)}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                      leaveStatusFilter === status
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {status === 'all' ? 'All Requests' : status}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Applications list */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800/80 p-6 space-y-4">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">
              Leave Requests Registry
            </div>

            {leaveRequests
              .filter(req => {
                const matchesSearch = req.userName.toLowerCase().includes(leaveSearch.toLowerCase());
                const matchesStatus = leaveStatusFilter === 'all' || req.status === leaveStatusFilter;
                return matchesSearch && matchesStatus;
              })
              .length === 0 ? (
                <div className="text-center p-12 bg-slate-50 dark:bg-slate-800/20 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-slate-500 text-xs font-mono">
                  No leave requests found matching the current criteria.
                </div>
              ) : (
                leaveRequests
                  .filter(req => {
                    const matchesSearch = req.userName.toLowerCase().includes(leaveSearch.toLowerCase());
                    const matchesStatus = leaveStatusFilter === 'all' || req.status === leaveStatusFilter;
                    return matchesSearch && matchesStatus;
                  })
                  .sort((a, b) => new Date(b.appliedDate).getTime() - new Date(a.appliedDate).getTime())
                  .map((req) => {
                    const start = new Date(req.startDate);
                    const end = new Date(req.endDate);
                    const diffTime = Math.abs(end.getTime() - start.getTime());
                    const durationDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                    let badgeColors = 'text-amber-700 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/20 border-amber-200/50 dark:border-amber-900/30';
                    if (req.status === 'Approved') badgeColors = 'text-emerald-700 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/20 border-emerald-200/50 dark:border-emerald-900/30';
                    if (req.status === 'Rejected') badgeColors = 'text-rose-700 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/20 border-rose-200/50 dark:border-rose-900/30';

                    return (
                      <div key={req.id} className="border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 bg-slate-50/40 dark:bg-slate-900/40 space-y-4 hover:border-slate-200/80 dark:hover:border-slate-700 transition-all text-xs">
                        {/* Application Header */}
                        <div className="flex justify-between items-start gap-3 flex-wrap">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                                {req.userName}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[9px] font-bold uppercase text-slate-500 font-mono">
                                {req.userRole}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              Applied On: {req.appliedDate} • Request Duration: <span className="font-bold text-indigo-500">{durationDays} Day{durationDays > 1 ? 's' : ''}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase tracking-wider ${badgeColors}`}>
                              {req.status}
                            </span>
                          </div>
                        </div>

                        {/* Leave Details */}
                        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/50 text-slate-600 dark:text-slate-300">
                          <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5 font-mono">
                            <Calendar className="h-4 w-4 text-indigo-500" />
                            Requested Period: {req.startDate} {req.startDate !== req.endDate ? `to ${req.endDate}` : ''}
                          </div>
                          <div className="text-[11px] leading-relaxed pl-5 border-l-2 border-indigo-500/20">
                            <p className="font-bold font-mono text-[9px] uppercase text-slate-400 mb-0.5">Reason Statement</p>
                            {req.reason}
                          </div>
                        </div>

                        {/* Action Buttons if Pending */}
                        {req.status === 'Pending' && (
                          <div className="pt-2 border-t border-slate-200/40 dark:border-slate-800/40">
                            {rejectId === req.id ? (
                              <div className="bg-rose-500/5 dark:bg-rose-950/10 border border-rose-500/20 rounded-xl p-4 space-y-3 animate-fadeIn">
                                <label className="block text-[10px] font-bold text-rose-600 uppercase tracking-wider font-mono">
                                  Provide Rejection Reason / Admin Feedback
                                </label>
                                <textarea
                                  required
                                  rows={2}
                                  value={rejectionReason}
                                  onChange={(e) => setRejectionReason(e.target.value)}
                                  placeholder="State why this leave application is rejected or if rescheduling is required..."
                                  className="w-full text-xs rounded-xl border border-rose-200 dark:border-rose-900/30 bg-white dark:bg-slate-900 p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 placeholder:text-slate-400"
                                />
                                <div className="flex justify-end gap-2.5">
                                  <button
                                    onClick={() => {
                                      setRejectId(null);
                                      setRejectionReason('');
                                    }}
                                    className="px-3.5 py-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs font-semibold cursor-pointer transition-all"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={() => handleRejectLeave(req.id)}
                                    className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all shadow"
                                  >
                                    Confirm Reject
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex gap-3">
                                <button
                                  onClick={() => handleApproveLeave(req)}
                                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded-xl text-xs shadow cursor-pointer transition-all flex items-center justify-center gap-1.5"
                                >
                                  <Check className="h-4 w-4" />
                                  Approve Application
                                </button>
                                <button
                                  onClick={() => setRejectId(req.id)}
                                  className="flex-1 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/30 font-bold py-2 rounded-xl text-xs cursor-pointer transition-all flex items-center justify-center gap-1.5"
                                >
                                  <X className="h-4 w-4" />
                                  Reject Application
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Admin Stamp if Approved */}
                        {req.status === 'Approved' && (
                          <div className="bg-emerald-500/5 dark:bg-emerald-950/10 border border-emerald-500/20 rounded-xl p-3.5 text-emerald-700 dark:text-emerald-400 flex items-center gap-2 font-mono text-[10px] font-bold">
                            <CheckCircle className="h-4.5 w-4.5 text-emerald-500" />
                            APPROVED & CONVERTED TO ATTENDANCE RECORD (STATUS: LEAVE)
                          </div>
                        )}

                        {/* Rejection Stamp if Rejected */}
                        {req.status === 'Rejected' && (
                          <div className="bg-rose-500/5 dark:bg-rose-950/10 border border-rose-500/10 rounded-xl p-4 space-y-2">
                            <div className="text-rose-700 dark:text-rose-400 flex items-center gap-2 font-mono text-[10px] font-bold">
                              <AlertCircle className="h-4.5 w-4.5 text-rose-500" />
                              REJECTED BY ADMINISTRATION
                            </div>
                            {req.rejectionReason && (
                              <p className="text-slate-500 dark:text-slate-400 text-xs pl-6 leading-relaxed">
                                <span className="font-bold text-[10px] text-slate-400 block font-mono uppercase">Rejection Reason Note:</span>
                                {req.rejectionReason}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
          </div>
        </div>
      )}
    </div>
  );
}
