import React from 'react';
import { APIProvider, Map, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';
import { AttendanceLog } from '../types';

const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';
const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY';

export default function LiveLocationMap({ todayLogs }: { todayLogs: AttendanceLog[] }) {
  if (!hasValidKey) {
    return (
      <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center shadow-inner h-[400px] flex items-center justify-center">
        <div className="max-w-md mx-auto">
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-2">Google Maps API Key Required</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">To view live check-in locations, you need a Google Maps API key.</p>
          <div className="text-left bg-white dark:bg-slate-800 p-4 rounded-lg shadow text-xs">
            <p className="mb-2"><strong>Step 1:</strong> Get an API Key from Google Cloud.</p>
            <p className="mb-2"><strong>Step 2:</strong> Add your key as a secret in AI Studio:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Open <strong>Settings</strong> (⚙️ gear icon, <strong>top-right corner</strong>)</li>
              <li>Select <strong>Secrets</strong></li>
              <li>Type <code>GOOGLE_MAPS_PLATFORM_KEY</code> as the secret name, press <strong>Enter</strong></li>
              <li>Paste your API key as the value, press <strong>Enter</strong></li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // Calculate center based on logs or default
  const defaultCenter = { lat: 37.7749, lng: -122.4194 }; // SF default
  const center = todayLogs.length > 0
    ? { lat: todayLogs[0].latitude, lng: todayLogs[0].longitude }
    : defaultCenter;

  return (
    <div className="h-[400px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-inner">
      <APIProvider apiKey={API_KEY} version="weekly">
        <Map
          defaultCenter={center}
          defaultZoom={12}
          mapId="LIVE_LOCATION_MAP"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          {todayLogs.map(log => (
            <AdvancedMarker 
              key={log.id} 
              position={{ lat: log.latitude, lng: log.longitude }}
              title={`${log.userName} at ${log.workSiteName}`}
            >
              <Pin 
                background={log.status === 'present' ? '#10b981' : log.status === 'late' ? '#f59e0b' : '#3b82f6'} 
                borderColor="rgba(0,0,0,0.2)"
                glyphColor="#fff" 
              />
            </AdvancedMarker>
          ))}
        </Map>
      </APIProvider>
    </div>
  );
}
