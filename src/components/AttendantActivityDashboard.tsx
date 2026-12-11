import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BellOff,
  Check,
  ChevronDown,
  Clock,
  PhoneCall,
  Radio,
  Timer,
  WifiOff,
} from 'lucide-react';

export type ShiftPeriod = 'Current Shift' | 'Last 7 Days' | 'This Month';

interface ShiftMetrics {
  avgResponseTime: string;
  avgResponseTrend: string;
  avgHandlingTime: string;
  avgHandlingTrend: string;
  slaCompliance: string;
  slaComplianceTrend: string;
  slaBreaches: number;
  slaBreachesTrend: string;
  emergencyCalls: number;
  emergencyCallsTrend: string;
  alertsDeclined: number;
  alertsDeclinedTrend: string;
  handled: number;
  resolved: number;
  escalated: number;
  falseAlerts: number;
}

const SHIFT_PRESETS: Record<ShiftPeriod, ShiftMetrics> = {
  'Current Shift': {
    avgResponseTime: '24 sec',
    avgResponseTrend: '↓ 3s vs last shift',
    avgHandlingTime: '3 min 42 sec',
    avgHandlingTrend: '↓ 18s vs last shift',
    slaCompliance: '97.1%',
    slaComplianceTrend: '↑ 1.2% vs last shift',
    slaBreaches: 1,
    slaBreachesTrend: '↓ 1 vs last shift',
    emergencyCalls: 6,
    emergencyCallsTrend: '↑ 2 vs last shift',
    alertsDeclined: 2,
    alertsDeclinedTrend: '↓ 1 vs last shift',
    handled: 14,
    resolved: 10,
    escalated: 2,
    falseAlerts: 2,
  },
  'Last 7 Days': {
    avgResponseTime: '21 sec',
    avgResponseTrend: '↓ 4s vs prev 7d',
    avgHandlingTime: '3 min 28 sec',
    avgHandlingTrend: '↓ 22s vs prev 7d',
    slaCompliance: '98.4%',
    slaComplianceTrend: '↑ 0.9% vs prev 7d',
    slaBreaches: 2,
    slaBreachesTrend: '↓ 2 vs prev 7d',
    emergencyCalls: 34,
    emergencyCallsTrend: '↑ 4 vs prev 7d',
    alertsDeclined: 9,
    alertsDeclinedTrend: '↓ 3 vs prev 7d',
    handled: 86,
    resolved: 58,
    escalated: 11,
    falseAlerts: 9,
  },
  'This Month': {
    avgResponseTime: '23 sec',
    avgResponseTrend: '↓ 2s vs last month',
    avgHandlingTime: '3 min 35 sec',
    avgHandlingTrend: '↓ 14s vs last month',
    slaCompliance: '97.9%',
    slaComplianceTrend: '↑ 1.5% vs last month',
    slaBreaches: 5,
    slaBreachesTrend: '↓ 3 vs last month',
    emergencyCalls: 128,
    emergencyCallsTrend: '↑ 8% vs last month',
    alertsDeclined: 31,
    alertsDeclinedTrend: '↓ 5 vs last month',
    handled: 338,
    resolved: 226,
    escalated: 42,
    falseAlerts: 34,
  },
};

const SHIFT_OPTIONS: ShiftPeriod[] = [
  'Current Shift',
  'Last 7 Days',
  'This Month',
];

interface AttendantActivityDashboardProps {
  isConnected: boolean;
  isAvailable?: boolean;
  onAvailabilityChange?: (available: boolean) => void;
  sessionDeclinedDelta?: number;
  sessionResolvedDelta?: number;
  sessionEmergencyDelta?: number;
}

export const AttendantActivityDashboard: React.FC<
  AttendantActivityDashboardProps
> = ({
  isConnected,
  isAvailable = false,
  onAvailabilityChange,
  sessionDeclinedDelta = 0,
  sessionResolvedDelta = 0,
  sessionEmergencyDelta = 0,
}) => {
  const [selectedPeriod, setSelectedPeriod] =
    useState<ShiftPeriod>('Current Shift');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setPeriodMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPeriodMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const base = SHIFT_PRESETS[selectedPeriod];
  const isCurrentShift = selectedPeriod === 'Current Shift';
  const metrics: ShiftMetrics = isCurrentShift
    ? {
        ...base,
        alertsDeclined: base.alertsDeclined + sessionDeclinedDelta,
        resolved: base.resolved + sessionResolvedDelta,
        emergencyCalls: base.emergencyCalls + sessionEmergencyDelta,
      }
    : base;

  const totalIncidents =
    metrics.handled +
    metrics.resolved +
    metrics.escalated +
    metrics.falseAlerts;

  const breakdownItems = [
    {
      key: 'handled',
      label: 'Handled',
      value: metrics.handled,
      color: '#1B6A47',
    },
    {
      key: 'resolved',
      label: 'Resolved',
      value: metrics.resolved,
      color: '#9CD5B5',
    },
    {
      key: 'escalated',
      label: 'Escalated',
      value: metrics.escalated,
      color: '#F87171',
    },
    {
      key: 'falseAlerts',
      label: 'False Alerts',
      value: metrics.falseAlerts,
      color: '#C8D3DE',
    },
  ];

  // Donut SVG geometry (clockwise from 12 o'clock matching reference)
  const radius = 72;
  const strokeWidth = 26;
  const circumference = 2 * Math.PI * radius;
  let cumulativeFraction = 0;

  const donutSegments = breakdownItems.map((item) => {
    const fraction = totalIncidents > 0 ? item.value / totalIncidents : 0;
    const dashLength = fraction * circumference;
    const dashOffset = -cumulativeFraction * circumference;
    cumulativeFraction += fraction;
    return {
      ...item,
      dashLength,
      dashOffset,
    };
  });

  const kpiCards = [
    {
      id: 'avg-response',
      title: 'Avg. Response Time',
      value: metrics.avgResponseTime,
      trend: metrics.avgResponseTrend,
      icon: Clock,
      imageSrc: undefined as string | undefined,
    },
    {
      id: 'avg-handling',
      title: 'Avg. Handling Time',
      value: metrics.avgHandlingTime,
      trend: metrics.avgHandlingTrend,
      icon: Timer,
      imageSrc: undefined as string | undefined,
    },
    {
      id: 'sla-compliance',
      title: 'SLA Compliance',
      value: metrics.slaCompliance,
      trend: metrics.slaComplianceTrend,
      icon: Award,
      imageSrc: undefined as string | undefined,
    },
    {
      id: 'sla-breaches',
      title: 'SLA Breaches',
      value: String(metrics.slaBreaches),
      trend: metrics.slaBreachesTrend,
      icon: AlertTriangle,
      imageSrc: undefined as string | undefined,
    },
    {
      id: 'emergency-calls',
      title: 'Emergency Calls',
      value: String(metrics.emergencyCalls),
      trend: metrics.emergencyCallsTrend,
      icon: PhoneCall,
      imageSrc: undefined as string | undefined,
    },
    {
      id: 'alerts-declined',
      title: 'Alerts Declined',
      value: String(metrics.alertsDeclined),
      trend: metrics.alertsDeclinedTrend,
      icon: BellOff,
      imageSrc: undefined as string | undefined,
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-5 sm:py-6 flex flex-col gap-4 select-none">
      {/* Top Bar: My Activity Heading + Period Selector */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] sm:text-[24px] font-bold text-[#1A202C] leading-7 tracking-tight">
          My Activity
        </h1>

        <div ref={dropdownRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setPeriodMenuOpen((prev) => !prev)}
            aria-haspopup="listbox"
            aria-expanded={periodMenuOpen}
            className="h-10 px-4 rounded-full bg-white border border-[#E8E8E8] hover:border-[#CBD5E1] text-[13.5px] font-semibold text-[#1A202C] inline-flex items-center gap-2.5 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{selectedPeriod}</span>
            <ChevronDown
              className={`w-4 h-4 text-[#64748B] transition-transform duration-150 ${
                periodMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {periodMenuOpen && (
            <div
              role="listbox"
              aria-label="Select activity timeframe"
              className="absolute right-0 mt-1.5 w-44 rounded-[12px] bg-white border border-[#E8E8E8] shadow-lg py-1.5 z-30"
            >
              {SHIFT_OPTIONS.map((option) => {
                const isActive = option === selectedPeriod;
                return (
                  <button
                    key={option}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      setSelectedPeriod(option);
                      setPeriodMenuOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-[13.5px] flex items-center justify-between transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EBF7F2] text-[#0D6E4B] font-semibold'
                        : 'text-[#1A202C] hover:bg-[#F8FAFC] font-medium'
                    }`}
                  >
                    <span>{option}</span>
                    {isActive && (
                      <Check
                        className="w-3.5 h-3.5 text-[#11895E]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 6 KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-[10px] xl:gap-[12px] w-full h-auto select-none">
        {kpiCards.map((card) => {
          const IconComponent = card.icon;
          return (
            <div
              key={card.id}
              className="bg-white border border-[#E8E8E8] rounded-[10px] p-[14px] shadow-2xs hover:shadow-xs transition-shadow flex items-center w-full h-full select-none"
            >
              <div className="flex flex-row items-start gap-[10px] w-full min-w-0">
                {card.imageSrc ? (
                  <img
                    src={card.imageSrc}
                    alt={card.title}
                    referrerPolicy="no-referrer"
                    className="w-[32px] h-[32px] object-contain shrink-0"
                  />
                ) : (
                  <IconComponent
                    className="w-[30px] h-[30px] text-[#0F6D45] stroke-[2] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <div className="flex flex-col items-start leading-tight min-w-0 flex-1">
                  <span className="text-[13px] xl:text-[13.5px] font-bold text-[#1A202C] leading-[17px] w-full">
                    {card.title}
                  </span>
                  <span className="text-[21px] xl:text-[23px] font-bold text-[#1C1C1C] leading-[27px] mt-1 truncate w-full tabular-nums">
                    {card.value}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom 2-Column Row: Incident Breakdown Chart & Wide Standby Card */}
      <div className="grid grid-cols-1 lg:grid-cols-[450px_minmax(0,1fr)] xl:grid-cols-[480px_minmax(0,1fr)] gap-4 items-stretch">
        {/* Left Card: Donut Chart & Incident Breakdown */}
        <section className="bg-white border border-[#E8E8E8] rounded-[12px] p-5 sm:p-6 shadow-2xs flex flex-col items-center justify-center gap-7 h-[510px] overflow-hidden">
          {/* Larger Donut Chart on Top */}
          <div className="relative w-[225px] h-[225px] sm:w-[250px] sm:h-[250px] xl:w-[270px] xl:h-[270px] shrink-0 flex items-center justify-center">
                  <svg
                    viewBox="0 0 180 180"
                    className="w-full h-full -rotate-90"
                    role="img"
                    aria-label={`Total incidents ${totalIncidents}`}
                  >
                    <circle
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="none"
                      stroke="#F1F5F9"
                      strokeWidth={strokeWidth}
                    />
                    {donutSegments.map((seg) => {
                      const isDimmed = hoveredSlice && hoveredSlice !== seg.key;
                      return (
                        <circle
                          key={seg.key}
                          cx="90"
                          cy="90"
                          r={radius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={strokeWidth}
                          strokeDasharray={`${seg.dashLength} ${circumference}`}
                          strokeDashoffset={seg.dashOffset}
                          className="transition-opacity duration-150 cursor-pointer"
                          style={{ opacity: isDimmed ? 0.45 : 1 }}
                          onMouseEnter={() => setHoveredSlice(seg.key)}
                          onMouseLeave={() => setHoveredSlice(null)}
                        />
                      );
                    })}
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none select-none">
                    <span className="text-[42px] xl:text-[46px] font-bold text-[#1C1C1C] leading-none tracking-tight tabular-nums">
                      {totalIncidents}
                    </span>
                    <span className="mt-1.5 text-[15px] font-medium text-[#64748B] leading-snug text-center">
                      Total
                      <br />
                      Incidents
                    </span>
                  </div>
                </div>

                {/* Side-by-Side Breakdown Legends at Bottom */}
                <div className="w-full pt-5 border-t border-[#EDF2F7] grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-3 sm:gap-2 shrink-0">
                  {breakdownItems.map((item) => {
                    const isHighlighted = hoveredSlice === item.key;
                    return (
                      <div
                        key={item.key}
                        onMouseEnter={() => setHoveredSlice(item.key)}
                        onMouseLeave={() => setHoveredSlice(null)}
                        className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-[8px] transition-colors cursor-pointer ${
                          isHighlighted ? 'bg-[#F8FAFC]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span
                            className="w-[10px] h-[10px] rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                            aria-hidden="true"
                          />
                          <span className="text-[13.5px] font-medium text-[#334155]">
                            {item.label}
                          </span>
                        </div>
                        <span className="mt-1 text-[20px] font-bold text-[#0F172A] tabular-nums leading-none">
                          {item.value}
                        </span>
                      </div>
                    );
                  })}
                </div>
        </section>

        {/* Right Card: Wide Standby Status Card */}
        <section className="bg-white border border-[#E8E8E8] rounded-[12px] p-6 sm:p-8 shadow-2xs flex flex-col items-center justify-center text-center h-[510px] overflow-hidden">
          <div className="flex flex-col items-center text-center max-w-md w-full">
                {!isConnected ? (
                  <div
                    className="w-20 h-20 rounded-full bg-[#FFF8EC] border border-[#F2D9AC] flex items-center justify-center text-[#B75000]"
                    aria-hidden="true"
                  >
                    <WifiOff className="w-8 h-8 stroke-[1.8]" />
                  </div>
                ) : isAvailable ? (
                  <div
                    className="w-20 h-20 rounded-full bg-[#E6F4EA] border border-[#C6ECD9] flex items-center justify-center text-[#11895E] sv-standby-ring"
                    aria-hidden="true"
                  >
                    <Radio className="w-8 h-8 stroke-[1.8]" />
                  </div>
                ) : (
                  <div
                    className="w-20 h-20 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] flex items-center justify-center text-[#475569]"
                    aria-hidden="true"
                  >
                    <BellOff className="w-8 h-8 stroke-[1.8]" />
                  </div>
                )}

                <h2 className="mt-6 text-[24px] sm:text-[26px] font-bold text-[#1C1C1C] leading-[1.25] tracking-tight">
                  {!isConnected
                    ? 'Connection interrupted'
                    : isAvailable
                    ? 'Ready to receive alerts'
                    : 'Not available for alerts'}
                </h2>

                <p className="mt-3 text-[15px] sm:text-[16px] font-medium text-[#475569] leading-[1.5]">
                  {!isConnected
                    ? 'Attempting to restore connection to the alert monitoring server.'
                    : isAvailable
                    ? 'You are available to receive incoming emergency alerts.'
                    : 'Your status is set to Not Available.'}
                </p>

                {(!isConnected || isAvailable) && (
                  <p className="mt-1.5 text-[13px] sm:text-[14px] font-normal text-[#64748B] leading-[1.5]">
                    {!isConnected
                      ? 'Emergency alert delivery will resume automatically once reconnected.'
                      : 'An alert will appear automatically when your assistance is required.'}
                  </p>
                )}

                {onAvailabilityChange && isConnected && (
                  <div className="mt-6 inline-flex items-center gap-3">
                    <span className="text-[14px] font-bold text-[#1A202C]">
                      Available
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isAvailable}
                      onClick={() => onAvailabilityChange(!isAvailable)}
                      className={`w-11 h-6 flex items-center rounded-full p-1 duration-300 cursor-pointer ${
                        isAvailable ? 'bg-[#11895E]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <div
                        className={`bg-white w-4 h-4 rounded-full shadow-md transform duration-300 ${
                          isAvailable ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>
        </section>
      </div>
    </div>
  );
};
