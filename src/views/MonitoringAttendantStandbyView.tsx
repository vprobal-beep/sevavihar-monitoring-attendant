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
      {
        id: 'ALT-09841',
        incidentCode: 'INC-1046',
        flowType: 'wearable-answered',
        parentName: 'Raghavendra Rao',
        gender: 'Male',
        age: 76,
        parentPhone: '+91 98490 31452',
        alertType: 'SOS',
        statusLabel: 'New alert',
        timeAgoLabel: 'Just now',
        severity: 'Critical',
        deviceId: 'SV-WR-4412',
        deviceStatus: 'Online',
        lastLocation: 'Banjara Hills, Hyderabad',
        fullAddress: 'Road No. 12, Banjara Hills, Hyderabad, Telangana 500034',
        coordinates: '17.4126° N, 78.4398° E',
        battery: 73,
        lastUpdated: '15s ago',
        emergencyContact: {
          name: 'Prashanth Rao',
          phone: '+91 98491 77204',
        },
        emergencyContacts: [
          { name: 'Prashanth Rao', relation: 'Son', phone: '+91 98491 77204' },
          { name: 'Lakshmi Devi', relation: 'Wife', phone: '+91 98490 55109' },
          { name: 'Srinivas Rao', relation: 'Brother', phone: '+91 98480 41290' },
          { name: 'Dr. Madhavi Nair', relation: 'Physician', phone: '+91 98492 88310' },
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
      {
        id: 'ALT-09842',
        incidentCode: 'INC-1047',
        flowType: 'mobile-answered',
        parentName: 'Savita Deshpande',
        gender: 'Female',
        age: 74,
        parentPhone: '+91 98220 67143',
        alertType: 'Fall Detected',
        statusLabel: 'New alert',
        timeAgoLabel: 'Just now',
        severity: 'Critical',
        deviceId: 'SV-PD-2294',
        deviceStatus: 'Online',
        lastLocation: 'Kothrud, Pune',
        fullAddress: 'Plot 18, Dahanukar Colony, Kothrud, Pune, Maharashtra 411038',
        coordinates: '18.5018° N, 73.8124° E',
        battery: 58,
        lastUpdated: '25s ago',
        emergencyContact: {
          name: 'Nikhil Deshpande',
          phone: '+91 98221 44098',
        },
        emergencyContacts: [
          { name: 'Nikhil Deshpande', relation: 'Son', phone: '+91 98221 44098' },
          { name: 'Aditi Kulkarni', relation: 'Daughter', phone: '+91 98220 90812' },
          { name: 'Prakash Joshi', relation: 'Neighbor', phone: '+91 98223 11904' },
          { name: 'Dr. Sameer Gokhale', relation: 'Physician', phone: '+91 98224 55320' },
        ],
      },
    ],
  },
];

const DECLINE_REASONS = [
  'Handling another emergency',
  'Taking a scheduled break',
  'Ending shift',
  'Technical / audio issue',
  'Other',
] as const;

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
    'v4'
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
  const [showDeclineReasonPrompt, setShowDeclineReasonPrompt] = useState(false);
  const [selectedDeclineReason, setSelectedDeclineReason] = useState<string>('');
  const [customDeclineReason, setCustomDeclineReason] = useState<string>('');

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
    if (!isConnected || !isAvailable || incomingAlert || acceptedIncident) {
      return;
    }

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
      setShowDeclineReasonPrompt(false);
      setSelectedDeclineReason('');
      setCustomDeclineReason('');
      setIsAvailable(true);
      setAlertIndex(0);
      setIsInstanceSwitchPending(true);
    },
    []
  );

  const handleAvailabilityChange = useCallback(
    (available: boolean) => {
      setIsAvailable(available);
      setShowDeclineReasonPrompt(false);
      setSelectedDeclineReason('');
      setCustomDeclineReason('');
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
    setSelectedDeclineReason('');
    setCustomDeclineReason('');
    setShowDeclineReasonPrompt(true);
  }, []);

  const handleCancelDeclineReason = useCallback(() => {
    setShowDeclineReasonPrompt(false);
    setSelectedDeclineReason('');
    setCustomDeclineReason('');
  }, []);

  const isDeclineReasonValid =
    selectedDeclineReason.length > 0 &&
    (selectedDeclineReason !== 'Other' || customDeclineReason.trim().length > 0);

  const handleConfirmDeclineReason = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!isDeclineReasonValid) return;
      setShowDeclineReasonPrompt(false);
      setSelectedDeclineReason('');
      setCustomDeclineReason('');
      setIncomingAlert(null);
      setAlertIndex((i) => i + 1);
      setSessionDeclinedDelta((d) => d + 1);
      showNotice('Alert declined.');
    },
    [isDeclineReasonValid, showNotice]
  );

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
      {incomingAlert && !acceptedIncident && !showDeclineReasonPrompt && (
        <IncomingAlertPopup
          alert={incomingAlert}
          onDecline={handleDecline}
          onAccept={handleAccept}
        />
      )}

      {/* Reason for Decline Modal */}
      {incomingAlert && !acceptedIncident && showDeclineReasonPrompt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="decline-reason-heading"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
        >
          <form
            onSubmit={handleConfirmDeclineReason}
            className="w-[404px] max-w-full rounded-[20px] bg-white shadow-[0px_24px_48px_-12px_rgba(0,0,0,0.32)] box-border flex flex-col p-5 text-left select-none"
          >
            <div className="pb-3.5 border-b border-[#EDF1EF]">
              <h2
                id="decline-reason-heading"
                className="text-[18px] leading-6 font-semibold text-[#1A202C]"
              >
                Reason for decline
              </h2>
              <p className="mt-1 text-[13.5px] leading-5 text-[#64748B]">
                Select a reason for declining {incomingAlert.parentName}&apos;s{' '}
                {incomingAlert.alertType} alert.
              </p>
            </div>

            <div className="mt-4 flex flex-col gap-2" role="radiogroup" aria-label="Reason for decline">
              {DECLINE_REASONS.map((reason) => {
                const isSelected = selectedDeclineReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedDeclineReason(reason)}
                    className={`w-full rounded-[12px] border px-3.5 py-2.5 flex items-center gap-3 text-left text-[14.5px] font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#064E3B] bg-[#F0FDF4] text-[#064E3B]'
                        : 'border-[#E2E8F0] bg-white text-[#1A202C] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span
                      className={`size-4 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'border-[#064E3B]'
                          : 'border-[#CBD5E1]'
                      }`}
                    >
                      {isSelected && (
                        <span className="size-2 rounded-full bg-[#064E3B]" />
                      )}
                    </span>
                    <span>{reason}</span>
                  </button>
                );
              })}
            </div>

            {selectedDeclineReason === 'Other' && (
              <div className="mt-3">
                <label htmlFor="custom-decline-reason" className="sr-only">
                  Specify reason
                </label>
                <textarea
                  id="custom-decline-reason"
                  rows={3}
                  autoFocus
                  value={customDeclineReason}
                  onChange={(e) => setCustomDeclineReason(e.target.value)}
                  placeholder="Enter reason for declining..."
                  className="w-full rounded-[12px] border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#064E3B] focus:ring-2 focus:ring-[#064E3B]/15 resize-none select-text"
                />
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCancelDeclineReason}
                className="h-[44px] rounded-full border border-[#D8E0DC] bg-white text-[#1A202C] text-[15.5px] font-semibold hover:bg-[#F8FAFC] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isDeclineReasonValid}
                className="h-[44px] rounded-full bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-45 disabled:hover:bg-[#DC2626] disabled:cursor-not-allowed text-white text-[15.5px] font-semibold transition-colors cursor-pointer"
              >
                Confirm Decline
              </button>
            </div>
          </form>
        </div>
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
