/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User, Worksite, AttendanceLog, Payroll } from './types';

export const INITIAL_USERS: User[] = [
  {
    id: 'usr_admin_1',
    name: 'Director Alan Smith',
    email: 'admin@it-infotech.com',
    role: 'admin',
    loginId: 'admin',
    passwordHash: 'admin123',
    hourlyRate: 1000,
    salary: 160000,
    department: 'Directorate',
    active: true
  },
  {
    id: 'usr_fac_1',
    name: 'Prof. Richard Feynman',
    email: 'feynman@it-infotech.com',
    role: 'faculty',
    loginId: 'faculty_richard',
    passwordHash: 'faculty123',
    hourlyRate: 750,
    salary: 120000,
    department: 'Computer Science',
    active: true
  },
  {
    id: 'usr_fac_2',
    name: 'Dr. Ada Lovelace',
    email: 'lovelace@it-infotech.com',
    role: 'faculty',
    loginId: 'faculty_ada',
    passwordHash: 'faculty123',
    hourlyRate: 800,
    salary: 128000,
    department: 'Data Science & AI',
    active: true
  },
  {
    id: 'usr_stf_1',
    name: 'Sarah Connor',
    email: 'sconnor@it-infotech.com',
    role: 'staff',
    loginId: 'staff_sarah',
    passwordHash: 'staff123',
    hourlyRate: 400,
    salary: 64000,
    department: 'Campus Security & Ops',
    active: true
  },
  {
    id: 'usr_stf_2',
    name: 'Alfred Pennyworth',
    email: 'alfred@it-infotech.com',
    role: 'staff',
    loginId: 'staff_alfred',
    passwordHash: 'staff123',
    hourlyRate: 350,
    salary: 56000,
    department: 'Facility Services',
    active: true
  },
  {
    id: 'usr_stu_1',
    name: 'Alex Mercer',
    email: 'alex@student.it-infotech.com',
    role: 'student',
    loginId: 'student_alex',
    passwordHash: 'student123',
    hourlyRate: 0,
    studentId: 'STU-2026-001',
    active: true
  },
  {
    id: 'usr_stu_2',
    name: 'Emily Watson',
    email: 'emily@student.it-infotech.com',
    role: 'student',
    loginId: 'student_emily',
    passwordHash: 'student123',
    hourlyRate: 0,
    studentId: 'STU-2026-002',
    active: true
  },
  {
    id: 'usr_stu_3',
    name: 'Jacob Smith',
    email: 'jacob@student.it-infotech.com',
    role: 'student',
    loginId: 'student_jacob',
    passwordHash: 'student123',
    hourlyRate: 0,
    studentId: 'STU-2026-003',
    active: true
  },
  {
    id: 'usr_stu_4',
    name: 'Sophia Patel',
    email: 'sophia@student.it-infotech.com',
    role: 'student',
    loginId: 'student_sophia',
    passwordHash: 'student123',
    hourlyRate: 0,
    studentId: 'STU-2026-004',
    active: true
  }
];

export const WORKSITES: Worksite[] = [
  {
    id: 'ws_1',
    name: 'IT-InfoTech Main Auditorium (Student Board)',
    latitude: 37.7749, // San Francisco Reference
    longitude: -122.4194,
    radius: 150, // 150 meters
    qrCodePayload: 'IT-INFOTECH-STU-QR-001',
    type: 'student_class'
  },
  {
    id: 'ws_2',
    name: 'Faculty & Executive Board Lounge',
    latitude: 37.7758,
    longitude: -122.4182,
    radius: 100,
    qrCodePayload: 'IT-INFOTECH-FAC-QR-002',
    type: 'faculty_lounge'
  },
  {
    id: 'ws_3',
    name: 'Staff Administrative Hub',
    latitude: 37.7738,
    longitude: -122.4205,
    radius: 120,
    qrCodePayload: 'IT-INFOTECH-STF-QR-003',
    type: 'staff_office'
  }
];

// Helper to generate seed logs over the past 5 days
export function generateSeedLogs(): AttendanceLog[] {
  const logs: AttendanceLog[] = [];
  const roles: ('faculty' | 'staff' | 'student')[] = ['faculty', 'staff', 'student'];
  
  // Last 5 days dates + some historic dates for demonstration
  const dates: string[] = [];
  for (let i = 4; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().split('T')[0]);
  }
  
  // Add dates from exactly 1 year ago and 2 years ago (approx)
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  dates.push(oneYearAgo.toISOString().split('T')[0]);
  
  const twoYearsAgo = new Date();
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
  twoYearsAgo.setDate(twoYearsAgo.getDate() + 5); // Just a slight offset
  dates.push(twoYearsAgo.toISOString().split('T')[0]);

  // Generate logs for Richard Feynman (faculty)
  dates.forEach((date, index) => {
    // richard present at faculty lounge
    logs.push({
      id: `log_fac1_${index}`,
      userId: 'usr_fac_1',
      userName: 'Prof. Richard Feynman',
      userRole: 'faculty',
      timestamp: `${date}T08:45:00.000Z`,
      date,
      time: '08:45:00',
      latitude: 37.7758,
      longitude: -122.4182,
      status: index === 2 ? 'late' : 'present', // one late
      verifiedMethod: 'QR',
      workSiteName: 'Faculty & Executive Board Lounge',
      verifiedGps: true,
      device: 'Apple iPhone 15 Pro'
    });
  });

  // Generate logs for Ada Lovelace (faculty)
  dates.forEach((date, index) => {
    if (index !== 3) { // present 4 out of 5 days
      logs.push({
        id: `log_fac2_${index}`,
        userId: 'usr_fac_2',
        userName: 'Dr. Ada Lovelace',
        userRole: 'faculty',
        timestamp: `${date}T08:30:00.000Z`,
        date,
        time: '08:30:00',
        latitude: 37.7758,
        longitude: -122.4182,
        status: 'present',
        verifiedMethod: 'QR',
        workSiteName: 'Faculty & Executive Board Lounge',
        verifiedGps: true,
        device: 'Google Pixel 8 Pro'
      });
    }
  });

  // Generate logs for Sarah Connor (staff)
  dates.forEach((date, index) => {
    logs.push({
      id: `log_stf1_${index}`,
      userId: 'usr_stf_1',
      userName: 'Sarah Connor',
      userRole: 'staff',
      timestamp: `${date}T07:55:00.000Z`,
      date,
      time: '07:55:00',
      latitude: 37.7738,
      longitude: -122.4205,
      status: 'present',
      verifiedMethod: 'QR',
      workSiteName: 'Staff Administrative Hub',
      verifiedGps: true,
      device: 'Samsung Galaxy S24'
    });
  });

  // Generate logs for Alfred Pennyworth (staff)
  dates.forEach((date, index) => {
    logs.push({
      id: `log_stf2_${index}`,
      userId: 'usr_stf_2',
      userName: 'Alfred Pennyworth',
      userRole: 'staff',
      timestamp: `${date}T07:48:00.000Z`,
      date,
      time: '07:48:00',
      latitude: 37.7738,
      longitude: -122.4205,
      status: 'present',
      verifiedMethod: 'QR',
      workSiteName: 'Staff Administrative Hub',
      verifiedGps: true,
      device: 'Motorola Moto Edge'
    });
  });

  // Generate logs for Students
  const students = [
    { id: 'usr_stu_1', name: 'Alex Mercer' },
    { id: 'usr_stu_2', name: 'Emily Watson' },
    { id: 'usr_stu_3', name: 'Jacob Smith' },
    { id: 'usr_stu_4', name: 'Sophia Patel' }
  ];

  dates.forEach((date) => {
    students.forEach((stu, sIndex) => {
      // Simulate random absences or lates
      const rand = (sIndex + parseInt(date.substring(9, 10))) % 10;
      let status: 'present' | 'late' | 'absent' = 'present';
      if (rand === 3) status = 'late';
      else if (rand === 7) status = 'absent';

      if (status !== 'absent') {
        logs.push({
          id: `log_stu_${stu.id}_${date}`,
          userId: stu.id,
          userName: stu.name,
          userRole: 'student',
          timestamp: `${date}T09:${status === 'late' ? '25' : '05'}:00.000Z`,
          date,
          time: status === 'late' ? '09:25:00' : '09:05:00',
          latitude: 37.7749,
          longitude: -122.4194,
          status,
          verifiedMethod: 'QR',
          workSiteName: 'IT-InfoTech Main Auditorium (Student Board)',
          verifiedGps: true,
          device: sIndex % 2 === 0 ? 'iPhone 14' : 'OnePlus 11'
        });
      } else {
        // Log an absent record manually marked by Faculty or Staff
        logs.push({
          id: `log_stu_${stu.id}_${date}_abs`,
          userId: stu.id,
          userName: stu.name,
          userRole: 'student',
          timestamp: `${date}T10:00:00.000Z`,
          date,
          time: '10:00:00',
          latitude: 37.7749,
          longitude: -122.4194,
          status: 'absent',
          verifiedMethod: 'Manual',
          workSiteName: 'IT-InfoTech Main Auditorium (Student Board)',
          verifiedGps: false,
          device: 'Faculty Panel'
        });
      }
    });
  });

  return logs;
}

// Generate base payroll list for staff and faculty
export function generateSeedPayroll(): Payroll[] {
  const payrolls: Payroll[] = [];
  const month = new Date().toISOString().substring(0, 7); // current month e.g., '2026-07'

  // richard feynman: 5 days * 8 hours = 40 hours
  payrolls.push({
    id: 'pay_1',
    userId: 'usr_fac_1',
    userName: 'Prof. Richard Feynman',
    role: 'faculty',
    month,
    hoursWorked: 40,
    hourlyRate: 750,
    grossPay: 40 * 750,
    deductions: 3000,
    netPay: (40 * 750) - 3000,
    status: 'Draft',
    generatedDate: new Date().toISOString().split('T')[0]
  });

  // ada lovelace: 4 days * 8 hours = 32 hours
  payrolls.push({
    id: 'pay_2',
    userId: 'usr_fac_2',
    userName: 'Dr. Ada Lovelace',
    role: 'faculty',
    month,
    hoursWorked: 32,
    hourlyRate: 800,
    grossPay: 32 * 800,
    deductions: 2500,
    netPay: (32 * 800) - 2500,
    status: 'Approved',
    generatedDate: new Date().toISOString().split('T')[0]
  });

  // sarah connor: 5 days * 8 hours = 40 hours
  payrolls.push({
    id: 'pay_3',
    userId: 'usr_stf_1',
    userName: 'Sarah Connor',
    role: 'staff',
    month,
    hoursWorked: 40,
    hourlyRate: 400,
    grossPay: 40 * 400,
    deductions: 1600,
    netPay: (40 * 400) - 1600,
    status: 'Paid',
    generatedDate: new Date().toISOString().split('T')[0]
  });

  return payrolls;
}

// Haversine distance formula in meters to verify GPS location
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // metres
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const d = R * c; // in metres
  return d;
}
