import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPen,
  Phone,
  PhoneCall,
  PhoneOff,
  PhoneOutgoing,
  Smartphone,
  Watch,
  X,
} from 'lucide-react';
import type { IncomingAlertData } from './IncomingAlertPopup';
import {
  LogEmergencyCallModal,
  type EmergencyCallLogEntry,
} from './LogEmergencyCallModal';

export type IncidentFlowType =
  | 'escalation-112'
  | 'wearable-answered'
  | 'mobile-answered';

export interface ActiveIncidentDetails extends IncomingAlertData {
  incidentCode: string;
  flowType?: IncidentFlowType;
  battery: number;
  lastUpdated: string;
  emergencyContact: {
    name: string;
    phone: string;
  };
  receivedAtLabel: string;
  acceptedAtLabel: string;
}

type CallPhase =
  | 'wearable'
  | 'wearable-connected'
  | 'wearable-ended'
  | 'mobile'
  | 'mobile-connected'
  | 'mobile-ended'
  | 'emergency-dialing'
  | 'emergency-connected'
  | 'emergency-ended';

interface TimelineEvent {
  id: string;
  label: string;
  timestamp: string;
  tone: 'neutral' | 'active' | 'failed' | 'emergency';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'U';
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function formatMMSS(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTimeInput(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

interface ActiveIncidentViewProps {
  incident: ActiveIncidentDetails;
  onComplete: () => void;
}

const CALL_DURATION_SEC = 15;
const MOBILE_FLOW_WEARABLE_WAIT_SEC = 8;
const ANSWER_AFTER_SEC = 5;
const EMERGENCY_DIAL_DURATION_SEC = 4;
const EMERGENCY_MAX_DURATION_SEC = 15;
const AUTO_CALL_112_WAIT_SEC = 5;
const TOTAL_SLA_SEC = 15 * 60; // 15:00 SLA window

export const ActiveIncidentView: React.FC<ActiveIncidentViewProps> = ({
  incident,
  onComplete,
}) => {
  const flowType: IncidentFlowType = incident.flowType ?? 'escalation-112';
  const initialWearableSec =
    flowType === 'mobile-answered'
      ? MOBILE_FLOW_WEARABLE_WAIT_SEC
      : CALL_DURATION_SEC;

  const [slaSecondsLeft, setSlaSecondsLeft] = useState(TOTAL_SLA_SEC - 8);
  const [phase, setPhase] = useState<CallPhase>('wearable');
  const [secondsLeft, setSecondsLeft] = useState(initialWearableSec);
  const [callElapsedSec, setCallElapsedSec] = useState(0);
  const [callEndedAt, setCallEndedAt] = useState<Date | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [savedCallLog, setSavedCallLog] =
    useState<EmergencyCallLogEntry | null>(null);
  const [hasEditedCallLog, setHasEditedCallLog] = useState(false);
  const [autoCall112SecondsLeft, setAutoCall112SecondsLeft] = useState(
    AUTO_CALL_112_WAIT_SEC
  );
  const [autoCall112Cancelled, setAutoCall112Cancelled] = useState(false);

  const [timeline, setTimeline] = useState<TimelineEvent[]>(() => [
    {
      id: 'ev-received',
      label: 'Alert received',
      timestamp: incident.receivedAtLabel,
      tone: 'neutral',
    },
    {
      id: 'ev-accepted',
      label: 'Alert accepted',
      timestamp: incident.acceptedAtLabel,
      tone: 'active',
    },
    {
      id: 'ev-calling-wearable',
      label: 'Calling wearable',
      timestamp: incident.acceptedAtLabel,
      tone: 'active',
    },
  ]);

  const [timelineFade, setTimelineFade] = useState({
    top: false,
    bottom: false,
  });
  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const prevTimelineLengthRef = useRef(timeline.length);

  const updateTimelineFade = useCallback(() => {
    const el = timelineScrollRef.current;
    if (!el) return;
    const { scrollTop, clientHeight, scrollHeight } = el;
    setTimelineFade({
      top: scrollTop > 4,
      bottom: scrollTop + clientHeight < scrollHeight - 4,
    });
  }, []);

  useEffect(() => {
    const el = timelineScrollRef.current;
    if (!el) return;

    if (timeline.length > prevTimelineLengthRef.current) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: 'smooth',
      });
    }
    prevTimelineLengthRef.current = timeline.length;

    const rafId = window.requestAnimationFrame(updateTimelineFade);
    window.addEventListener('resize', updateTimelineFade);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateTimelineFade);
    };
  }, [timeline.length, updateTimelineFade]);

  const isConnectedPhase =
    phase === 'wearable-connected' ||
    phase === 'mobile-connected' ||
    phase === 'emergency-connected';
  const isEndedPhase =
    phase === 'wearable-ended' ||
    phase === 'mobile-ended' ||
    phase === 'emergency-ended';
  const isSlaActive = !isEndedPhase;

  // Response SLA countdown stops as soon as the active call is ended
  useEffect(() => {
    if (!isSlaActive) return;
    const timer = window.setInterval(() => {
      setSlaSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSlaActive]);

  const endActiveCall = useCallback(
    (
      endedPhase: 'wearable-ended' | 'mobile-ended' | 'emergency-ended',
      durationSec: number
    ) => {
      const now = new Date();
      const nowLabel = formatClock(now);
      setPhase(endedPhase);
      setCallEndedAt(now);
      if (endedPhase === 'mobile-ended') {
        setAutoCall112SecondsLeft(AUTO_CALL_112_WAIT_SEC);
        setAutoCall112Cancelled(false);
      }

      const isEmergencyFlow =
        endedPhase === 'emergency-ended' || flowType === 'escalation-112';

      const channelTitle =
        endedPhase === 'wearable-ended'
          ? `Wearable (${incident.deviceId})`
          : endedPhase === 'mobile-ended'
          ? `Mobile (${incident.parentPhone})`
          : 'Emergency Services (112)';

      const timelineLabel =
        endedPhase === 'wearable-ended'
          ? `Wearable — Call ended (${formatMMSS(durationSec)})`
          : endedPhase === 'mobile-ended'
          ? `Mobile — Call ended (${formatMMSS(durationSec)})`
          : `Emergency Services (112) — Call ended (${formatMMSS(durationSec)})`;

      const defaultSummary =
        endedPhase === 'emergency-ended' && flowType === 'mobile-answered'
          ? `Feeling unwell — Mobile call completed (${incident.parentPhone}); escalated to Emergency Services — 112 (duration ${formatMMSS(durationSec)}) for ${incident.parentName} (${incident.incidentCode}, ${incident.alertType} · ${incident.severity}) at ${incident.lastLocation}.`
          : isEmergencyFlow
          ? `Incident ${incident.incidentCode} — ${incident.alertType} (${incident.severity}) for ${incident.parentName} (${incident.gender}, ${incident.age} years) at ${incident.lastLocation}. Escalated to Emergency Services — 112; dispatch call completed (duration ${formatMMSS(durationSec)}) and incident details relayed.`
          : endedPhase === 'wearable-ended'
          ? `False alarm — Verified via wearable (${incident.deviceId}, duration ${formatMMSS(durationSec)}) for ${incident.parentName} (${incident.incidentCode}, ${incident.alertType} · ${incident.severity}) at ${incident.lastLocation}.`
          : `Feeling unwell — Mobile call completed (${incident.parentPhone}, duration ${formatMMSS(durationSec)}) for ${incident.parentName} (${incident.incidentCode}, ${incident.alertType} · ${incident.severity}) at ${incident.lastLocation}. Wearable (${incident.deviceId}) did not connect; 112 escalation recommended.`;

      const endedEventId =
        endedPhase === 'emergency-ended' ? 'ev-112-call-ended' : 'ev-call-ended';

      setSavedCallLog((prev) => {
        if (prev) return prev;
        return {
          date: formatDateInput(now),
          time: formatTimeInput(now),
          callReference: `${incident.incidentCode} · ${incident.parentName} · ${channelTitle} (${formatMMSS(durationSec)})`,
          summary: defaultSummary,
          savedAtLabel: nowLabel,
        };
      });
      setTimeline((prev) => {
        if (prev.some((e) => e.id === endedEventId)) return prev;
        return [
          ...prev,
          {
            id: endedEventId,
            label: timelineLabel,
            timestamp: nowLabel,
            tone: 'neutral',
          },
        ];
      });
    },
    [incident, flowType]
  );

  // Automatic calling sequence driven by active flowType
  useEffect(() => {
    if (isEndedPhase) return;

    if (isConnectedPhase) {
      const timer = window.setInterval(() => {
        setCallElapsedSec((s) =>
          Math.min(EMERGENCY_MAX_DURATION_SEC, s + 1)
        );
      }, 1000);
      return () => window.clearInterval(timer);
    }

    const timer = window.setTimeout(() => {
      const nowLabel = formatClock(new Date());

      // Instance 2: Person answers wearable after ANSWER_AFTER_SEC
      if (
        phase === 'wearable' &&
        flowType === 'wearable-answered' &&
        secondsLeft <= CALL_DURATION_SEC - ANSWER_AFTER_SEC + 1
      ) {
        setPhase('wearable-connected');
        setCallElapsedSec(0);
        setTimeline((prev) => {
          if (prev.some((e) => e.id === 'ev-wearable-connected')) return prev;
          return [
            ...prev,
            {
              id: 'ev-wearable-connected',
              label: 'Wearable — Call connected',
              timestamp: nowLabel,
              tone: 'active',
            },
          ];
        });
        return;
      }

      // Instance 3: Person answers registered mobile after ANSWER_AFTER_SEC
      if (
        phase === 'mobile' &&
        flowType === 'mobile-answered' &&
        secondsLeft <= CALL_DURATION_SEC - ANSWER_AFTER_SEC + 1
      ) {
        setPhase('mobile-connected');
        setCallElapsedSec(0);
        setTimeline((prev) => {
          if (prev.some((e) => e.id === 'ev-mobile-connected')) return prev;
          return [
            ...prev,
            {
              id: 'ev-mobile-connected',
              label: 'Mobile — Call connected',
              timestamp: nowLabel,
              tone: 'active',
            },
          ];
        });
        return;
      }

      if (secondsLeft > 1) {
        setSecondsLeft((s) => s - 1);
        return;
      }

      if (phase === 'wearable') {
        setPhase('mobile');
        setSecondsLeft(CALL_DURATION_SEC);
        setTimeline((prev) => {
          const next = [...prev];
          if (!next.some((e) => e.id === 'ev-wearable-not-connected')) {
            next.push({
              id: 'ev-wearable-not-connected',
              label: 'Wearable — Not Connected',
              timestamp: nowLabel,
              tone: 'failed',
            });
          }
          if (!next.some((e) => e.id === 'ev-calling-mobile')) {
            next.push({
              id: 'ev-calling-mobile',
              label: 'Calling mobile',
              timestamp: nowLabel,
              tone: 'active',
            });
          }
          return next;
        });
      } else if (phase === 'mobile') {
        setPhase('emergency-dialing');
        setSecondsLeft(EMERGENCY_DIAL_DURATION_SEC);
        setTimeline((prev) => {
          const next = [...prev];
          if (!next.some((e) => e.id === 'ev-mobile-not-connected')) {
            next.push({
              id: 'ev-mobile-not-connected',
              label: 'Mobile — Not Connected',
              timestamp: nowLabel,
              tone: 'failed',
            });
          }
          if (!next.some((e) => e.id === 'ev-calling-112')) {
            next.push({
              id: 'ev-calling-112',
              label: 'Calling Emergency Services — 112',
              timestamp: nowLabel,
              tone: 'emergency',
            });
          }
          return next;
        });
      } else if (phase === 'emergency-dialing') {
        setPhase('emergency-connected');
        setCallElapsedSec(0);
        setTimeline((prev) => {
          const next = [...prev];
          if (!next.some((e) => e.id === 'ev-112-in-progress')) {
            next.push({
              id: 'ev-112-in-progress',
              label: 'Emergency Services (112) — Call in progress',
              timestamp: nowLabel,
              tone: 'active',
            });
          }
          return next;
        });
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft, flowType, isConnectedPhase, isEndedPhase]);

  useEffect(() => {
    if (isConnectedPhase && callElapsedSec >= EMERGENCY_MAX_DURATION_SEC) {
      const targetEnded =
        phase === 'wearable-connected'
          ? 'wearable-ended'
          : phase === 'mobile-connected'
          ? 'mobile-ended'
          : 'emergency-ended';
      endActiveCall(targetEnded, EMERGENCY_MAX_DURATION_SEC);
    }
  }, [phase, isConnectedPhase, callElapsedSec, endActiveCall]);

  const handleEndActiveCall = () => {
    const targetEnded =
      phase === 'wearable-connected'
        ? 'wearable-ended'
        : phase === 'mobile-connected'
        ? 'mobile-ended'
        : 'emergency-ended';
    endActiveCall(targetEnded, callElapsedSec);
  };

  const handleCall112 = useCallback(() => {
    const nowLabel = formatClock(new Date());
    setSavedCallLog(null);
    setHasEditedCallLog(false);
    setCallElapsedSec(0);
    setCallEndedAt(null);
    setPhase('emergency-dialing');
    setSecondsLeft(EMERGENCY_DIAL_DURATION_SEC);
    setTimeline((prev) => {
      if (prev.some((e) => e.id === 'ev-calling-112')) return prev;
      return [
        ...prev,
        {
          id: 'ev-calling-112',
          label: 'Calling Emergency Services — 112',
          timestamp: nowLabel,
          tone: 'emergency',
        },
      ];
    });
  }, []);

  useEffect(() => {
    if (phase !== 'mobile-ended' || logModalOpen || autoCall112Cancelled) return;

    const timer = window.setTimeout(() => {
      if (autoCall112SecondsLeft > 1) {
        setAutoCall112SecondsLeft((s) => s - 1);
      } else {
        handleCall112();
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [
    phase,
    logModalOpen,
    autoCall112Cancelled,
    autoCall112SecondsLeft,
    handleCall112,
  ]);

  const handleSaveCallLog = (
    entry: Omit<EmergencyCallLogEntry, 'savedAtLabel'>
  ) => {
    const savedAtLabel = formatClock(new Date());
    setSavedCallLog({ ...entry, savedAtLabel });
    setHasEditedCallLog(true);
    setLogModalOpen(false);
    setTimeline((prev) => {
      const existingIdx = prev.findIndex((e) => e.id === 'ev-112-log-saved');
      const updatedEvent: TimelineEvent = {
        id: 'ev-112-log-saved',
        label: 'Emergency coordination notes logged',
        timestamp: savedAtLabel,
        tone: 'active',
      };
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = updatedEvent;
        return next;
      }
      return [...prev, updatedEvent];
    });
  };

  const wearableTotalSec =
    flowType === 'mobile-answered'
      ? MOBILE_FLOW_WEARABLE_WAIT_SEC
      : CALL_DURATION_SEC;
  const activeDenominator =
    phase === 'wearable' ? wearableTotalSec : CALL_DURATION_SEC;
  const progressPct = Math.max(
    0,
    Math.min(100, (secondsLeft / activeDenominator) * 100)
  );
  const isOffline = incident.deviceStatus === 'Offline';

  return (
    <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-4 select-none">
      {/* Top Alert Banner */}
      <section className="w-full rounded-[12px] border border-[#F7C5C5] bg-[#FEF0F0] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-[#F7C5C5] bg-white text-[#B91C1C]">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[16px] sm:text-[18px] leading-6 font-bold text-[#B91C1C] truncate">
              {incident.alertType} — {incident.severity} Alert
            </h1>
            <p className="text-[13px] leading-4 font-medium text-[#B91C1C]/90 mt-0.5">
              Incident {incident.incidentCode} · Accepted just now
            </p>
          </div>
        </div>

        <div className="text-right shrink-0 ml-auto">
          <span className="block text-[12px] font-semibold text-[#B91C1C] leading-4">
            Response SLA
          </span>
          <span className="block text-[20px] sm:text-[22px] font-bold text-[#B91C1C] leading-7 tabular-nums">
            {formatMMSS(slaSecondsLeft)}
          </span>
        </div>
      </section>

      {/* 3-Column Active Incident Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)_300px] xl:grid-cols-[335px_minmax(0,1fr)_325px] gap-4 items-stretch">
        {/* Left Card: Person & Device Details */}
        <section className="bg-white border border-[#E8E8E8] rounded-[12px] p-5 flex flex-col justify-between shadow-2xs lg:h-[470px] overflow-hidden">
          <div>
            {/* Person Identity */}
            <div className="pb-4 border-b border-[#EDF1EF] flex items-center gap-3">
              <div className="size-12 rounded-full bg-[#DCE6E1] text-[#064E3B] flex items-center justify-center font-bold text-[15px] shrink-0">
                {getInitials(incident.parentName)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[16px] font-bold text-[#1A202C] leading-5">
                  {incident.parentName}
                </p>
                <p className="truncate text-[13px] text-[#64748B] leading-4 mt-1">
                  {incident.gender} · {incident.age} years
                </p>
              </div>
            </div>

            {/* Key-Value Rows */}
            <dl className="mt-1 divide-y divide-[#F0F2F1] text-[13.5px] leading-5">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Device ID</dt>
                <dd className="font-semibold text-[#1A202C] tabular-nums">
                  {incident.deviceId}
                </dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Status</dt>
                <dd>
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      isOffline ? 'text-[#B52217]' : 'text-[#11895E]'
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        isOffline ? 'bg-[#D62E2E]' : 'bg-[#10B981]'
                      }`}
                    />
                    {incident.deviceStatus}
                  </span>
                </dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Battery</dt>
                <dd className="font-semibold text-[#1A202C] tabular-nums">
                  {incident.battery}%
                </dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Last updated</dt>
                <dd className="font-semibold text-[#1A202C] tabular-nums">
                  {incident.lastUpdated}
                </dd>
              </div>
            </dl>

            {/* Mini Location Map Card */}
            <div className="mt-3 rounded-[10px] overflow-hidden border border-[#E5ECE8] bg-[#EEF1EE] h-[112px] relative">
              <svg
                viewBox="0 0 320 120"
                className="w-full h-full"
                preserveAspectRatio="xMidYMid slice"
                aria-hidden="true"
              >
                <rect width="320" height="120" fill="#EAECE8" />
                <path
                  d="M0,30 L160,65 L320,95"
                  stroke="#FFFFFF"
                  strokeWidth="8"
                  fill="none"
                />
                <path
                  d="M40,120 L160,65 L290,0"
                  stroke="#FFFFFF"
                  strokeWidth="7"
                  fill="none"
                />
                <path
                  d="M110,0 L160,65 L195,120"
                  stroke="#FFFFFF"
                  strokeWidth="5"
                  fill="none"
                />
                <rect
                  x="175"
                  y="74"
                  width="56"
                  height="28"
                  rx="4"
                  fill="#CBE4C6"
                  opacity="0.7"
                />
                {/* Red Location Pin */}
                <g transform="translate(160, 56)">
                  <path
                    d="M0,-22 C-8.5,-22 -15,-15.5 -15,-7 C-15,3.5 0,16 0,16 C0,16 15,3.5 15,-7 C15,-15.5 8.5,-22 0,-22 Z"
                    fill="#B91C1C"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <circle cx="0" cy="-7" r="4.5" fill="#FFFFFF" />
                </g>
              </svg>
            </div>

            <p className="mt-2.5 text-[13.5px] font-semibold text-[#1A202C]">
              {incident.lastLocation}
            </p>
          </div>

        </section>

        {/* Center Card: Emergency Communication */}
        <section
          className={`bg-white rounded-[12px] p-6 flex flex-col items-center justify-center text-center min-h-[470px] lg:h-[470px] overflow-hidden border transition-all duration-300 ${
            !isEndedPhase
              ? phase === 'emergency-dialing'
                ? 'border-[#F7C5C5] ring-1 ring-[#F7C5C5]/70 shadow-[0_8px_24px_-4px_rgba(185,28,28,0.12)]'
                : 'border-[#B6E2CF] ring-1 ring-[#11895E]/15 shadow-[0_8px_24px_-4px_rgba(6,78,59,0.12)]'
              : 'border-[#E8E8E8] shadow-2xs'
          }`}
        >

          {phase === 'wearable' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-6">
              <div className="size-28 rounded-full bg-[#E6F4EA]/60 flex items-center justify-center">
                <div className="size-20 rounded-full bg-[#E2F4F1] border border-[#C6ECD9] flex items-center justify-center text-[#064E3B] sv-standby-ring">
                  <Watch className="w-9 h-9 stroke-[1.75]" aria-hidden="true" />
                </div>
              </div>

              <h3 className="mt-6 text-[22px] sm:text-[24px] font-bold text-[#1A202C] leading-7">
                Calling wearable...
              </h3>

              <p className="mt-1.5 text-[14px] font-medium text-[#64748B] leading-5">
                Waiting for the person to answer
              </p>

              <div className="mt-4 text-[36px] sm:text-[40px] font-bold text-[#064E3B] leading-none tracking-tight tabular-nums">
                {formatMMSS(secondsLeft)}
              </div>

              <div className="mt-3.5 w-[240px] max-w-full h-[5px] rounded-full bg-[#DCE6E1] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#064E3B] transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <p className="mt-4 text-[13px] text-[#64748B] leading-[1.45] max-w-[270px]">
                Calling mobile automatically if unanswered.
              </p>
            </div>
          )}

          {phase === 'mobile' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-6">
              <div className="size-28 rounded-full bg-[#E6F4EA]/60 flex items-center justify-center">
                <div className="size-20 rounded-full bg-[#E2F4F1] border border-[#C6ECD9] flex items-center justify-center text-[#064E3B] sv-standby-ring">
                  <Smartphone
                    className="w-9 h-9 stroke-[1.75]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-6 text-[22px] sm:text-[24px] font-bold text-[#1A202C] leading-7">
                Calling mobile...
              </h3>

              <p className="mt-1.5 text-[14px] font-medium text-[#64748B] leading-5 tabular-nums">
                Dialing {incident.parentPhone}
              </p>

              <div className="mt-4 text-[36px] sm:text-[40px] font-bold text-[#064E3B] leading-none tracking-tight tabular-nums">
                {formatMMSS(secondsLeft)}
              </div>

              <div className="mt-3.5 w-[240px] max-w-full h-[5px] rounded-full bg-[#DCE6E1] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#064E3B] transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <p className="mt-4 text-[13px] text-[#64748B] leading-[1.45] max-w-[280px]">
                Calling emergency services automatically if unanswered.
              </p>
            </div>
          )}

          {phase === 'emergency-dialing' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-6">
              <div className="size-28 rounded-full bg-[#FEF0F0] flex items-center justify-center">
                <div className="size-20 rounded-full bg-[#FEE2E2] border border-[#F7C5C5] flex items-center justify-center text-[#B91C1C] sv-pin-pulse">
                  <PhoneOutgoing
                    className="w-9 h-9 stroke-[1.8]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-6 text-[21px] sm:text-[23px] font-bold text-[#B91C1C] leading-7">
                Calling Emergency Services — 112
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-2 text-[14px] font-semibold text-[#1A202C] leading-5"
              >
                Connecting to emergency dispatch...
              </p>

              <p className="mt-1 text-[13px] text-[#64748B] leading-5">
                Escalating SOS dispatch for {incident.lastLocation}
              </p>
            </div>
          )}

          {isConnectedPhase && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div className="size-28 rounded-full bg-[#E6F4EA]/70 flex items-center justify-center">
                <div className="size-20 rounded-full bg-[#E2F4F1] border border-[#C6ECD9] flex items-center justify-center text-[#064E3B] sv-standby-ring">
                  {phase === 'wearable-connected' ? (
                    <Watch className="w-9 h-9 stroke-[1.8]" aria-hidden="true" />
                  ) : phase === 'mobile-connected' ? (
                    <Smartphone
                      className="w-9 h-9 stroke-[1.8]"
                      aria-hidden="true"
                    />
                  ) : (
                    <PhoneCall
                      className="w-9 h-9 stroke-[1.8]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>

              <h3 className="mt-6 text-[21px] sm:text-[23px] font-bold text-[#1A202C] leading-7">
                {phase === 'wearable-connected'
                  ? `Wearable — ${incident.deviceId}`
                  : phase === 'mobile-connected'
                  ? `Mobile — ${incident.parentPhone}`
                  : 'Emergency Services — 112'}
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1.5 inline-flex items-center gap-2 text-[14px] font-semibold text-[#0D6E4B] leading-5"
              >
                <span className="size-2 rounded-full bg-[#11895E]" />
                <span>Call in progress</span>
              </p>

              <div className="mt-4 text-[36px] sm:text-[40px] font-bold text-[#064E3B] leading-none tracking-tight tabular-nums">
                {formatMMSS(callElapsedSec)}
              </div>

              {/* Subtle active call audio waveform indicator */}
              <div
                aria-hidden="true"
                className="mt-4 flex items-center justify-center gap-1.5 h-6"
              >
                <span
                  className="w-1 h-4 rounded-full bg-[#11895E] sv-voice-bar"
                  style={{ animationDelay: '0ms' }}
                />
                <span
                  className="w-1 h-6 rounded-full bg-[#11895E] sv-voice-bar"
                  style={{ animationDelay: '150ms' }}
                />
                <span
                  className="w-1 h-5 rounded-full bg-[#064E3B] sv-voice-bar"
                  style={{ animationDelay: '300ms' }}
                />
                <span
                  className="w-1 h-6 rounded-full bg-[#11895E] sv-voice-bar"
                  style={{ animationDelay: '450ms' }}
                />
                <span
                  className="w-1 h-4 rounded-full bg-[#11895E] sv-voice-bar"
                  style={{ animationDelay: '600ms' }}
                />
              </div>

              <button
                type="button"
                onClick={handleEndActiveCall}
                className="mt-6 h-10 px-6 rounded-[10px] bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>End Call</span>
              </button>
            </div>
          )}

          {isEndedPhase && (() => {
            const isMobileAlertEnded = phase === 'mobile-ended';
            const isEmergencyEnded =
              phase === 'emergency-ended' || flowType === 'escalation-112';

            return (
              <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-1">
                <div className="size-24 rounded-full bg-[#F1F5F9] flex items-center justify-center shrink-0">
                  <div className="size-[72px] rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-[#475569]">
                    <Phone
                      className="w-7 h-7 stroke-[1.75]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <h3 className="mt-4 text-[21px] sm:text-[23px] font-bold text-[#1A202C] leading-7">
                  {phase === 'wearable-ended'
                    ? 'Wearable Call Completed'
                    : isMobileAlertEnded
                    ? 'Mobile Call Completed'
                    : 'Emergency Call Completed'}
                </h3>

                <p
                  role="status"
                  aria-live="polite"
                  className="mt-1 text-[14px] font-semibold text-[#64748B] leading-5"
                >
                  Call ended
                </p>

                {savedCallLog ? (
                  <div className="mt-4 w-full max-w-[340px] space-y-2.5">
                    <div
                      className={`w-full rounded-[12px] border p-3 text-left ${
                        isMobileAlertEnded
                          ? 'border-[#F7C5C5] bg-[#FEF0F0]'
                          : 'border-[#C6ECD9] bg-[#F4FBF7]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[12.5px] font-bold ${
                            isMobileAlertEnded
                              ? 'text-[#B91C1C]'
                              : 'text-[#0D6E4B]'
                          }`}
                        >
                          {isMobileAlertEnded ? (
                            <AlertTriangle
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <CheckCircle2
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {hasEditedCallLog
                              ? 'Call log saved'
                              : 'Call log ready'}
                          </span>
                        </span>
                        <span
                          className={`text-[11.5px] tabular-nums ${
                            isMobileAlertEnded
                              ? 'text-[#B91C1C]/75'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {savedCallLog.date} · {savedCallLog.time}
                        </span>
                      </div>
                      <p
                        className={`mt-1.5 text-[12.5px] leading-[1.45] line-clamp-2 ${
                          isMobileAlertEnded
                            ? 'text-[#7F1D1D]'
                            : 'text-[#1A202C]'
                        }`}
                      >
                        {savedCallLog.summary}
                      </p>
                      <button
                        type="button"
                        onClick={() => setLogModalOpen(true)}
                        className={`mt-2.5 h-8 px-3 rounded-[8px] border bg-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isMobileAlertEnded
                            ? 'border-[#F7C5C5] hover:bg-[#FEE2E2]/50 text-[#B91C1C]'
                            : 'border-[#DCE5E0] hover:bg-[#F5F8F7] text-[#064E3B]'
                        }`}
                      >
                        <ClipboardPen
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        <span>View Log</span>
                      </button>
                    </div>

                    {isMobileAlertEnded ? (
                      <div className="w-full h-[40px] rounded-[10px] bg-[#DC2626] text-white flex items-center justify-between overflow-hidden shrink-0">
                        <button
                          type="button"
                          onClick={handleCall112}
                          className={`flex-1 h-full px-4 hover:bg-[#B91C1C] text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                            autoCall112Cancelled
                              ? 'justify-center'
                              : 'justify-start'
                          }`}
                        >
                          <PhoneCall
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Call 112</span>
                        </button>
                        {!autoCall112Cancelled && (
                          <div className="inline-flex items-center gap-1.5 bg-black/15 pl-2.5 pr-1 py-0.5 rounded-[6px] mr-2.5 shrink-0">
                            <span className="text-[11.5px] font-medium text-white/95 tabular-nums whitespace-nowrap">
                              Calling in {formatMMSS(autoCall112SecondsLeft)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setAutoCall112Cancelled(true)}
                              aria-label="Cancel auto calling 112"
                              title="Cancel auto call"
                              className="size-4 rounded-[4px] inline-flex items-center justify-center text-white/85 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
                            >
                              <X
                                className="w-3 h-3 stroke-[2.25]"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={onComplete}
                        className="w-full h-[40px] px-5 rounded-[10px] bg-[#064E3B] hover:bg-[#053E2F] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {isEmergencyEnded
                            ? 'Mark as Complete'
                            : 'Mark as Resolved'}
                        </span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mt-5 w-full max-w-[340px] flex flex-col sm:flex-row items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setLogModalOpen(true)}
                      className="w-full sm:w-auto h-10 px-4 rounded-[10px] border border-[#DCE5E0] bg-white hover:bg-[#F5F8F7] text-[#064E3B] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ClipboardPen
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Log Call Details</span>
                    </button>
                    <button
                      type="button"
                      onClick={onComplete}
                      className="w-full sm:w-auto h-10 px-5 rounded-[10px] bg-[#064E3B] hover:bg-[#053E2F] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {isEmergencyEnded
                          ? 'Mark as Complete'
                          : 'Mark as Resolved'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="h-1" />
        </section>

        {/* Right Card: Incident Timeline */}
        <section className="bg-white border border-[#E8E8E8] rounded-[12px] p-5 flex flex-col shadow-2xs min-h-[340px] lg:h-[470px] overflow-hidden">
          <h2 className="text-[16px] font-bold text-[#1A202C] leading-5 shrink-0">
            Incident timeline
          </h2>

          <div className="relative flex-1 min-h-0 mt-3">
            <div
              ref={timelineScrollRef}
              onScroll={updateTimelineFade}
              className="h-full overflow-y-auto sv-timeline-scroll pr-2 pl-1.5 py-3"
            >
              <ol className="relative space-y-5">
                {timeline.map((event, idx) => {
                  const isLast = idx === timeline.length - 1;
                  const dotColor =
                    event.tone === 'failed'
                      ? 'bg-[#DC2626]'
                      : event.tone === 'emergency'
                      ? 'bg-[#B91C1C] ring-4 ring-[#FEE2E2]'
                      : event.tone === 'active'
                      ? 'bg-[#11895E]'
                      : 'bg-[#64748B]';

                  return (
                    <li
                      key={event.id}
                      className="relative flex items-start gap-3"
                    >
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute left-[4.5px] top-3.5 bottom-[-22px] w-px bg-[#E2E8F0]"
                        />
                      )}
                      <span
                        className={`mt-1.5 size-[10px] rounded-full shrink-0 ${dotColor}`}
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-[14px] font-semibold leading-5 ${
                            event.tone === 'failed' ||
                            event.tone === 'emergency'
                              ? 'text-[#B91C1C]'
                              : 'text-[#1A202C]'
                          }`}
                        >
                          {event.label}
                        </p>
                        <p className="text-[12.5px] text-[#64748B] leading-4 mt-0.5 tabular-nums">
                          {event.timestamp}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white via-white/85 to-transparent transition-opacity duration-200 ${
                timelineFade.top ? 'opacity-100' : 'opacity-0'
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-white via-white/85 to-transparent transition-opacity duration-200 ${
                timelineFade.bottom ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </div>
        </section>
      </div>

      {/* Prefilled Emergency Call Log Modal */}
      <LogEmergencyCallModal
        isOpen={logModalOpen}
        modalTitle={
          phase === 'emergency-ended' || flowType === 'escalation-112'
            ? 'Log Emergency Coordination Notes'
            : 'Log Coordination Notes'
        }
        initialDate={
          savedCallLog?.date ?? formatDateInput(callEndedAt ?? new Date())
        }
        initialTime={
          savedCallLog?.time ?? formatTimeInput(callEndedAt ?? new Date())
        }
        initialCallReference={
          savedCallLog?.callReference ??
          `${incident.incidentCode} · ${incident.parentName} · Emergency Services (112) (${formatMMSS(callElapsedSec)})`
        }
        initialSummary={
          savedCallLog?.summary ??
          `Incident ${incident.incidentCode} — ${incident.alertType} (${incident.severity}) for ${incident.parentName} (${incident.gender}, ${incident.age} years) at ${incident.lastLocation}. Wearable (${incident.deviceId}) and registered mobile (${incident.parentPhone}) did not connect. Escalated to Emergency Services — 112; dispatch call completed (duration ${formatMMSS(callElapsedSec)}) and incident details relayed.`
        }
        onClose={() => setLogModalOpen(false)}
        onSave={handleSaveCallLog}
      />
    </div>
  );
};
