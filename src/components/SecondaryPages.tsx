import React, { useState } from 'react';
import {
  ArrowLeft,
  Battery,
  CheckCircle2,
  PhoneCall,
  Search,
  Shield,
} from 'lucide-react';
import type { AlertRow, DevicePin, NavRoute } from '../types/dashboard';

interface SecondaryPagesProps {
  route: Exclude<NavRoute, '/dashboard'>;
  alerts: AlertRow[];
  devices: DevicePin[];
  onBackToDashboard: () => void;
  onAssignClick: (alert: AlertRow) => void;
  onViewIncident: (alert: AlertRow) => void;
}

export const SecondaryPages: React.FC<SecondaryPagesProps> = ({
  route,
  alerts,
  devices,
  onBackToDashboard,
  onAssignClick,
  onViewIncident,
}) => {
  const [localQuery, setLocalQuery] = useState('');
  const [autoQueueEnabled, setAutoQueueEnabled] = useState(true);
  const [slaMinutes, setSlaMinutes] = useState('4');
  const [savedBanner, setSavedBanner] = useState(false);

  const q = localQuery.trim().toLowerCase();

  const titles: Record<Exclude<NavRoute, '/dashboard'>, string> = {
    '/alert-queue': 'Alerts Queue',
    '/devices': 'Wearable & Safety Devices',
    '/calls': 'Emergency Coordination Calls',
    '/incidents': 'Incident Log & Verification',
    '/customers': 'Subscribed Families & Seniors',
    '/settings': 'Control Panel Settings',
  };

  return (
    <div className="w-full flex flex-col gap-4 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-bold text-[#1A202C] hover:bg-gray-50 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Control Panel
          </button>
          <h1 className="text-[20px] sm:text-[25px] font-bold text-[#1C1C1C] leading-[30px]">
            {titles[route]}
          </h1>
        </div>

        {route !== '/settings' && (
          <div className="flex items-center gap-2 px-3.5 h-10 rounded-full bg-white border border-[#D8D8D8] w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-500 shrink-0" />
            <input
              type="text"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="Filter records..."
              className="w-full text-xs font-medium text-gray-800 bg-transparent focus:outline-none"
            />
          </div>
        )}
      </div>

      {(route === '/alert-queue' || route === '/incidents') && (
        <div className="bg-white rounded-[12px] border border-[#E8E8E8] p-4 sm:p-6 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-[#F0F0F0] h-[40px] text-[13px] font-bold text-[#64748B]">
                <th className="py-3 pl-4 pr-4 rounded-l-[7px]">Alert ID</th>
                <th className="py-3 px-4">Parent / Alert</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Response SLA</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center rounded-r-[7px]">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E8E8]">
              {alerts
                .filter(
                  (a) =>
                    !q ||
                    a.parentName.toLowerCase().includes(q) ||
                    a.alertId.toLowerCase().includes(q) ||
                    a.state.toLowerCase().includes(q)
                )
                .map((row) => (
                  <tr key={row.alertId} className="h-[68px] hover:bg-gray-50/50">
                    <td className="py-3 pl-4 pr-4 font-mono text-xs font-bold text-[#1A202C]">
                      {row.alertId}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[14px] font-bold text-[#1A202C]">
                        {row.parentName}
                      </div>
                      <div className="text-xs font-bold text-[#D62E2E]">
                        {row.alertType}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm font-semibold text-[#1A202C]">
                      {row.location}, {row.state}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-1 rounded bg-[#F0C7C7] text-[#DA4444] text-xs font-bold">
                        {row.severity}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm font-bold tabular-nums">
                      {row.slaTime}
                    </td>
                    <td className="py-3 px-4 text-sm font-bold text-[#11895E]">
                      {row.status === 'InProgress' ? 'In Progress' : row.status}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {row.assignedTo || row.status === 'Resolved' ? (
                        <button
                          type="button"
                          onClick={() => onViewIncident(row)}
                          className="px-4 py-1.5 rounded-full border border-[#0E583E] text-[#0E583E] text-xs font-bold hover:bg-[#E6F4EA] cursor-pointer"
                        >
                          View
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAssignClick(row)}
                          className="px-4 py-1.5 rounded-full bg-[#11895E] text-white text-xs font-bold hover:bg-[#0d6b49] cursor-pointer"
                        >
                          Assign
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {route === '/devices' && (
        <div className="bg-white rounded-[12px] border border-[#E8E8E8] p-4 sm:p-6 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead>
              <tr className="bg-[#F0F0F0] h-[40px] text-[13px] font-bold text-[#64748B]">
                <th className="py-3 pl-4 pr-4 rounded-l-[7px]">Device ID</th>
                <th className="py-3 px-4">Senior Profile</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Battery</th>
                <th className="py-3 px-4 rounded-r-[7px]">Last Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E8E8]">
              {devices
                .filter(
                  (d) =>
                    !q ||
                    d.name.toLowerCase().includes(q) ||
                    d.deviceId.toLowerCase().includes(q) ||
                    d.state.toLowerCase().includes(q)
                )
                .map((d) => (
                  <tr key={d.id} className="h-[64px] hover:bg-gray-50/50">
                    <td className="py-3 pl-4 pr-4 font-mono text-xs font-bold text-[#1A202C]">
                      {d.deviceId}
                    </td>
                    <td className="py-3 px-4 text-sm font-bold text-[#1A202C]">
                      {d.name}
                    </td>
                    <td className="py-3 px-4 text-sm text-[#64748B] font-semibold">
                      {d.location}
                    </td>
                    <td className="py-3 px-4 text-xs font-bold">
                      <span
                        className={
                          d.deviceStatus === 'offline'
                            ? 'text-[#B52217]'
                            : 'text-[#067652]'
                        }
                      >
                        {d.deviceStatus === 'offline' ? 'Offline' : 'Online'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm font-bold tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Battery className="w-4 h-4 text-[#11895E]" />
                        {d.battery}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#64748B]">
                      {d.lastUpdated}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {route === '/calls' && (
        <div className="bg-white rounded-[12px] border border-[#E8E8E8] p-4 sm:p-6 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-[#F0F0F0] h-[40px] text-[13px] font-bold text-[#64748B]">
                <th className="py-3 pl-4 pr-4 rounded-l-[7px]">Parent</th>
                <th className="py-3 px-4">Emergency Contact</th>
                <th className="py-3 px-4">Alert Ref</th>
                <th className="py-3 px-4">Coordinator</th>
                <th className="py-3 px-4 text-center rounded-r-[7px]">Dial</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E8E8]">
              {alerts.map((a) => (
                <tr key={a.alertId} className="h-[64px]">
                  <td className="py-3 pl-4 pr-4 text-sm font-bold text-[#1A202C]">
                    {a.parentName}
                  </td>
                  <td className="py-3 px-4 text-sm text-[#64748B] font-semibold">
                    {a.emergencyContacts[0]?.name} (
                    {a.emergencyContacts[0]?.relation})
                  </td>
                  <td className="py-3 px-4 font-mono text-xs font-bold text-[#1A202C]">
                    {a.alertId}
                  </td>
                  <td className="py-3 px-4 text-sm font-semibold text-[#11895E]">
                    {a.assignedTo || 'Monitoring Desk'}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <a
                      href={`tel:${a.parentPhone}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EBF7F2] text-[#11895E] text-xs font-bold hover:bg-[#11895E] hover:text-white transition-colors"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      Call
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {route === '/customers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {devices
            .filter(
              (d) =>
                !q ||
                d.customer.name.toLowerCase().includes(q) ||
                d.name.toLowerCase().includes(q) ||
                d.state.toLowerCase().includes(q)
            )
            .map((d) => (
              <div
                key={d.id}
                className="bg-white rounded-[12px] border border-[#E8E8E8] p-4 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[16px] font-bold text-[#1A202C]">
                    {d.customer.name}
                  </span>
                  <span className="text-xs font-bold text-[#11895E] bg-[#EBF7F2] px-2.5 py-0.5 rounded-full">
                    Active
                  </span>
                </div>
                <p className="text-xs text-[#64748B] font-semibold">
                  Parent: <strong className="text-[#1A202C]">{d.name}</strong> (
                  {d.relation})
                </p>
                <p className="text-xs text-[#64748B]">{d.customer.address}</p>
                <div className="pt-2 mt-1 border-t border-gray-100 flex items-center justify-between text-xs font-bold">
                  <span className="text-[#1A202C]">{d.customer.plan}</span>
                  <span className="text-[#64748B]">
                    Valid till {d.customer.subscriptionEnd}
                  </span>
                </div>
              </div>
            ))}
        </div>
      )}

      {route === '/settings' && (
        <div className="bg-white rounded-[12px] border border-[#E8E8E8] p-6 max-w-2xl space-y-5">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#11895E]" />
            <h2 className="text-lg font-bold text-[#1A202C]">
              Monitoring & SLA Preferences
            </h2>
          </div>

          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <div>
              <p className="text-sm font-bold text-[#1A202C]">
                Auto-Assign Queue Routing
              </p>
              <p className="text-xs text-[#64748B]">
                Automatically route incoming SOS alerts to regional attendants.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAutoQueueEnabled((v) => !v)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                autoQueueEnabled
                  ? 'bg-[#11895E] text-white'
                  : 'bg-gray-200 text-gray-700'
              }`}
            >
              {autoQueueEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <div>
              <p className="text-sm font-bold text-[#1A202C]">
                Response SLA Target (minutes)
              </p>
              <p className="text-xs text-[#64748B]">
                Alerts exceeding this threshold are marked BREACHED.
              </p>
            </div>
            <input
              type="number"
              min="1"
              max="30"
              value={slaMinutes}
              onChange={(e) => setSlaMinutes(e.target.value)}
              className="w-20 h-9 px-3 rounded-lg border border-gray-300 text-sm font-bold text-center tabular-nums"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSavedBanner(true);
                setTimeout(() => setSavedBanner(false), 2500);
              }}
              className="px-5 py-2.5 rounded-full bg-[#11895E] hover:bg-[#0d6b49] text-white text-sm font-bold cursor-pointer"
            >
              Save Settings
            </button>
            {savedBanner && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#11895E]">
                <CheckCircle2 className="w-4 h-4" />
                Settings saved
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
