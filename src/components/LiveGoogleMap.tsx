import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  Map as GoogleMap,
  type MapCameraChangedEvent,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

/**
 * Single fixed real-world map location used consistently across all incidents
 * (Professor Colony, Jagadhri, Haryana 135001).
 */
export const FIXED_MAP_CENTER: LatLngLiteral = {
  lat: 30.1691,
  lng: 77.3005,
};

export const GOOGLE_MAPS_API_KEY: string = (
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? ''
).trim();

/**
 * Valid Google Maps Platform browser API keys begin with "AIza" and are ~39 chars.
 * Guards against placeholder/test secrets (e.g. "123456") that trigger Google's
 * "Oops! Something went wrong." error overlay.
 */
export const HAS_VALID_GOOGLE_MAPS_KEY: boolean =
  /^AIza[0-9A-Za-z_-]{30,}$/.test(GOOGLE_MAPS_API_KEY);

interface LiveGoogleMapProps {
  coordinates?: string;
  memberName: string;
  memberInitials: string;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  recenterSignal?: number;
  markerSize?: 'sm' | 'lg';
  mapInstanceId?: string;
}

function sanitizeInitials(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();
  return cleaned || 'U';
}

/**
 * Interactive standalone Leaflet + OpenStreetMap map rendered when no valid
 * Google Maps API key is configured. Locked to FIXED_MAP_CENTER across all incidents.
 */
const InteractiveLeafletMap: React.FC<{
  memberName: string;
  memberInitials: string;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  recenterSignal: number;
  markerSize: 'sm' | 'lg';
}> = ({
  memberName,
  memberInitials,
  zoom,
  onZoomChange,
  recenterSignal,
  markerSize,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  const safeInitials = sanitizeInitials(memberInitials);

  // Initialize single Leaflet map instance once on mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [FIXED_MAP_CENTER.lat, FIXED_MAP_CENTER.lng],
      zoom,
      zoomControl: false,
      attributionControl: false,
      minZoom: 10,
      maxZoom: 19,
    });

    L.control.attribution({ prefix: false }).addTo(map);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('zoomend', () => {
      const currentZoom = map.getZoom();
      onZoomChangeRef.current(currentZoom);
    });

    mapRef.current = map;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Intentionally initialize once on mount; zoom/recenter synced via dedicated effects
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Render or update pulsing member pin at the fixed center
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const isLg = markerSize === 'lg';
    const outerPx = isLg ? 56 : 48;
    const html = isLg
      ? `<span class="relative flex size-14 items-center justify-center">
           <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EA580C]/40"></span>
           <span class="relative inline-flex rounded-full size-10 items-center justify-center bg-[#EA580C] text-white font-bold text-[13px] ring-4 ring-white shadow-lg">${safeInitials}</span>
         </span>`
      : `<span class="relative flex size-12 items-center justify-center">
           <span class="animate-ping absolute inline-flex h-10 w-10 rounded-full bg-[#EA580C]/35"></span>
           <span class="relative flex size-9 items-center justify-center rounded-full bg-[#EA580C] text-white font-bold text-[12.5px] ring-3 ring-white shadow-lg">${safeInitials}</span>
         </span>`;

    const icon = L.divIcon({
      html,
      className: 'bg-transparent border-0',
      iconSize: [outerPx, outerPx],
      iconAnchor: [outerPx / 2, outerPx / 2],
    });

    if (markerRef.current) {
      markerRef.current.setIcon(icon);
      markerRef.current.options.title = `${memberName} — Live GPS location`;
    } else {
      markerRef.current = L.marker(
        [FIXED_MAP_CENTER.lat, FIXED_MAP_CENTER.lng],
        {
          icon,
          title: `${memberName} — Live GPS location`,
        }
      ).addTo(map);
    }
  }, [safeInitials, memberName, markerSize]);

  // Sync external +/- zoom button presses
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const targetZoom = Math.min(19, Math.max(10, Math.round(zoom)));
    if (map.getZoom() !== targetZoom) {
      map.setZoom(targetZoom);
    }
  }, [zoom]);

  // Recenter when "Center Device" is clicked
  useEffect(() => {
    if (recenterSignal === 0) return;
    const map = mapRef.current;
    if (!map) return;
    map.setView(
      [FIXED_MAP_CENTER.lat, FIXED_MAP_CENTER.lng],
      Math.min(19, Math.max(10, Math.round(zoom))),
      { animate: true }
    );
  }, [recenterSignal, zoom]);

  return (
    <div
      ref={containerRef}
      className="relative z-0 isolate w-full h-full bg-[#ECEFEA]"
      aria-label={`Interactive live location map for ${memberName}`}
    />
  );
};

/**
 * Interactive Google Maps Platform map rendered when a valid
 * VITE_GOOGLE_MAPS_API_KEY is configured. Locked to FIXED_MAP_CENTER.
 */
const ActiveGoogleMapCanvas: React.FC<{
  memberName: string;
  memberInitials: string;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  recenterSignal: number;
  markerSize: 'sm' | 'lg';
  mapInstanceId?: string;
}> = ({
  memberName,
  memberInitials,
  zoom,
  onZoomChange,
  recenterSignal,
  markerSize,
  mapInstanceId,
}) => {
  const apiStatus = useApiLoadingStatus();
  const [center, setCenter] = useState<LatLngLiteral>(FIXED_MAP_CENTER);
  const [authFailed, setAuthFailed] = useState(false);

  // Catch Google Maps runtime auth failures (e.g. InvalidKeyMapError / RefererNotAllowedMapError)
  useEffect(() => {
    const win = window as unknown as { gm_authFailure?: () => void };
    const previousHandler = win.gm_authFailure;
    const onAuthFailure = () => setAuthFailed(true);

    win.gm_authFailure = () => {
      window.dispatchEvent(new CustomEvent('sv-gmaps-auth-failure'));
      previousHandler?.();
    };
    window.addEventListener('sv-gmaps-auth-failure', onAuthFailure);

    return () => {
      window.removeEventListener('sv-gmaps-auth-failure', onAuthFailure);
      win.gm_authFailure = previousHandler;
    };
  }, []);

  // Reset center only when user explicitly clicks "Center Device"
  useEffect(() => {
    if (recenterSignal === 0) return;
    setCenter(FIXED_MAP_CENTER);
  }, [recenterSignal]);

  const handleCameraChanged = useCallback(
    (ev: MapCameraChangedEvent) => {
      setCenter(ev.detail.center);
      onZoomChange(ev.detail.zoom);
    },
    [onZoomChange]
  );

  if (
    authFailed ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <InteractiveLeafletMap
        memberName={memberName}
        memberInitials={memberInitials}
        zoom={zoom}
        onZoomChange={onZoomChange}
        recenterSignal={recenterSignal}
        markerSize={markerSize}
      />
    );
  }

  return (
    <GoogleMap
      id={mapInstanceId}
      mapId="DEMO_MAP_ID"
      center={center}
      zoom={zoom}
      onCameraChanged={handleCameraChanged}
      gestureHandling="greedy"
      disableDefaultUI={true}
      clickableIcons={true}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      className="w-full h-full"
      style={{ width: '100%', height: '100%' }}
    >
      <AdvancedMarker
        position={FIXED_MAP_CENTER}
        title={`${memberName} — Live GPS location`}
      >
        {markerSize === 'lg' ? (
          <span className="relative flex size-14 items-center justify-center">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EA580C]/40" />
            <span className="relative inline-flex rounded-full size-10 items-center justify-center bg-[#EA580C] text-white font-bold text-[13px] ring-4 ring-white shadow-lg">
              {memberInitials}
            </span>
          </span>
        ) : (
          <span className="relative flex size-12 items-center justify-center">
            <span className="animate-ping absolute inline-flex h-10 w-10 rounded-full bg-[#EA580C]/35" />
            <span className="relative flex size-9 items-center justify-center rounded-full bg-[#EA580C] text-white font-bold text-[12.5px] ring-3 ring-white shadow-lg">
              {memberInitials}
            </span>
          </span>
        )}
      </AdvancedMarker>
    </GoogleMap>
  );
};

export const LiveGoogleMap: React.FC<LiveGoogleMapProps> = ({
  memberName,
  memberInitials,
  zoom,
  onZoomChange,
  recenterSignal = 0,
  markerSize = 'sm',
  mapInstanceId,
}) => {
  if (!HAS_VALID_GOOGLE_MAPS_KEY) {
    return (
      <InteractiveLeafletMap
        memberName={memberName}
        memberInitials={memberInitials}
        zoom={zoom}
        onZoomChange={onZoomChange}
        recenterSignal={recenterSignal}
        markerSize={markerSize}
      />
    );
  }

  return (
    <ActiveGoogleMapCanvas
      memberName={memberName}
      memberInitials={memberInitials}
      zoom={zoom}
      onZoomChange={onZoomChange}
      recenterSignal={recenterSignal}
      markerSize={markerSize}
      mapInstanceId={mapInstanceId}
    />
  );
};
