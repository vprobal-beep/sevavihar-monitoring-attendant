import React, { useCallback, useEffect, useState } from 'react';
import { AttendantHeader } from '../components/AttendantHeader';
import { AttendantActivityDashboard } from '../components/AttendantActivityDashboard';
import {
  IncomingAlertPopup,
  type IncomingAlertData,
} from '../components/IncomingAlertPopup';
import {
  ActiveIncidentView,
  type ActiveIncidentDetails,
  type IncidentFlowType,
} from '../components/ActiveIncidentView';

type AlertQueueItem = IncomingAlertData & {
  incidentCode: string;
  flowType: IncidentFlowType;
  battery: number;
  lastUpdated: string;
  fullAddress?: string;
  coordinates?: string;
  emergencyContact: {
    name: string;
    phone: string;
  };
  emergencyContacts?: {
    name: string;
    relation: string;
    phone: string;
  }[];
};

interface DemoInstanceConfig {
  id: 'instance-1' | 'instance-2' | 'instance-3';
  label: string;
  shortLabel: string;
  flowType: IncidentFlowType;
  queue: AlertQueueItem[];
}

const DEMO_INSTANCES: DemoInstanceConfig[] = [
  {
    id: 'instance-1',
    label: 'Instance 1 · 112 Escalation',
    shortLabel: '1. 112 Escalation',
    flowType: 'escalation-112',
    queue: [
      {
        id: 'ALT-05188',
        incidentCode: 'INC-1042',
        flowType: 'escalation-112',
        parentName: 'Gurdeep Singh',
        gender: 'Male',
        age: 40,
        parentPhone: '+91 8950716200',
        alertType: 'SOS',
        statusLabel: 'New alert',
        timeAgoLabel: 'Just now',
        severity: 'Critical',
        deviceId: 'XPN-05188',
        deviceStatus: 'Online',
        lastLocation: 'Jagadhri, Haryana',
        fullAddress: '26E, Professor Colony, Krishna Colony, Prem Colony, Jagadhri, Haryana 135001',
        coordinates: '30.1691° N, 77.3005° E',
        battery: 81,
        lastUpdated: '30s ago',
        emergencyContact: {
          name: 'Jaideep Singh',
          phone: '+91 8950716294',
        },
        emergencyContacts: [
          { name: 'Jaideep Singh', relation: 'Son', phone: '+91 89507 16294' },
          { name: 'Amanpreet Kaur', relation: 'Daughter', phone: '+91 82958 86035' },
          { name: 'Harjit Kaur', relation: 'Sister', phone: '+91 98124 55102' },
          { name: 'Dr. Rajesh Verma', relation: 'Physician', phone: '+91 94160 33890' },
        ],
      },
      {
        id: 'ALT-09837',
        incidentCode: 'INC-1045',
        flowType: 'escalation-112',
        parentName: 'Sureshchandra Patel',
        gender: 'Male',
        age: 79,
        parentPhone: '+91 98250 44918',
        alertType: 'Fall Detected',
        statusLabel: 'New alert',
        timeAgoLabel: 'Just now',
        severity: 'Critical',
        deviceId: 'SV-WR-2910',
        deviceStatus: 'Online',
        lastLocation: 'Satellite, Ahmedabad',
        fullAddress: '14 Shantiniketan Society, Satellite Road, Ahmedabad, Gujarat',
        coordinates: '23.0258° N, 72.5214° E',
        battery: 51,
        lastUpdated: '22s ago',
        emergencyContact: {
          name: 'Kunal Patel',
          phone: '+91 98251 90344',
        },
        emergencyContacts: [
          { name: 'Kunal Patel', relation: 'Son', phone: '+91 98251 90344' },
          { name: 'Meera Patel', relation: 'Daughter', phone: '+91 98250 11842' },
          { name: 'Rameshbhai Desai', relation: 'Brother', phone: '+91 98240 65210' },
          { name: 'Dr. Anjali Shah', relation: 'Physician', phone: '+91 98795 30112' },
        ],
      },
    ],
  },
  {
    id: 'instance-2',
    label: 'Instance 2 · Wearable Answered',
    shortLabel: '2. Wearable Answered',
    flowType: 'wearable-answered',
    queue: [
      {
        id: 'ALT-09840',
        incidentCode: 'INC-1043',
        flowType: 'wearable-answered',
        parentName: 'Meenakshi Iyer',
        gender: 'Female',
        age: 72,
        parentPhone: '+91 98401 22819',
        alertType: 'Fall Detected',
        statusLabel: 'New alert',
        timeAgoLabel: 'Just now',
        severity: 'Critical',
        deviceId: 'SV-WR-3184',
        deviceStatus: 'Online',
        lastLocation: 'Indiranagar, Bengaluru',
        fullAddress: '100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru',
        coordinates: '12.9716° N, 77.6412° E',
        battery: 42,
        lastUpdated: '18s ago',
        emergencyContact: {
          name: 'Karthik Iyer',
          phone: '+91 98450 88213',
        },
        emergencyContacts: [
          { name: 'Karthik Iyer', relation: 'Son', phone: '+91 98450 88213' },
          { name: 'Divya Krishnan', relation: 'Daughter', phone: '+91 98451 44019' },
          { name: 'Subramanian Iyer', relation: 'Brother', phone: '+91 98400 71290' },
          { name: 'Dr. Kavitha Rao', relation: 'Physician', phone: '+91 98452 60918' },
        ],
      },
    ],
  },
  {
    id: 'instance-3',
    label: 'Instance 3 · Mobile Answered',
    shortLabel: '3. Mobile Answered',
    flowType: 'mobile-answered',
    queue: [
      {
        id: 'ALT-09839',
        incidentCode: 'INC-1044',
        flowType: 'mobile-answered',
        parentName: 'Harbans Lal Sharma',
        gender: 'Male',
        age: 81,
        parentPhone: '+91 9811209874',
        alertType: 'SOS',
        statusLabel: 'New alert',
        timeAgoLabel: 'Just now',
        severity: 'High',
        deviceId: 'SV-PD-1827',
        deviceStatus: 'Offline',
        lastLocation: 'Greater Kailash I, New Delhi',
        fullAddress: 'M-42 Greater Kailash Part I, New Delhi 110048',
        coordinates: '28.5494° N, 77.2425° E',
        battery: 64,
        lastUpdated: '45s ago',
        emergencyContact: {
          name: 'Neha Sharma',
          phone: '+91 98114 77021',
        },
        emergencyContacts: [
          { name: 'Neha Sharma', relation: 'Daughter', phone: '+91 98114 77021' },
          { name: 'Rohit Sharma', relation: 'Son', phone: '+91 98110 55412' },
          { name: 'Sunita Verma', relation: 'Neighbor', phone: '+91 98102 33981' },
          { name: 'Dr. Rajiv Malhotra', relation: 'Physician', phone: '+91 98111 20845' },
        ],
      },
    ],
  },
];

function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export const MonitoringAttendantStandbyView: React.FC = () => {
  const [activeInstanceId, setActiveInstanceId] =
    useState<DemoInstanceConfig['id']>('instance-1');
  const [designVersion, setDesignVersion] = useState<'v1' | 'v2' | 'v3' | 'v4'>(
    'v1'
  );
  const [isConnected, setIsConnected] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isAvailable, setIsAvailable] = useState<boolean>(false);
  const [incomingAlert, setIncomingAlert] = useState<AlertQueueItem | null>(
    null
  );
  const [receivedAt, setReceivedAt] = useState<Date | null>(null);
  const [acceptedIncident, setAcceptedIncident] =
    useState<ActiveIncidentDetails | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [alertIndex, setAlertIndex] = useState(0);
  const [sessionDeclinedDelta, setSessionDeclinedDelta] = useState(0);
  const [sessionResolvedDelta, setSessionResolvedDelta] = useState(0);
  const [isInstanceSwitchPending, setIsInstanceSwitchPending] = useState(false);

  const activeInstance =
    DEMO_INSTANCES.find((inst) => inst.id === activeInstanceId) ??
    DEMO_INSTANCES[0];

  useEffect(() => {
    if (acceptedIncident) {
      document.title = `Incident ${acceptedIncident.incidentCode}: ${acceptedIncident.parentName} - Seva Vihar`;
    } else if (incomingAlert) {
      document.title = `Incoming ${incomingAlert.alertType}: ${incomingAlert.parentName} - Seva Vihar`;
    } else {
      document.title = 'Monitoring Attendant - Seva Vihar';
    }
  }, [incomingAlert, acceptedIncident]);

  useEffect(() => {
    const handleOnline = () => setIsConnected(true);
    const handleOffline = () => setIsConnected(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Automatically show the next incoming emergency alert while connected and Available
  useEffect(() => {
    if (!isConnected || !isAvailable || incomingAlert || acceptedIncident) return;

    const delayMs = isInstanceSwitchPending
      ? 1000
      : alertIndex === 0
      ? 3000
      : 2500;
    const timer = window.setTimeout(() => {
      const queue = activeInstance.queue;
      setIncomingAlert(queue[alertIndex % queue.length]);
      setReceivedAt(new Date());
      setIsInstanceSwitchPending(false);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    isConnected,
    isAvailable,
    incomingAlert,
    acceptedIncident,
    alertIndex,
    activeInstance,
    isInstanceSwitchPending,
  ]);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 2800);
  }, []);

  const handleSelectInstance = useCallback(
    (instanceId: DemoInstanceConfig['id']) => {
      setActiveInstanceId(instanceId);
      setAcceptedIncident(null);
      setIncomingAlert(null);
      setIsAvailable(true);
      setAlertIndex(0);
      setIsInstanceSwitchPending(true);
    },
    []
  );

  const handleAvailabilityChange = useCallback(
    (available: boolean) => {
      setIsAvailable(available);
      if (!available) {
        setIncomingAlert(null);
        showNotice('Status set to Not Available. Incoming alerts stopped.');
      } else {
        showNotice('Status set to Available. Ready to receive alerts.');
      }
    },
    [showNotice]
  );

  const handleDecline = useCallback(() => {
    setIncomingAlert(null);
    setAlertIndex((i) => i + 1);
    setSessionDeclinedDelta((d) => d + 1);
    showNotice('Alert declined and routed to next attendant.');
  }, [showNotice]);

  const handleTimeout = useCallback(() => {
    setIncomingAlert(null);
    setAlertIndex((i) => i + 1);
    showNotice('No response within 20s — moved to next attendant.');
  }, [showNotice]);

  const handleAccept = useCallback(() => {
    if (!incomingAlert) return;
    const now = new Date();
    setAcceptedIncident({
      ...incomingAlert,
      receivedAtLabel: formatClock(receivedAt ?? now),
      acceptedAtLabel: formatClock(now),
    });
    setIncomingAlert(null);
  }, [incomingAlert, receivedAt]);

  const handleCompleteIncident = useCallback(() => {
    const code = acceptedIncident?.incidentCode;
    setAcceptedIncident(null);
    setAlertIndex((i) => i + 1);
    setSessionResolvedDelta((d) => d + 1);
    showNotice(
      code
        ? `Incident ${code} marked as complete. Returning to standby.`
        : 'Incident marked as complete. Returning to standby.'
    );
  }, [acceptedIncident, showNotice]);

  return (
    <div className="min-h-screen w-full bg-[#F5F5F5] flex flex-col">
      {/* External Demo Instance Switcher Bar (not part of the product UI) */}
      <aside
        aria-label="Demo instance switcher"
        className="sticky top-0 z-[60] w-full bg-[#0F172A] text-white border-b border-[#334155] px-4 sm:px-6 lg:px-[30px] py-1.5 lg:min-h-[44px] flex flex-wrap items-center justify-between gap-2 select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            role="tablist"
            aria-label="Switch layout design version"
            className="inline-flex items-center rounded-full bg-[#1E293B] p-0.5 border border-[#334155] shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={designVersion === 'v1'}
              onClick={() => setDesignVersion('v1')}
              className={`h-6 px-3 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                designVersion === 'v1'
                  ? 'bg-white text-[#0F172A] shadow-2xs'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              Design v1
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={designVersion === 'v2'}
              onClick={() => setDesignVersion('v2')}
              className={`h-6 px-3 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                designVersion === 'v2'
                  ? 'bg-white text-[#0F172A] shadow-2xs'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              Design v2
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={designVersion === 'v3'}
              onClick={() => setDesignVersion('v3')}
              className={`h-6 px-3 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                designVersion === 'v3'
                  ? 'bg-white text-[#0F172A] shadow-2xs'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              Design v3
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={designVersion === 'v4'}
              onClick={() => setDesignVersion('v4')}
              className={`h-6 px-3 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                designVersion === 'v4'
                  ? 'bg-white text-[#0F172A] shadow-2xs'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              Design v4
            </button>
          </div>

          <span className="hidden xl:inline text-[12px] font-medium text-[#CBD5E1] truncate">
            For demo purpose only — not part of UI
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Switch demo flow instance"
          className="flex flex-wrap items-center gap-1.5"
        >
          {DEMO_INSTANCES.map((instance) => {
            const isActive = instance.id === activeInstanceId;
            return (
              <button
                key={instance.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectInstance(instance.id)}
                className={`h-7 px-3 rounded-full text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#11895E] text-white shadow-2xs'
                    : 'bg-[#1E293B] text-[#CBD5E1] hover:bg-[#334155] hover:text-white'
                }`}
              >
                <span className="hidden sm:inline">{instance.label}</span>
                <span className="sm:hidden">{instance.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </aside>

      <AttendantHeader
        isConnected={isConnected}
        inIncident={Boolean(acceptedIncident)}
        isAvailable={isAvailable}
        onAvailabilityChange={handleAvailabilityChange}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full pt-1 sm:pt-2 pb-12 flex items-start justify-center">
        {acceptedIncident ? (
          <ActiveIncidentView
            key={`${acceptedIncident.incidentCode}-${activeInstanceId}`}
            incident={acceptedIncident}
            onComplete={handleCompleteIncident}
            designVersion={designVersion}
          />
        ) : (
          <AttendantActivityDashboard
            isConnected={isConnected}
            isAvailable={isAvailable}
            onAvailabilityChange={handleAvailabilityChange}
            sessionDeclinedDelta={sessionDeclinedDelta}
            sessionResolvedDelta={sessionResolvedDelta}
          />
        )}
      </main>



      {/* Incoming Emergency Alert Modal */}
      {incomingAlert && !acceptedIncident && (
        <IncomingAlertPopup
          alert={incomingAlert}
          onDecline={handleDecline}
          onAccept={handleAccept}
          onTimeout={handleTimeout}
        />
      )}

      {/* Non-blocking status notice */}
      {statusNotice && (
        <div className="fixed bottom-12 right-6 z-[130] bg-[#064E3B] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-lg">
          {statusNotice}
        </div>
      )}
    </div>
  );
};
