/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { User, AttendanceLog, LeaveRequest } from '../types';
import { MapPin, UserCheck, Calendar, Download, ShieldCheck, Mail, Phone, Tag, Camera, Video, VideoOff, X, RotateCcw, Check, AlertCircle, FileText, Send, Clock, Plus } from 'lucide-react';

interface ProfileViewProps {
  currentUser: User;
  attendanceLogs: AttendanceLog[];
  leaveRequests: LeaveRequest[];
  setLeaveRequests: React.Dispatch<React.SetStateAction<LeaveRequest[]>>;
  addNotification: (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
  onUpdateProfilePicture: (userId: string, base64Image: string) => void;
  triggerConfirmation: (title: string, message: string, nextStepLabel: string, redirectTab?: string, subTab?: 'monitor' | 'users' | 'payroll' | 'qrs' | 'leaves', onRedirect?: () => void) => void;
}

export default function ProfileView({
  currentUser,
  attendanceLogs,
  leaveRequests,
  setLeaveRequests,
  addNotification,
  onUpdateProfilePicture,
  triggerConfirmation
}: ProfileViewProps) {
  // Camera capture states
  const [isCapturing, setIsCapturing] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Tab switching state
  const [activeTab, setActiveTab] = useState<'history' | 'leaves'>('history');

  // Leave Form states
  const [showForm, setShowForm] = useState(false);
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  // Auto start camera when modal opens
  useEffect(() => {
    let activeStream: MediaStream | null = null;
    if (isCapturing && !capturedImage) {
      const initCamera = async () => {
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setCameraError('Camera API is not supported in this browser context (requires a secure HTTPS connection). Please upload a profile picture from your files instead.');
            return;
          }
          
          let s: MediaStream;
          try {
            // Try with preferred facingMode constraints
            s = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
              audio: false
            });
          } catch (firstErr) {
            console.warn('Preferred camera constraints failed, attempting absolute fallback:', firstErr);
            // Fallback to basic video stream constraints
            s = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false
            });
          }

          activeStream = s;
          setStream(s);
          setCameraError(null); // Clear any previous error on successful start
          if (videoRef.current) {
            videoRef.current.srcObject = s;
          }
        } catch (err: any) {
          console.warn('Camera access warning:', err);
          const errMsg = err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError' || err?.message?.includes('device not found')
            ? 'No camera hardware device was detected on your system. Please upload an image file instead.'
            : 'Unable to access camera. Please check your system/browser camera permissions or upload an image file instead.';
          setCameraError(errMsg);
        }
      };
      const t = setTimeout(initCamera, 100);
      return () => {
        clearTimeout(t);
        if (activeStream) {
          activeStream.getTracks().forEach(track => track.stop());
        }
      };
    }
  }, [isCapturing, capturedImage]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        addNotification('Invalid File Type', 'Please choose a valid image file.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setCapturedImage(base64);
        setCameraError(null); // Clear error if they selected a valid photo
        addNotification('Photo Selected', 'Verify and click "Save Photo" to apply changes.', 'info');
      };
      reader.onerror = () => {
        addNotification('Upload Failed', 'Could not read file data. Please try another image.', 'error');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCapture = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      const size = Math.min(video.videoWidth, video.videoHeight) || 480;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Mirror the picture so it looks like what user sees in webcam
        ctx.translate(size, 0);
        ctx.scale(-1, 1);
        
        const sx = (video.videoWidth - size) / 2;
        const sy = (video.videoHeight - size) / 2;
        ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCapturedImage(dataUrl);

        // Stop current tracks
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
          setStream(null);
        }
      }
    }
  };

  const handleSave = () => {
    if (capturedImage) {
      onUpdateProfilePicture(currentUser.id, capturedImage);
      addNotification('Profile Photo Saved', 'Your digital ID badge has been updated with the captured snapshot.', 'success');
      setIsCapturing(false);
      setCapturedImage(null);

      triggerConfirmation(
        'Profile Security Credentials Updated',
        'Success! Your newly captured facial verification photo has been successfully compiled into your digital ID badge record.',
        'Return to main portal interface',
        'profile'
      );
    }
  };

  const handleCancel = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCapturing(false);
    setCapturedImage(null);
  };

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveStart || !leaveEnd || !leaveReason.trim()) {
      addNotification('Validation Error', 'Please complete all required leave application fields.', 'warning');
      return;
    }

    if (new Date(leaveStart) > new Date(leaveEnd)) {
      addNotification('Validation Error', 'Start date cannot be after end date.', 'warning');
      return;
    }

    const newRequest: LeaveRequest = {
      id: `leave_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role,
      startDate: leaveStart,
      endDate: leaveEnd,
      reason: leaveReason.trim(),
      status: 'Pending',
      appliedDate: new Date().toISOString().split('T')[0]
    };

    setLeaveRequests(prev => [newRequest, ...prev]);
    addNotification('Application Submitted', 'Your leave request has been filed and sent to administration for review.', 'success');
    
    // Clear form states
    setLeaveStart('');
    setLeaveEnd('');
    setLeaveReason('');
    setShowForm(false);
  };

  // Filter user's specific logs, sorted newest first
  const personalLogs = attendanceLogs
    .filter(log => log.userId === currentUser.id)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // Check today's check-in status
  const todayDateStr = new Date().toISOString().split('T')[0];
  const todayLog = personalLogs.find(log => log.date === todayDateStr);

  // Generate CSV data for personal attendance records
  const handleExportCSV = () => {
    if (personalLogs.length === 0) {
      addNotification('Export Failed', 'No attendance records available to export.', 'warning');
      return;
    }

    const headers = ['Record ID', 'Date', 'Time', 'Worksite', 'Status', 'Verification Method', 'GPS Verified', 'Device Verified'];
    const rows = personalLogs.map(log => [
      log.id,
      log.date,
      log.time,
      `"${log.workSiteName.replace(/"/g, '""')}"`,
      log.status.toUpperCase(),
      log.verifiedMethod,
      log.verifiedGps ? 'TRUE' : 'FALSE',
      `"${log.device.replace(/"/g, '""')}"`
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(e => e.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${currentUser.name.replace(/\s+/g, '_')}_attendance_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addNotification('CSV Export Complete', 'Your personal attendance log has been downloaded.', 'success');
  };

  // Role Badge Color
  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
      case 'faculty': return 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20';
      case 'staff': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      default: return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
    }
  };

  return (
    <div id="profile-container" className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
      {/* Left Column: Digital ID Badge */}
      <div className="md:col-span-1 space-y-6">
        <div id="profile-digital-badge" className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl shadow-xl border border-slate-700 p-6 relative overflow-hidden flex flex-col items-center text-center">
          {/* Subtle design circles */}
          <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-indigo-500/10 blur-xl"></div>
          <div className="absolute -left-10 -bottom-10 w-40 h-40 rounded-full bg-emerald-500/5 blur-xl"></div>

          {/* IT-InfoTech Watermark Logo */}
          <div className="w-full flex justify-between items-center mb-6 z-10">
            <span className="text-[11px] font-mono tracking-widest text-slate-400 uppercase font-bold">
              IT-InfoTech Systems
            </span>
            <span className="bg-emerald-500/20 text-emerald-400 text-[9px] font-bold px-2 py-0.5 rounded border border-emerald-500/30 font-mono">
              SECURE CHIP
            </span>
          </div>

          {/* Profile Photo Placeholder */}
          <div className="relative mb-2 z-10 group">
            <div className="h-24 w-24 rounded-2xl bg-slate-800 border-2 border-indigo-500/50 flex items-center justify-center text-3xl font-extrabold text-indigo-400 shadow-lg overflow-hidden relative">
              {currentUser.profilePicture ? (
                <img src={currentUser.profilePicture} alt="Profile" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                currentUser.name.split(' ').map(n => n[0]).join('')
              )}
              {/* Camera Hover overlay */}
              <button
                onClick={() => setIsCapturing(true)}
                className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-[10px] text-white font-bold cursor-pointer"
              >
                <Camera className="h-5 w-5 text-indigo-400" />
                Change
              </button>
            </div>
            <div className="absolute -bottom-1.5 -right-1.5 bg-emerald-500 text-white p-1 rounded-full border border-slate-900 shadow" title="Active Account">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>

          {/* Trigger button */}
          <button
            onClick={() => setIsCapturing(true)}
            className="mb-4 bg-indigo-600/10 hover:bg-indigo-600/20 border border-indigo-500/30 hover:border-indigo-500/50 text-indigo-400 hover:text-indigo-300 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 z-10 font-mono uppercase"
          >
            <Camera className="h-3.5 w-3.5" />
            {currentUser.profilePicture ? 'Update Photo' : 'Capture Photo'}
          </button>

          <div className="z-10">
            <h3 className="text-lg font-bold tracking-tight text-white">{currentUser.name}</h3>
            <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase mt-2 ${getRoleColor(currentUser.role)}`}>
              {currentUser.role}
            </span>
          </div>

          {/* Metadata details */}
          <div className="w-full border-t border-slate-700/60 pt-4 mt-5 space-y-2 text-left text-xs text-slate-300 z-10 font-mono">
            <div className="flex justify-between">
              <span className="text-slate-400">LOGIN ID:</span>
              <span className="text-slate-100 font-semibold">{currentUser.loginId}</span>
            </div>
            {currentUser.studentId && (
              <div className="flex justify-between">
                <span className="text-slate-400">STUDENT ID:</span>
                <span className="text-slate-100 font-semibold">{currentUser.studentId}</span>
              </div>
            )}
            {currentUser.department && (
              <div className="flex justify-between">
                <span className="text-slate-400">DEPARTMENT:</span>
                <span className="text-slate-100 font-semibold truncate">{currentUser.department}</span>
              </div>
            )}
            {currentUser.hourlyRate > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-400">RATE STATUS:</span>
                <span className="text-emerald-400 font-semibold">₹{currentUser.hourlyRate}/hr</span>
              </div>
            )}
          </div>

          {/* Unique QR code dynamically drawn for identification */}
          <div className="mt-6 p-2 bg-white rounded-lg inline-block shadow-inner z-10">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=IT-INFOTECH-UID-${currentUser.id}-${currentUser.role}`}
              alt="Personal Digital ID Code"
              className="w-24 h-24"
              referrerPolicy="no-referrer"
            />
            <div className="text-[9px] text-slate-500 mt-1 font-mono font-bold uppercase">
              SCAN ID CARD
            </div>
          </div>
        </div>

        {/* Quick Shift Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-100 dark:border-slate-800/80 shadow">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 font-mono">
            Today's Check-in Receipt
          </h4>
          {todayLog ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 bg-emerald-500/5 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 p-3 rounded-xl border border-emerald-500/20">
                <UserCheck className="h-5 w-5 shrink-0" />
                <div className="text-xs">
                  <p className="font-bold">Verified Present</p>
                  <p className="text-[10px] opacity-80">{todayLog.time} ({todayLog.verifiedMethod})</p>
                </div>
              </div>
              <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-400 font-mono">
                <p className="truncate">📍 {todayLog.workSiteName}</p>
                <p>🛰️ GPS Distance: <span className="text-emerald-500">Verified Onsite</span></p>
                <p className="truncate">📱 {todayLog.device}</p>
              </div>
            </div>
          ) : (
            <div className="text-center p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
              <MapPin className="h-6 w-6 mx-auto text-amber-500 mb-1.5 animate-bounce" />
              <p className="font-bold">Check-in Outstanding</p>
              <p className="text-[10px] mt-0.5">Please scan board QR code to log attendance.</p>
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Attendance Records & Leave Center */}
      <div className="md:col-span-2 space-y-6">
        {/* Sub-navigation Switcher */}
        <div id="profile-subtab-navigation" className="flex border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl p-1.5 shadow gap-1">
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === 'history'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/15'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <Calendar className="h-4 w-4" />
            Attendance History
          </button>
          <button
            onClick={() => setActiveTab('leaves')}
            className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === 'leaves'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/15'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <FileText className="h-4 w-4" />
            Leave Applications
          </button>
        </div>

        {activeTab === 'history' ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800/80 p-6">
            <div className="flex justify-between items-center mb-5 flex-wrap gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <Calendar className="h-4.5 w-4.5 text-indigo-500" />
                  Your Attendance Logs
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Historical record of your verified location coordinates.
                </p>
              </div>

              <button
                id="btn-export-personal-csv"
                onClick={handleExportCSV}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold py-1.5 px-3.5 rounded-lg flex items-center gap-1.5 cursor-pointer shadow transition-all active:scale-95"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>

            <div className="relative border-l-2 border-slate-150 dark:border-slate-800 pl-4 space-y-5">
              {personalLogs.length === 0 ? (
                <div className="p-8 text-center text-slate-400 dark:text-slate-500 font-mono text-xs">
                  No logs recorded yet. Scan a QR code or request manual log.
                </div>
              ) : (
                personalLogs.map(log => {
                  const statusColors =
                    log.status === 'present'
                      ? 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/30'
                      : log.status === 'late'
                      ? 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/30'
                      : log.status === 'leave'
                      ? 'text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900/30 font-bold'
                      : 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/30';

                  return (
                    <div key={log.id} className="relative group text-xs">
                      {/* Circle timeline bullet */}
                      <div className="absolute -left-[23px] top-1 bg-white dark:bg-slate-900 h-3 w-3 rounded-full border-2 border-indigo-500 group-hover:bg-indigo-500 transition-colors"></div>

                      <div className="bg-slate-50 dark:bg-slate-800/40 hover:bg-slate-100/50 dark:hover:bg-slate-800/70 border border-slate-100 dark:border-slate-800/80 rounded-xl p-4 transition-all">
                        <div className="flex justify-between items-start gap-4 flex-wrap">
                          <div>
                            <p className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                              {log.date} @ {log.time}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                              🏢 {log.workSiteName}
                            </p>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${statusColors}`}>
                            {log.status}
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-3 pt-3 border-t border-slate-200/40 dark:border-slate-800/60 text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                          <div>
                            GPS: <span className="text-slate-600 dark:text-slate-300">
                              {log.latitude ? `${log.latitude.toFixed(4)}, ${log.longitude.toFixed(4)}` : 'Onsite'}
                            </span>
                          </div>
                          <div>
                            Verification: <span className="text-indigo-500 dark:text-indigo-400 font-bold">
                              {log.verifiedMethod} ({log.verifiedGps ? 'Onsite Verified' : 'Remote Override'})
                            </span>
                          </div>
                          {log.isSynced === false && (
                            <div className="col-span-2 text-amber-500 font-bold">
                              ⚠️ Cached Locally (Pending Online Sync)
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          /* Sub-tab 2: Leave Application Dashboard */
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800/80 p-6 space-y-6">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <FileText className="h-4.5 w-4.5 text-indigo-500" />
                  Leave Request Center
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  File leave applications for admin clearance and check approval outcomes.
                </p>
              </div>

              <button
                id="btn-trigger-leave-form"
                onClick={() => setShowForm(!showForm)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold py-1.5 px-3.5 rounded-lg flex items-center gap-1.5 cursor-pointer shadow transition-all active:scale-95"
              >
                {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {showForm ? 'Cancel Application' : 'Apply for Leave'}
              </button>
            </div>

            {/* Leave Application Form */}
            {showForm && (
              <form onSubmit={handleSubmitLeave} className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 space-y-4 animate-fadeIn">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 font-mono uppercase border-b border-slate-200/60 dark:border-slate-700/60 pb-2 mb-3">
                  New Leave Application Form
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                      Start Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={leaveStart}
                      onChange={(e) => setLeaveStart(e.target.value)}
                      className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                      End Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={leaveEnd}
                      onChange={(e) => setLeaveEnd(e.target.value)}
                      className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                    Detailed Reason for Leave Request *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="Provide a valid, professional explanation for the leave request..."
                    className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder:text-slate-400"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="px-4 py-2 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow active:scale-95"
                  >
                    <Send className="h-3.5 w-3.5" /> Submit Application
                  </button>
                </div>
              </form>
            )}

            {/* Leave Requests History List */}
            <div className="space-y-4">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">
                Your Filed Applications
              </div>

              {leaveRequests.filter(req => req.userId === currentUser.id).length === 0 ? (
                <div className="text-center p-8 bg-slate-50 dark:bg-slate-800/20 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-slate-500 text-xs font-mono">
                  No filed leave requests found. Click "Apply for Leave" above to submit one.
                </div>
              ) : (
                leaveRequests
                  .filter(req => req.userId === currentUser.id)
                  .sort((a, b) => new Date(b.appliedDate).getTime() - new Date(a.appliedDate).getTime())
                  .map((req) => {
                    const start = new Date(req.startDate);
                    const end = new Date(req.endDate);
                    const diffTime = Math.abs(end.getTime() - start.getTime());
                    const durationDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                    let statusColors = 'text-amber-700 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/20 border-amber-200/50 dark:border-amber-900/30';
                    if (req.status === 'Approved') statusColors = 'text-emerald-700 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/20 border-emerald-200/50 dark:border-emerald-900/30';
                    if (req.status === 'Rejected') statusColors = 'text-rose-700 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/20 border-rose-200/50 dark:border-rose-900/30';

                    return (
                      <div key={req.id} className="border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 space-y-3 bg-slate-50/50 dark:bg-slate-900/40 text-xs">
                        <div className="flex justify-between items-start gap-3 flex-wrap">
                          <div className="space-y-1">
                            <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 font-mono">
                              <Clock className="h-3.5 w-3.5 text-indigo-500" />
                              {req.startDate} {req.startDate !== req.endDate ? `to ${req.endDate}` : ''}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              Filed On: {req.appliedDate} • Total Duration: <span className="font-bold text-indigo-500">{durationDays} Day{durationDays > 1 ? 's' : ''}</span>
                            </div>
                          </div>

                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase tracking-wider ${statusColors}`}>
                            {req.status}
                          </span>
                        </div>

                        <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-100 dark:border-slate-800/60 leading-relaxed text-slate-600 dark:text-slate-300">
                          <p className="font-medium text-[10px] uppercase text-slate-400 mb-1 font-mono tracking-wider">Reason Statement</p>
                          {req.reason}
                        </div>

                        {req.status === 'Rejected' && req.rejectionReason && (
                          <div className="bg-rose-500/5 dark:bg-rose-950/10 text-rose-700 dark:text-rose-400 p-3 rounded-xl border border-rose-500/20 flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
                            <div>
                              <p className="font-bold font-mono text-[10px] uppercase">Administration Feedback</p>
                              <p className="mt-0.5">{req.rejectionReason}</p>
                            </div>
                          </div>
                        )}

                        {req.status === 'Approved' && (
                          <div className="bg-emerald-500/5 dark:bg-emerald-950/10 text-emerald-700 dark:text-emerald-400 p-2.5 rounded-xl border border-emerald-500/10 flex items-center gap-1.5 font-mono text-[10px] font-bold">
                            <Check className="h-4.5 w-4.5 text-emerald-500" />
                            APPROVED BY IT-INFOTECH SYSTEMS ADMINISTRATION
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

      {/* Sleek Camera Capture Modal */}
      {isCapturing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl relative">
            {/* Modal Header */}
            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Camera className="h-5 w-5 text-indigo-400" />
                <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-mono">
                  {capturedImage ? 'Confirm Photo Capture' : 'Live Camera ID Capture'}
                </h3>
              </div>
              <button
                onClick={handleCancel}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body: Camera Video Stream / Captured Image */}
            <div className="p-6 flex flex-col items-center">
              <div className="relative w-full aspect-square max-w-[280px] bg-slate-950 rounded-2xl border-2 border-indigo-500/30 overflow-hidden shadow-inner flex items-center justify-center">
                {capturedImage ? (
                  // Captured Picture Preview
                  <img
                    src={capturedImage}
                    alt="Captured Profile"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : cameraError ? (
                  // Error Screen with beautiful file upload fallback
                  <div className="p-5 text-center text-rose-400 space-y-3 flex flex-col items-center justify-center">
                    <AlertCircle className="h-8 w-8 text-rose-500" />
                    <p className="text-xs font-bold font-mono leading-relaxed">{cameraError}</p>
                    <p className="text-[10px] text-slate-500">
                      You can bypass the webcam and upload any digital profile photo directly.
                    </p>
                    <label 
                      htmlFor="profile-fallback-upload" 
                      className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-lg shadow-indigo-600/20 font-mono uppercase"
                    >
                      <Download className="h-3.5 w-3.5 rotate-180" />
                      Upload Photo File
                    </label>
                    <input
                      type="file"
                      id="profile-fallback-upload"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                  </div>
                ) : (
                  // Live Camera Stream Preview
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                      style={{ transform: 'scaleX(-1)' }}
                    />
                    <div className="absolute top-2 left-2 bg-emerald-500 text-[8px] font-bold text-white px-1.5 py-0.5 rounded uppercase tracking-wider font-mono flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                      Live Feed
                    </div>
                  </>
                )}
              </div>

              {/* Status & Prompts */}
              <div className="mt-4 text-center max-w-xs">
                <p className="text-[11px] text-slate-400 font-sans">
                  {capturedImage
                    ? 'Excellent snapshot! Click "Save Photo" to write this image as your digital ID reference, or "Retake" to try again.'
                    : 'Position your face clearly in the camera grid frame. The picture will be automatically optimized.'}
                </p>
                {!capturedImage && !cameraError && (
                  <div className="mt-3">
                    <label 
                      htmlFor="profile-modal-upload" 
                      className="inline-flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 text-[10px] font-bold cursor-pointer underline hover:no-underline font-mono uppercase tracking-wider"
                    >
                      Or upload photo file
                    </label>
                    <input
                      type="file"
                      id="profile-modal-upload"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer / Control Buttons */}
            <div className="px-6 py-4 bg-slate-950/50 border-t border-slate-800 flex items-center justify-end gap-3">
              <button
                onClick={handleCancel}
                className="px-4 py-2 hover:bg-slate-850 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition-all border border-slate-800 cursor-pointer"
              >
                Cancel
              </button>

              {capturedImage ? (
                <>
                  <button
                    onClick={() => setCapturedImage(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Retake
                  </button>
                  <button
                    onClick={handleSave}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-600/20"
                  >
                    <Check className="h-3.5 w-3.5" /> Save Photo
                  </button>
                </>
              ) : (
                <button
                  onClick={handleCapture}
                  disabled={!!cameraError}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-lg ${
                    cameraError
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20 active:scale-95'
                  }`}
                >
                  <Camera className="h-4 w-4" /> Capture Snapshot
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
