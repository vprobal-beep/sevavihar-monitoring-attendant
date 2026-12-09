import React, { useEffect, useMemo, useState } from 'react';
import { Filter, RotateCcw, XCircle } from 'lucide-react';
import { Header } from '../components/Header';
import { Sidebar } from '../components/Sidebar';
import { MetricsCards } from '../components/MetricsCards';
import { IndiaDeviceMap } from '../components/IndiaDeviceMap';
import { RegionalAlertsSummary } from '../components/RegionalAlertsSummary';
import { LatestAlertsTable } from '../components/LatestAlertsTable';
import {
  AssignAttendantDrawer,
  IncidentDetailModal,
} from '../components/AlertModals';
import { SecondaryPages } from '../components/SecondaryPages';
import {
  ATTENDANTS,
  DASHBOARD_METRICS,
  INITIAL_ALERTS,
  INITIAL_DEVICES,
  INITIAL_NOTIFICATIONS,
  REGION_BASE_COUNTS,
  REGIONS_LIST,
} from '../data/mockDashboardData';
import type {
  AlertRow,
  Attendant,
  DevicePin,
  NavRoute,
  NotificationItem,
} from '../types/dashboard';

const STATUS_OPTIONS = [
  { id: 'All', name: 'All Status' },
  { id: 'New', name: 'New' },
  { id: 'InProgress', name: 'In Progress' },
  { id: 'Escalated', name: 'Escalated' },
  { id: 'Resolved', name: 'Resolved' },
];

const ALERT_TYPE_OPTIONS = [
  { id: 'SOS', name: 'SOS' },
  { id: 'FALL_DETECTED', name: 'Fall Detected' },
];

const ChevronIcon: React.FC<{ isOpen: boolean }> = ({ isOpen }) => (
  <div
    className={`w-[24px] h-[24px] flex items-center justify-center shrink-0 select-none transition-transform duration-200 ${
      isOpen ? 'rotate-180' : 'rotate-0'
    }`}
  >
    <svg
      width="12"
      height="8"
      viewBox="0 0 12 8"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <path
        d="M1.41 0.590088L6 5.17009L10.59 0.590088L12 2.00009L6 8.00009L0 2.00009L1.41 0.590088Z"
        fill="#1C1B1F"
      />
    </svg>
  </div>
);

interface PillToggleProps {
  checked: boolean;
  onChange: () => void;
  activeText: string;
  inactiveText?: string;
  title: string;
}

const PillToggle: React.FC<PillToggleProps> = ({
  checked,
  onChange,
  activeText,
  inactiveText,
  title,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onChange}
    title={title}
    className={`relative inline-flex h-[28px] items-center rounded-full p-[2px] transition-colors duration-300 ease-in-out focus:outline-none cursor-pointer select-none border active:scale-[0.98] ${
      checked
        ? 'bg-[#11895E] border-[#0E6E4B] text-white shadow-xs'
        : 'bg-[#E2E8F0] border-[#CBD5E1] text-[#475569] hover:bg-[#D9E2EC]'
    }`}
  >
    <span
      className={`absolute top-[2px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] transition-all duration-300 ease-in-out pointer-events-none ${
        checked ? 'left-[calc(100%-24px)]' : 'left-[2px]'
      }`}
    />
    <span
      className={`font-bold text-[12px] leading-none whitespace-nowrap transition-all duration-300 ease-in-out select-none ${
        checked ? 'pl-2.5 pr-[26px]' : 'pl-[26px] pr-2.5'
      }`}
    >
      {checked ? activeText : inactiveText || activeText}
    </span>
  </button>
);

export const SupervisorDashboard: React.FC = () => {
  const [activeRoute, setActiveRoute] = useState<NavRoute>('/dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS
  );

  const [allUsersMode, setAllUsersMode] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const [draftStatus, setDraftStatus] = useState<string>('New');
  const [draftRegion, setDraftRegion] = useState<string>('All Regions');
  const [draftAlertType, setDraftAlertType] = useState<string>('All Alerts');

  const [appliedStatus, setAppliedStatus] = useState<string>('New');
  const [appliedRegion, setAppliedRegion] = useState<string>('All Regions');
  const [appliedAlertType, setAppliedAlertType] = useState<string>('All Alerts');

  const [openDropdown, setOpenDropdown] = useState<
    'status' | 'region' | 'alertType' | null
  >(null);

  const [devices, setDevices] = useState<DevicePin[]>(INITIAL_DEVICES);
  const [alerts, setAlerts] = useState<AlertRow[]>(INITIAL_ALERTS);
  const [metrics, setMetrics] = useState(DASHBOARD_METRICS);

  const [focusedDeviceId, setFocusedDeviceId] = useState<string | null>(null);
  const [assigningAlert, setAssigningAlert] = useState<AlertRow | null>(null);
  const [viewingIncident, setViewingIncident] = useState<AlertRow | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Dashboard - Seva Vihar';
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  useEffect(() => {
    const closeDropdowns = () => setOpenDropdown(null);
    window.addEventListener('click', closeDropdowns);
    return () => window.removeEventListener('click', closeDropdowns);
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      setDevices((prev) =>
        prev.map((d) => ({
          ...d,
          battery: d.battery > 12 ? d.battery : 12,
        }))
      );
    }, 5000);
    return () => clearInterval(timer);
  }, [autoRefresh]);

  const isFiltered =
    appliedStatus !== 'New' ||
    appliedRegion !== 'All Regions' ||
    appliedAlertType !== 'All Alerts';

  const hasPendingChanges =
    draftStatus !== appliedStatus ||
    draftRegion !== appliedRegion ||
    draftAlertType !== appliedAlertType;

  const filterButtonMode: 'filter' | 'update' | 'clear' = isFiltered
    ? hasPendingChanges
      ? 'update'
      : 'clear'
    : hasPendingChanges
    ? 'update'
    : 'filter';

  const effectiveMapStatus =
    allUsersMode && appliedStatus === 'New' ? 'All' : appliedStatus;

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return devices.filter((pin) => {
      if (q) {
        const hay = `${pin.name} ${pin.deviceId} ${pin.alertId || ''} ${pin.location} ${pin.state}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (appliedRegion !== 'All Regions' && pin.state !== appliedRegion) {
        return false;
      }
      if (
        appliedAlertType !== 'All Alerts' &&
        pin.alertType !== appliedAlertType
      ) {
        return false;
      }
      if (effectiveMapStatus !== 'All') {
        if (pin.alertStatus !== effectiveMapStatus) return false;
      }
      return true;
    });
  }, [devices, searchQuery, appliedRegion, appliedAlertType, effectiveMapStatus]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alerts.filter((row) => {
      if (q) {
        const hay = `${row.parentName} ${row.alertId} ${row.deviceId} ${row.location} ${row.state}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (appliedStatus !== 'All' && row.status !== appliedStatus) {
        return false;
      }
      if (appliedRegion !== 'All Regions' && row.state !== appliedRegion) {
        return false;
      }
      if (
        appliedAlertType !== 'All Alerts' &&
        row.alertTypeCode !== appliedAlertType
      ) {
        return false;
      }
      return true;
    });
  }, [alerts, searchQuery, appliedStatus, appliedRegion, appliedAlertType]);

  const regionCounts = useMemo(() => {
    return REGIONS_LIST.map((regionName) => {
      const activeInDataset = alerts.filter(
        (a) => a.state === regionName && a.status !== 'Resolved'
      ).length;
      const base = REGION_BASE_COUNTS[regionName] ?? 0;
      return {
        name: regionName,
        count: Math.max(activeInDataset, base),
      };
    });
  }, [alerts]);

  const handleFilterButtonClick = () => {
    if (filterButtonMode === 'clear') {
      setDraftStatus('New');
      setDraftRegion('All Regions');
      setDraftAlertType('All Alerts');
      setAppliedStatus('New');
      setAppliedRegion('All Regions');
      setAppliedAlertType('All Alerts');
      setFocusedDeviceId(null);
    } else if (filterButtonMode === 'update') {
      setAppliedStatus(draftStatus);
      setAppliedRegion(draftRegion);
      setAppliedAlertType(draftAlertType);
    }
  };

  const handleAssignAttendant = (alertId: string, attendant: Attendant) => {
    setAlerts((prev) =>
      prev.map((a) =>
        a.alertId === alertId
          ? { ...a, status: 'InProgress', assignedTo: attendant.name }
          : a
      )
    );
    setDevices((prev) =>
      prev.map((d) =>
        d.alertId === alertId
          ? {
              ...d,
              alertStatus: 'InProgress',
              deviceStatus: 'normal',
              assignedTo: attendant.name,
            }
          : d
      )
    );
    setAssigningAlert(null);
    showToast(`Alert ${alertId} assigned to ${attendant.name}`);
  };

  const handleEscalateAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.alertId === alertId ? { ...a, status: 'Escalated' } : a))
    );
    setDevices((prev) =>
      prev.map((d) =>
        d.alertId === alertId
          ? { ...d, alertStatus: 'Escalated', deviceStatus: 'warning' }
          : d
      )
    );
    setViewingIncident((prev) =>
      prev && prev.alertId === alertId ? { ...prev, status: 'Escalated' } : prev
    );
    showToast(`Alert ${alertId} escalated to Shift Supervisor`);
  };

  const handleResolveAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.alertId === alertId ? { ...a, status: 'Resolved' } : a))
    );
    setDevices((prev) =>
      prev.map((d) =>
        d.alertId === alertId
          ? { ...d, alertStatus: 'Resolved', deviceStatus: 'normal' }
          : d
      )
    );
    setMetrics((prev) => ({
      ...prev,
      activeAlerts: {
        ...prev.activeAlerts,
        total: Math.max(0, prev.activeAlerts.total - 1),
      },
    }));
    setViewingIncident(null);
    showToast(`Incident ${alertId} marked as Resolved`);
  };

  const handleSelectRegionFromSummary = (region: string) => {
    setDraftRegion(region);
    setAppliedRegion(region);
  };

  return (
    <div className="flex flex-col min-h-screen w-full bg-[#F5F5F5]">
      <Header
        onToggleMobileSidebar={() => setIsSidebarOpen((v) => !v)}
        isMobileSidebarOpen={isSidebarOpen}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onClearSearch={() => setSearchQuery('')}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onMarkRead={(id) =>
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, read: true } : n))
          )
        }
        onDeleteNotification={(id) =>
          setNotifications((prev) => prev.filter((n) => n.id !== id))
        }
        onSelectNotification={(item) => {
          setActiveRoute('/dashboard');
          if (item.deviceId) {
            const dev = devices.find((d) => d.deviceId === item.deviceId);
            if (dev) {
              setFocusedDeviceId(dev.id);
              setAllUsersMode(true);
            }
          }
        }}
        onNavigate={setActiveRoute}
      />

      <div className="flex flex-1 z-10 w-full pt-[70px] sm:pt-[80px] lg:pt-[100px]">
        <Sidebar
          activeRoute={activeRoute}
          onSelectRoute={setActiveRoute}
          isSidebarOpen={isSidebarOpen}
          onCloseMobile={() => setIsSidebarOpen(false)}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((v) => !v)}
        />

        <main
          className={`flex-1 w-full transition-all duration-300 ease-in-out bg-[#F5F5F5] min-h-[calc(100vh-70px)] sm:min-h-[calc(100vh-80px)] lg:min-h-[calc(100vh-100px)] ${
            isSidebarCollapsed ? 'lg:pl-[80px]' : 'lg:pl-[247px]'
          }`}
        >
          <div className="w-full bg-[#F5F5F5] min-h-full p-3 sm:p-4 md:p-6 flex flex-col items-start select-none overflow-x-hidden">
            {activeRoute === '/dashboard' ? (
              <div className="w-full flex flex-col items-start">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between w-full h-auto min-h-[30px] p-0 gap-3 sm:gap-[10px] select-none shrink-0">
                  <h1 className="text-[20px] sm:text-[25px] font-bold text-[#1C1C1C] leading-[26px] sm:leading-[30px]">
                    Real-time Device Monitoring
                  </h1>
                  <div className="flex items-center gap-[12px] sm:gap-[16px] flex-wrap">
                    <PillToggle
                      checked={allUsersMode}
                      onChange={() => {
                        const next = !allUsersMode;
                        setAllUsersMode(next);
                        showToast(
                          next ? 'All Users selected' : 'All Alerts selected'
                        );
                      }}
                      activeText="All Users"
                      inactiveText="All Alerts"
                      title={
                        allUsersMode
                          ? 'All Users (Click to switch to All Alerts)'
                          : 'All Alerts (Click to switch to All Users)'
                      }
                    />
                    <PillToggle
                      checked={autoRefresh}
                      onChange={() => {
                        const next = !autoRefresh;
                        setAutoRefresh(next);
                        showToast(
                          next
                            ? 'Auto Refresh Enabled'
                            : 'Auto Refresh Disabled'
                        );
                      }}
                      activeText="Auto"
                      inactiveText="Auto"
                      title="Toggle auto refresh"
                    />
                  </div>
                </div>

                <div className="w-full flex flex-col items-start gap-[15px] mt-[15px]">
                  <MetricsCards metrics={metrics} />

                  <div className="flex flex-col sm:flex-row flex-wrap lg:flex-nowrap items-stretch sm:items-center gap-[15px] w-full h-auto lg:h-[58px] p-0 relative z-30">
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenDropdown((prev) =>
                          prev === 'status' ? null : 'status'
                        );
                      }}
                      className="relative bg-white border border-[#D8D8D8] rounded-[8px] px-[16px] py-[8px] box-border flex flex-col justify-between flex-1 min-w-0 h-[58px] cursor-pointer hover:border-gray-400 transition-colors"
                    >
                      <div className="w-full h-[40px] flex flex-col justify-between items-start p-0 self-stretch">
                        <span className="w-full h-[16px] font-bold text-[13px] leading-[16px] text-[#1A202C] shrink-0">
                          Status
                        </span>
                        <div className="w-full h-[24px] flex flex-row items-center justify-between gap-[10px] self-stretch shrink-0">
                          <span className="font-normal text-[13px] leading-[16px] text-[#65748E] truncate flex-1 min-w-0">
                            {STATUS_OPTIONS.find((s) => s.id === draftStatus)
                              ?.name || 'All Status'}
                          </span>
                          <ChevronIcon isOpen={openDropdown === 'status'} />
                        </div>
                      </div>

                      {openDropdown === 'status' && (
                        <div className="absolute top-[calc(100%+4px)] left-0 right-0 bg-white border border-[#D8D8D8] rounded-[8px] shadow-md z-50 overflow-hidden py-1 max-h-[220px] overflow-y-auto">
                          {STATUS_OPTIONS.map((opt) => (
                            <div
                              key={opt.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDraftStatus(opt.id);
                                setOpenDropdown(null);
                              }}
                              className={`px-4 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                                draftStatus === opt.id
                                  ? 'bg-[#11895E] text-white'
                                  : 'text-gray-700 hover:bg-[#E6F4EA] hover:text-[#11895E]'
                              }`}
                            >
                              {opt.name}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenDropdown((prev) =>
                          prev === 'region' ? null : 'region'
                        );
                      }}
                      className="relative bg-white border border-[#D8D8D8] rounded-[8px] px-[16px] py-[8px] box-border flex flex-col justify-between flex-1 min-w-0 h-[58px] cursor-pointer hover:border-gray-400 transition-colors"
                    >
                      <div className="w-full h-[40px] flex flex-col justify-between items-start p-0 self-stretch">
                        <span className="w-full h-[16px] font-bold text-[13px] leading-[16px] text-[#1A202C] shrink-0">
                          Regions
                        </span>
                        <div className="w-full h-[24px] flex flex-row items-center justify-between gap-[10px] self-stretch shrink-0">
                          <span className="font-normal text-[13px] leading-[16px] text-[#65748E] truncate flex-1 min-w-0">
                            {draftRegion}
                          </span>
                          <ChevronIcon isOpen={openDropdown === 'region'} />
                        </div>
                      </div>

                      {openDropdown === 'region' && (
                        <div className="absolute top-[calc(100%+4px)] left-0 right-0 bg-white border border-[#D8D8D8] rounded-[8px] shadow-md z-50 overflow-hidden py-1 max-h-[220px] overflow-y-auto">
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              setDraftRegion('All Regions');
                              setOpenDropdown(null);
                            }}
                            className={`px-4 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                              draftRegion === 'All Regions'
                                ? 'bg-[#11895E] text-white'
                                : 'text-gray-700 hover:bg-[#E6F4EA] hover:text-[#11895E]'
                            }`}
                          >
                            All Regions
                          </div>
                          {REGIONS_LIST.map((region) => (
                            <div
                              key={region}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDraftRegion(region);
                                setOpenDropdown(null);
                              }}
                              className={`px-4 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                                draftRegion === region
                                  ? 'bg-[#11895E] text-white'
                                  : 'text-gray-700 hover:bg-[#E6F4EA] hover:text-[#11895E]'
                              }`}
                            >
                              {region}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenDropdown((prev) =>
                          prev === 'alertType' ? null : 'alertType'
                        );
                      }}
                      className="relative bg-white border border-[#D8D8D8] rounded-[8px] px-[16px] py-[8px] box-border flex flex-col justify-between flex-1 min-w-0 h-[58px] cursor-pointer hover:border-gray-400 transition-colors"
                    >
                      <div className="w-full h-[40px] flex flex-col justify-between items-start p-0 self-stretch">
                        <span className="w-full h-[16px] font-bold text-[13px] leading-[16px] text-[#1A202C] shrink-0">
                          Alert Types
                        </span>
                        <div className="w-full h-[24px] flex flex-row items-center justify-between gap-[10px] self-stretch shrink-0">
                          <span className="font-normal text-[13px] leading-[16px] text-[#65748E] truncate flex-1 min-w-0">
                            {draftAlertType === 'All Alerts'
                              ? 'All Alerts'
                              : ALERT_TYPE_OPTIONS.find(
                                  (a) => a.id === draftAlertType
                                )?.name || draftAlertType}
                          </span>
                          <ChevronIcon isOpen={openDropdown === 'alertType'} />
                        </div>
                      </div>

                      {openDropdown === 'alertType' && (
                        <div className="absolute top-[calc(100%+4px)] left-0 right-0 bg-white border border-[#D8D8D8] rounded-[8px] shadow-md z-50 overflow-hidden py-1 max-h-[200px] overflow-y-auto">
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              setDraftAlertType('All Alerts');
                              setOpenDropdown(null);
                            }}
                            className={`px-4 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                              draftAlertType === 'All Alerts'
                                ? 'bg-[#11895E] text-white'
                                : 'text-gray-700 hover:bg-[#E6F4EA] hover:text-[#11895E]'
                            }`}
                          >
                            All Alerts
                          </div>
                          {ALERT_TYPE_OPTIONS.map((opt) => (
                            <div
                              key={opt.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDraftAlertType(opt.id);
                                setOpenDropdown(null);
                              }}
                              className={`px-4 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                                draftAlertType === opt.id
                                  ? 'bg-[#11895E] text-white'
                                  : 'text-gray-700 hover:bg-[#E6F4EA] hover:text-[#11895E]'
                              }`}
                            >
                              {opt.name}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleFilterButtonClick}
                      disabled={filterButtonMode === 'filter'}
                      className={`box-border flex flex-row items-center justify-center px-[20px] py-[8px] gap-[8px] w-full sm:w-[153px] h-[58px] bg-[#11895E] rounded-[8px] shrink-0 text-white transition-colors ${
                        filterButtonMode === 'filter'
                          ? 'cursor-default opacity-80'
                          : 'hover:bg-[#0B6E4B] cursor-pointer'
                      }`}
                    >
                      <span className="text-[16px] font-bold text-white leading-[19px] text-center whitespace-nowrap">
                        {filterButtonMode === 'clear'
                          ? 'Clear Filter'
                          : filterButtonMode === 'update'
                          ? 'Update Filter'
                          : 'Filter'}
                      </span>
                      {filterButtonMode === 'clear' ? (
                        <XCircle className="w-[20px] h-[20px] shrink-0 stroke-[2]" />
                      ) : filterButtonMode === 'update' ? (
                        <RotateCcw className="w-[20px] h-[20px] shrink-0 stroke-[2]" />
                      ) : (
                        <Filter className="w-[20px] h-[20px] shrink-0 stroke-[2]" />
                      )}
                    </button>
                  </div>

                  <div className="bg-white border border-[#E8E8E8] rounded-[16px] p-3 sm:p-4 flex flex-col lg:flex-row gap-4 w-full h-auto min-h-[519px] shadow-2xs">
                    <div className="flex-1 w-full min-h-[350px] sm:min-h-[480px]">
                      <IndiaDeviceMap
                        devices={filteredDevices}
                        selectedRegion={appliedRegion}
                        focusedDeviceId={focusedDeviceId}
                        onViewDetails={(pin) => {
                          const matchingAlert = alerts.find(
                            (a) =>
                              a.alertId === pin.alertId ||
                              a.deviceId === pin.deviceId
                          );
                          if (matchingAlert) {
                            setViewingIncident(matchingAlert);
                          } else {
                            setViewingIncident({
                              alertId: `DEV-${pin.deviceId}`,
                              parentName: pin.name,
                              age: pin.age,
                              gender: pin.gender,
                              alertType: 'SOS',
                              alertTypeCode: 'SOS',
                              time: 'Just now',
                              date: '09 Dec, 2026',
                              createdAt: new Date().toISOString(),
                              state: pin.state,
                              city: pin.city,
                              location: pin.location,
                              lat: pin.lat,
                              lng: pin.lng,
                              severity: 'Medium',
                              slaTime: '00m 00s',
                              isBreached: false,
                              status: 'Resolved',
                              deviceId: pin.deviceId,
                              battery: pin.battery,
                              parentPhone: pin.parentPhone,
                              emergencyContacts: pin.emergencyContacts,
                            });
                          }
                        }}
                      />
                    </div>
                    <div className="w-full lg:w-[320px] shrink-0">
                      <RegionalAlertsSummary
                        regionCounts={regionCounts}
                        totalDevices={metrics.activeDevices.total}
                        selectedRegion={appliedRegion}
                        onSelectRegion={handleSelectRegionFromSummary}
                      />
                    </div>
                  </div>

                  <div className="w-full">
                    <LatestAlertsTable
                      alerts={filteredAlerts}
                      onViewAll={() => setActiveRoute('/alert-queue')}
                      onAssignClick={(alert) => setAssigningAlert(alert)}
                      onViewIncident={(alert) => setViewingIncident(alert)}
                      onFocusLocation={(alert) => {
                        const dev = devices.find(
                          (d) =>
                            d.deviceId === alert.deviceId ||
                            d.alertId === alert.alertId
                        );
                        if (dev) {
                          setFocusedDeviceId(dev.id);
                          window.scrollTo({ top: 180, behavior: 'smooth' });
                        }
                      }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <SecondaryPages
                route={activeRoute}
                alerts={alerts}
                devices={devices}
                onBackToDashboard={() => setActiveRoute('/dashboard')}
                onAssignClick={(alert) => setAssigningAlert(alert)}
                onViewIncident={(alert) => setViewingIncident(alert)}
              />
            )}
          </div>
        </main>
      </div>

      <AssignAttendantDrawer
        alertItem={assigningAlert}
        attendants={ATTENDANTS}
        onClose={() => setAssigningAlert(null)}
        onAssign={handleAssignAttendant}
      />

      <IncidentDetailModal
        alertItem={viewingIncident}
        onClose={() => setViewingIncident(null)}
        onEscalate={handleEscalateAlert}
        onResolve={handleResolveAlert}
      />

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[130] bg-[#11895E] text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
};
