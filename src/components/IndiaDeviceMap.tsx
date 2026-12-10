import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Maximize2,
  Minimize2,
  Minus,
  PhoneCall,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import type { DevicePin } from '../types/dashboard';

// Accurate simplified India coastline & border polygon in [lng, lat] coordinates
// Projected into an SVG viewBox (0 0 1000 1000) using Mercator-adjusted aspect ratio
const LNG_MIN = 66.0;
const LNG_MAX = 99.0;
const LAT_MIN = 5.5;
const LAT_MAX = 37.5;

function projectLatLng(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * 1000;
  // Mercator-like latitude scaling around 22N for realistic proportions
  const toMerc = (deg: number) =>
    Math.log(Math.tan(Math.PI / 4 + (deg * Math.PI) / 360));
  const yMin = toMerc(LAT_MIN);
  const yMax = toMerc(LAT_MAX);
  const yVal = toMerc(lat);
  const y = (1 - (yVal - yMin) / (yMax - yMin)) * 1000;
  return { x, y };
}

const INDIA_OUTLINE_COORDS: Array<[number, number]> = [
  [74.8, 37.1], [76.5, 36.8], [77.8, 35.5], [79.0, 34.4], [78.8, 32.5],
  [79.5, 31.3], [80.8, 30.2], [81.6, 29.2], [83.5, 27.6], [85.8, 26.8],
  [88.1, 27.8], [88.9, 27.2], [89.8, 26.8], [91.6, 26.9], [93.2, 27.7],
  [95.4, 29.1], [97.1, 28.1], [96.2, 26.8], [95.0, 26.0], [94.6, 24.4],
  [93.3, 23.0], [92.8, 22.0], [92.2, 23.7], [91.4, 24.1], [91.1, 25.1],
  [89.9, 25.2], [89.0, 26.2], [88.2, 25.2], [88.8, 22.1], [88.0, 21.6],
  [86.9, 21.3], [86.8, 20.3], [85.8, 19.7], [84.7, 19.0], [83.3, 17.7],
  [82.2, 16.9], [81.0, 15.8], [80.1, 14.9], [80.3, 13.1], [79.8, 11.7],
  [79.8, 10.3], [79.2, 9.3], [78.1, 8.8], [77.5, 8.08], [76.9, 8.4],
  [76.2, 9.9], [75.7, 11.2], [74.8, 12.9], [74.1, 14.8], [73.7, 15.5],
  [73.1, 17.6], [72.8, 19.1], [72.7, 20.5], [72.5, 21.7], [71.8, 21.0],
  [70.9, 20.7], [69.6, 21.6], [68.9, 22.4], [70.2, 22.8], [69.0, 23.4],
  [68.4, 23.8], [69.7, 24.4], [71.0, 24.6], [70.6, 26.2], [69.5, 27.1],
  [70.6, 28.0], [72.8, 29.1], [74.0, 30.3], [74.6, 31.6], [75.0, 32.6],
  [73.9, 33.7], [73.8, 34.8], [74.8, 37.1],
];

const HIGHWAYS: Array<Array<[number, number]>> = [
  // Delhi - Jaipur - Ahmedabad - Mumbai
  [[77.21, 28.61], [75.79, 26.91], [73.71, 24.58], [72.57, 23.02], [72.83, 21.17], [72.88, 19.08]],
  // Mumbai - Pune - Bengaluru - Chennai
  [[72.88, 19.08], [73.86, 18.52], [75.12, 15.36], [77.59, 12.97], [79.13, 12.92], [80.27, 13.08]],
  // Chennai - Visakhapatnam - Bhubaneswar - Kolkata
  [[80.27, 13.08], [80.65, 16.51], [83.22, 17.69], [85.82, 20.30], [88.36, 22.57]],
  // Delhi - Lucknow - Varanasi - Kolkata
  [[77.21, 28.61], [78.01, 27.18], [80.95, 26.85], [82.97, 25.32], [85.14, 25.59], [88.36, 22.57]],
  // Delhi - Nagpur - Hyderabad - Bengaluru - Kochi
  [[77.21, 28.61], [78.04, 27.18], [78.18, 26.22], [79.09, 21.15], [78.49, 17.39], [77.59, 12.97], [76.95, 11.02], [76.27, 9.93]],
  // Mumbai - Nagpur - Kolkata
  [[72.88, 19.08], [75.34, 19.88], [79.09, 21.15], [81.63, 21.25], [85.31, 23.34], [88.36, 22.57]],
];

const PARKS: Array<{ lat: number; lng: number; rx: number; ry: number }> = [
  { lat: 21.9, lng: 70.8, rx: 14, ry: 9 },
  { lat: 26.0, lng: 76.5, rx: 12, ry: 10 },
  { lat: 22.3, lng: 80.6, rx: 18, ry: 12 },
  { lat: 29.5, lng: 79.0, rx: 15, ry: 10 },
  { lat: 11.6, lng: 76.6, rx: 12, ry: 14 },
  { lat: 26.6, lng: 93.4, rx: 16, ry: 8 },
  { lat: 21.8, lng: 88.8, rx: 14, ry: 10 },
];

const CITY_LABELS: Array<{ name: string; lat: number; lng: number; major?: boolean }> = [
  { name: 'New Delhi', lat: 28.61, lng: 77.21, major: true },
  { name: 'Mumbai', lat: 19.08, lng: 72.88, major: true },
  { name: 'Bengaluru', lat: 12.97, lng: 77.59, major: true },
  { name: 'Chennai', lat: 13.08, lng: 80.27, major: true },
  { name: 'Hyderabad', lat: 17.39, lng: 78.49, major: true },
  { name: 'Kolkata', lat: 22.57, lng: 88.36, major: true },
  { name: 'Ahmedabad', lat: 23.02, lng: 72.57 },
  { name: 'Pune', lat: 18.52, lng: 73.86 },
  { name: 'Jaipur', lat: 26.91, lng: 75.79 },
  { name: 'Nagpur', lat: 21.15, lng: 79.09 },
  { name: 'Kochi', lat: 9.93, lng: 76.27 },
  { name: 'Lucknow', lat: 26.85, lng: 80.95 },
  { name: 'Bhopal', lat: 23.26, lng: 77.41 },
];

const ALERT_THEME: Record<
  string,
  {
    label: string;
    pinColor: string;
    pinFill: string;
    pinText: string;
    banner: string;
    badge: string;
    icon: string;
  }
> = {
  new: {
    label: 'New alert',
    pinColor: '#DC2626',
    pinFill: '#FEF0F0',
    pinText: '#991B1B',
    banner: 'border-[#F7C5C5] bg-[#FEF0F0] text-[#991B1B]',
    badge: 'bg-[#B91C1C] text-white',
    icon: 'bg-white text-[#B91C1C]',
  },
  inprogress: {
    label: 'In Progress',
    pinColor: '#689F38',
    pinFill: '#EEF7E5',
    pinText: '#35551F',
    banner: 'border-[#C0DBA7] bg-[#EEF7E5] text-[#35551F]',
    badge: 'bg-[#4B7728] text-white',
    icon: 'bg-white text-[#4B7728]',
  },
  resolved: {
    label: 'Resolved',
    pinColor: '#11895E',
    pinFill: '#DDF8E8',
    pinText: '#14573F',
    banner: 'border-[#A7DFC0] bg-[#DDF8E8] text-[#14573F]',
    badge: 'bg-[#0E7450] text-white',
    icon: 'bg-white text-[#0E7450]',
  },
  escalated: {
    label: 'Escalated',
    pinColor: '#E07A28',
    pinFill: '#FFF2E7',
    pinText: '#803B11',
    banner: 'border-[#F5CAA7] bg-[#FFF2E7] text-[#803B11]',
    badge: 'bg-[#A64D15] text-white',
    icon: 'bg-white text-[#A64D15]',
  },
  normal: {
    label: 'Normal',
    pinColor: '#16A34A',
    pinFill: '#ECFDF5',
    pinText: '#065F46',
    banner: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
    badge: 'bg-[#16A34A] text-white',
    icon: 'bg-white text-[#16A34A]',
  },
  offline: {
    label: 'Offline',
    pinColor: '#4B5563',
    pinFill: '#F3F4F6',
    pinText: '#374151',
    banner: 'border-[#D1D5DB] bg-[#F3F4F6] text-[#374151]',
    badge: 'bg-[#4B5563] text-white',
    icon: 'bg-white text-[#4B5563]',
  },
};

function getPinVisualKey(pin: DevicePin): keyof typeof ALERT_THEME {
  if (pin.alertType !== 'None' && pin.alertStatus !== 'Normal') {
    const s = pin.alertStatus.toLowerCase();
    if (s === 'new') return 'new';
    if (s === 'inprogress') return 'inprogress';
    if (s === 'escalated') return 'escalated';
    if (s === 'resolved') return 'resolved';
  }
  if (pin.deviceStatus === 'offline') return 'offline';
  return 'normal';
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^(mr|mrs|ms|dr|prof|shri|smt)\.?\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return cleaned.slice(0, 2).toUpperCase() || 'U';
}

function formatTimeAgo(iso?: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs} hr${hrs === 1 ? '' : 's'}${rem ? ` ${rem} min` : ''} ago`;
}

interface IndiaDeviceMapProps {
  devices: DevicePin[];
  selectedRegion: string;
  focusedDeviceId?: string | null;
  onViewDetails: (pin: DevicePin) => void;
  onResetFilters?: () => void;
}

export const IndiaDeviceMap: React.FC<IndiaDeviceMapProps> = ({
  devices,
  selectedRegion,
  focusedDeviceId,
  onViewDetails,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [zoom, setZoom] = useState(1.12);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 12 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ mx: number; my: number; px: number; py: number } | null>(
    null
  );

  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
  const [popupViewMode, setPopupViewMode] = useState<'device' | 'customer'>('device');
  const [callToast, setCallToast] = useState<string | null>(null);

  const indiaPath = useMemo(() => {
    return (
      INDIA_OUTLINE_COORDS.map(([lng, lat], idx) => {
        const { x, y } = projectLatLng(lat, lng);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ') + ' Z'
    );
  }, []);

  const highwayPaths = useMemo(
    () =>
      HIGHWAYS.map((route) =>
        route
          .map(([lng, lat], idx) => {
            const { x, y } = projectLatLng(lat, lng);
            return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ')
      ),
    []
  );

  const handleResetView = useCallback(() => {
    setZoom(1.12);
    setPan({ x: 0, y: 12 });
    setSelectedPinId(null);
    setPopupViewMode('device');
  }, []);

  useEffect(() => {
    if (focusedDeviceId) {
      const target = devices.find((d) => d.id === focusedDeviceId);
      if (target) {
        const pt = projectLatLng(target.lat, target.lng);
        setZoom(2.1);
        setPan({ x: (500 - pt.x) * 0.9, y: (500 - pt.y) * 0.9 });
        setSelectedPinId(target.id);
        setPopupViewMode('device');
      }
    }
  }, [focusedDeviceId, devices]);

  useEffect(() => {
    if (selectedRegion !== 'All Regions') {
      const regionPin = devices.find((d) => d.state === selectedRegion);
      if (regionPin) {
        const pt = projectLatLng(regionPin.lat, regionPin.lng);
        setZoom(1.75);
        setPan({ x: (500 - pt.x) * 0.65, y: (500 - pt.y) * 0.65 });
      }
    } else {
      setZoom(1.12);
      setPan({ x: 0, y: 12 });
    }
  }, [selectedRegion, devices]);

  const activePin = useMemo(() => {
    const id = selectedPinId || hoveredPinId;
    if (!id) return null;
    return devices.find((d) => d.id === id) || null;
  }, [devices, selectedPinId, hoveredPinId]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, a, [data-pin-interactive="true"]')) {
      return;
    }
    setDragging(true);
    dragStartRef.current = {
      mx: e.clientX,
      my: e.clientY,
      px: pan.x,
      py: pan.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = (e.clientX - dragStartRef.current.mx) / zoom;
    const dy = (e.clientY - dragStartRef.current.my) / zoom;
    setPan({
      x: Math.max(-260, Math.min(260, dragStartRef.current.px + dx)),
      y: Math.max(-260, Math.min(260, dragStartRef.current.py + dy)),
    });
  };

  const handleMouseUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const triggerCallToast = (label: string) => {
    setCallToast(label);
    setTimeout(() => setCallToast(null), 2600);
  };

  const mapContainerClasses = isExpanded
    ? 'fixed inset-0 z-[9999] w-screen h-screen rounded-none overflow-hidden pt-[100px] bg-white flex flex-col'
    : 'relative bg-white border border-gray-200 rounded-2xl h-[480px] sm:h-[500px] overflow-hidden flex flex-col shadow-2xs';

  return (
    <div ref={containerRef} className={mapContainerClasses}>
      {/* Top-Right Controls: Reset View & Expand */}
      <button
        type="button"
        onClick={handleResetView}
        title="Reset map view to see all devices"
        className={`absolute z-20 bg-white hover:bg-gray-50 text-gray-700 font-medium text-xs px-3.5 py-2.5 rounded-full shadow-md border border-gray-200 flex items-center gap-1.5 transition-all cursor-pointer select-none active:scale-95 ${
          isExpanded ? 'top-[116px] right-20' : 'top-5 right-18'
        }`}
      >
        <RotateCw className="w-3.5 h-3.5 text-[#11895E]" />
        <span>Reset View</span>
      </button>

      <div
        className={`absolute z-20 ${
          isExpanded ? 'top-[116px] right-6' : 'top-5 right-5'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          title={isExpanded ? 'Minimize Map' : 'Expand Map'}
          className="p-2.5 bg-white rounded-full border border-gray-200 text-gray-700 hover:text-gray-900 hover:bg-gray-50 shadow-md flex items-center justify-center transition-all focus:outline-none cursor-pointer"
        >
          {isExpanded ? (
            <Minimize2 className="w-4 h-4 text-gray-800 shrink-0" />
          ) : (
            <Maximize2 className="w-4 h-4 text-gray-800 shrink-0" />
          )}
        </button>
      </div>

      {/* Bottom-Right Zoom Controls */}
      <div className="absolute bottom-5 right-5 z-20 flex flex-col bg-white rounded-full border border-gray-200 shadow-md overflow-hidden">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.25).toFixed(2)))}
          title="Zoom in"
          aria-label="Zoom in"
          className="p-2 text-gray-700 hover:bg-gray-50 border-b border-gray-200 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.25).toFixed(2)))}
          title="Zoom out"
          aria-label="Zoom out"
          className="p-2 text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>

      {/* Empty Devices Pill */}
      {devices.length === 0 && (
        <div className="absolute inset-x-0 top-20 z-10 flex justify-center pointer-events-none">
          <span className="bg-white/95 border border-gray-200 rounded-full px-4 py-1.5 text-xs font-bold text-gray-600 shadow-md">
            No devices match current filters
          </span>
        </div>
      )}

      {/* Interactive Vector India Map matching Google Maps light palette */}
      <div
        className={`relative flex-1 w-full h-full bg-[#90CAF9] overflow-hidden ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest('[data-pin-interactive="true"]')) {
            setSelectedPinId(null);
            setPopupViewMode('device');
          }
        }}
      >
        <div
          className="w-full h-full transition-transform duration-150 ease-out origin-center"
          style={{
            transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
          }}
        >
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full select-none"
          >
            {/* Ocean Backdrop */}
            <rect x="0" y="0" width="1000" height="1000" fill="#90CAF9" />

            {/* Subtle Neighboring Landmasses */}
            <path
              d="M0,0 L420,0 L420,380 L230,440 L110,490 L0,470 Z"
              fill="#EFEFEF"
            />
            <path
              d="M420,0 L1000,0 L1000,520 L860,340 L680,260 L480,220 L420,120 Z"
              fill="#EFEFEF"
            />
            {/* Sri Lanka */}
            <ellipse cx="445" cy="908" rx="18" ry="30" fill="#EFEFEF" stroke="#D1D5DB" strokeWidth="1" />

            {/* India Main Landmass */}
            <path
              d={indiaPath}
              fill="#F8F9FA"
              stroke="#CFD8DC"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {/* Parks & Greenery (#cbe4c6) */}
            {PARKS.map((p, i) => {
              const { x, y } = projectLatLng(p.lat, p.lng);
              return (
                <ellipse
                  key={i}
                  cx={x}
                  cy={y}
                  rx={p.rx}
                  ry={p.ry}
                  fill="#CBE4C6"
                  opacity="0.75"
                />
              );
            })}

            {/* Subtle State Grid / Arterial Roads (#ffffff) */}
            <g stroke="#FFFFFF" strokeWidth="2.5" fill="none" opacity="0.9">
              <path d="M180,450 L720,450" />
              <path d="M240,620 L580,620" />
              <path d="M350,240 L350,820" />
              <path d="M520,320 L520,680" />
            </g>

            {/* National Highways (#ffd54f stroke + #ffe599 core) */}
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {highwayPaths.map((d, i) => (
                <React.Fragment key={i}>
                  <path d={d} stroke="#FFD54F" strokeWidth="4.2" opacity="0.9" />
                  <path d={d} stroke="#FFE599" strokeWidth="2.4" />
                </React.Fragment>
              ))}
            </g>

            {/* Sea Labels */}
            <text
              x="120"
              y="720"
              fill="#3B78A8"
              fontSize="16"
              fontWeight="600"
              letterSpacing="0.16em"
              opacity="0.75"
            >
              ARABIAN SEA
            </text>
            <text
              x="660"
              y="740"
              fill="#3B78A8"
              fontSize="16"
              fontWeight="600"
              letterSpacing="0.16em"
              opacity="0.75"
            >
              BAY OF BENGAL
            </text>

            {/* City Labels (#5f6368 with white stroke) */}
            {CITY_LABELS.map((city) => {
              const { x, y } = projectLatLng(city.lat, city.lng);
              return (
                <g key={city.name}>
                  <circle cx={x} cy={y} r={city.major ? 2.8 : 2} fill="#78909C" />
                  <text
                    x={x + 6}
                    y={y + 4}
                    fill="#5F6368"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    paintOrder="stroke"
                    fontSize={city.major ? '12.5' : '10.5'}
                    fontWeight={city.major ? '700' : '600'}
                  >
                    {city.name}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Device Pin Markers Positioned by Exact Lat/Lng */}
          <div className="absolute inset-0 pointer-events-none">
            {devices.map((pin) => {
              const { x, y } = projectLatLng(pin.lat, pin.lng);
              const visualKey = getPinVisualKey(pin);
              const theme = ALERT_THEME[visualKey];
              const isSelected = selectedPinId === pin.id;
              const isAlerting = visualKey === 'new' || visualKey === 'escalated';

              return (
                <button
                  key={pin.id}
                  type="button"
                  data-pin-interactive="true"
                  onMouseEnter={() => {
                    if (!selectedPinId) setHoveredPinId(pin.id);
                  }}
                  onMouseLeave={() => {
                    if (hoveredPinId === pin.id) setHoveredPinId(null);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPinId((prev) => (prev === pin.id ? null : pin.id));
                    setPopupViewMode('device');
                  }}
                  style={{
                    left: `${(x / 1000) * 100}%`,
                    top: `${(y / 1000) * 100}%`,
                    transform: `translate(-50%, -95%) scale(${1 / Math.sqrt(zoom)})`,
                  }}
                  className={`pointer-events-auto absolute group cursor-pointer focus:outline-none transition-transform duration-150 ${
                    isSelected ? 'z-30 scale-110' : 'z-10 hover:z-20 hover:scale-105'
                  }`}
                  title={`${pin.name} (${pin.city})`}
                >
                  <div className="relative flex flex-col items-center">
                    {isAlerting && (
                      <span className="absolute top-1 w-9 h-9 rounded-full sv-pin-pulse pointer-events-none" />
                    )}
                    <svg
                      width="40"
                      height="50"
                      viewBox="0 0 40 50"
                      className="drop-shadow-[0_3px_6px_rgba(0,0,0,0.28)]"
                    >
                      <path
                        d="M20 2C10.06 2 2 10.06 2 20c0 12.6 15.6 26.8 17.22 28.24a1.15 1.15 0 0 0 1.56 0C22.4 46.8 38 32.6 38 20 38 10.06 29.94 2 20 2z"
                        fill={theme.pinColor}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <circle cx="20" cy="19.5" r="12.5" fill={theme.pinFill} />
                      <text
                        x="20"
                        y="20.5"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={theme.pinText}
                        fontSize="11"
                        fontWeight="800"
                      >
                        {getInitials(pin.name)}
                      </text>
                    </svg>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Pin Popup Card (Exact SevaVihar Layout) */}
        {activePin && (
          <div
            data-pin-interactive="true"
            onClick={(e) => e.stopPropagation()}
            className="absolute left-3 right-3 sm:left-4 sm:right-auto bottom-4 z-40 max-w-[calc(100%-24px)] sm:max-w-[488px] rounded-2xl bg-white border border-gray-200 shadow-[0px_12px_24px_-4px_rgba(0,0,0,0.16)]"
          >
            {popupViewMode === 'customer' ? (
              <div className="box-border flex flex-col gap-3 p-3.5 text-left w-full sm:w-[340px]">
                <div className="flex items-center justify-between gap-3 h-[48px] shrink-0">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#E2F4F1] text-[#11895E] flex items-center justify-center font-bold text-sm shrink-0">
                      {getInitials(activePin.customer.name)}
                    </div>
                    <div className="flex flex-1 min-w-0 flex-col justify-center">
                      <span className="font-bold text-[15px] text-[#1A202C] leading-[19px] truncate">
                        {activePin.customer.name}
                      </span>
                      <span className="font-bold text-[12px] text-[#65748E] leading-[16px] truncate mt-0.5">
                        Customer details
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => {
                      setSelectedPinId(null);
                      setHoveredPinId(null);
                      setPopupViewMode('device');
                    }}
                    className="w-6 h-6 flex items-center justify-center text-[#657587] hover:text-gray-900 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <table className="w-full text-[13px] text-[#64748B] leading-tight border-collapse">
                  <tbody>
                    <tr>
                      <td className="py-1 text-[#1A202C] font-bold pr-3">Name</td>
                      <td className="py-1 text-right font-bold">{activePin.customer.name}</td>
                    </tr>
                    <tr>
                      <td className="py-1 text-[#1A202C] font-bold pr-3">Contact</td>
                      <td className="py-1 text-right font-bold">{activePin.customer.phone}</td>
                    </tr>
                    <tr>
                      <td className="py-1 text-[#1A202C] font-bold pr-3">Email</td>
                      <td className="py-1 text-right font-bold truncate max-w-[180px]">
                        {activePin.customer.email}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-[#1A202C] font-bold pr-3">Plan</td>
                      <td className="py-1 text-right font-bold">{activePin.customer.plan}</td>
                    </tr>
                    <tr>
                      <td className="py-1 text-[#1A202C] font-bold pr-3">Valid Till</td>
                      <td className="py-1 text-right font-bold">
                        {activePin.customer.subscriptionEnd}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-[#1A202C] font-bold pr-3">Device ID</td>
                      <td className="py-1 text-right font-bold font-mono">
                        {activePin.deviceId}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <button
                  type="button"
                  onClick={() => setPopupViewMode('device')}
                  className="h-[32px] px-4 border border-[#054830] text-[13px] font-bold rounded-[60px] bg-white text-[#054830] hover:bg-[#054830]/5 flex items-center justify-center cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
                  Back to Device
                </button>
              </div>
            ) : (
              (() => {
                const visualKey = getPinVisualKey(activePin);
                const theme = ALERT_THEME[visualKey];
                const hasAlert =
                  activePin.alertType !== 'None' && activePin.alertStatus !== 'Normal';
                const isOffline = activePin.deviceStatus === 'offline';

                return (
                  <div className="box-border flex flex-col gap-2.5 p-3 text-left w-full sm:w-[470px]">
                    {/* Header */}
                    <header className="flex shrink-0 items-center gap-2 border-b border-[#EDF1EF] pb-2">
                      <div className="w-10 h-10 rounded-full bg-[#E4EDE8] text-[#063C2C] flex items-center justify-center font-bold text-sm shrink-0">
                        {getInitials(activePin.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-base leading-5 font-semibold text-[#0F172A]">
                          {activePin.name}
                        </h3>
                        <p className="truncate text-xs text-[#657587]">
                          {activePin.gender} · {activePin.age} years
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          triggerCallToast(
                            `Initiating call to ${activePin.name} (${activePin.parentPhone})`
                          )
                        }
                        title={`Call parent ${activePin.name}`}
                        aria-label={`Call parent ${activePin.name}`}
                        className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#DCE5E0] bg-white text-[#064632] transition-colors hover:border-[#054830] hover:bg-[#054830] hover:text-white size-[36px] cursor-pointer"
                      >
                        <PhoneCall className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Close"
                        onClick={() => {
                          setSelectedPinId(null);
                          setHoveredPinId(null);
                        }}
                        className="shrink-0 self-start rounded-full p-1 text-[#657587] hover:bg-[#F3F7F5] hover:text-[#063C2C] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </header>

                    {/* Alert Banner */}
                    {hasAlert && (
                      <section
                        className={`flex min-h-11 flex-wrap items-center gap-2 rounded-xl border px-2 py-1.5 ${theme.banner}`}
                      >
                        <span
                          className={`flex size-8 shrink-0 items-center justify-center rounded-[10px] border border-current/20 ${theme.icon}`}
                        >
                          <AlertTriangle className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm leading-5 font-semibold">
                            {activePin.alertType === 'FALL_DETECTED'
                              ? 'Fall Detected'
                              : activePin.alertType}
                          </h4>
                          <p className="text-xs">
                            {[theme.label, formatTimeAgo(activePin.alertCreatedAt)]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-3 py-1 text-xs leading-4 font-bold ${theme.badge}`}
                        >
                          {activePin.alertSeverity}
                        </span>
                      </section>
                    )}

                    {/* Details Grid + Emergency Contacts */}
                    <div className="grid items-start gap-2.5 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
                      <dl className="min-w-0 text-[13px] leading-4">
                        <div className="flex min-h-6 items-center justify-between gap-2 border-b border-[#F0F2F1] py-1">
                          <dt className="shrink-0 text-[#657587]">Parent</dt>
                          <dd className="min-w-0 truncate text-right font-medium text-[#0F172A]">
                            {activePin.name}
                          </dd>
                        </div>
                        <div className="flex min-h-6 items-center justify-between gap-2 border-b border-[#F0F2F1] py-1">
                          <dt className="shrink-0 text-[#657587]">Device ID</dt>
                          <dd className="min-w-0 truncate text-right font-medium text-[#0F172A] font-mono">
                            {activePin.deviceId}
                          </dd>
                        </div>
                        <div className="flex min-h-6 items-center justify-between gap-2 border-b border-[#F0F2F1] py-1">
                          <dt className="shrink-0 text-[#657587]">Device Status</dt>
                          <dd className="min-w-0 text-right font-medium">
                            <span
                              className={`inline-flex items-center gap-1.5 ${
                                isOffline ? 'text-[#B52217]' : 'text-[#067652]'
                              }`}
                            >
                              <span
                                className={`size-1.5 rounded-full ${
                                  isOffline ? 'bg-[#D62E2E]' : 'bg-[#10B981]'
                                }`}
                              />
                              {isOffline ? 'Offline' : 'Online'}
                            </span>
                          </dd>
                        </div>
                        <div className="flex min-h-6 items-center justify-between gap-2 border-b border-[#F0F2F1] py-1">
                          <dt className="shrink-0 text-[#657587]">Last Location</dt>
                          <dd className="min-w-0 truncate text-right font-medium text-[#0F172A]">
                            {activePin.city}, {activePin.state}
                          </dd>
                        </div>
                        <div className="flex min-h-6 items-center justify-between gap-2 border-b border-[#F0F2F1] py-1">
                          <dt className="shrink-0 text-[#657587]">Last Updated</dt>
                          <dd className="min-w-0 truncate text-right font-medium text-[#0F172A]">
                            {activePin.lastUpdated}
                          </dd>
                        </div>
                        <div className="flex min-h-6 items-center justify-between gap-2 py-1">
                          <dt className="shrink-0 text-[#657587]">Battery</dt>
                          <dd className="min-w-0 text-right font-medium text-[#0F172A] tabular-nums">
                            <span className="inline-flex items-center gap-2">
                              <span className="h-1 w-[34px] overflow-hidden rounded-full bg-[#DEE8E3]">
                                <span
                                  className="block h-full rounded-full bg-[#063C2C]"
                                  style={{ width: `${activePin.battery}%` }}
                                />
                              </span>
                              {activePin.battery}%
                            </span>
                          </dd>
                        </div>
                      </dl>

                      {/* Emergency Contacts */}
                      <section className="min-w-0 border-t border-[#E5ECE8] pt-2 sm:self-stretch sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2.5">
                        <h4 className="mb-2 text-[11px] font-semibold tracking-[0.07em] text-[#657587] uppercase">
                          Emergency Contacts
                        </h4>
                        <ul className="max-h-[150px] space-y-1.5 overflow-y-auto">
                          {activePin.emergencyContacts.map((contact, idx) => (
                            <li
                              key={idx}
                              className="flex min-h-11 items-center gap-1.5 rounded-xl border border-[#E5ECE8] bg-[#F8FAF9] px-2 py-1"
                            >
                              <div className="w-7 h-7 rounded-full bg-[#E4EDE8] text-[#063C2C] flex items-center justify-center font-bold text-[10px] shrink-0">
                                {getInitials(contact.name)}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[13px] leading-4 font-medium text-[#0F172A]">
                                  {contact.name}
                                </div>
                                <div className="truncate text-xs text-[#657587] tabular-nums">
                                  {contact.phone}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  triggerCallToast(
                                    `Dialing ${contact.name} (${contact.phone})`
                                  )
                                }
                                title={`Call ${contact.name}`}
                                aria-label={`Call ${contact.name}`}
                                className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#DCE5E0] bg-white text-[#064632] transition-colors hover:border-[#054830] hover:bg-[#054830] hover:text-white size-[32px] cursor-pointer"
                              >
                                <PhoneCall className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    </div>

                    {/* Footer Buttons */}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPopupViewMode('customer')}
                        className="h-9 px-4 shrink-0 cursor-pointer rounded-full border border-[#DCE5E0] bg-white text-[13px] font-semibold text-[#1A202C] transition-colors hover:bg-gray-50"
                      >
                        Customer Info
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewDetails(activePin)}
                        className="h-9 flex-1 shrink-0 cursor-pointer rounded-full border border-[#DCE5E0] bg-[#F5F8F7] text-[13px] font-semibold text-[#063C2C] transition-colors hover:bg-[#E7F0EB]"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* Map Call Toast */}
        {callToast && (
          <div className="absolute top-5 left-5 z-50 bg-[#063C2C] text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-2">
            <PhoneCall className="w-3.5 h-3.5 text-[#5EE9B5]" />
            <span>{callToast}</span>
          </div>
        )}
      </div>
    </div>
  );
};
