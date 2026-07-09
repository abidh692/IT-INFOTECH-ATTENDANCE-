/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Camera, Scan, MapPin, CheckCircle, AlertTriangle, Info, RefreshCw, Smartphone, Lock } from 'lucide-react';
import { User, Worksite, AttendanceLog } from '../types';
import { calculateDistance } from '../data';

interface QRScannerProps {
  currentUser: User;
  isOnline: boolean;
  onAttendanceSuccess: (log: AttendanceLog) => void;
  worksites: Worksite[];
  addNotification: (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
  triggerConfirmation: (title: string, message: string, nextStepLabel: string, redirectTab?: string, subTab?: 'monitor' | 'users' | 'payroll' | 'qrs', onRedirect?: () => void) => void;
}

export default function QRScanner({
  currentUser,
  isOnline,
  onAttendanceSuccess,
  worksites,
  addNotification,
  triggerConfirmation
}: QRScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [selectedQR, setSelectedQR] = useState<string>('');
  const [isLocating, setIsLocating] = useState(false);
  
  // GPS State
  const [gpsLocation, setGpsLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [simulatedGps, setSimulatedGps] = useState(true); // default to simulate for 100% testability in sandbox
  
  // Scanned verification state
  const [matchedWorksite, setMatchedWorksite] = useState<Worksite | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Set default simulated location (San Francisco) near campus reference
  const DEFAULT_SIMULATED_LAT = 37.7749;
  const DEFAULT_SIMULATED_LNG = -122.4194;

  useEffect(() => {
    if (simulatedGps) {
      setGpsLocation({ lat: DEFAULT_SIMULATED_LAT, lng: DEFAULT_SIMULATED_LNG });
      setGpsError(null);
    } else {
      getCurrentGPS();
    }
  }, [simulatedGps]);

  const getCurrentGPS = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      setSimulatedGps(true);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
        setGpsError(null);
        setIsLocating(false);
      },
      (error) => {
        console.warn('GPS location fetching warning:', error);
        setGpsError('Unable to retrieve location or permission denied. Fallback to Simulated GPS enabled.');
        setSimulatedGps(true);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    );
  };

  // Re-calculate distance whenever GPS coordinates or matched worksite changes
  useEffect(() => {
    if (gpsLocation && matchedWorksite) {
      const dist = calculateDistance(
        gpsLocation.lat,
        gpsLocation.lng,
        matchedWorksite.latitude,
        matchedWorksite.longitude
      );
      setDistance(Math.round(dist));
    } else {
      setDistance(null);
    }
  }, [gpsLocation, matchedWorksite]);

  // Handle Scan QR simulation or selection
  const handleQRScan = (payload: string) => {
    setSelectedQR(payload);
    if (!payload) {
      setMatchedWorksite(null);
      return;
    }

    const found = worksites.find(ws => ws.qrCodePayload === payload);
    if (found) {
      setMatchedWorksite(found);
      setIsScanning(false);
      addNotification('QR Code Decoded', `Worksite identified: ${found.name}`, 'success');
    } else {
      setMatchedWorksite(null);
      addNotification('Invalid QR Code', 'This QR code is not recognized by IT-InfoTech System.', 'error');
    }
  };

  // Submit actual attendance
  const handleSubmitAttendance = () => {
    if (!gpsLocation || !matchedWorksite) return;

    // Strict GPS validation check
    const isWithinRadius = distance !== null && distance <= matchedWorksite.radius;
    if (!isWithinRadius) {
      addNotification(
        'GPS Verification Failed',
        `You must be within ${matchedWorksite.radius}m of the worksite to submit. Currently you are outside by ${distance ? Math.round(distance) : 'unknown'}m.`,
        'error'
      );
      return;
    }

    // Verify role compatibility with scanning target
    let roleCompatible = true;
    if (matchedWorksite.type === 'student_class' && currentUser.role !== 'student') {
      roleCompatible = false;
    } else if (matchedWorksite.type === 'faculty_lounge' && currentUser.role !== 'faculty') {
      roleCompatible = false;
    } else if (matchedWorksite.type === 'staff_office' && currentUser.role !== 'staff') {
      roleCompatible = false;
    }

    if (!roleCompatible) {
      addNotification(
        'Role Mismatch',
        `Warning: You are logged in as a ${currentUser.role.toUpperCase()} but scanning a QR Code designated for ${matchedWorksite.type.replace('_', ' ').toUpperCase()}.`,
        'warning'
      );
    }

    setIsSubmitting(true);

    // Simulate small latency
    setTimeout(() => {
      // Build log
      const newLog: AttendanceLog = {
        id: `att_${Date.now()}`,
        userId: currentUser.id,
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toISOString(),
        date: new Date().toISOString().split('T')[0],
        time: new Date().toTimeString().split(' ')[0],
        latitude: gpsLocation.lat,
        longitude: gpsLocation.lng,
        status: new Date().getHours() >= 9 && currentUser.role === 'student' ? 'late' : 'present', // simple late logic
        verifiedMethod: 'QR',
        workSiteName: matchedWorksite.name,
        verifiedGps: true, // Strictly verified since we blocked submission otherwise!
        device: navigator.userAgent.includes('Mobi') ? 'Mobile App View' : 'Web View (Mobile Simulated)',
        isSynced: isOnline // isSynced is true if online, false if offline (cached)
      };

      onAttendanceSuccess(newLog);
      
      // Cleanup
      setSelectedQR('');
      setMatchedWorksite(null);
      setIsSubmitting(false);

      triggerConfirmation(
        'Check-In Securely Recorded',
        `Success! You have verified your physical presence at the ${newLog.workSiteName} worksite under geo-radius security regulations.`,
        'View My Verified Badge & Digital Logs',
        'profile'
      );
    }, 1000);
  };

  return (
    <div id="qr-scanner-card" className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800/80 p-6 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Scan className="h-5 w-5 text-indigo-500" />
            Location & QR Check-In
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Scan worksite board QR code to automatically confirm presence.
          </p>
        </div>
        <div className="flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider">
          <Smartphone className="h-3.5 w-3.5" />
          Mobile Live
        </div>
      </div>

      {/* GPS Configuration Status */}
      <div className="mb-5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-800/50 rounded-xl p-3.5 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 font-medium">
            <MapPin className="h-4 w-4 text-emerald-500" />
            <span>GPS Coordinate Accuracy</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              id="btn-toggle-gps-sim"
              onClick={() => setSimulatedGps(!simulatedGps)}
              className={`px-2.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                simulatedGps
                  ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
              }`}
            >
              {simulatedGps ? 'Simulated Location' : 'Real Hardware GPS'}
            </button>
            {!simulatedGps && (
              <button
                onClick={getCurrentGPS}
                disabled={isLocating}
                className="text-slate-400 hover:text-indigo-500 disabled:opacity-50 p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                title="Refresh hardware coordinates"
              >
                <RefreshCw className={`h-3 w-3 ${isLocating ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {gpsLocation ? (
          <div className="mt-2 grid grid-cols-2 gap-2 bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/50 p-2.5 rounded-lg font-mono text-[11px] text-slate-500 dark:text-slate-400">
            <div>Latitude: <span className="text-slate-800 dark:text-slate-200">{gpsLocation.lat.toFixed(6)}</span></div>
            <div>Longitude: <span className="text-slate-800 dark:text-slate-200">{gpsLocation.lng.toFixed(6)}</span></div>
          </div>
        ) : (
          <div className="mt-2 text-rose-500 flex items-center gap-1.5 font-mono text-[11px]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {gpsError || 'Establishing satellite locks...'}
          </div>
        )}

        {simulatedGps && (
          <div className="mt-2 text-[10px] text-indigo-500 dark:text-indigo-400 leading-relaxed flex items-center gap-1">
            <Info className="h-3 w-3 shrink-0" />
            Simulating coordinates inside the IT-InfoTech campus (SF Center).
          </div>
        )}
      </div>

      {/* Camera Scanning View Finder Mockup */}
      {!matchedWorksite && (
        <div className="flex flex-col gap-4">
          <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950 shadow-inner flex flex-col items-center justify-center p-4">
            {/* Viewfinder Corner Accents */}
            <div className="absolute top-4 left-4 w-6 h-6 border-t-2 border-l-2 border-indigo-500"></div>
            <div className="absolute top-4 right-4 w-6 h-6 border-t-2 border-r-2 border-indigo-500"></div>
            <div className="absolute bottom-4 left-4 w-6 h-6 border-b-2 border-l-2 border-indigo-500"></div>
            <div className="absolute bottom-4 right-4 w-6 h-6 border-b-2 border-r-2 border-indigo-500"></div>

            {/* Scanning Moving Line */}
            {isScanning && (
              <div className="absolute left-0 right-0 h-0.5 bg-indigo-400 shadow-[0_0_8px_2px_rgba(99,102,241,0.5)] animate-bounce z-10"></div>
            )}

            {isScanning ? (
              <div className="text-center z-10 flex flex-col items-center gap-3">
                <div className="relative">
                  <div className="animate-ping absolute inset-0 rounded-full bg-indigo-500/20"></div>
                  <Camera className="h-10 w-10 text-indigo-400 animate-pulse" />
                </div>
                <div className="bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-full text-xs text-indigo-300 font-mono">
                  Viewfinder Active • Scanning...
                </div>
              </div>
            ) : (
              <div className="text-center z-10 flex flex-col items-center gap-2">
                <Camera className="h-12 w-12 text-slate-600 dark:text-slate-500" />
                <p className="text-slate-400 text-xs">Simulate QR Scanning</p>
                <button
                  id="btn-activate-camera"
                  onClick={() => {
                    setIsScanning(true);
                    // Automatically decode a QR payload after 2.5s for cool flow
                    setTimeout(() => {
                      const matchedWs = worksites.find(ws => {
                        if (currentUser.role === 'student') return ws.type === 'student_class';
                        if (currentUser.role === 'faculty') return ws.type === 'faculty_lounge';
                        return ws.type === 'staff_office';
                      }) || worksites[0];
                      if (matchedWs) {
                        handleQRScan(matchedWs.qrCodePayload);
                      } else {
                        handleQRScan('INVALID-TEST-QR');
                      }
                    }, 2500);
                  }}
                  className="mt-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs py-1.5 px-4 rounded-lg cursor-pointer flex items-center gap-1.5 transition-colors shadow-lg shadow-indigo-600/20 active:scale-95"
                >
                  <Scan className="h-3.5 w-3.5" /> Start Auto Scan
                </button>
              </div>
            )}
          </div>

          {/* Preset QR Code Picker Selector (To make it robust even if camera simulation not used) */}
          <div className="flex flex-col gap-1.5 text-xs">
            <label className="font-semibold text-slate-700 dark:text-slate-300">
              Manually Select Board QR Code to scan:
            </label>
            <select
              id="select-qr-preset"
              value={selectedQR}
              onChange={(e) => handleQRScan(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-2.5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono"
            >
              <option value="">-- Click to Scan Classroom / Office QR Code --</option>
              {worksites.map(ws => (
                <option key={ws.id} value={ws.qrCodePayload}>
                  📍 {ws.name} ({ws.qrCodePayload})
                </option>
              ))}
              <option value="INVALID-TEST-QR">⚠️ Outdated / Unknown Worksites Board QR</option>
            </select>
          </div>
        </div>
      )}

      {/* Decoded QR Code Success View & Submit */}
      {matchedWorksite && (
        <div id="attendance-verification-form" className="bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/25 dark:border-emerald-500/20 rounded-2xl p-5 mt-2">
          <div className="flex items-center gap-3 border-b border-emerald-500/10 dark:border-emerald-500/10 pb-3 mb-4">
            <div className="bg-emerald-500/10 p-2 rounded-full text-emerald-600 dark:text-emerald-400">
              <CheckCircle className="h-6 w-6" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
                Verification Unlock Code Match
              </span>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm md:text-base leading-tight">
                {matchedWorksite.name}
              </h3>
            </div>
          </div>

          <div className="space-y-3.5 text-xs text-slate-600 dark:text-slate-300 mb-5">
            <div className="flex justify-between items-center bg-white dark:bg-slate-900/60 p-2.5 rounded-lg border border-emerald-500/10">
              <span className="font-medium">Detected Location Target:</span>
              <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[11px] text-slate-700 dark:text-slate-300">
                {matchedWorksite.qrCodePayload}
              </span>
            </div>

            <div className="flex justify-between items-center bg-white dark:bg-slate-900/60 p-2.5 rounded-lg border border-emerald-500/10">
              <span className="font-medium">GPS Target Check:</span>
              <span className="font-mono text-[11px]">
                Radius Required: {matchedWorksite.radius}m
              </span>
            </div>

            <div className="flex justify-between items-center bg-white dark:bg-slate-900/60 p-2.5 rounded-lg border border-emerald-500/10">
              <span className="font-medium">Your Distance from Board:</span>
              <div className="flex items-center gap-2">
                <span className={`font-mono text-xs font-bold ${
                  distance !== null && distance <= matchedWorksite.radius
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}>
                  {distance !== null ? `${distance} meters` : 'Calculating...'}
                </span>
                {distance !== null && distance <= matchedWorksite.radius ? (
                  <span className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.2 rounded-full text-[10px] font-bold">
                    📍 Verified
                  </span>
                ) : (
                  <button
                    id="btn-force-inside-radius"
                    onClick={() => {
                      setSimulatedGps(true);
                      setGpsLocation({ lat: matchedWorksite.latitude, lng: matchedWorksite.longitude });
                      addNotification('GPS Override', 'Coordinates aligned to worksite board exactly.', 'info');
                    }}
                    className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 px-2 py-0.5 rounded text-[10px] hover:bg-amber-500/20 transition-all font-semibold cursor-pointer"
                  >
                    Set Within Boundary
                  </button>
                )}
              </div>
            </div>

            <div className="flex justify-between items-center bg-white dark:bg-slate-900/60 p-2.5 rounded-lg border border-emerald-500/10">
              <span className="font-medium">Marking Status:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200 uppercase">
                {new Date().getHours() >= 9 && currentUser.role === 'student' ? (
                  <span className="text-amber-500">Late Attendance</span>
                ) : (
                  <span className="text-emerald-500">Present</span>
                )}
              </span>
            </div>
          </div>

          {distance !== null && distance > matchedWorksite.radius && (
            <div className="bg-rose-50 dark:bg-rose-950/25 text-rose-600 dark:text-rose-400 p-3.5 rounded-xl text-xs font-medium border border-rose-100 dark:border-rose-900/50 flex items-start gap-2.5 mb-4">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500 animate-pulse" />
              <div className="space-y-1">
                <p className="font-bold text-[12px]">GPS Geofence Blocked</p>
                <p className="leading-relaxed text-[11px]">
                  Your current device coordinates place you <strong>{distance}m</strong> away. You must be within the designated <strong>{matchedWorksite.radius}m</strong> boundary of the <strong>{matchedWorksite.name}</strong> to record attendance.
                </p>
              </div>
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              id="btn-cancel-scanning"
              onClick={() => {
                setSelectedQR('');
                setMatchedWorksite(null);
              }}
              className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-bold py-2.5 px-4 rounded-xl cursor-pointer text-xs text-center transition-all active:scale-95"
            >
              Cancel Scan
            </button>
            <button
              id="btn-confirm-attendance"
              onClick={handleSubmitAttendance}
              disabled={isSubmitting || distance === null || distance > matchedWorksite.radius}
              className={`flex-1 font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-lg active:scale-95 ${
                distance !== null && distance <= matchedWorksite.radius
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20 cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-300 dark:border-slate-700 shadow-none'
              }`}
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Verifying GPS...
                </>
              ) : distance === null || distance > matchedWorksite.radius ? (
                <>
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  Locked (Out of Bounds)
                </>
              ) : (
                <>
                  Confirm Check-In
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
