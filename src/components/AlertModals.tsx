import React, { useState } from 'react';
import {
  AlertTriangle,
  Battery,
  CheckCircle2,
  Clock,
  MapPin,
  PhoneCall,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import type { AlertRow, Attendant } from '../types/dashboard';

interface AssignAttendantDrawerProps {
  alertItem: AlertRow | null;
  attendants: Attendant[];
  onClose: () => void;
  onAssign: (alertId: string, attendant: Attendant) => void;
}

export const AssignAttendantDrawer: React.FC<AssignAttendantDrawerProps> = ({
  alertItem,
  attendants,
  onClose,
  onAssign,
}) => {
  const [selectedId, setSelectedId] = useState<string>(attendants[0]?.id ?? '');

  if (!alertItem) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-gray-200 flex items-center justify-between bg-[#F7FAF8]">
          <div>
            <h3 className="text-[18px] font-bold text-[#1A202C]">
              Assign Monitoring Attendant
            </h3>
            <p className="text-xs font-semibold text-[#64748B] mt-0.5">
              Alert {alertItem.alertId} · {alertItem.parentName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-full text-gray-500 hover:bg-gray-200/70 hover:text-gray-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-xl border border-[#F7C5C5] bg-[#FEF0F0] p-3.5 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#991B1B]">
                {alertItem.alertType} — {alertItem.severity}
              </p>
              <p className="text-xs text-[#991B1B]/80 truncate">
                {alertItem.location} · SLA {alertItem.slaTime}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Available Care Responders
            </label>
            <div className="space-y-2.5">
              {attendants.map((att) => {
                const isSelected = selectedId === att.id;
                return (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => setSelectedId(att.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-[#11895E] bg-[#EBF7F2]/70 ring-1 ring-[#11895E]'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#E2F4F1] text-[#11895E] font-bold text-sm flex items-center justify-center shrink-0">
                        {att.name
                          .split(' ')
                          .map((p) => p[0])
                          .join('')}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1A202C] truncate">
                          {att.name}
                        </p>
                        <p className="text-xs text-[#64748B] truncate">
                          {att.role} · {att.region}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-[#11895E] block tabular-nums">
                        {att.activeAlerts} active
                      </span>
                      <span className="text-[11px] text-[#64748B]">Ready</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-gray-200 bg-gray-50 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-full border border-gray-300 bg-white text-sm font-bold text-[#1A202C] hover:bg-gray-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              const chosen = attendants.find((a) => a.id === selectedId);
              if (chosen) {
                onAssign(alertItem.alertId, chosen);
              }
            }}
            className="flex-1 h-11 rounded-full bg-[#11895E] hover:bg-[#0d6b49] text-sm font-bold text-white cursor-pointer flex items-center justify-center gap-2"
          >
            <UserCheck className="w-4 h-4" />
            <span>Confirm Assign</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface IncidentDetailModalProps {
  alertItem: AlertRow | null;
  onClose: () => void;
  onEscalate: (alertId: string) => void;
  onResolve: (alertId: string) => void;
}

export const IncidentDetailModal: React.FC<IncidentDetailModalProps> = ({
  alertItem,
  onClose,
  onEscalate,
  onResolve,
}) => {
  const [note, setNote] = useState('');
  const [notesLog, setNotesLog] = useState<string[]>([
    'Telemetry packet received from wearable device with GPS lock.',
    'Care coordinator verified emergency contact list.',
  ]);

  if (!alertItem) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-gray-200 flex items-center justify-between bg-[#F7FAF8]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#FEF0F0] border border-[#F7C5C5] text-[#B91C1C] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[18px] font-bold text-[#1A202C] truncate">
                Incident {alertItem.alertId} — {alertItem.parentName}
              </h3>
              <p className="text-xs font-semibold text-[#64748B]">
                {alertItem.alertType} · {alertItem.time}, {alertItem.date} · Device{' '}
                <span className="font-mono">{alertItem.deviceId}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-full text-gray-500 hover:bg-gray-200/70 hover:text-gray-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-gray-200">
              <span className="text-[11px] font-bold text-[#64748B] block">
                Status
              </span>
              <span className="text-sm font-bold text-[#1A202C] mt-0.5 block">
                {alertItem.status === 'InProgress' ? 'In Progress' : alertItem.status}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-gray-200">
              <span className="text-[11px] font-bold text-[#64748B] block">
                Severity
              </span>
              <span className="text-sm font-bold text-[#D62E2E] mt-0.5 block">
                {alertItem.severity}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-gray-200">
              <span className="text-[11px] font-bold text-[#64748B] block">
                Response SLA
              </span>
              <span className="text-sm font-bold text-[#1A202C] mt-0.5 flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#64748B]" />
                {alertItem.slaTime}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-gray-200">
              <span className="text-[11px] font-bold text-[#64748B] block">
                Battery
              </span>
              <span className="text-sm font-bold text-[#1A202C] mt-0.5 flex items-center gap-1 tabular-nums">
                <Battery className="w-3.5 h-3.5 text-[#11895E]" />
                {alertItem.battery}%
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#11895E]" />
                Last Known Location
              </span>
              <span className="text-xs font-mono text-[#64748B]">
                {alertItem.lat.toFixed(4)}, {alertItem.lng.toFixed(4)}
              </span>
            </div>
            <p className="text-sm font-bold text-[#1A202C]">
              {alertItem.location}, {alertItem.state}
            </p>
            <div className="pt-2 border-t border-gray-100 flex flex-wrap gap-2">
              {alertItem.emergencyContacts.map((c, idx) => (
                <a
                  key={idx}
                  href={`tel:${c.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#DCE5E0] bg-[#F8FAF9] text-xs font-bold text-[#064632] hover:bg-[#E7F0EB]"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>
                    {c.name} ({c.relation}) · {c.phone}
                  </span>
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Emergency Coordination Notes
            </h4>
            <ul className="space-y-1.5 text-xs text-[#1A202C] bg-[#F8FAFC] border border-gray-200 rounded-xl p-3">
              {notesLog.map((n, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#11895E] mt-1.5 shrink-0" />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!note.trim()) return;
                setNotesLog((prev) => [note.trim(), ...prev]);
                setNote('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add coordination note..."
                className="flex-1 h-10 px-3 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#11895E]"
              />
              <button
                type="submit"
                className="px-4 h-10 rounded-full bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold cursor-pointer"
              >
                Add Note
              </button>
            </form>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#64748B]">
            Assigned Attendant:{' '}
            <strong className="text-[#1A202C]">
              {alertItem.assignedTo || 'Unassigned'}
            </strong>
          </span>
          <div className="flex items-center gap-2">
            {alertItem.status !== 'Escalated' && alertItem.status !== 'Resolved' && (
              <button
                type="button"
                onClick={() => onEscalate(alertItem.alertId)}
                className="px-4 h-10 rounded-full border border-[#E07A28] bg-[#FFF2E7] text-[#803B11] hover:bg-[#FFE4CD] text-xs font-bold cursor-pointer"
              >
                Escalate
              </button>
            )}
            {alertItem.status !== 'Resolved' && (
              <button
                type="button"
                onClick={() => onResolve(alertItem.alertId)}
                className="px-4 h-10 rounded-full bg-[#11895E] hover:bg-[#0d6b49] text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark Resolved</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
