import React from 'react';
import { AlertTriangle } from 'lucide-react';

export interface IncomingAlertData {
  id: string;
  parentName: string;
  gender: 'Male' | 'Female';
  age: number;
  parentPhone: string;
  alertType: string;
  statusLabel: string;
  timeAgoLabel: string;
  severity: 'Critical' | 'High' | 'Medium';
  deviceId: string;
  deviceStatus: 'Online' | 'Offline';
  lastLocation: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'U';
}

interface IncomingAlertPopupProps {
  alert: IncomingAlertData;
  onDecline: () => void;
  onAccept: () => void;
}

export const IncomingAlertPopup: React.FC<IncomingAlertPopupProps> = ({
  alert,
  onDecline,
  onAccept,
}) => {
  const isOffline = alert.deviceStatus === 'Offline';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="incoming-alert-heading"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
    >
      <div className="w-[404px] max-w-full rounded-[20px] bg-white shadow-[0px_24px_48px_-12px_rgba(0,0,0,0.32)] box-border flex flex-col p-5 text-left select-none">
        {/* Modal Header */}
        <div className="pb-3.5 border-b border-[#EDF1EF] flex items-center justify-between gap-2">
          <h2
            id="incoming-alert-heading"
            className="text-[18px] leading-6 font-semibold text-[#1A202C]"
          >
            Incoming Emergency Alert
          </h2>
        </div>

        {/* Senior Identity */}
        <div className="pt-4 pb-3.5 flex items-center gap-3">
          <div className="size-12 rounded-full bg-[#DCE6E1] text-[#064E3B] flex items-center justify-center font-bold text-[16px] shrink-0">
            {getInitials(alert.parentName)}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[18.5px] leading-5 font-semibold text-[#0F172A]">
              {alert.parentName}
            </h3>
            <p className="truncate text-[15px] leading-4 text-[#64748B] mt-1">
              {alert.gender} · {alert.age} years
            </p>
          </div>
        </div>

        {/* Alert Banner */}
        <section className="flex items-center gap-3 rounded-[12px] border border-[#F8B4B4] bg-[#FEF2F2] px-3.5 py-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-[#F5C2C2] bg-white text-[#DC2626]">
            <AlertTriangle className="w-[19px] h-[19px]" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="text-[17px] leading-5 font-semibold text-[#B91C1C]">
              {alert.alertType}
            </p>
            <p className="text-[14px] leading-4 text-[#B91C1C] mt-0.5">
              {alert.statusLabel} · {alert.timeAgoLabel}
            </p>
          </div>

          <span
            className={`shrink-0 rounded-full px-3.5 py-1 text-[14px] leading-none font-bold text-white ${
              alert.severity === 'Critical'
                ? 'bg-[#EF4444]'
                : alert.severity === 'High'
                ? 'bg-[#D97706]'
                : 'bg-[#0D6E4B]'
            }`}
          >
            {alert.severity}
          </span>
        </section>

        {/* Device & Location Key-Value List */}
        <dl className="mt-2 divide-y divide-[#EDF1EF] text-[15.5px] leading-5">
          <div className="py-3 flex items-center justify-between gap-3">
            <dt className="text-[#64748B]">Device ID</dt>
            <dd className="font-semibold text-[#0F172A] tabular-nums">
              {alert.deviceId}
            </dd>
          </div>

          <div className="py-3 flex items-center justify-between gap-3">
            <dt className="text-[#64748B]">Device Status</dt>
            <dd>
              <span
                className={`inline-flex items-center gap-1.5 font-medium ${
                  isOffline ? 'text-[#B52217]' : 'text-[#059669]'
                }`}
              >
                <span
                  className={`size-2 rounded-full ${
                    isOffline ? 'bg-[#D62E2E]' : 'bg-[#10B981]'
                  }`}
                />
                {alert.deviceStatus}
              </span>
            </dd>
          </div>

          <div className="py-3 flex items-center justify-between gap-3">
            <dt className="text-[#64748B]">Last Location</dt>
            <dd className="font-semibold text-[#0F172A] text-right">
              {alert.lastLocation}
            </dd>
          </div>
        </dl>

        {/* Action Buttons */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onDecline}
            className="h-[46px] rounded-full border border-[#D8E0DC] bg-white text-[#DC2626] text-[17px] font-semibold hover:bg-[#FEF2F2] transition-colors cursor-pointer"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="h-[46px] rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-[17px] font-semibold transition-colors cursor-pointer"
          >
            Accept Alert
          </button>
        </div>

        {/* Footer Helper Text */}
        <p className="mt-3 text-center text-[14px] leading-4 text-[#64748B]">
          Accepting automatically initiates a wearable call.
        </p>
      </div>
    </div>
  );
};
