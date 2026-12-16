import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BatteryMedium,
  Check,
  CheckCircle2,
  ClipboardPen,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Minus,
  Navigation,
  Phone,
  PhoneCall,
  PhoneOff,
  PhoneOutgoing,
  Send,
  Share2,
  Smartphone,
  Sparkles,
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

export interface EmergencyContactItem {
  name: string;
  relation: string;
  phone: string;
}

export interface ActiveIncidentDetails extends IncomingAlertData {
  incidentCode: string;
  flowType?: IncidentFlowType;
  battery: number;
  lastUpdated: string;
  fullAddress?: string;
  coordinates?: string;
  emergencyContact: {
    name: string;
    phone: string;
  };
  emergencyContacts?: EmergencyContactItem[];
  receivedAtLabel: string;
  acceptedAtLabel: string;
}

type CallPhase =
  | 'wearable'
  | 'wearable-no-answer'
  | 'wearable-cancelled'
  | 'wearable-connected'
  | 'wearable-ended'
  | 'mobile'
  | 'mobile-connected'
  | 'mobile-ended'
  | 'mobile-unanswered'
  | 'emergency-dialing'
  | 'emergency-cancelled'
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

function formatShortTime(label: string): string {
  const match = label.match(/^(\d{1,2}:\d{2})(?::\d{2})?\s*(AM|PM)$/i);
  if (match) {
    return `${match[1]} ${match[2].toUpperCase()}`;
  }
  return label;
}

function formatCompactTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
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
  designVersion?: 'v1' | 'v2' | 'v3' | 'v4';
}

const CALL_DURATION_SEC = 15;
const MOBILE_FLOW_WEARABLE_WAIT_SEC = 15;
const ANSWER_AFTER_SEC = 5;
const NO_ANSWER_PAUSE_SEC = 2;
const EMERGENCY_DIAL_DURATION_SEC = 4;
const EMERGENCY_MAX_DURATION_SEC = 300;
const TOTAL_SLA_SEC = 15 * 60; // 15:00 SLA window

const DISPATCH_CHECKLIST = [
  'Read out the incident and member profile',
  'Share the live location link with dispatch',
  'Note the ambulance ETA in the closing note',
];

export const ActiveIncidentView: React.FC<ActiveIncidentViewProps> = ({
  incident,
  onComplete,
  designVersion = 'v4',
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
  const [callAnsweredAt, setCallAnsweredAt] = useState<Date | null>(null);
  const [completedCallDurationSec, setCompletedCallDurationSec] = useState(0);
  const [callEndedAt, setCallEndedAt] = useState<Date | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [savedCallLog, setSavedCallLog] =
    useState<EmergencyCallLogEntry | null>(null);
  const [hasEditedCallLog, setHasEditedCallLog] = useState(false);
  const [fullscreenMapOpen, setFullscreenMapOpen] = useState(false);
  const [inlineMapZoom, setInlineMapZoom] = useState(1);
  const [modalMapZoom, setModalMapZoom] = useState(1.2);
  const [locationCopied, setLocationCopied] = useState(false);
  const [checkedDispatchItems, setCheckedDispatchItems] = useState<number[]>(
    []
  );
  const [messages, setMessages] = useState<SupervisorMessage[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [isV4ChatDocked, setIsV4ChatDocked] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isChatHighlighted, setIsChatHighlighted] = useState(false);
  const [draftMessage, setDraftMessage] = useState('');
  const [wasMobileCancelled, setWasMobileCancelled] = useState(false);
  const [wearableOutcome, setWearableOutcome] = useState<
    'none' | 'skipped' | 'cancelled' | 'no-answer' | 'answered'
  >('none');
  const [mobileOutcome, setMobileOutcome] = useState<
    'none' | 'skipped' | 'cancelled' | 'no-answer' | 'answered'
  >('none');
  const [emergencyOutcome, setEmergencyOutcome] = useState<
    'none' | 'cancelled' | 'connected'
  >('none');
  const [isMarkedResolved, setIsMarkedResolved] = useState(false);
  const promptedPhasesRef = useRef<Set<string>>(new Set());

  const handleMarkResolved = () => {
    if (isMarkedResolved) return;
    setIsMarkedResolved(true);
  };
  const chatOpenRef = useRef(chatOpen);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const isChatVisible =
      chatOpen || (designVersion === 'v4' && isV4ChatDocked);
    chatOpenRef.current = isChatVisible;
    if (isChatVisible) {
      setUnreadCount(0);
      setIsChatHighlighted(false);
    }
  }, [chatOpen, designVersion, isV4ChatDocked]);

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

      playTone(783.99, 0, 0.16, 0.14, 'triangle');
      playTone(1046.5, 0.11, 0.18, 0.16, 'sine');
      playTone(1318.51, 0.22, 0.28, 0.15, 'sine');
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
      setCompletedCallDurationSec(durationSec);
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
          ? `False alarm — Verified via wearable (${incident.deviceId}, duration ${formatMMSS(durationSec)}) for ${incident.parentName} (${incident.incidentCode}, ${incident.alertType} — ${incident.severity}) at ${incident.lastLocation}. Spoken directly with member and verified as false alarm.`
          : `Feeling unwell — Mobile call completed (${incident.parentPhone}, duration ${formatMMSS(durationSec)}) for ${incident.parentName} (${incident.gender}, ${incident.age} years) at ${incident.lastLocation}. Wearable (${incident.deviceId}) did not connect; member reported feeling unwell and requires Emergency Services (112) dispatch.`;

      setSavedCallLog((prev) => {
        if (prev && (endedPhase !== 'emergency-ended' || hasEditedCallLog)) {
          return prev;
        }
        return {
          date: formatDateInput(now),
          time: formatTimeInput(now),
          callReference: `${incident.incidentCode} · ${incident.parentName} · ${channelTitle} (${formatMMSS(durationSec)})`,
          summary: defaultSummary,
          isFalsePositive: /\bfalse\s+alarm\b/i.test(defaultSummary),
          savedAtLabel: nowLabel,
        };
      });
    },
    [incident, flowType, hasEditedCallLog]
  );

  // Automatic calling & 10s step-escalation sequence (wearable -> mobile; 112 stays manual)
  useEffect(() => {
    if (
      isMarkedResolved ||
      isEndedPhase ||
      phase === 'wearable-cancelled' ||
      phase === 'mobile-unanswered' ||
      phase === 'emergency-cancelled'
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
        setWearableOutcome('answered');
        setPhase('wearable-connected');
        setCallAnsweredAt(new Date());
        setCallElapsedSec(0);
        return;
      }

      // Instance 3: Person answers registered mobile after ANSWER_AFTER_SEC
      if (
        phase === 'mobile' &&
        flowType === 'mobile-answered' &&
        secondsLeft <= CALL_DURATION_SEC - ANSWER_AFTER_SEC + 1
      ) {
        setMobileOutcome('answered');
        setPhase('mobile-connected');
        setCallAnsweredAt(new Date());
        setCallElapsedSec(0);
        return;
      }

      if (secondsLeft > 1) {
        setSecondsLeft((s) => s - 1);
        return;
      }

      if (phase === 'wearable') {
        setWearableOutcome('no-answer');
        setPhase('wearable-no-answer');
        setSecondsLeft(NO_ANSWER_PAUSE_SEC);
      } else if (phase === 'wearable-no-answer') {
        setMobileOutcome('none');
        setPhase('mobile');
        setSecondsLeft(CALL_DURATION_SEC);
      } else if (phase === 'mobile') {
        setMobileOutcome('no-answer');
        setPhase('mobile-unanswered');
      } else if (phase === 'emergency-dialing') {
        setEmergencyOutcome('connected');
        setPhase('emergency-connected');
        setCallAnsweredAt(new Date());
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
    isMarkedResolved,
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
    setWearableOutcome('none');
    setWasMobileCancelled(false);
    setPhase('wearable');
    setSecondsLeft(initialWearableSec);
  };

  const handleSkipWearableToMobile = () => {
    setWearableOutcome('skipped');
    setWasMobileCancelled(false);
    setMobileOutcome('none');
    setPhase('mobile');
    setSecondsLeft(CALL_DURATION_SEC);
  };

  const handleCallMobile = () => {
    if (wearableOutcome === 'none') {
      setWearableOutcome('skipped');
    }
    setWasMobileCancelled(false);
    setMobileOutcome('none');
    setPhase('mobile');
    setSecondsLeft(CALL_DURATION_SEC);
  };

  const handleCancelWearableCall = () => {
    setWearableOutcome('cancelled');
    setPhase('wearable-cancelled');
  };

  const handleCancelMobileCall = () => {
    setWasMobileCancelled(true);
    setMobileOutcome('cancelled');
    setPhase('mobile-unanswered');
  };

  const handleCancel112Call = () => {
    setEmergencyOutcome('cancelled');
    setPhase('emergency-cancelled');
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
    if (wearableOutcome === 'none') {
      setWearableOutcome('skipped');
    }
    if (mobileOutcome === 'none') {
      setMobileOutcome('skipped');
    }
    setEmergencyOutcome('none');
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

  const handleShareLocation = () => {
    const coords = incident.coordinates ?? '30.1691° N, 77.3005° E';
    const address = incident.fullAddress ?? incident.lastLocation;
    const shareText = `${incident.parentName} (${incident.incidentCode}) — ${address} (${coords})`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    setLocationCopied(true);
    window.setTimeout(() => setLocationCopied(false), 2400);
  };

  const toggleDispatchChecklistItem = (index: number) => {
    setCheckedDispatchItems((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  // Deliver Supervisor enquiry message with sound 3 seconds after Call 112 stage is reached
  useEffect(() => {
    const hasCall112Stage =
      phase === 'mobile-unanswered' ||
      phase === 'mobile-ended' ||
      phase === 'emergency-connected';
    if (!hasCall112Stage || promptedPhasesRef.current.has('supervisor-enquiry'))
      return;

    const timer = window.setTimeout(() => {
      if (promptedPhasesRef.current.has('supervisor-enquiry')) return;
      promptedPhasesRef.current.add('supervisor-enquiry');

      const nowLabel = formatClock(new Date());
      const enquiryText =
        phase === 'mobile-ended'
          ? `Enquiry on ${incident.incidentCode} (${incident.parentName}): Mobile call ended following ${incident.alertType} (${incident.severity}) alert. Please confirm whether 112 emergency dispatch is needed at ${incident.lastLocation} or if the case is ready to resolve.`
          : `Enquiry on ${incident.incidentCode} (${incident.parentName}): Wearable (${incident.deviceId}) and mobile (${incident.parentPhone}) did not connect. Please confirm if you are dispatching 112 to ${incident.lastLocation} or if contact was established.`;

      setMessages((prev) => [
        ...prev,
        {
          id: `sup-enquiry-${Date.now()}`,
          sender: 'supervisor',
          senderName: 'Vikram Deshmukh',
          text: enquiryText,
          timestamp: nowLabel,
          isEnquiry: true,
        },
      ]);
      if (!chatOpenRef.current) {
        setUnreadCount((c) => c + 1);
        setIsChatHighlighted(true);
      }
      playIncomingMessageSound();
    }, 3_000);

    return () => window.clearTimeout(timer);
  }, [phase, incident, playIncomingMessageSound]);

  useEffect(() => {
    if ((!chatOpen && designVersion !== 'v4') || messages.length === 0) return;
    const rafId = window.requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [messages.length, chatOpen, designVersion]);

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
      : phase === 'emergency-dialing'
      ? EMERGENCY_DIAL_DURATION_SEC
      : CALL_DURATION_SEC;
  const progressPct = Math.max(
    0,
    Math.min(100, (secondsLeft / activeDenominator) * 100)
  );
  const isOffline = incident.deviceStatus === 'Offline';

  const emergencyContacts: EmergencyContactItem[] =
    incident.emergencyContacts && incident.emergencyContacts.length > 0
      ? incident.emergencyContacts
      : [
          {
            name: incident.emergencyContact?.name || 'Jaideep Singh',
            relation: 'Son',
            phone: incident.emergencyContact?.phone || '+91 89507 16294',
          },
          {
            name: 'Amanpreet Kaur',
            relation: 'Daughter',
            phone: '+91 82958 86035',
          },
          {
            name: 'Harjit Kaur',
            relation: 'Sister',
            phone: '+91 98124 55102',
          },
          {
            name: 'Dr. Rajesh Verma',
            relation: 'Physician',
            phone: '+91 94160 33890',
          },
        ];

  const acceptedShort = formatShortTime(incident.acceptedAtLabel);
  const displayAddress =
    incident.fullAddress ??
    '26E, Professor Colony, Krishna Colony, Prem Colony, Jagadhri, Haryana 135001';
  const displayCoords = incident.coordinates ?? '30.1691° N, 77.3005° E';

  // 4-step stepper: Wearable -> Mobile -> 112 -> Resolution
  type StepState =
    | 'upcoming'
    | 'current'
    | 'connected'
    | 'answered'
    | 'missed'
    | 'not-required'
    | 'pending';

  const isFalseAlarmConfirmed = Boolean(savedCallLog?.isFalsePositive);

  const wearableStepState: StepState =
    phase === 'wearable'
      ? 'current'
      : phase === 'wearable-connected'
      ? 'connected'
      : phase === 'wearable-ended' || wearableOutcome === 'answered'
      ? 'answered'
      : wearableOutcome !== 'none'
      ? 'missed'
      : 'upcoming';

  const mobileStepState: StepState =
    phase === 'mobile'
      ? 'current'
      : phase === 'mobile-connected'
      ? 'connected'
      : phase === 'mobile-ended' || mobileOutcome === 'answered'
      ? 'answered'
      : mobileOutcome !== 'none'
      ? 'missed'
      : isFalseAlarmConfirmed
      ? 'not-required'
      : 'upcoming';

  const emergencyStepState: StepState =
    phase === 'emergency-dialing'
      ? 'current'
      : phase === 'emergency-connected'
      ? 'connected'
      : phase === 'emergency-ended' || emergencyOutcome === 'connected'
      ? 'answered'
      : emergencyOutcome === 'cancelled'
      ? 'missed'
      : isFalseAlarmConfirmed
      ? 'not-required'
      : 'upcoming';

  const resolvedStepState: StepState = isMarkedResolved
    ? 'answered'
    : isEndedPhase
    ? 'pending'
    : 'upcoming';

  const sequenceSteps: {
    id: string;
    label: string;
    sublabel?: string;
    state: StepState;
  }[] = [
    {
      id: 'wearable',
      label: 'Wearable',
      sublabel:
        wearableStepState === 'current'
          ? 'Connecting'
          : wearableStepState === 'connected' ||
            wearableStepState === 'answered'
          ? 'Answered'
          : wearableOutcome === 'skipped'
          ? 'Skipped'
          : wearableOutcome === 'cancelled'
          ? 'Cancelled'
          : wearableOutcome === 'no-answer'
          ? 'No answer'
          : undefined,
      state: wearableStepState,
    },
    {
      id: 'mobile',
      label: 'Mobile',
      sublabel:
        mobileStepState === 'current'
          ? 'Connecting'
          : mobileStepState === 'connected' || mobileStepState === 'answered'
          ? 'Answered'
          : mobileStepState === 'not-required'
          ? 'Not required'
          : mobileOutcome === 'skipped'
          ? 'Skipped'
          : mobileOutcome === 'cancelled'
          ? 'Cancelled'
          : mobileOutcome === 'no-answer'
          ? 'No answer'
          : undefined,
      state: mobileStepState,
    },
    {
      id: '112',
      label: '112',
      sublabel:
        emergencyStepState === 'current'
          ? 'Connecting'
          : emergencyStepState === 'connected' ||
            emergencyStepState === 'answered'
          ? 'Connected'
          : emergencyStepState === 'not-required'
          ? 'Not required'
          : emergencyOutcome === 'cancelled'
          ? 'Cancelled'
          : undefined,
      state: emergencyStepState,
    },
    {
      id: 'resolved',
      label: isMarkedResolved ? 'Resolved' : 'Resolution',
      sublabel:
        !isMarkedResolved && resolvedStepState === 'pending'
          ? 'Pending'
          : undefined,
      state: resolvedStepState,
    },
  ];

  const isWearableActive =
    phase === 'wearable' ||
    phase === 'wearable-no-answer' ||
    phase === 'wearable-connected';
  const isMobileActive = phase === 'mobile' || phase === 'mobile-connected';
  const is112Active =
    phase === 'emergency-dialing' || phase === 'emergency-connected';

  const isWearableDisabled = isMarkedResolved || isWearableActive;
  const isMobileDisabled =
    isMarkedResolved || isWearableActive || isMobileActive;
  const is112Disabled =
    isMarkedResolved || isWearableActive || isMobileActive || is112Active;

  const alertBannerSection = (
    <section className="w-full rounded-[12px] border border-[#F7C5C5] bg-[#FEF0F0] px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#DC2626] text-white shadow-2xs">
          <AlertTriangle className="w-4.5 h-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="text-[16px] sm:text-[17px] leading-5 font-bold text-[#B91C1C] truncate">
            {incident.alertType} — {incident.severity} Alert
          </h1>
          <p className="text-[12.5px] leading-4 font-medium text-[#B91C1C]/85 mt-0.5 truncate tabular-nums">
            Incident {incident.incidentCode} · Accepted at {acceptedShort}
          </p>
        </div>
      </div>

      <div className="text-right shrink-0 ml-auto">
        <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[#B91C1C]/80 leading-3.5">
          Response SLA
        </span>
        <span className="block text-[21px] sm:text-[23px] font-extrabold text-[#B91C1C] leading-7 tabular-nums">
          {formatMMSS(slaSecondsLeft)}
        </span>
      </div>
    </section>
  );

  const memberTelemetryBar = (
    <div className="pb-4 border-b border-[#F0F2F1] flex flex-wrap items-center justify-between gap-4">
      {/* Member Avatar & Name */}
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="size-13 rounded-full border-2 border-[#10B981] bg-[#E8F8F0] flex items-center justify-center text-[#064E3B] font-bold text-[16px] shrink-0">
                {getInitials(incident.parentName)}
              </div>
              <div className="min-w-0">
                <h2 className="text-[23px] font-bold text-[#1A202C] leading-tight truncate">
                  {incident.parentName}
                </h2>
                <p className="text-[15.5px] font-medium text-[#64748B] leading-tight mt-0.5 truncate">
                  {incident.gender} · {incident.age} Years
                </p>
              </div>
            </div>

            {/* Inline Telemetry Strip */}
            <div className="flex flex-wrap items-center gap-x-4 xl:gap-x-5 gap-y-2.5 text-left">
              <div>
                <span className="block text-[13px] font-medium text-[#64748B] leading-4">
                  Phone
                </span>
                <span className="block text-[15.5px] font-bold text-[#1A202C] tabular-nums mt-0.5 whitespace-nowrap">
                  {incident.parentPhone}
                </span>
              </div>

              <span
                aria-hidden="true"
                className="hidden sm:block w-px h-9 bg-[#E2E8F0] shrink-0"
              />

              <div>
                <span className="block text-[13px] font-medium text-[#64748B] leading-4">
                  Device ID
                </span>
                <span className="block text-[15.5px] font-bold text-[#1A202C] tabular-nums mt-0.5 whitespace-nowrap">
                  {incident.deviceId}
                </span>
              </div>

              <span
                aria-hidden="true"
                className="hidden sm:block w-px h-9 bg-[#E2E8F0] shrink-0"
              />

              <div>
                <span className="block text-[13px] font-medium text-[#64748B] leading-4">
                  Status
                </span>
                <span
                  className={`mt-0.5 inline-flex items-center gap-1.5 text-[15.5px] font-bold whitespace-nowrap ${
                    isOffline ? 'text-[#B52217]' : 'text-[#11895E]'
                  }`}
                >
                  <span
                    className={`size-2.5 rounded-full ${
                      isOffline ? 'bg-[#D62E2E]' : 'bg-[#10B981]'
                    }`}
                  />
                  {incident.deviceStatus}
                </span>
              </div>

              <span
                aria-hidden="true"
                className="hidden sm:block w-px h-9 bg-[#E2E8F0] shrink-0"
              />

              <div>
                <span className="block text-[13px] font-medium text-[#64748B] leading-4">
                  Battery
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-[15.5px] font-bold text-[#1A202C] tabular-nums whitespace-nowrap">
                  <BatteryMedium
                    className="w-4.5 h-4.5 text-[#0D6E4B]"
                    aria-hidden="true"
                  />
                  {incident.battery}%
                </span>
              </div>

              <span
                aria-hidden="true"
                className="hidden sm:block w-px h-9 bg-[#E2E8F0] shrink-0"
              />

              <div>
                <span className="block text-[13px] font-medium text-[#64748B] leading-4">
                  Last seen
                </span>
                <span className="block text-[15.5px] font-bold text-[#1A202C] tabular-nums mt-0.5 whitespace-nowrap">
                  {acceptedShort} ({incident.lastUpdated})
                </span>
              </div>
            </div>
          </div>
  );

  const liveMapPanel = (
    <div className="flex-1 flex flex-col min-w-0">
              <div className="flex items-center justify-between gap-2 min-h-[28px]">
                <h3 className="text-[16.5px] font-bold text-[#1A202C] flex items-center gap-1.5 min-w-0">
                  <MapPin
                    className="w-4.5 h-4.5 text-[#0D6E4B] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Live / last known location</span>
                </h3>
                <span className="text-[13.5px] font-medium text-[#64748B] shrink-0 whitespace-nowrap tabular-nums">
                  Updated {acceptedShort} ({incident.lastUpdated})
                </span>
              </div>

              {/* Interactive Map Container */}
              <div className="mt-2.5 flex-1 min-h-[340px] xl:min-h-0 rounded-[12px] overflow-hidden border border-[#E2E8F0] bg-[#ECEFEA] relative w-full select-none">
                <img
                  src="/assets/live_location_map.png"
                  alt={`Live location map for ${incident.parentName}`}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-300"
                  style={{ transform: `scale(${inlineMapZoom})` }}
                />

                {/* Top-Left Live GPS Indicator */}
                <div className="absolute top-2.5 left-2.5 z-10 bg-white/95 backdrop-blur-xs px-3 py-1 rounded-full border border-[#DCE5E0] text-[12.5px] font-bold text-[#0D6E4B] flex items-center gap-1.5 shadow-2xs">
                  <span className="size-2 rounded-full bg-[#10B981]" />
                  <span>GPS live</span>
                </div>

                {/* Center Member Location Pin */}
                <div
                  className="absolute top-[46%] left-[51%] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  <span className="relative flex size-12 items-center justify-center">
                    <span className="animate-ping absolute inline-flex h-10 w-10 rounded-full bg-[#EA580C]/35" />
                    <span className="relative flex size-9 items-center justify-center rounded-full bg-[#EA580C] text-white font-bold text-[12.5px] ring-3 ring-white shadow-lg">
                      {getInitials(incident.parentName)}
                    </span>
                  </span>
                </div>

                {/* Top-Right Fullscreen Expand Button */}
                <button
                  type="button"
                  onClick={() => setFullscreenMapOpen(true)}
                  className="absolute top-2.5 right-2.5 z-10 size-8 rounded-[8px] bg-white/95 hover:bg-white text-[#1A202C] hover:text-[#0D6E4B] shadow-sm border border-[#CBD5E1] flex items-center justify-center transition-colors cursor-pointer"
                  title="Expand Fullscreen Map"
                  aria-label="Expand Fullscreen Map"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                {designVersion === 'v4' ? (
                  /* Design v4: Bottom-anchored flex column keeps zoom controls clear above auto-height full-address card */
                  <div className="absolute bottom-2.5 inset-x-2.5 z-10 flex flex-col items-end gap-2 pointer-events-none">
                    {/* Map Zoom Controls */}
                    <div className="pointer-events-auto flex flex-col rounded-[8px] bg-white/95 shadow-sm border border-[#CBD5E1] overflow-hidden shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setInlineMapZoom((z) =>
                            Math.min(1.8, +(z + 0.2).toFixed(2))
                          )
                        }
                        className="size-8 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-[15px] border-b border-[#E2E8F0] cursor-pointer"
                        title="Zoom In"
                        aria-label="Zoom in"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setInlineMapZoom((z) =>
                            Math.max(1, +(z - 0.2).toFixed(2))
                          )
                        }
                        className="size-8 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-[15px] cursor-pointer"
                        title="Zoom Out"
                        aria-label="Zoom out"
                      >
                        −
                      </button>
                    </div>

                    {/* Full-Address & Share Overlay Card (wraps naturally without truncation) */}
                    <div className="w-full pointer-events-auto bg-white/95 backdrop-blur-xs rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 shadow-sm flex items-start justify-between gap-2.5 text-left">
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-bold text-[#1A202C] leading-snug break-words">
                          {displayAddress}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[12px] font-medium text-[#64748B] tabular-nums leading-snug">
                            {displayCoords} · Source: GPS
                          </span>
                          <span className="text-[11.5px] font-semibold text-[#0D6E4B] bg-[#E8F8F0] px-2 py-0.5 rounded-full whitespace-nowrap">
                            Accuracy ±18m
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleShareLocation}
                        title={
                          locationCopied ? 'Location copied' : 'Share location'
                        }
                        aria-label={
                          locationCopied ? 'Location copied' : 'Share location'
                        }
                        className="size-8.5 rounded-[8px] border border-[#DCE5E0] bg-white hover:bg-[#F8FAFC] text-[#475569] hover:text-[#0D6E4B] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 mt-0.5"
                      >
                        {locationCopied ? (
                          <Check
                            className="w-4 h-4 text-[#11895E]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Share2 className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Bottom-Right Map Zoom Controls */}
                    <div className="absolute right-2.5 bottom-[88px] z-10 flex flex-col rounded-[8px] bg-white/95 shadow-sm border border-[#CBD5E1] overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setInlineMapZoom((z) =>
                            Math.min(1.8, +(z + 0.2).toFixed(2))
                          )
                        }
                        className="size-8 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-[15px] border-b border-[#E2E8F0] cursor-pointer"
                        title="Zoom In"
                        aria-label="Zoom in"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setInlineMapZoom((z) =>
                            Math.max(1, +(z - 0.2).toFixed(2))
                          )
                        }
                        className="size-8 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-[15px] cursor-pointer"
                        title="Zoom Out"
                        aria-label="Zoom out"
                      >
                        −
                      </button>
                    </div>

                    {/* Floating Bottom Address & Share Overlay Card */}
                    <div className="absolute bottom-2.5 inset-x-2.5 z-10 bg-white/95 backdrop-blur-xs rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2 text-left">
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-bold text-[#1A202C] leading-snug truncate">
                          {displayAddress}
                        </p>
                        <p className="text-[12.5px] font-medium text-[#64748B] mt-0.5 tabular-nums truncate">
                          {displayCoords} · Source: GPS
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[12.5px] font-semibold text-[#0D6E4B] bg-[#E8F8F0] px-2.5 py-1 rounded-full whitespace-nowrap">
                          Accuracy ±18m
                        </span>
                        <button
                          type="button"
                          onClick={handleShareLocation}
                          title={
                            locationCopied ? 'Location copied' : 'Share location'
                          }
                          aria-label={
                            locationCopied ? 'Location copied' : 'Share location'
                          }
                          className="size-8.5 rounded-[8px] border border-[#DCE5E0] bg-white hover:bg-[#F8FAFC] text-[#475569] hover:text-[#0D6E4B] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                          {locationCopied ? (
                            <Check
                              className="w-4 h-4 text-[#11895E]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Share2 className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
  );

  const isRightSideContacts =
    designVersion === 'v1' || designVersion === 'v3';

  const emergencyContactsPanel = (
    <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 min-h-[28px]">
                <h3 className="text-[16.5px] font-bold text-[#1A202C]">
                  Emergency contacts
                </h3>
                <span className="text-[13.5px] font-bold text-[#0D6E4B] bg-[#E8F8F0] px-3 py-0.5 rounded-full whitespace-nowrap">
                  {emergencyContacts.length} contacts
                </span>
              </div>

              <div className="mt-2.5 flex flex-col gap-2.5 flex-1">
                {emergencyContacts.map((contact, idx) =>
                  isRightSideContacts ? (
                    <div
                      key={`${contact.phone}-${idx}`}
                      className="flex-1 rounded-[12px] border border-[#E8ECE9] bg-white hover:bg-[#F8FAFC] px-4 py-3.5 flex flex-col justify-center text-left transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="size-10 rounded-full bg-[#E8F8F0] text-[#0D6E4B] font-bold text-[13.5px] flex items-center justify-center shrink-0">
                          {getInitials(contact.name)}
                        </div>

                        <a
                          href={`tel:${contact.phone}`}
                          className="size-9.5 rounded-full bg-white hover:bg-[#E8F8F0] border border-[#DCE5E0] text-[#0D6E4B] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                          title={`Call ${contact.name}`}
                          aria-label={`Call ${contact.name}`}
                        >
                          <Phone
                            className="w-4 h-4 stroke-[2]"
                            aria-hidden="true"
                          />
                        </a>
                      </div>

                      <div className="mt-2.5 min-w-0 text-left">
                        <p className="text-[15.5px] font-bold text-[#1A202C] truncate leading-tight">
                          {contact.name}
                        </p>
                        <p className="text-[13.5px] font-medium text-[#64748B] tabular-nums leading-tight mt-1 truncate">
                          {contact.relation} · {contact.phone}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div
                      key={`${contact.phone}-${idx}`}
                      className="flex-1 rounded-[12px] border border-[#E8ECE9] bg-white hover:bg-[#F8FAFC] px-4 py-3.5 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="size-11 rounded-full bg-[#E8F8F0] text-[#0D6E4B] font-bold text-[14px] flex items-center justify-center shrink-0">
                          {getInitials(contact.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[16.5px] font-bold text-[#1A202C] truncate leading-tight">
                            {contact.name}
                          </p>
                          <p className="text-[14.5px] font-medium text-[#64748B] tabular-nums leading-tight mt-1 truncate">
                            {contact.relation} · {contact.phone}
                          </p>
                        </div>
                      </div>

                      <a
                        href={`tel:${contact.phone}`}
                        className="size-10 rounded-full bg-white hover:bg-[#E8F8F0] border border-[#DCE5E0] text-[#0D6E4B] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                        title={`Call ${contact.name}`}
                        aria-label={`Call ${contact.name}`}
                      >
                        <Phone
                          className="w-4.5 h-4.5 stroke-[2]"
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  )
                )}
              </div>
            </div>
  );

  const callingCardContent = (
    <>
          {/* Integrated Quick Call Actions Header */}
          <div className="w-full shrink-0 space-y-4">
            <div
              aria-label="Quick call actions"
              className="w-full pb-4 border-b border-[#F0F2F1] flex items-center gap-2"
            >
              <button
                type="button"
                onClick={handleCallWearable}
                disabled={isWearableDisabled}
                className={`group flex-1 h-10 px-2.5 rounded-[10px] border text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-150 whitespace-nowrap ${
                  isWearableDisabled
                    ? 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed opacity-70'
                    : 'border-[#DCE5E0] bg-transparent text-[#1A202C] cursor-pointer hover:bg-[#E8F8F0] hover:border-[#0D6E4B] hover:text-[#064E3B] active:scale-[0.98] active:bg-[#064E3B] active:border-[#064E3B] active:text-white'
                }`}
              >
                <Watch
                  className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                    isWearableDisabled
                      ? 'text-[#94A3B8]'
                      : 'text-[#064E3B] group-active:text-white'
                  }`}
                  aria-hidden="true"
                />
                <span>Call Wearable</span>
              </button>

              <button
                type="button"
                onClick={handleCallMobile}
                disabled={isMobileDisabled}
                className={`group flex-1 h-10 px-2.5 rounded-[10px] border text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-150 whitespace-nowrap ${
                  isMobileDisabled
                    ? 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed opacity-70'
                    : 'border-[#DCE5E0] bg-transparent text-[#1A202C] cursor-pointer hover:bg-[#E8F8F0] hover:border-[#0D6E4B] hover:text-[#064E3B] active:scale-[0.98] active:bg-[#064E3B] active:border-[#064E3B] active:text-white'
                }`}
              >
                <Smartphone
                  className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                    isMobileDisabled
                      ? 'text-[#94A3B8]'
                      : 'text-[#064E3B] group-active:text-white'
                  }`}
                  aria-hidden="true"
                />
                <span>Call Mobile</span>
              </button>

              <button
                type="button"
                onClick={handleCall112}
                disabled={is112Disabled}
                className={`group flex-1 h-10 px-2.5 rounded-[10px] border text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-150 whitespace-nowrap ${
                  is112Disabled
                    ? 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed opacity-70'
                    : 'border-[#F7C5C5] bg-transparent text-[#DC2626] cursor-pointer hover:bg-[#FEF0F0] hover:border-[#DC2626] hover:text-[#B91C1C] active:scale-[0.98] active:bg-[#DC2626] active:border-[#DC2626] active:text-white'
                }`}
              >
                <PhoneCall
                  className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                    is112Disabled
                      ? 'text-[#94A3B8]'
                      : 'text-[#DC2626] group-hover:text-[#B91C1C] group-active:text-white'
                  }`}
                  aria-hidden="true"
                />
                <span>Call 112</span>
              </button>
            </div>

            {/* Top 4-Step Escalation Progress Bar */}
            <div
              aria-label="Call escalation progress"
              className="w-full pb-2"
            >
              <div className="flex items-start justify-between w-full mx-auto">
              {sequenceSteps.map((step, idx) => {
                const isLast = idx === sequenceSteps.length - 1;
                const connectorProgressed =
                  (idx === 0 &&
                    (mobileStepState !== 'upcoming' ||
                      emergencyStepState !== 'upcoming')) ||
                  (idx === 1 && emergencyStepState !== 'upcoming') ||
                  (idx === 2 && resolvedStepState !== 'upcoming');
                return (
                  <React.Fragment key={step.id}>
                    <div className="flex flex-col items-center shrink-0 w-[76px]">
                      <div
                        className={`size-7 rounded-full flex items-center justify-center text-[12px] font-bold transition-all duration-200 ${
                          step.state === 'answered'
                            ? 'bg-[#11895E] text-white'
                            : step.state === 'missed'
                            ? 'bg-[#DC2626] text-white'
                            : step.state === 'connected'
                            ? 'bg-[#11895E] text-white ring-4 ring-[#11895E]/15'
                            : step.state === 'current'
                            ? 'bg-[#D97706] text-white ring-4 ring-[#FEF3C7]'
                            : step.state === 'pending'
                            ? 'bg-[#FFFBEB] border border-[#F59E0B] text-[#B45309] ring-4 ring-[#FEF3C7]'
                            : step.state === 'not-required'
                            ? 'bg-[#F1F5F9] border border-[#CBD5E1] text-[#64748B]'
                            : 'bg-white border border-[#CBD5E1] text-[#64748B]'
                        }`}
                      >
                        {step.state === 'answered' ||
                        step.state === 'connected' ? (
                          <Check
                            className="w-3.5 h-3.5 stroke-[2.75]"
                            aria-hidden="true"
                          />
                        ) : step.state === 'missed' ? (
                          <X
                            className="w-3.5 h-3.5 stroke-[2.5]"
                            aria-hidden="true"
                          />
                        ) : step.state === 'not-required' ? (
                          <Minus
                            className="w-3.5 h-3.5 stroke-[2.5]"
                            aria-hidden="true"
                          />
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </div>
                      <span
                        className={`mt-1.5 text-[11.5px] leading-tight whitespace-nowrap ${
                          step.state === 'missed'
                            ? 'font-bold text-[#DC2626]'
                            : step.state === 'connected'
                            ? 'font-bold text-[#0D6E4B]'
                            : step.state === 'current' ||
                              step.state === 'pending'
                            ? 'font-bold text-[#B45309]'
                            : step.state === 'answered'
                            ? 'font-semibold text-[#11895E]'
                            : 'font-medium text-[#64748B]'
                        }`}
                      >
                        {step.label}
                      </span>
                      {step.sublabel && (
                        <span
                          className={`mt-0.5 text-[10.5px] leading-tight whitespace-nowrap ${
                            step.state === 'missed'
                              ? 'font-semibold text-[#DC2626]'
                              : step.state === 'current' ||
                                step.state === 'pending'
                              ? 'font-semibold text-[#D97706]'
                              : step.state === 'not-required'
                              ? 'font-medium text-[#64748B]'
                              : 'font-semibold text-[#11895E]'
                          }`}
                        >
                          {step.sublabel}
                        </span>
                      )}
                    </div>

                    {!isLast && (
                      <div className="flex-1 h-[2px] rounded-full bg-[#EDF2F7] mt-[13px] -mx-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            connectorProgressed
                              ? step.state === 'missed'
                                ? 'w-full bg-[#FCA5A5]'
                                : step.state === 'answered' ||
                                  step.state === 'connected'
                                ? 'w-full bg-[#6EE7B7]'
                                : 'w-full bg-[#CBD5E1]'
                              : 'w-0 bg-[#CBD5E1]'
                          }`}
                        />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
              </div>
            </div>
          </div>

          {/* Phase 1: Calling Wearable & Brief In-Place No Answer */}
          {(phase === 'wearable' || phase === 'wearable-no-answer') && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div
                className={`size-24 rounded-full flex items-center justify-center shrink-0 transition-colors duration-300 ${
                  phase === 'wearable-no-answer'
                    ? 'bg-[#FEF0F0]'
                    : 'bg-[#FEF3C7]'
                }`}
              >
                <div
                  className={`size-15 rounded-full bg-white border shadow-2xs flex items-center justify-center transition-colors duration-300 ${
                    phase === 'wearable-no-answer'
                      ? 'border-[#FECACA] text-[#DC2626]'
                      : 'border-[#FDE68A] text-[#D97706] sv-standby-ring'
                  }`}
                >
                  <Watch className="w-7 h-7 stroke-[1.8]" aria-hidden="true" />
                </div>
              </div>

              <h3
                className={`mt-5 text-[22px] font-bold leading-7 transition-colors duration-300 ${
                  phase === 'wearable-no-answer'
                    ? 'text-[#DC2626]'
                    : 'text-[#B45309]'
                }`}
              >
                {phase === 'wearable-no-answer'
                  ? 'No answer'
                  : 'Calling wearable...'}
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1.5 min-h-[20px] text-[13.5px] font-medium text-[#64748B] leading-5"
              >
                {phase === 'wearable-no-answer'
                  ? 'Moving to mobile...'
                  : 'Waiting for the member to answer'}
              </p>

              <div
                aria-hidden={phase === 'wearable-no-answer'}
                className={`w-full h-[93px] flex flex-col items-center transition-opacity duration-200 ${
                  phase === 'wearable-no-answer'
                    ? 'opacity-0 pointer-events-none select-none'
                    : 'opacity-100'
                }`}
              >
                <div className="mt-6 w-[220px] max-w-full h-[5px] rounded-full bg-[#DCE6E1] overflow-hidden shrink-0">
                  <div
                    className="h-full rounded-full bg-[#064E3B] transition-all duration-1000 ease-linear"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="mt-6 flex items-center justify-center gap-2.5 w-full">
                  <button
                    type="button"
                    tabIndex={phase === 'wearable-no-answer' ? -1 : 0}
                    disabled={phase === 'wearable-no-answer'}
                    onClick={handleCancelWearableCall}
                    className="h-10 px-4 rounded-[10px] border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#1A202C] text-[13px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel call
                  </button>
                  <button
                    type="button"
                    tabIndex={phase === 'wearable-no-answer' ? -1 : 0}
                    disabled={phase === 'wearable-no-answer'}
                    onClick={handleSkipWearableToMobile}
                    className="h-10 px-4 rounded-[10px] border border-[#064E3B] bg-[#064E3B] hover:bg-[#053E2F] text-white text-[13px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                  >
                    Skip to mobile
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Phase 1b: Wearable Call Cancelled */}
          {phase === 'wearable-cancelled' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div className="size-24 rounded-full bg-[#FEF0F0] flex items-center justify-center shrink-0">
                <div className="size-15 rounded-full bg-white border border-[#FECACA] shadow-2xs flex items-center justify-center text-[#DC2626]">
                  <AlertTriangle
                    className="w-7 h-7 stroke-[1.8]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-5 text-[22px] font-bold text-[#DC2626] leading-7">
                Call cancelled
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1.5 min-h-[20px] text-[13.5px] font-medium text-[#64748B] leading-5"
              >
                Wearable call stopped — retry or choose a channel above
              </p>

              <div className="w-full h-[93px] flex flex-col items-center justify-start pt-6">
                <button
                  type="button"
                  onClick={handleCallMobile}
                  className="w-full max-w-[240px] h-10.5 px-5 rounded-[10px] bg-[#064E3B] hover:bg-[#053E2F] text-white text-[14px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  Call Mobile
                </button>
              </div>
            </div>
          )}

          {/* Phase 3: Calling Mobile (Matches Reference Screenshot 1) */}
          {phase === 'mobile' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div className="size-24 rounded-full bg-[#FEF3C7] flex items-center justify-center shrink-0">
                <div className="size-15 rounded-full bg-white border border-[#FDE68A] shadow-2xs flex items-center justify-center text-[#D97706] sv-standby-ring">
                  <Smartphone
                    className="w-7 h-7 stroke-[1.8]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-5 text-[22px] font-bold text-[#B45309] leading-7">
                Calling mobile...
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1.5 min-h-[20px] text-[13.5px] font-medium text-[#64748B] leading-5 tabular-nums"
              >
                Dialling {incident.parentPhone}
              </p>

              <div className="w-full h-[93px] flex flex-col items-center">
                <div className="mt-6 w-[220px] max-w-full h-[5px] rounded-full bg-[#DCE6E1] overflow-hidden shrink-0">
                  <div
                    className="h-full rounded-full bg-[#064E3B] transition-all duration-1000 ease-linear"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="mt-6 flex items-center justify-center w-full">
                  <button
                    type="button"
                    onClick={handleCancelMobileCall}
                    className="h-10 px-5 rounded-[10px] border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#1A202C] text-[13px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel call
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Phase 4: Mobile Unanswered / Cancelled — Clean Escalation (Matches Reference Screenshot 2) */}
          {phase === 'mobile-unanswered' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div className="size-24 rounded-full bg-[#FEF0F0] flex items-center justify-center shrink-0">
                <div className="size-15 rounded-full bg-white border border-[#FECACA] shadow-2xs flex items-center justify-center text-[#DC2626]">
                  <AlertTriangle
                    className="w-7 h-7 stroke-[1.8]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-5 text-[22px] font-bold text-[#DC2626] leading-7">
                {wasMobileCancelled ? 'Call cancelled' : 'No answer'}
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1.5 min-h-[20px] text-[13.5px] font-medium text-[#64748B] leading-5"
              >
                {wasMobileCancelled
                  ? 'Mobile call stopped — retry or choose a channel above'
                  : wearableOutcome === 'skipped'
                  ? 'Wearable skipped and mobile went unanswered'
                  : wearableOutcome === 'cancelled'
                  ? 'Wearable cancelled and mobile went unanswered'
                  : 'Wearable and mobile both went unanswered'}
              </p>

              <div className="w-full h-[93px] flex flex-col items-center justify-start pt-6">
                {!wasMobileCancelled && (
                  <button
                    type="button"
                    onClick={handleCall112}
                    className="w-full max-w-[270px] h-11 px-5 rounded-[10px] bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[14px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                  >
                    Escalate — call 112
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Phase 5: Dialing 112 */}
          {phase === 'emergency-dialing' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div className="size-24 rounded-full bg-[#FEF3C7] flex items-center justify-center shrink-0">
                <div className="size-15 rounded-full bg-white border border-[#FDE68A] shadow-2xs flex items-center justify-center text-[#D97706] sv-standby-ring">
                  <PhoneOutgoing
                    className="w-7 h-7 stroke-[1.8]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-5 text-[22px] font-bold text-[#B45309] leading-7">
                Emergency services — 112
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-2 text-[14.5px] font-semibold text-[#1A202C] leading-5"
              >
                Connecting to emergency dispatch...
              </p>

              <p className="mt-1 text-[13.5px] text-[#64748B] leading-5">
                Escalating SOS dispatch for {incident.lastLocation}
              </p>

              <div className="mt-6 w-[220px] max-w-full h-[5px] rounded-full bg-[#DCE6E1] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#064E3B] transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="mt-6 flex items-center justify-center w-full">
                <button
                  type="button"
                  onClick={handleCancel112Call}
                  className="h-10 px-5 rounded-[10px] border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#1A202C] text-[13px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel call
                </button>
              </div>
            </div>
          )}

          {/* Phase 5b: Emergency 112 Call Cancelled */}
          {phase === 'emergency-cancelled' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-3">
              <div className="size-24 rounded-full bg-[#FEF0F0] flex items-center justify-center shrink-0">
                <div className="size-15 rounded-full bg-white border border-[#FECACA] shadow-2xs flex items-center justify-center text-[#DC2626]">
                  <AlertTriangle
                    className="w-7 h-7 stroke-[1.8]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-5 text-[22px] font-bold text-[#DC2626] leading-snug">
                Call cancelled
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1.5 text-[13.5px] font-medium text-[#64748B] leading-5"
              >
                Emergency 112 call stopped — retry or choose a channel above
              </p>
            </div>
          )}

          {/* Phase 6: Emergency Services 112 Connected (Matches Reference Layout) */}
          {phase === 'emergency-connected' && (
            <div className="flex-1 flex flex-col items-center justify-center w-full py-2">
              <div className="size-24 rounded-full bg-[#E6F4EA] flex items-center justify-center shrink-0">
                <div className="size-15 rounded-full bg-white border border-[#A7F3D0] shadow-2xs flex items-center justify-center text-[#11895E] sv-standby-ring">
                  <AlertTriangle
                    className="w-7 h-7 stroke-[1.8]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-5 text-[22px] font-bold text-[#0D6E4B] leading-tight">
                Emergency services — 112
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1.5 text-[13.5px] font-medium text-[#64748B] leading-5"
              >
                Connected to dispatch · sharing live location
              </p>

              <div className="mt-4 text-[42px] font-extrabold text-[#064E3B] leading-none tracking-tight tabular-nums">
                {formatMMSS(callElapsedSec)}
              </div>

              {/* 3-Item Interactive Dispatch Checklist */}
              <div className="mt-5 w-full space-y-2 text-left">
                {DISPATCH_CHECKLIST.map((item, idx) => {
                  const isChecked = checkedDispatchItems.includes(idx);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleDispatchChecklistItem(idx)}
                      className={`w-full rounded-[10px] px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[13px] font-medium transition-colors cursor-pointer ${
                        isChecked
                          ? 'bg-[#E8F8F0] text-[#064E3B]'
                          : 'bg-[#F5F6F5] hover:bg-[#ECEFED] text-[#1A202C]'
                      }`}
                    >
                      <span
                        className={`size-2 rounded-full shrink-0 transition-colors ${
                          isChecked ? 'bg-[#11895E]' : 'bg-[#064E3B]'
                        }`}
                      />
                      <span className={isChecked ? 'line-through opacity-80' : ''}>
                        {item}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bottom Action Button */}
              <div className="mt-5 flex items-center justify-center w-full">
                <button
                  type="button"
                  onClick={handleEndActiveCall}
                  className="h-10.5 px-6 rounded-[10px] bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>End call</span>
                </button>
              </div>
            </div>
          )}

          {/* Phase 7: Wearable or Mobile Connected */}
          {(phase === 'wearable-connected' || phase === 'mobile-connected') && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm py-2">
              <div className="size-24 rounded-full bg-[#E6F4EA] flex items-center justify-center shrink-0">
                <div className="size-15 rounded-full bg-white border border-[#A7F3D0] shadow-2xs flex items-center justify-center text-[#11895E] sv-standby-ring">
                  {phase === 'wearable-connected' ? (
                    <Watch className="w-7 h-7 stroke-[1.8]" aria-hidden="true" />
                  ) : (
                    <Smartphone
                      className="w-7 h-7 stroke-[1.8]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>

              <h3 className="mt-5 text-[21px] font-bold text-[#0D6E4B] leading-7">
                {phase === 'wearable-connected'
                  ? `Wearable — ${incident.deviceId}`
                  : `Mobile — ${incident.parentPhone}`}
              </h3>

              <p
                role="status"
                aria-live="polite"
                className="mt-1 inline-flex items-center gap-2 text-[14.5px] font-semibold text-[#0D6E4B] leading-5"
              >
                <span className="size-2 rounded-full bg-[#11895E]" />
                <span>Call in progress</span>
              </p>

              <div className="mt-4 text-[42px] font-extrabold text-[#064E3B] leading-none tracking-tight tabular-nums">
                {formatMMSS(callElapsedSec)}
              </div>

              {/* Subtle active call audio waveform indicator */}
              <div
                aria-hidden="true"
                className="mt-3.5 flex items-center justify-center gap-1.5 h-6"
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

              <div className="mt-6 flex items-center justify-center gap-2.5 w-full">
                <button
                  type="button"
                  onClick={handleEndActiveCall}
                  className="h-10.5 px-6 rounded-[10px] bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>End call</span>
                </button>
              </div>
            </div>
          )}

          {/* Phase 8: Call Completed / Ended */}
          {isEndedPhase && (
            <div className="flex-1 flex flex-col items-center justify-center w-full py-2">
              <div className="size-24 rounded-full bg-[#E6F4EA] flex items-center justify-center shrink-0">
                <div className="size-15 rounded-full bg-white border border-[#A7F3D0] shadow-2xs flex items-center justify-center text-[#11895E]">
                  <Phone
                    className="w-7 h-7 stroke-[1.8]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <h3 className="mt-4 text-[21px] font-bold text-[#0D6E4B] leading-snug">
                {phase === 'wearable-ended'
                  ? 'Wearable Call Completed'
                  : phase === 'mobile-ended'
                  ? 'Mobile Call Completed'
                  : 'Emergency Call Completed'}
              </h3>

              <p
                role="status"
                aria-live="polite"
                className={`mt-1 leading-5 tabular-nums ${
                  designVersion === 'v4'
                    ? 'text-[13.5px] font-medium text-[#64748B]'
                    : 'text-[14.5px] font-semibold text-[#64748B]'
                }`}
              >
                {designVersion === 'v4'
                  ? `Duration ${formatMMSS(completedCallDurationSec)} · Answered at ${formatCompactTime(
                      callAnsweredAt ??
                        new Date(
                          (callEndedAt ?? new Date()).getTime() -
                            completedCallDurationSec * 1000
                        )
                    )}`
                  : 'Call ended'}
              </p>

              {savedCallLog ? (
                <div className="mt-4 w-full space-y-4">
                  <div
                    className={`w-full rounded-[12px] border p-3.5 text-left ${
                      phase === 'mobile-ended'
                        ? 'border-[#F7C5C5] bg-[#FEF2F2]'
                        : 'border-[#C6ECD9] bg-[#F4FBF7]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[13.5px] font-bold ${
                          phase === 'mobile-ended'
                            ? 'text-[#B91C1C]'
                            : 'text-[#0D6E4B]'
                        }`}
                      >
                        <Sparkles
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Call Summary</span>
                        {savedCallLog.isFalsePositive && (
                          <span className="ml-1 rounded-md bg-[#FEF3C7] border border-[#FDE68A] px-1.5 py-0.5 text-[11px] font-semibold text-[#B45309] leading-none">
                            False positive
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-[12px] tabular-nums ${
                          phase === 'mobile-ended'
                            ? 'text-[#B91C1C]/80'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {savedCallLog.date} · {savedCallLog.time}
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-[13px] leading-[1.45] line-clamp-3 ${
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
                      className={`mt-2.5 h-8 px-3.5 rounded-[8px] border bg-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        phase === 'mobile-ended'
                          ? 'border-[#F7C5C5] hover:bg-[#FEF0F0] text-[#B91C1C]'
                          : 'border-[#DCE5E0] hover:bg-[#F5F8F7] text-[#064E3B]'
                      }`}
                    >
                      <ClipboardPen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View Log</span>
                    </button>
                  </div>

                  {phase === 'mobile-ended' ? (
                    <div className="flex flex-col gap-2.5 w-full">
                      <div className="flex items-center gap-2.5 w-full">
                        <button
                          type="button"
                          onClick={handleCall112}
                          disabled={isMarkedResolved}
                          className={`flex-1 h-10.5 px-3.5 rounded-[10px] border text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                            isMarkedResolved
                              ? 'border-[#CBD5E1] bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                              : 'border-[#DC2626] bg-[#DC2626] hover:bg-[#B91C1C] text-white cursor-pointer'
                          }`}
                        >
                          <PhoneCall
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Call 112</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleMarkResolved}
                          disabled={isMarkedResolved}
                          className={`flex-1 h-10.5 px-3.5 rounded-[10px] border text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                            isMarkedResolved
                              ? 'border-[#CBD5E1] bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                              : 'border-[#064E3B] bg-[#064E3B] hover:bg-[#053E2F] text-white cursor-pointer'
                          }`}
                        >
                          <CheckCircle2
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {isMarkedResolved ? 'Resolved' : 'Mark as resolved'}
                          </span>
                        </button>
                      </div>
                      {isMarkedResolved && (
                        <button
                          type="button"
                          onClick={onComplete}
                          className="w-full h-9 px-4 rounded-[10px] border border-[#DCE5E0] bg-white hover:bg-[#F8FAFC] text-[#475569] text-[13px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          Return to Dashboard
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5 w-full">
                      <button
                        type="button"
                        onClick={handleMarkResolved}
                        disabled={isMarkedResolved}
                        className={`w-full h-10.5 px-5 rounded-[10px] border text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                          isMarkedResolved
                            ? 'border-[#CBD5E1] bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                            : 'border-[#064E3B] bg-[#064E3B] hover:bg-[#053E2F] text-white cursor-pointer'
                        }`}
                      >
                        <CheckCircle2
                          className="w-4.5 h-4.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {isMarkedResolved ? 'Resolved' : 'Mark as resolved'}
                        </span>
                      </button>
                      {isMarkedResolved && (
                        <button
                          type="button"
                          onClick={onComplete}
                          className="w-full h-9 px-4 rounded-[10px] border border-[#DCE5E0] bg-white hover:bg-[#F8FAFC] text-[#475569] text-[13px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          Return to Dashboard
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-5 w-full flex flex-col items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setLogModalOpen(true)}
                    className="w-full h-10.5 px-4 rounded-[10px] border border-[#DCE5E0] bg-white hover:bg-[#F5F8F7] text-[#064E3B] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardPen
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Log Call Details</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleMarkResolved}
                    disabled={isMarkedResolved}
                    className={`w-full h-10.5 px-5 rounded-[10px] border text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                      isMarkedResolved
                        ? 'border-[#CBD5E1] bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                        : 'border-[#064E3B] bg-[#064E3B] hover:bg-[#053E2F] text-white cursor-pointer'
                    }`}
                  >
                    <CheckCircle2
                      className="w-4.5 h-4.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {isMarkedResolved ? 'Resolved' : 'Mark as resolved'}
                    </span>
                  </button>
                  {isMarkedResolved && (
                    <button
                      type="button"
                      onClick={onComplete}
                      className="w-full h-9 px-4 rounded-[10px] border border-[#DCE5E0] bg-white hover:bg-[#F8FAFC] text-[#475569] text-[13px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      Return to Dashboard
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="h-1" />
    </>
  );

  return (
    <div
      className={`w-full px-4 sm:px-6 lg:px-7 xl:px-8 py-3.5 sm:py-4 flex flex-col select-none ${
        designVersion === 'v4' ? 'pb-6' : 'pb-20'
      }`}
    >
      {designVersion === 'v1' ? (
        /* Design v1: Alert Banner + 2 Separate Cards (Patient Details & Map | Calling Card) on Left + Separate Emergency Contacts Card on Extreme Right */
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] xl:grid-cols-[minmax(0,1fr)_345px] gap-4 items-stretch">
          {/* Main Left Workspace: Critical Alert Banner + 2 Separate Cards */}
          <div className="flex flex-col gap-3.5 min-w-0">
            {alertBannerSection}

            <div className="flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_410px] gap-4 items-stretch">
              {/* Separate Card 1: Patient Details + Live Location Map */}
              <section className="bg-white border border-[#E8E8E8] rounded-[14px] p-5 shadow-2xs flex flex-col min-w-0">
                {memberTelemetryBar}

                <div className="mt-4 flex-1 flex flex-col min-h-0">
                  {liveMapPanel}
                </div>
              </section>

              {/* Separate Card 2: Calling Card */}
              <section className="bg-white border border-[#E8E8E8] rounded-[14px] p-5 shadow-2xs flex flex-col items-center justify-between text-center min-h-[540px] min-w-0">
                {callingCardContent}
              </section>
            </div>
          </div>

          {/* Extreme Right Separate Card 3: Emergency Contacts */}
          <section className="bg-white border border-[#E8E8E8] rounded-[14px] p-5 shadow-2xs flex flex-col min-w-0">
            {emergencyContactsPanel}
          </section>
        </div>
      ) : designVersion === 'v3' ? (
        /* Design v3: Unified Main Workspace (Alert Banner + Member Header + Map | Calling Card in one card) + Separate Emergency Contacts Card on Extreme Right */
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] xl:grid-cols-[minmax(0,1fr)_345px] gap-4 items-stretch">
          <div className="flex flex-col gap-3.5 min-w-0">
            {alertBannerSection}

            <section className="flex-1 bg-white border border-[#E8E8E8] rounded-[14px] p-5 shadow-2xs flex flex-col">
              {memberTelemetryBar}

              <div className="mt-4 flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_410px] gap-5 items-stretch">
                {liveMapPanel}

                <div className="rounded-[12px] border border-[#E8ECE9] bg-[#FCFDFC] p-4 sm:p-5 flex flex-col items-center justify-between text-center min-h-[500px]">
                  {callingCardContent}
                </div>
              </div>
            </section>
          </div>

          {/* Extreme Right Separate Card: Emergency Contacts */}
          <section className="bg-white border border-[#E8E8E8] rounded-[14px] p-5 shadow-2xs flex flex-col min-w-0">
            {emergencyContactsPanel}
          </section>
        </div>
      ) : designVersion === 'v4' ? (
        /* Design v4: 4-Card Layout with 18% / 30% / 34% / 18% Column Proportions (Person & Device Details | Location | Incident Management | Supervisor Chat) */
        <div className="flex flex-col gap-3.5">
          {alertBannerSection}

          <div
            className={`grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch ${
              isV4ChatDocked
                ? 'xl:grid-cols-[minmax(0,18fr)_minmax(0,30fr)_minmax(0,34fr)_minmax(0,18fr)]'
                : 'lg:grid-cols-[minmax(0,22fr)_minmax(0,37fr)_minmax(0,41fr)]'
            }`}
          >
            {/* Card 1 (18%): Member & Device Details + Emergency Contacts */}
            <section className="bg-white border border-[#E8E8E8] rounded-[14px] p-4 shadow-2xs flex flex-col min-w-0 text-left">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-12 rounded-full border-2 border-[#10B981] bg-[#E8F8F0] text-[#064E3B] font-bold text-[15px] flex items-center justify-center shrink-0">
                  {getInitials(incident.parentName)}
                </div>
                <div className="min-w-0">
                  <p className="text-[21px] font-bold text-[#1A202C] leading-tight truncate">
                    {incident.parentName}
                  </p>
                  <p className="text-[14.5px] font-medium text-[#64748B] leading-tight mt-0.5 truncate">
                    {incident.gender} · {incident.age} Years
                  </p>
                </div>
              </div>

              <dl className="mt-4 divide-y divide-[#F0F2F1]">
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-[13px] text-[#64748B] font-medium shrink-0">
                    Phone
                  </dt>
                  <dd className="text-[14.5px] font-bold text-[#1A202C] tabular-nums truncate">
                    {incident.parentPhone}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-[13px] text-[#64748B] font-medium shrink-0">
                    Device ID
                  </dt>
                  <dd className="text-[14.5px] font-bold text-[#1A202C] tabular-nums truncate">
                    {incident.deviceId}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-[13px] text-[#64748B] font-medium shrink-0">
                    Status
                  </dt>
                  <dd
                    className={`text-[14.5px] inline-flex items-center gap-1.5 font-bold whitespace-nowrap ${
                      isOffline ? 'text-[#B52217]' : 'text-[#11895E]'
                    }`}
                  >
                    <span
                      className={`size-2.5 rounded-full ${
                        isOffline ? 'bg-[#D62E2E]' : 'bg-[#10B981]'
                      }`}
                    />
                    {incident.deviceStatus}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-[13px] text-[#64748B] font-medium shrink-0">
                    Battery
                  </dt>
                  <dd className="text-[14.5px] inline-flex items-center gap-1 font-bold text-[#1A202C] tabular-nums whitespace-nowrap">
                    <BatteryMedium
                      className="w-4 h-4 text-[#0D6E4B]"
                      aria-hidden="true"
                    />
                    {incident.battery}%
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-[13px] text-[#64748B] font-medium shrink-0">
                    Last seen
                  </dt>
                  <dd className="text-[14.5px] font-bold text-[#1A202C] tabular-nums truncate">
                    {incident.lastUpdated}
                  </dd>
                </div>
              </dl>

              {/* Emergency Contacts List */}
              <div className="mt-4 pt-3.5 border-t border-[#F0F2F1] flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15.5px] font-bold text-[#1A202C] truncate">
                    Emergency contacts
                  </span>
                  <span className="text-[12.5px] font-bold text-[#0D6E4B] bg-[#E8F8F0] px-2.5 py-0.5 rounded-full shrink-0">
                    {emergencyContacts.length}
                  </span>
                </div>
                <div className="mt-2.5 flex-1 flex flex-col gap-2">
                  {emergencyContacts.map((contact, idx) => (
                    <div
                      key={`${contact.phone}-${idx}`}
                      className="flex-1 rounded-[12px] border border-[#E8ECE9] bg-white hover:bg-[#F8FAFC] px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="size-9 rounded-full bg-[#E8F8F0] text-[#0D6E4B] font-bold text-[12.5px] flex items-center justify-center shrink-0">
                          {getInitials(contact.name)}
                        </div>
                        <div className="min-w-0">
                          <p
                            className="text-[14px] font-bold text-[#1A202C] truncate leading-tight"
                            title={contact.name}
                          >
                            {contact.name}
                          </p>
                          <p
                            className="text-[12px] font-medium text-[#64748B] tabular-nums truncate leading-tight mt-0.5"
                            title={`${contact.relation} · ${contact.phone}`}
                          >
                            {contact.relation} · {contact.phone}
                          </p>
                        </div>
                      </div>

                      <a
                        href={`tel:${contact.phone}`}
                        className="size-8.5 rounded-full bg-white hover:bg-[#E8F8F0] border border-[#DCE5E0] text-[#0D6E4B] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                        title={`Call ${contact.name}`}
                        aria-label={`Call ${contact.name}`}
                      >
                        <Phone
                          className="w-3.5 h-3.5 stroke-[2]"
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Card 2 (30%): Dedicated Live Location Map Card */}
            <section className="bg-white border border-[#E8E8E8] rounded-[14px] p-4 sm:p-5 shadow-2xs flex flex-col min-w-0 min-h-[480px]">
              {liveMapPanel}
            </section>

            {/* Card 3 (34%): Incident Management / Calling Card */}
            <section className="bg-white border border-[#E8E8E8] rounded-[14px] p-4 sm:p-5 shadow-2xs flex flex-col items-center justify-between text-center min-h-[580px] min-w-0">
              {callingCardContent}
            </section>

            {/* Card 4 (18%): Supervisor Chat Card (collapsible to floating view) */}
            {isV4ChatDocked && (
              <section
                aria-label="Supervisor Chat"
                className="bg-white border border-[#E8E8E8] rounded-[14px] shadow-2xs flex flex-col min-w-0 overflow-hidden min-h-[580px]"
              >
                {/* Chat Header */}
                <div className="px-3.5 py-3 bg-[#064E3B] text-white flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="size-8.5 rounded-full bg-[#E8D7B4] text-[#1A202C] font-bold text-[12px] flex items-center justify-center shrink-0">
                      VD
                    </div>
                    <div className="min-w-0 text-left">
                      <h2 className="text-[13.5px] font-bold leading-tight truncate">
                        Vikram Deshmukh
                      </h2>
                      <p className="text-[11px] text-white/85 leading-tight mt-0.5 inline-flex items-center gap-1.5 truncate">
                        <span className="size-1.5 rounded-full bg-[#34D399] shrink-0" />
                        <span className="truncate">
                          Supervisor · {incident.incidentCode}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsV4ChatDocked(false);
                      setChatOpen(false);
                    }}
                    aria-label="Close supervisor chat panel"
                    title="Minimize chat to floating view"
                    className="size-7.5 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

              {/* Messages Thread */}
              <div className="flex-1 min-h-0 overflow-y-auto sv-timeline-scroll p-3 space-y-2.5 select-text bg-[#FAFBFB]">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-3 py-8">
                    <span className="size-10 rounded-full bg-[#E8F8F0] text-[#064E3B] flex items-center justify-center mb-2">
                      <MessageSquare className="w-4.5 h-4.5" aria-hidden="true" />
                    </span>
                    <p className="text-[13px] font-bold text-[#1A202C]">
                      Supervisor chat
                    </p>
                    <p className="text-[11.5px] text-[#64748B] mt-1 leading-relaxed">
                      Messages with Vikram Deshmukh regarding{' '}
                      {incident.incidentCode} will appear here.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) =>
                    msg.sender === 'supervisor' ? (
                      <div
                        key={msg.id}
                        className="sv-msg-enter flex flex-col items-start text-left"
                      >
                        <div className="w-full rounded-[12px] rounded-tl-[4px] border border-[#C6ECD9] bg-white px-2.5 py-2 text-[12px] leading-[1.45] text-[#1A202C] shadow-2xs">
                          {msg.text}
                        </div>
                        <span className="mt-1 text-[10.5px] text-[#64748B] tabular-nums">
                          {msg.timestamp}
                        </span>
                      </div>
                    ) : (
                      <div
                        key={msg.id}
                        className="sv-msg-enter flex flex-col items-end text-left"
                      >
                        <div className="max-w-[92%] rounded-[12px] rounded-tr-[4px] bg-[#064E3B] text-white px-2.5 py-2 text-[12px] leading-[1.45] shadow-2xs">
                          {msg.text}
                        </div>
                        <span className="mt-1 text-[10.5px] text-[#64748B] tabular-nums">
                          {msg.timestamp}
                        </span>
                      </div>
                    )
                  )
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Replies + Composer */}
              <div className="p-2.5 bg-white border-t border-[#E8ECE9] shrink-0 space-y-2">
                {messages.some((m) => m.sender === 'supervisor') && (
                  <div className="sv-msg-enter flex flex-wrap gap-1">
                    {['Calling 112 now', 'Contacting family', 'False alarm'].map(
                      (quickText) => (
                        <button
                          key={quickText}
                          type="button"
                          onClick={() => handleSendMessage(quickText)}
                          className="h-6 px-2 rounded-full border border-[#DCE5E0] bg-[#F8FAFC] hover:bg-[#E8F8F0] hover:border-[#11895E]/40 text-[10.5px] font-semibold text-[#064E3B] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {quickText}
                        </button>
                      )
                    )}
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
                    placeholder="Message..."
                    aria-label="Message supervisor"
                    className="flex-1 min-w-0 h-8.5 px-3 rounded-full border border-[#DCE5E0] bg-[#F8FAFC] text-[12px] text-[#1A202C] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#11895E] focus:bg-white transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={!draftMessage.trim()}
                    aria-label="Send message"
                    className="size-8.5 rounded-full bg-[#064E3B] hover:bg-[#053E2F] disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </form>
              </div>
            </section>
            )}
          </div>

          {/* Design v4 Collapsed Floating Supervisor Chat Widget — dedicated clearance row so it never overlaps bottom card actions */}
          {!isV4ChatDocked && (
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setIsV4ChatDocked(true);
                  setChatOpen(false);
                }}
                aria-expanded={false}
                aria-label="Expand supervisor chat with Vikram Deshmukh"
                className={`h-[52px] pl-2 pr-5 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white shadow-[0_12px_28px_-6px_rgba(6,78,59,0.45)] flex items-center gap-3 transition-all cursor-pointer ${
                  isChatHighlighted ? 'ring-4 ring-[#10B981]/40' : ''
                }`}
              >
                <span className="relative size-9 rounded-full bg-[#E8D7B4] text-[#1A202C] font-bold text-[12.5px] flex items-center justify-center shrink-0">
                  VD
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#064E3B]">
                      {unreadCount}
                    </span>
                  )}
                </span>
                <span className="text-left leading-tight">
                  <span className="block text-[13.5px] font-bold text-white whitespace-nowrap">
                    Vikram Deshmukh
                  </span>
                  <span className="block text-[11.5px] font-medium text-white/80 whitespace-nowrap mt-0.5">
                    {unreadCount > 0
                      ? 'New supervisor message'
                      : 'Tap to open the chat'}
                  </span>
                </span>
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Design v2: Alert Banner + Unified Member/Map/Contacts Card (Left) + Calling Card (Right) */
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_370px] xl:grid-cols-[minmax(0,1fr)_410px] gap-4 items-stretch">
          <div className="flex flex-col gap-3.5 min-w-0">
            {alertBannerSection}

            <section className="flex-1 bg-white border border-[#E8E8E8] rounded-[14px] p-5 shadow-2xs flex flex-col">
              {memberTelemetryBar}

              <div className="mt-4 flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-5 items-stretch">
                {liveMapPanel}
                {emergencyContactsPanel}
              </div>
            </section>
          </div>

          <section className="bg-white border border-[#E8E8E8] rounded-[14px] p-5 flex flex-col items-center justify-between text-center shadow-2xs min-h-[580px]">
            {callingCardContent}
          </section>
        </div>
      )}

      {/* Floating Bottom-Right Supervisor Chat Drawer (shown on v1–v3 only; on v4 expanding docks back to Card 4) */}
      {designVersion !== 'v4' && chatOpen && (
        <section
          aria-label="Supervisor Chat"
          className="fixed bottom-[78px] right-4 sm:right-6 z-50 w-[calc(100vw-32px)] sm:w-[360px] h-[430px] bg-white rounded-[16px] border border-[#DCE5E0] shadow-[0_24px_48px_-12px_rgba(15,23,42,0.24)] flex flex-col overflow-hidden"
        >
          {/* Chat Drawer Header */}
          <div className="px-4 py-3 bg-[#064E3B] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="size-9 rounded-full bg-[#E8D7B4] text-[#1A202C] font-bold text-[12.5px] flex items-center justify-center shrink-0">
                VD
              </div>
              <div className="min-w-0">
                <h2 className="text-[14.5px] font-bold leading-tight truncate">
                  Vikram Deshmukh
                </h2>
                <p className="text-[11.5px] text-white/80 leading-tight mt-0.5 truncate">
                  Supervisor · {incident.incidentCode}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close supervisor chat"
              className="size-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Messages Thread */}
          <div className="flex-1 min-h-0 overflow-y-auto sv-timeline-scroll p-3.5 space-y-3 select-text bg-[#FAFBFB]">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <span className="size-11 rounded-full bg-[#E8F8F0] text-[#064E3B] flex items-center justify-center mb-2.5">
                  <MessageSquare className="w-5 h-5" aria-hidden="true" />
                </span>
                <p className="text-[13.5px] font-bold text-[#1A202C]">
                  No messages yet
                </p>
                <p className="text-[12px] text-[#64748B] mt-1 leading-relaxed">
                  Messages with Vikram Deshmukh regarding{' '}
                  {incident.incidentCode} will appear here.
                </p>
              </div>
            ) : (
              messages.map((msg) =>
                msg.sender === 'supervisor' ? (
                  <div
                    key={msg.id}
                    className="sv-msg-enter flex flex-col items-start"
                  >
                    <div className="w-full rounded-[12px] rounded-tl-[4px] border border-[#C6ECD9] bg-white px-3 py-2.5 text-[12.5px] leading-[1.45] text-[#1A202C] shadow-2xs">
                      {msg.text}
                    </div>
                    <span className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    className="sv-msg-enter flex flex-col items-end"
                  >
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

          {/* Quick Replies + Composer */}
          <div className="p-3 bg-white border-t border-[#E8ECE9] shrink-0 space-y-2">
            {messages.some((m) => m.sender === 'supervisor') && (
              <div className="sv-msg-enter flex flex-wrap gap-1.5">
                {['Calling 112 now', 'Contacting family', 'False alarm'].map(
                  (quickText) => (
                    <button
                      key={quickText}
                      type="button"
                      onClick={() => handleSendMessage(quickText)}
                      className="h-6.5 px-2.5 rounded-full border border-[#DCE5E0] bg-[#F8FAFC] hover:bg-[#E8F8F0] hover:border-[#11895E]/40 text-[11px] font-semibold text-[#064E3B] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {quickText}
                    </button>
                  )
                )}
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
                placeholder="Message Vikram Deshmukh..."
                aria-label="Message supervisor"
                className="flex-1 min-w-0 h-9 px-3.5 rounded-full border border-[#DCE5E0] bg-[#F8FAFC] text-[12.5px] text-[#1A202C] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#11895E] focus:bg-white transition-colors"
              />
              <button
                type="submit"
                disabled={!draftMessage.trim()}
                aria-label="Send message"
                className="size-9 rounded-full bg-[#064E3B] hover:bg-[#053E2F] disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Bottom-Right Floating Supervisor Pill Launcher (Design v1–v3 only; Design v4 uses non-overlapping dock below workspace) */}
      {designVersion !== 'v4' && (
        <button
          type="button"
          onClick={() => setChatOpen((prev) => !prev)}
          aria-expanded={chatOpen}
          aria-label="Toggle supervisor chat with Vikram Deshmukh"
          className={`fixed bottom-4 right-4 sm:right-6 z-50 h-[52px] pl-2 pr-5 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white shadow-[0_12px_28px_-6px_rgba(6,78,59,0.45)] flex items-center gap-3 transition-all cursor-pointer ${
            isChatHighlighted ? 'ring-4 ring-[#10B981]/40' : ''
          }`}
        >
          <span className="relative size-9 rounded-full bg-[#E8D7B4] text-[#1A202C] font-bold text-[12.5px] flex items-center justify-center shrink-0">
            VD
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#064E3B]">
                {unreadCount}
              </span>
            )}
          </span>
          <span className="text-left leading-tight">
            <span className="block text-[13.5px] font-bold text-white whitespace-nowrap">
              Vikram Deshmukh
            </span>
            <span className="block text-[11.5px] font-medium text-white/80 whitespace-nowrap mt-0.5">
              {unreadCount > 0
                ? 'New supervisor message'
                : chatOpen
                ? 'Tap to close chat'
                : 'Tap to open the chat'}
            </span>
          </span>
        </button>
      )}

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
        initialIsFalsePositive={savedCallLog?.isFalsePositive ?? false}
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
            className="bg-white rounded-[16px] shadow-2xl border border-[#DCE5E0] w-full max-w-5xl h-[86vh] flex flex-col overflow-hidden relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span className="size-9 rounded-full bg-[#E8F8F0] border border-[#C6ECD9] flex items-center justify-center text-[#064E3B] shrink-0">
                  <MapPin
                    className="w-5 h-5 text-[#0D6E4B]"
                    aria-hidden="true"
                  />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[17px] font-bold text-[#1A202C] truncate">
                      Live GPS Location — {incident.parentName}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F8F0] text-[#0D6E4B] text-[12px] font-bold shrink-0">
                      <span className="size-1.5 rounded-full bg-[#10B981]" />
                      GPS live
                    </span>
                  </div>
                  <p className="text-[13px] text-[#64748B] truncate mt-0.5">
                    {displayAddress} · Accuracy ±18m (GPS)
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
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EA580C]/40" />
                  <span className="relative inline-flex rounded-full size-10 items-center justify-center bg-[#EA580C] text-white font-bold text-[13px] ring-4 ring-white shadow-lg">
                    {getInitials(incident.parentName)}
                  </span>
                </span>
              </div>

              {/* Floating Live Coordinates & Patient Card Overlay */}
              <div className="absolute top-4 left-4 z-20 bg-white/95 backdrop-blur-xs rounded-[10px] border border-[#CBD5E1] p-3 shadow-lg max-w-xs text-left">
                <p className="text-[11.5px] font-bold text-[#64748B] uppercase tracking-wide">
                  Device Location Status
                </p>
                <p className="text-[14px] font-bold text-[#1A202C] mt-0.5 tabular-nums">
                  {displayCoords}
                </p>
                <div className="mt-2 pt-2 border-t border-[#F1F5F9] space-y-1 text-[12.5px]">
                  <div className="flex justify-between gap-4 text-[#64748B]">
                    <span>Device:</span>
                    <span className="font-semibold text-[#1A202C] tabular-nums">
                      {incident.deviceId}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-[#64748B]">
                    <span>Battery:</span>
                    <span className="font-semibold text-[#1A202C] tabular-nums">
                      {incident.battery}% ({incident.deviceStatus})
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-[#64748B]">
                    <span>Last Update:</span>
                    <span className="font-semibold text-[#1A202C] tabular-nums">
                      {acceptedShort} ({incident.lastUpdated})
                    </span>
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
                    onClick={() =>
                      setModalMapZoom((z) =>
                        Math.min(2.5, +(z + 0.25).toFixed(2))
                      )
                    }
                    className="size-9 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-lg border-b border-[#E2E8F0] cursor-pointer"
                    title="Zoom In"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setModalMapZoom((z) =>
                        Math.max(0.9, +(z - 0.25).toFixed(2))
                      )
                    }
                    className="size-9 flex items-center justify-center text-[#1A202C] hover:bg-[#F1F5F9] font-bold text-lg cursor-pointer"
                    title="Zoom Out"
                  >
                    −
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
