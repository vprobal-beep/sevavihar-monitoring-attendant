import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardPen,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Navigation,
  Phone,
  PhoneCall,
  PhoneOff,
  PhoneOutgoing,
  RotateCcw,
  Send,
  Smartphone,
  User,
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
  | 'wearable-unanswered'
  | 'wearable-connected'
  | 'wearable-ended'
  | 'mobile'
  | 'mobile-connected'
  | 'mobile-ended'
  | 'mobile-unanswered'
  | 'emergency-dialing'
  | 'emergency-connected'
  | 'emergency-ended';

interface SupervisorMessage {
  id: string;
  sender: 'supervisor' | 'attendant';
  senderName: string;
  text: string;
  timestamp: string;
  isEnquiry?: boolean;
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
const MOBILE_FLOW_WEARABLE_WAIT_SEC = 15;
const AUTO_NEXT_STEP_SEC = 10;
const ANSWER_AFTER_SEC = 5;
const EMERGENCY_DIAL_DURATION_SEC = 4;
const EMERGENCY_MAX_DURATION_SEC = 15;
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
  const [fullscreenMapOpen, setFullscreenMapOpen] = useState(false);
  const [inlineMapZoom, setInlineMapZoom] = useState(1);
  const [modalMapZoom, setModalMapZoom] = useState(1.2);
  const [messages, setMessages] = useState<SupervisorMessage[]>([]);
  const [isChatHighlighted, setIsChatHighlighted] = useState(false);
  const [draftMessage, setDraftMessage] = useState('');
  const [autoCallCancelled, setAutoCallCancelled] = useState(false);
  const [wasWearableCancelled, setWasWearableCancelled] = useState(false);
  const [wasMobileCancelled, setWasMobileCancelled] = useState(false);
  const promptedPhasesRef = useRef<Set<string>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const getOrCreateAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  // Keep Web Audio unlocked on any user gesture inside the alert screen
  useEffect(() => {
    const unlock = () => {
      getOrCreateAudioContext();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [getOrCreateAudioContext]);

  const playIncomingMessageSound = useCallback(() => {
    try {
      const ctx = getOrCreateAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const playTone = (
        freq: number,
        startOffset: number,
        duration: number,
        peakGain: number,
        type: OscillatorType = 'sine'
      ) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(
          peakGain,
          now + startOffset + 0.015
        );
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + startOffset + duration
        );
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };

      // Crisp 3-note incoming supervisor message chime
      playTone(783.99, 0, 0.16, 0.14, 'triangle'); // G5
      playTone(1046.5, 0.11, 0.18, 0.16, 'sine'); // C6
      playTone(1318.51, 0.22, 0.28, 0.15, 'sine'); // E6
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }, [getOrCreateAudioContext]);

  useEffect(() => {
    if (!fullscreenMapOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFullscreenMapOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fullscreenMapOpen]);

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

      const isEmergencyFlow = flowType === 'escalation-112';

      const channelTitle =
        endedPhase === 'wearable-ended'
          ? `Wearable (${incident.deviceId})`
          : endedPhase === 'mobile-ended'
          ? `Mobile (${incident.parentPhone})`
          : 'Emergency Services (112)';

      const defaultSummary =
        endedPhase === 'emergency-ended'
          ? isEmergencyFlow
            ? `Incident ${incident.incidentCode} — ${incident.alertType} (${incident.severity}) for ${incident.parentName} (${incident.gender}, ${incident.age} years) at ${incident.lastLocation}. Wearable (${incident.deviceId}) and registered mobile (${incident.parentPhone}) did not connect. Escalated to Emergency Services — 112; dispatch call completed (duration ${formatMMSS(durationSec)}) and incident details relayed.`
            : `Incident ${incident.incidentCode} — ${incident.alertType} (${incident.severity}) for ${incident.parentName} (${incident.gender}, ${incident.age} years) at ${incident.lastLocation}. Spoke via mobile (${incident.parentPhone}) and escalated to Emergency Services — 112; dispatch call completed (duration ${formatMMSS(durationSec)}) and incident details relayed.`
          : endedPhase === 'wearable-ended'
          ? `False alarm — Verified via wearable (${incident.deviceId}, duration ${formatMMSS(durationSec)}) for ${incident.parentName} (${incident.incidentCode}, ${incident.alertType} — ${incident.severity}) at ${incident.lastLocation}. Spoken directly with parent and verified as false alarm.`
          : `Feeling unwell — Mobile call completed (${incident.parentPhone}, duration ${formatMMSS(durationSec)}) for ${incident.parentName} (${incident.gender}, ${incident.age} years) at ${incident.lastLocation}. Wearable (${incident.deviceId}) did not connect; parent reported feeling unwell and requires Emergency Services (112) dispatch.`;

      setSavedCallLog((prev) => {
        if (prev && (endedPhase !== 'emergency-ended' || hasEditedCallLog)) {
          return prev;
        }
        return {
          date: formatDateInput(now),
          time: formatTimeInput(now),
          callReference: `${incident.incidentCode} · ${incident.parentName} · ${channelTitle} (${formatMMSS(durationSec)})`,
          summary: defaultSummary,
          savedAtLabel: nowLabel,
        };
      });
    },
    [incident, flowType, hasEditedCallLog]
  );

  // Automatic calling & 10s step-escalation sequence (wearable -> mobile; 112 stays manual)
  useEffect(() => {
    if (
      isEndedPhase ||
      phase === 'mobile-unanswered' ||
      (phase === 'wearable-unanswered' && autoCallCancelled)
    ) {
      return;
    }

    if (isConnectedPhase) {
      const timer = window.setInterval(() => {
        setCallElapsedSec((s) =>
          Math.min(EMERGENCY_MAX_DURATION_SEC, s + 1)
        );
      }, 1000);
      return () => window.clearInterval(timer);
    }

    const timer = window.setTimeout(() => {
      // Instance 2: Person answers wearable after ANSWER_AFTER_SEC
      if (
        phase === 'wearable' &&
        flowType === 'wearable-answered' &&
        secondsLeft <= CALL_DURATION_SEC - ANSWER_AFTER_SEC + 1
      ) {
        setPhase('wearable-connected');
        setCallElapsedSec(0);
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
        return;
      }

      if (secondsLeft > 1) {
        setSecondsLeft((s) => s - 1);
        return;
      }

      if (phase === 'wearable') {
        setPhase('wearable-unanswered');
        setSecondsLeft(AUTO_NEXT_STEP_SEC);
      } else if (phase === 'wearable-unanswered') {
        setPhase('mobile');
        setSecondsLeft(CALL_DURATION_SEC);
      } else if (phase === 'mobile') {
        setPhase('mobile-unanswered');
      } else if (phase === 'emergency-dialing') {
        setPhase('emergency-connected');
        setCallElapsedSec(0);
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [
    phase,
    secondsLeft,
    flowType,
    isConnectedPhase,
    isEndedPhase,
    autoCallCancelled,
  ]);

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

  const handleCallWearable = () => {
    setAutoCallCancelled(false);
    setWasWearableCancelled(false);
    setWasMobileCancelled(false);
    setPhase('wearable');
    setSecondsLeft(initialWearableSec);
  };

  const handleCallMobile = () => {
    setAutoCallCancelled(false);
    setWasMobileCancelled(false);
    setPhase('mobile');
    setSecondsLeft(CALL_DURATION_SEC);
  };

  const handleCancelWearableCall = () => {
    setAutoCallCancelled(true);
    setWasWearableCancelled(true);
    setPhase('wearable-unanswered');
  };

  const handleCancelMobileCall = () => {
    setAutoCallCancelled(true);
    setWasMobileCancelled(true);
    setPhase('mobile-unanswered');
  };

  const handleEndActiveCall = () => {
    const targetEnded =
      phase === 'wearable-connected'
        ? 'wearable-ended'
        : phase === 'mobile-connected'
        ? 'mobile-ended'
        : 'emergency-ended';
    endActiveCall(targetEnded, callElapsedSec);
  };

  const handleCall112 = () => {
    setPhase('emergency-dialing');
    setSecondsLeft(EMERGENCY_DIAL_DURATION_SEC);
  };

  const handleSaveCallLog = (
    entry: Omit<EmergencyCallLogEntry, 'savedAtLabel'>
  ) => {
    const savedAtLabel = formatClock(new Date());
    setSavedCallLog({ ...entry, savedAtLabel });
    setHasEditedCallLog(true);
    setLogModalOpen(false);
  };

  // Deliver Supervisor enquiry message with sound and green highlight 3 seconds after Call 112 button appears
  useEffect(() => {
    const hasCall112Button =
      phase === 'mobile-unanswered' || phase === 'mobile-ended';
    if (!hasCall112Button || promptedPhasesRef.current.has(phase)) return;

    const timer = window.setTimeout(() => {
      if (promptedPhasesRef.current.has(phase)) return;
      promptedPhasesRef.current.add(phase);

      const nowLabel = formatClock(new Date());
      const enquiryText =
        phase === 'mobile-unanswered'
          ? `Enquiry on ${incident.incidentCode} (${incident.parentName}): Wearable (${incident.deviceId}) and mobile (${incident.parentPhone}) did not connect. Please confirm if you are dialing 112 for ${incident.lastLocation} or if contact was established.`
          : `Enquiry on ${incident.incidentCode} (${incident.parentName}): Mobile call ended following ${incident.alertType} (${incident.severity}) alert. Please confirm whether 112 emergency dispatch is needed at ${incident.lastLocation} or if the case is ready to complete.`;

      setMessages((prev) => [
        ...prev,
        {
          id: `sup-enquiry-${phase}-${Date.now()}`,
          sender: 'supervisor',
          senderName: 'Vikram Deshmukh',
          text: enquiryText,
          timestamp: nowLabel,
          isEnquiry: true,
        },
      ]);
      setIsChatHighlighted(true);
      playIncomingMessageSound();
    }, 3_000);

    return () => window.clearTimeout(timer);
  }, [phase, incident, playIncomingMessageSound]);

  useEffect(() => {
    if (messages.length === 0) return;
    const rafId = window.requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [messages.length]);

  const handleSendMessage = (overrideText?: string) => {
    const trimmed = (overrideText ?? draftMessage).trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `att-reply-${Date.now()}`,
        sender: 'attendant',
        senderName: 'You',
        text: trimmed,
        timestamp: formatClock(new Date()),
      },
    ]);
    if (overrideText === undefined) {
      setDraftMessage('');
    }
  };

  const wearableTotalSec =
    flowType === 'mobile-answered'
      ? MOBILE_FLOW_WEARABLE_WAIT_SEC
      : CALL_DURATION_SEC;
  const activeDenominator =
    phase === 'wearable'
      ? wearableTotalSec
      : phase === 'wearable-unanswered' || phase === 'mobile-unanswered'
      ? AUTO_NEXT_STEP_SEC
      : CALL_DURATION_SEC;
  const progressPct = Math.max(
    0,
    Math.min(100, (secondsLeft / activeDenominator) * 100)
  );
  const isOffline = incident.deviceStatus === 'Offline';

  type StepStatus =
    | 'upcoming'
    | 'current'
    | 'current-emergency'
    | 'answered'
    | 'missed';

  const wearableStepStatus: StepStatus =
    phase === 'wearable'
      ? 'current'
      : phase === 'wearable-connected' || phase === 'wearable-ended'
      ? 'answered'
      : 'missed';

  const mobileStepStatus: StepStatus =
    phase === 'wearable' ||
    phase === 'wearable-connected' ||
    phase === 'wearable-ended'
      ? 'upcoming'
      : phase === 'wearable-unanswered' || phase === 'mobile'
      ? 'current'
      : phase === 'mobile-connected' || phase === 'mobile-ended'
      ? 'answered'
      : 'missed';

  const emergencyStepStatus: StepStatus =
    phase === 'mobile-unanswered' ||
    phase === 'mobile-ended' ||
    phase === 'emergency-dialing'
      ? 'current-emergency'
      : phase === 'emergency-connected' || phase === 'emergency-ended'
      ? 'answered'
      : 'upcoming';

  const sequenceSteps: { id: string; label: string; status: StepStatus }[] = [
    { id: 'wearable', label: 'Wearable', status: wearableStepStatus },
    { id: 'mobile', label: 'Mobile', status: mobileStepStatus },
    { id: '112', label: 'Call 112', status: emergencyStepStatus },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-6 xl:px-7 py-4 sm:py-5 flex flex-col gap-4 select-none">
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

      {/* 4-Column Active Incident Workspace: Patient Details | Map Card | Call Card | Supervisor Chat */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_245px] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_265px] gap-3.5 xl:gap-4 items-stretch">
        {/* Column 1: Patient Details Card */}
        <section className="bg-white border border-[#E8E8E8] rounded-[12px] p-4 shadow-2xs flex flex-col justify-start h-[510px] overflow-hidden">
          <div>
            {/* Identity Header */}
            <div className="flex items-center gap-3 pb-2.5 border-b border-[#F0F2F1]">
              <div className="size-11 rounded-full border-2 border-[#10B981] bg-[#E8F8F0] flex items-center justify-center text-[#064E3B] shrink-0">
                <User className="w-5.5 h-5.5 stroke-[2]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[21px] font-bold text-[#1A202C] leading-tight truncate">
                  {incident.parentName}
                </h2>
                <p className="text-[15.5px] font-medium text-[#64748B] leading-tight mt-0.5 truncate">
                  {incident.gender} • {incident.age} Years
                </p>
              </div>
            </div>

            {/* Key-Value details */}
            <div className="mt-2 divide-y divide-[#F8FAFC] text-[15px] leading-snug">
              <div className="py-1 flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Phone</span>
                <span className="font-bold text-[#1A202C] tabular-nums">
                  {incident.parentPhone}
                </span>
              </div>
              <div className="py-1 flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Device ID</span>
                <span className="font-semibold text-[#1A202C] tabular-nums">
                  {incident.deviceId}
                </span>
              </div>
              <div className="py-1 flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Status</span>
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    isOffline ? 'text-[#B52217]' : 'text-[#11895E]'
                  }`}
                >
                  <span
                    className={`size-2 rounded-full ${
                      isOffline ? 'bg-[#D62E2E]' : 'bg-[#10B981]'
                    }`}
                  />
                  {incident.deviceStatus}
                </span>
              </div>
              <div className="py-1 flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Battery</span>
                <span className="font-semibold text-[#1A202C] tabular-nums">
                  {incident.battery}%
                </span>
              </div>
              <div className="py-1 flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Last Seen</span>
                <span className="font-semibold text-[#1A202C]">
                  {incident.lastUpdated || '4:26 PM (24 mins ago)'}
                </span>
              </div>
            </div>
          </div>

          {/* Emergency Contacts Section (4 Contacts with larger font, zero scrolling) */}
          <div className="mt-2.5 pt-2.5 border-t border-[#F0F2F1] flex flex-col min-w-0">
            <div className="flex items-center justify-between gap-2 pb-1">
              <h3 className="text-[16px] font-bold text-[#1A202C]">
                Emergency Contacts
              </h3>
              <span className="text-[12px] font-bold text-[#0D6E4B] bg-[#E8F8F0] px-2 py-0.5 rounded-full">
                4 contacts
              </span>
            </div>

            <div className="mt-1.5 space-y-1.5 min-w-0">
              {[
                {
                  name: incident.emergencyContact?.name || 'Amanpreet kaur (Daughter)',
                  phone: incident.emergencyContact?.phone || '+91 82958 86035',
                },
                {
                  name: 'Jaideep Singh (Son)',
                  phone: '+91 89507 16294',
                },
                {
                  name: 'Harjit Kaur (Sister)',
                  phone: '+91 98124 55102',
                },
                {
                  name: 'Dr. Rajesh Verma (Physician)',
                  phone: '+91 94160 33890',
                },
              ].map((contact, idx) => (
                <div
                  key={contact.phone + idx}
                  className="rounded-[8px] border border-[#E8ECE9] bg-[#F8FAFC] hover:bg-[#F0F6F2] py-1 px-2.5 flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="size-7 rounded-full border border-[#C6ECD9] bg-[#E8F8F0] flex items-center justify-center text-[#064E3B] font-bold text-[11px] shrink-0">
                      {getInitials(contact.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-bold text-[#1A202C] truncate leading-tight">
                        {contact.name}
                      </p>
                      <p className="text-[13.5px] font-semibold text-[#0D6E4B] tabular-nums leading-tight mt-0.5 truncate">
                        {contact.phone}
                      </p>
                    </div>
                  </div>

                  <a
                    href={`tel:${contact.phone}`}
                    className="size-7.5 rounded-full bg-white hover:bg-[#EBF7F2] border border-[#DCE5E0] text-[#0D6E4B] flex items-center justify-center transition-colors shadow-2xs shrink-0 cursor-pointer"
                    title={`Call ${contact.name}`}
                    aria-label={`Call ${contact.name}`}
                  >
                    <Phone className="w-3.5 h-3.5 stroke-[2]" aria-hidden="true" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Column 2: Live Location Map Card */}
        <section className="bg-white border border-[#E8E8E8] rounded-[12px] p-4 shadow-2xs flex flex-col justify-between h-[510px] overflow-hidden">
          <div className="flex items-center justify-between gap-2 pb-0.5">
            <h3 className="text-[15px] font-bold text-[#1A202C] flex items-center gap-1.5 min-w-0">
              <MapPin className="w-4 h-4 text-[#0D6E4B] shrink-0" aria-hidden="true" />
              <span className="truncate">Live/Last known location</span>
            </h3>
            <span className="text-[11.5px] font-medium text-[#64748B] shrink-0 whitespace-nowrap">
              Last Updated: {incident.lastUpdated || '4:26 PM'}
            </span>
          </div>

          {/* High-Resolution Live Location Map View */}
          <div className="mt-2.5 flex-1 min-h-[230px] rounded-[10px] overflow-hidden border border-[#DCE5E0] bg-[#ECEFEA] relative w-full group select-none">
            {/* Real Authentic Map Image */}
            <img
              src="/assets/live_location_map.png"
              alt="Live Location Map of Professor Colony, Jagadhri"
              className="w-full h-full object-cover transition-transform duration-300"
              style={{ transform: `scale(${inlineMapZoom})` }}
            />

            {/* Pulsing GPS live indicator over the marker */}
            <div
              className="absolute top-[48%] left-[51%] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              <span className="relative flex size-8 items-center justify-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-60" />
                <span className="relative inline-flex rounded-full size-2.5 bg-red-600 ring-2 ring-white shadow" />
              </span>
            </div>

            {/* Top-Right Floating Controls (Fullscreen button directly on map) */}
            <div className="absolute top-2 right-2 flex flex-col gap-1.5 z-10">
              <button
                type="button"
                onClick={() => setFullscreenMapOpen(true)}
                className="size-7 rounded-full bg-white/95 hover:bg-white text-[#1A202C] hover:text-[#0D6E4B] shadow-sm border border-[#CBD5E1] flex items-center justify-center transition-all cursor-pointer"
                title="Fullscreen Map"
                aria-label="Toggle Fullscreen Map"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Bottom-Right Zoom In/Out Controls */}
            <div className="absolute bottom-2 right-2 flex flex-col rounded-full bg-white/95 shadow-sm border border-[#CBD5E1] overflow-hidden z-10">
              <button
                type="button"
                onClick={() => setInlineMapZoom((z) => Math.min(1.8, +(z + 0.2).toFixed(2)))}
                className="size-6 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-xs border-b border-[#CBD5E1] cursor-pointer"
                title="Zoom In"
                aria-label="Zoom in"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setInlineMapZoom((z) => Math.max(1, +(z - 0.2).toFixed(2)))}
                className="size-6 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-xs cursor-pointer"
                title="Zoom Out"
                aria-label="Zoom out"
              >
                -
              </button>
            </div>

            {/* Bottom-Left Live GPS Badge */}
            <div className="absolute bottom-2 left-2 z-10 bg-white/95 backdrop-blur-xs px-2 py-0.5 rounded-[4px] border border-[#CBD5E1] text-[10px] font-semibold text-[#0F172A] flex items-center gap-1 shadow-2xs">
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>GPS Live</span>
            </div>
          </div>

          {/* Location address & Accuracy info */}
          <div className="mt-2.5 flex items-start justify-between gap-2 text-left">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-[#1A202C] leading-snug line-clamp-2">
                {incident.lastLocation || '26E, Professor Colony, Krishna Colony, Prem Colony, Jagadhri, Haryana 135001, India'}
              </p>
              <p className="text-[11.5px] text-[#64748B] mt-0.5">
                Jagadhri, Haryana, 135001
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="block text-[12.5px] font-bold text-[#0D6E4B] leading-tight">
                Accuracy: 18m
              </span>
              <span className="block text-[11px] text-[#64748B] mt-0.5">
                Source: GPS
              </span>
            </div>
          </div>
        </section>

        {/* Column 3: Emergency Communication Call Card */}
        <section className="bg-white border border-[#E8E8E8] rounded-[12px] p-4 xl:p-5 flex flex-col items-center justify-between text-center shadow-2xs h-[510px] overflow-hidden">
          {/* Top 3-Step Call Sequence Progress Bar */}
          <div
            aria-label="Call escalation sequence"
            className="w-full pb-2 shrink-0"
          >
            <div className="flex items-start justify-between w-full max-w-[320px] mx-auto">
              {sequenceSteps.map((step, idx) => {
                const isLast = idx === sequenceSteps.length - 1;
                const connectorFilled =
                  idx === 0
                    ? mobileStepStatus !== 'upcoming'
                    : emergencyStepStatus !== 'upcoming';

                return (
                  <React.Fragment key={step.id}>
                    <div className="flex flex-col items-center shrink-0 min-w-[60px]">
                      <div
                        className={`size-7 rounded-full flex items-center justify-center text-[12px] font-bold transition-all duration-200 ${
                          step.status === 'answered'
                            ? 'bg-[#11895E] text-white'
                            : step.status === 'missed'
                            ? 'bg-[#FFF8EC] border border-[#F2D9AC] text-[#B75000]'
                            : step.status === 'current-emergency'
                            ? 'bg-[#DC2626] text-white ring-4 ring-[#DC2626]/15'
                            : step.status === 'current'
                            ? 'bg-[#064E3B] text-white ring-4 ring-[#064E3B]/15'
                            : 'bg-[#F1F5F9] border border-[#E2E8F0] text-[#94A3B8]'
                        }`}
                      >
                        {step.status === 'answered' ? (
                          <Check
                            className="w-3.5 h-3.5 stroke-[2.75]"
                            aria-hidden="true"
                          />
                        ) : step.status === 'missed' ? (
                          <X
                            className="w-3.5 h-3.5 stroke-[2.5]"
                            aria-hidden="true"
                          />
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </div>
                      <span
                        className={`mt-1 text-[11.5px] leading-tight whitespace-nowrap ${
                          step.status === 'current-emergency'
                            ? 'font-bold text-[#B91C1C]'
                            : step.status === 'current'
                            ? 'font-bold text-[#064E3B]'
                            : step.status === 'answered'
                            ? 'font-semibold text-[#11895E]'
                            : step.status === 'missed'
                            ? 'font-semibold text-[#B75000]'
                            : 'font-medium text-[#94A3B8]'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>

                    {!isLast && (
                      <div className="flex-1 h-[2px] rounded-full bg-[#EDF2F7] mt-[13px] mx-1 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-[#94A3B8] transition-all duration-300 ${
                            connectorFilled ? 'w-full' : 'w-0'
                          }`}
                        />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {phase === 'wearable' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div className="size-24 rounded-full bg-[#E6F4EA]/60 flex items-center justify-center shrink-0">
                <div className="size-[72px] rounded-full bg-[#E2F4F1] border border-[#C6ECD9] flex items-center justify-center text-[#064E3B] sv-standby-ring">
                  <Watch className="w-8 h-8 stroke-[1.75]" aria-hidden="true" />
                </div>
              </div>

              <h3 className="mt-5 text-[23px] sm:text-[25px] font-bold text-[#1A202C] leading-7">
                Calling wearable...
              </h3>

              <p className="mt-1.5 text-[15.5px] font-medium text-[#64748B] leading-5">
                Waiting for the person to answer
              </p>

              <div className="mt-4 text-[42px] sm:text-[44px] font-bold text-[#064E3B] leading-none tracking-tight tabular-nums">
                {formatMMSS(secondsLeft)}
              </div>

              <div className="mt-3.5 w-[240px] max-w-full h-[6px] rounded-full bg-[#DCE6E1] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#064E3B] transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <button
                type="button"
                onClick={handleCancelWearableCall}
                className="mt-5 h-10 px-5 rounded-full border border-[#F7C5C5] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Cancel Call</span>
              </button>
            </div>
          )}

          {phase === 'wearable-unanswered' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-1">
              <div className="size-16 sm:size-18 rounded-full bg-[#E6F4EA]/70 flex items-center justify-center shrink-0">
                <div className="size-12 sm:size-14 rounded-full bg-[#E2F4F1] border border-[#C6ECD9] flex items-center justify-center text-[#064E3B]">
                  <Smartphone
                    className="w-6 h-6 sm:w-7 sm:h-7 stroke-[1.75]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-3 text-[21px] sm:text-[22px] font-bold text-[#1A202C] leading-snug">
                {wasWearableCancelled
                  ? 'Wearable Call Cancelled'
                  : 'Wearable Unanswered'}
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1 text-[14px] font-semibold text-[#B75000] leading-5"
              >
                {wasWearableCancelled
                  ? `Call to ${incident.deviceId} cancelled`
                  : `Device ${incident.deviceId} did not answer`}
              </p>

              {autoCallCancelled ? (
                <div className="mt-3.5 w-full max-w-[300px] rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-center">
                  <p className="text-[13.5px] font-semibold text-[#475569]">
                    Call cancelled
                  </p>
                </div>
              ) : (
                <div className="mt-3.5 w-full max-w-[300px] rounded-[12px] border border-[#DCE5E0] bg-[#F8FAFC] px-3.5 py-2.5 text-center">
                  <p className="text-[13.5px] font-semibold text-[#1A202C]">
                    Calling Mobile
                  </p>
                  <div className="mt-2 w-full h-[5px] rounded-full bg-[#DCE6E1] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#064E3B] transition-all duration-1000 ease-linear"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-4 w-full max-w-[300px] space-y-2">
                <div className="flex items-center gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={handleCallWearable}
                    className="flex-1 h-10.5 px-3 rounded-full border border-[#DCE5E0] bg-white hover:bg-[#F8FAFC] text-[#1A202C] text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw
                      className="w-4 h-4 shrink-0 text-[#064E3B]"
                      aria-hidden="true"
                    />
                    <span>Retry Wearable</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCallMobile}
                    className="flex-1 h-10.5 px-3 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                  >
                    <Smartphone
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Call Mobile</span>
                  </button>
                </div>

                {autoCallCancelled && (
                  <button
                    type="button"
                    onClick={onComplete}
                    className="w-full h-9 px-4 rounded-full border border-[#DCE5E0] bg-white hover:bg-[#F5F8F7] text-[#064E3B] text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CheckCircle2
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Mark Complete</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {phase === 'mobile' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div className="size-24 rounded-full bg-[#E6F4EA]/60 flex items-center justify-center shrink-0">
                <div className="size-[72px] rounded-full bg-[#E2F4F1] border border-[#C6ECD9] flex items-center justify-center text-[#064E3B] sv-standby-ring">
                  <Smartphone
                    className="w-8 h-8 stroke-[1.75]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-5 text-[23px] sm:text-[25px] font-bold text-[#1A202C] leading-7">
                Calling mobile...
              </h3>

              <p className="mt-1.5 text-[15.5px] font-medium text-[#64748B] leading-5 tabular-nums">
                Dialing {incident.parentPhone}
              </p>

              <div className="mt-4 text-[42px] sm:text-[44px] font-bold text-[#064E3B] leading-none tracking-tight tabular-nums">
                {formatMMSS(secondsLeft)}
              </div>

              <div className="mt-3.5 w-[240px] max-w-full h-[6px] rounded-full bg-[#DCE6E1] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#064E3B] transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <button
                type="button"
                onClick={handleCancelMobileCall}
                className="mt-5 h-10 px-5 rounded-full border border-[#F7C5C5] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Cancel Call</span>
              </button>
            </div>
          )}

          {phase === 'mobile-unanswered' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-1">
              <div className="size-15 rounded-full bg-[#FEF0F0] flex items-center justify-center shrink-0">
                <div className="size-11 rounded-full bg-white border border-[#F7C5C5] flex items-center justify-center text-[#B91C1C]">
                  <PhoneOff
                    className="w-5 h-5 stroke-[1.75]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-2.5 text-[20px] sm:text-[21px] font-bold text-[#1A202C] leading-snug">
                {wasMobileCancelled
                  ? 'Mobile Call Cancelled'
                  : 'No Answer Received'}
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-0.5 text-[14px] font-semibold text-[#B91C1C] leading-5"
              >
                {wasMobileCancelled
                  ? 'Call stopped — Escalate or retry manually'
                  : 'Wearable & Mobile — Not Connected'}
              </p>

              <div className="mt-3 w-full max-w-[340px] space-y-4">
                <div className="w-full rounded-[12px] border border-[#F7C5C5] bg-[#FEF2F2] p-3 text-left">
                  <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#B91C1C]">
                    <AlertTriangle
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Emergency escalation required</span>
                  </div>
                  <p className="mt-1.5 text-[13.5px] text-[#7F1D1D] leading-[1.45]">
                    Neither wearable ({incident.deviceId}) nor mobile (
                    {incident.parentPhone}) answered. Call 112 to dispatch
                    assistance.
                  </p>
                </div>

                <div className="space-y-2 w-full">
                  <div className="flex items-center gap-2.5 w-full">
                    <button
                      type="button"
                      onClick={handleCall112}
                      className="h-[42px] px-3.5 xl:px-4 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[13.5px] xl:text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <PhoneCall
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Call 112</span>
                    </button>
                    <button
                      type="button"
                      onClick={onComplete}
                      className="flex-1 h-[42px] px-3 xl:px-4 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-[13.5px] xl:text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap min-w-0"
                    >
                      <CheckCircle2
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Mark Complete</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCallMobile}
                    className="w-full h-9 px-4 rounded-full border border-[#DCE5E0] bg-white hover:bg-[#F8FAFC] text-[#1A202C] text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw
                      className="w-3.5 h-3.5 shrink-0 text-[#064E3B]"
                      aria-hidden="true"
                    />
                    <span>Retry Mobile</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {phase === 'emergency-dialing' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div className="size-24 rounded-full bg-[#FEF0F0] flex items-center justify-center">
                <div className="size-[72px] rounded-full bg-[#FEE2E2] border border-[#F7C5C5] flex items-center justify-center text-[#B91C1C] sv-pin-pulse">
                  <PhoneOutgoing
                    className="w-8 h-8 stroke-[1.8]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-5 text-[22px] sm:text-[24px] font-bold text-[#B91C1C] leading-7">
                Calling Emergency Services — 112
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-2 text-[15.5px] font-semibold text-[#1A202C] leading-5"
              >
                Connecting to emergency dispatch...
              </p>

              <p className="mt-1 text-[14.5px] text-[#64748B] leading-5">
                Escalating SOS dispatch for {incident.lastLocation}
              </p>
            </div>
          )}

          {isConnectedPhase && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-2">
              <div className="size-20 rounded-full bg-[#E6F4EA]/70 flex items-center justify-center shrink-0">
                <div className="size-[62px] rounded-full bg-[#E2F4F1] border border-[#C6ECD9] flex items-center justify-center text-[#064E3B] sv-standby-ring">
                  {phase === 'wearable-connected' ? (
                    <Watch className="w-7 h-7 stroke-[1.8]" aria-hidden="true" />
                  ) : phase === 'mobile-connected' ? (
                    <Smartphone
                      className="w-7 h-7 stroke-[1.8]"
                      aria-hidden="true"
                    />
                  ) : (
                    <PhoneCall
                      className="w-7 h-7 stroke-[1.8]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>

              <h3 className="mt-4 text-[21px] sm:text-[23px] font-bold text-[#1A202C] leading-7">
                {phase === 'wearable-connected'
                  ? `Wearable — ${incident.deviceId}`
                  : phase === 'mobile-connected'
                  ? `Mobile — ${incident.parentPhone}`
                  : 'Emergency Services — 112'}
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1 inline-flex items-center gap-2 text-[15.5px] font-semibold text-[#0D6E4B] leading-5"
              >
                <span className="size-2 rounded-full bg-[#11895E]" />
                <span>Call in progress</span>
              </p>

              <div className="mt-3.5 text-[40px] sm:text-[42px] font-bold text-[#064E3B] leading-none tracking-tight tabular-nums">
                {formatMMSS(callElapsedSec)}
              </div>

              {/* Subtle active call audio waveform indicator */}
              <div
                aria-hidden="true"
                className="mt-3 flex items-center justify-center gap-1.5 h-6"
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
                className="mt-5 h-11 px-7 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[15.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <PhoneOff className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
                <span>End Call</span>
              </button>
            </div>
          )}

          {isEndedPhase && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-1 overflow-hidden">
              <div className="size-16 rounded-full bg-[#F1F5F9] flex items-center justify-center shrink-0">
                <div className="size-12 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-[#475569]">
                  <Phone
                    className="w-5.5 h-5.5 stroke-[1.75]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-2.5 text-[21px] sm:text-[22px] font-bold text-[#1A202C] leading-snug">
                {phase === 'wearable-ended'
                  ? 'Wearable Call Completed'
                  : phase === 'mobile-ended'
                  ? 'Mobile Call Completed'
                  : 'Emergency Call Completed'}
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1 text-[15.5px] font-semibold text-[#64748B] leading-5"
              >
                Call ended
              </p>

              {savedCallLog ? (
                <div className="mt-3 w-full max-w-[340px] space-y-5">
                  <div
                    className={`w-full rounded-[12px] border p-3 text-left ${
                      phase === 'mobile-ended'
                        ? 'border-[#F7C5C5] bg-[#FEF2F2]'
                        : 'border-[#C6ECD9] bg-[#F4FBF7]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[14.5px] font-bold ${
                          phase === 'mobile-ended'
                            ? 'text-[#B91C1C]'
                            : 'text-[#0D6E4B]'
                        }`}
                      >
                        {phase === 'mobile-ended' ? (
                          <AlertTriangle
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <CheckCircle2
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {hasEditedCallLog ? 'Call log saved' : 'Call log ready'}
                        </span>
                      </span>
                      <span
                        className={`text-[13px] tabular-nums ${
                          phase === 'mobile-ended'
                            ? 'text-[#B91C1C]/80'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {savedCallLog.date} · {savedCallLog.time}
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-[14px] leading-[1.45] line-clamp-2 ${
                        phase === 'mobile-ended'
                          ? 'text-[#7F1D1D]'
                          : 'text-[#1A202C]'
                      }`}
                    >
                      {savedCallLog.summary}
                    </p>
                    <button
                      type="button"
                      onClick={() => setLogModalOpen(true)}
                      className={`mt-2.5 h-8 px-3.5 rounded-full border bg-white text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        phase === 'mobile-ended'
                          ? 'border-[#F7C5C5] hover:bg-[#FEF0F0] text-[#B91C1C]'
                          : 'border-[#DCE5E0] hover:bg-[#F5F8F7] text-[#064E3B]'
                      }`}
                    >
                      <ClipboardPen className="w-4 h-4" aria-hidden="true" />
                      <span>View Log</span>
                    </button>
                  </div>

                  {phase === 'mobile-ended' ? (
                    <div className="flex items-center gap-2.5 w-full">
                      <button
                        type="button"
                        onClick={handleCall112}
                        className="h-[44px] px-3.5 xl:px-4 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[13.5px] xl:text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <PhoneCall
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Call 112</span>
                      </button>
                      <button
                        type="button"
                        onClick={onComplete}
                        className="flex-1 h-[44px] px-3 xl:px-4 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-[13.5px] xl:text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap min-w-0"
                      >
                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Mark Complete</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onComplete}
                      className="w-full h-[44px] px-5 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2
                        className="w-4.5 h-4.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {phase === 'emergency-ended' ||
                        flowType === 'escalation-112'
                          ? 'Mark as Complete'
                          : 'Mark as Resolved'}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-5 w-full max-w-[340px] flex flex-col items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => setLogModalOpen(true)}
                    className="w-full h-11 px-4 rounded-full border border-[#DCE5E0] bg-white hover:bg-[#F5F8F7] text-[#064E3B] text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ClipboardPen
                      className="w-4.5 h-4.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Log Call Details</span>
                  </button>
                  {phase === 'mobile-ended' ? (
                    <div className="flex items-center gap-2.5 w-full">
                      <button
                        type="button"
                        onClick={handleCall112}
                        className="h-11 px-3.5 xl:px-4 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[13.5px] xl:text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <PhoneCall
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Call 112</span>
                      </button>
                      <button
                        type="button"
                        onClick={onComplete}
                        className="flex-1 h-11 px-3 xl:px-4 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-[13.5px] xl:text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap min-w-0"
                      >
                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Mark Complete</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onComplete}
                      className="w-full h-11 px-5 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2
                        className="w-4.5 h-4.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {phase === 'emergency-ended' ||
                        flowType === 'escalation-112'
                          ? 'Mark as Complete'
                          : 'Mark as Resolved'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="h-1" />
        </section>

        {/* Right Card: Permanent Supervisor Chat Box (Highlighted only when Call 112 supervisor message arrives) */}
        <section
          aria-label="Supervisor Messages"
          className={`bg-white rounded-[12px] p-4 flex flex-col h-[510px] overflow-hidden border transition-all duration-300 ${
            isChatHighlighted
              ? 'border-[#A7DFC0] ring-2 ring-[#11895E]/20 shadow-[0_20px_44px_-10px_rgba(17,137,94,0.28),0_10px_22px_-6px_rgba(15,23,42,0.16)]'
              : 'border-[#E8E8E8] shadow-2xs'
          }`}
        >
          {/* Message Box Header */}
          <div className="pb-3 border-b border-[#F0F2F1] shrink-0">
            <h2 className="text-[15.5px] font-bold text-[#1A202C] leading-tight truncate">
              Vikram Deshmukh
            </h2>
            <p className="text-[12px] font-medium text-[#64748B] leading-tight mt-0.5 truncate">
              Supervisor
            </p>
          </div>

          {/* Messages Thread */}
          <div className="flex-1 min-h-0 overflow-y-auto sv-timeline-scroll py-3 pr-1 space-y-3 select-text">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-3">
                <span className="size-11 rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-2.5">
                  <MessageSquare className="w-5 h-5" aria-hidden="true" />
                </span>
                <p className="text-[13.5px] font-bold text-[#1A202C]">
                  No messages yet
                </p>
                <p className="text-[12px] text-[#64748B] mt-1 leading-relaxed">
                  Messages from your supervisor regarding {incident.incidentCode}{' '}
                  will appear here.
                </p>
              </div>
            ) : (
              messages.map((msg) =>
                msg.sender === 'supervisor' ? (
                  <div key={msg.id} className="sv-msg-enter flex flex-col items-start">
                    <div className="w-full rounded-[12px] rounded-tl-[4px] border border-[#C6ECD9] bg-[#F4FBF7] px-3 py-2.5 text-[12.5px] leading-[1.45] text-[#1A202C] shadow-2xs">
                      {msg.text}
                    </div>
                    <span className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>
                ) : (
                  <div key={msg.id} className="sv-msg-enter flex flex-col items-end">
                    <div className="max-w-[90%] rounded-[12px] rounded-tr-[4px] bg-[#064E3B] text-white px-3 py-2 text-[12.5px] leading-[1.45] shadow-2xs">
                      {msg.text}
                    </div>
                    <span className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>
                )
              )
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Replies (only shown once a supervisor message arrives) + Composer */}
          <div className="pt-2.5 border-t border-[#F0F2F1] shrink-0 space-y-2">
            {messages.some((m) => m.sender === 'supervisor') && (
              <div className="sv-msg-enter flex flex-wrap gap-1.5">
                {[
                  'Calling 112 now',
                  'Contacting family',
                  'False alarm',
                ].map((quickText) => (
                  <button
                    key={quickText}
                    type="button"
                    onClick={() => handleSendMessage(quickText)}
                    className="h-6.5 px-2.5 rounded-full border border-[#DCE5E0] bg-[#F8FAFC] hover:bg-[#E8F8F0] hover:border-[#11895E]/40 text-[11px] font-semibold text-[#064E3B] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {quickText}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={draftMessage}
                onChange={(e) => setDraftMessage(e.target.value)}
                placeholder="Reply to supervisor..."
                aria-label="Reply to supervisor"
                className="flex-1 min-w-0 h-9 px-3.5 rounded-full border border-[#DCE5E0] bg-[#F8FAFC] text-[12.5px] text-[#1A202C] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#11895E] focus:bg-white transition-colors"
              />
              <button
                type="submit"
                disabled={!draftMessage.trim()}
                aria-label="Send reply"
                className="size-9 rounded-full bg-[#064E3B] hover:bg-[#053E2F] disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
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

      {/* Fullscreen Map Modal */}
      {fullscreenMapOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen Location Map"
          className="fixed inset-0 z-[160] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setFullscreenMapOpen(false)}
        >
          <div
            className="bg-white rounded-[16px] shadow-2xl border border-[#DCE5E0] w-full max-w-5xl h-[86vh] flex flex-col overflow-hidden relative animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span className="size-9 rounded-full bg-[#E8F8F0] border border-[#C6ECD9] flex items-center justify-center text-[#064E3B] shrink-0">
                  <MapPin className="w-5 h-5 text-[#0D6E4B]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[17px] font-bold text-[#1A202C] truncate">
                      Live GPS Location — {incident.parentName}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F8F0] text-[#0D6E4B] text-[12px] font-bold shrink-0">
                      <span className="size-1.5 rounded-full bg-[#10B981] animate-pulse" />
                      Live Signal
                    </span>
                  </div>
                  <p className="text-[13px] text-[#64748B] truncate mt-0.5">
                    {incident.lastLocation} · Accuracy: 18m (GPS)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setFullscreenMapOpen(false)}
                  className="h-9 px-4 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-[#1E293B] text-[13.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Minimize2 className="w-4 h-4" />
                  <span>Exit Fullscreen</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreenMapOpen(false)}
                  className="size-9 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Map View */}
            <div className="flex-1 relative bg-[#E9EBE6] overflow-hidden flex items-center justify-center select-none">
              <img
                src="/assets/live_location_map.png"
                alt="Expanded Live Location Map"
                className="w-full h-full object-cover transition-transform duration-300"
                style={{ transform: `scale(${modalMapZoom})` }}
              />

              {/* Pulsing GPS live indicator over the marker */}
              <div
                className="absolute top-[48%] left-[51%] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              >
                <span className="relative flex size-14 items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-60" />
                  <span className="relative inline-flex rounded-full size-4 bg-red-600 ring-4 ring-white shadow-lg" />
                </span>
              </div>

              {/* Floating Live Coordinates & Patient Card Overlay */}
              <div className="absolute top-4 left-4 z-20 bg-white/95 backdrop-blur-xs rounded-[10px] border border-[#CBD5E1] p-3 shadow-lg max-w-xs text-left">
                <p className="text-[11.5px] font-bold text-[#64748B] uppercase tracking-wide">
                  Device Location Status
                </p>
                <p className="text-[14px] font-bold text-[#1A202C] mt-0.5">
                  30.1691° N, 77.3005° E
                </p>
                <div className="mt-2 pt-2 border-t border-[#F1F5F9] space-y-1 text-[12.5px]">
                  <div className="flex justify-between text-[#64748B]">
                    <span>Device:</span>
                    <span className="font-semibold text-[#1A202C]">{incident.deviceId}</span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>Battery:</span>
                    <span className="font-semibold text-[#1A202C]">{incident.battery}% (Online)</span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>Last Update:</span>
                    <span className="font-semibold text-[#1A202C]">{incident.lastUpdated || '4:26 PM (24 mins ago)'}</span>
                  </div>
                </div>
              </div>

              {/* Floating Zoom & Center Controls */}
              <div className="absolute bottom-4 right-4 z-20 flex flex-col items-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalMapZoom(1.2)}
                  className="h-8 px-3.5 rounded-full bg-white/95 hover:bg-white text-[#1A202C] shadow-md border border-[#E2E8F0] text-[12px] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#0D6E4B]" />
                  <span>Center Device</span>
                </button>
                <div className="flex flex-col rounded-full bg-white/95 shadow-md border border-[#E2E8F0] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setModalMapZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
                    className="size-9 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-lg border-b border-[#E2E8F0] cursor-pointer"
                    title="Zoom In"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalMapZoom((z) => Math.max(0.9, +(z - 0.25).toFixed(2)))}
                    className="size-9 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-lg cursor-pointer"
                    title="Zoom Out"
                  >
                    -
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
