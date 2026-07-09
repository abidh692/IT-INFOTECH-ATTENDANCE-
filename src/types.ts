/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Role = 'admin' | 'faculty' | 'staff' | 'student';

export interface User {
  id: string;
  name: string;
  email?: string;
  role: Role;
  loginId: string;
  passwordHash: string; // Plaintext for simplified simulation
  hourlyRate?: number; // For payroll (staff/faculty)
  department?: string; // For faculty/staff
  studentId?: string; // For students
  phone?: string;
  active: boolean;

  // New Student & Employee Fields
  course?: string;
  batchTiming?: string; // Dropout list 7 AM to 10 PM
  mobileNumber?: string;
  parentMobileNumber?: string;
  courseStatus?: 'Active' | 'Completed' | 'On Leave';
  jobTiming?: string;
  salary?: number;
  facultyType?: 'Junior Faculty' | 'Senior Faculty';
  staffType?: 'Counsellor Staff' | 'Marketing Staff';
  profilePicture?: string; // base64 string
  alternateMobileNumber?: string;
}

export interface AttendanceLog {
  id: string;
  userId: string;
  userName: string;
  userRole: Role;
  timestamp: string; // ISO string
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  latitude: number;
  longitude: number;
  status: 'present' | 'late' | 'absent' | 'halfDay' | 'leave';
  verifiedMethod: 'QR' | 'Manual';
  workSiteName: string;
  verifiedGps: boolean;
  device: string;
  isSynced?: boolean; // For offline synchronization tracking
}

export interface Worksite {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters, e.g. 100m
  qrCodePayload: string; // payload for the fixed QR code
  type: 'student_class' | 'faculty_lounge' | 'staff_office';
}

export interface Payroll {
  id: string;
  userId: string;
  userName: string;
  role: 'faculty' | 'staff';
  month: string; // YYYY-MM
  hoursWorked: number;
  hourlyRate: number;
  grossPay: number;
  deductions: number;
  netPay: number;
  status: 'Draft' | 'Approved' | 'Paid';
  generatedDate: string;
  baseSalary?: number;
  lateDays?: number;
  lateDeduction?: number;
  halfDays?: number;
  halfDayDeduction?: number;
  leaveDays?: number;
  leaveDeduction?: number;
  absentDays?: number;
  absentDeduction?: number;
}

export interface LeaveRequest {
  id: string;
  userId: string;
  userName: string;
  userRole: Role;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  appliedDate: string; // YYYY-MM-DD
  approvedBy?: string;
  rejectionReason?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'info' | 'success' | 'warning' | 'error';
}
