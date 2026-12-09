import React from 'react';
import type { AlertRow, AlertStatusType } from '../types/dashboard';

function getStatusStyles(status: AlertStatusType): {
  dot: string;
  text: string;
  label: string;
} {
  switch (status) {
    case 'New':
      return { dot: 'bg-[#2D5FBE]', text: 'text-[#2D5FBE]', label: 'New' };
    case 'InProgress':
      return {
        dot: 'bg-[#7CB342]',
        text: 'text-[#689F38]',
        label: 'In Progress',
      };
    case 'Escalated':
      return {
        dot: 'bg-[#E07A28]',
        text: 'text-[#E07A28]',
        label: 'Escalated',
      };
    case 'Resolved':
      return {
        dot: 'bg-[#11895E]',
        text: 'text-[#11895E]',
        label: 'Resolved',
      };
  }
}

function getSeverityStyles(severity: AlertRow['severity']): {
  bg: string;
  text: string;
} {
  switch (severity) {
    case 'Critical':
      return { bg: 'bg-[#F0C7C7]', text: 'text-[#DA4444]' };
    case 'High':
      return { bg: 'bg-[#FFE8D5]', text: 'text-[#C53C00]' };
    case 'Medium':
      return { bg: 'bg-[#FEF3C6]', text: 'text-[#B75000]' };
  }
}

interface LatestAlertsTableProps {
  alerts: AlertRow[];
  onViewAll: () => void;
  onAssignClick: (alert: AlertRow) => void;
  onViewIncident: (alert: AlertRow) => void;
  onFocusLocation: (alert: AlertRow) => void;
}

export const LatestAlertsTable: React.FC<LatestAlertsTableProps> = ({
  alerts,
  onViewAll,
  onAssignClick,
  onViewIncident,
  onFocusLocation,
}) => {
  const visibleRows = alerts.slice(0, 7);

  return (
    <div className="w-full bg-white rounded-[12px] p-4 sm:p-6 flex flex-col gap-3 shadow-xs select-none min-h-[628px]">
      <div className="flex flex-row items-center justify-between w-full">
        <h2 className="text-[20px] font-bold text-[#1A202C] leading-[24px]">
          Latest Alerts
        </h2>
        <button
          type="button"
          onClick={onViewAll}
          className="text-[16px] font-bold text-[#11895E] hover:underline cursor-pointer leading-[19px]"
        >
          View All
        </button>
      </div>

      <div className="w-full overflow-x-auto mt-2">
        <table className="w-full text-left border-collapse min-w-[1000px]">
          <thead>
            <tr className="bg-[#F0F0F0] h-[40px] text-[13px] font-bold text-[#64748B] leading-[16px] rounded-[7px]">
              <th className="py-[12px] pl-[18px] pr-4 rounded-l-[7px]">
                Parent / Alert
              </th>
              <th className="py-[12px] px-4">Time</th>
              <th className="py-[12px] px-4">Place</th>
              <th className="py-[12px] px-4">Severity</th>
              <th className="py-[12px] px-4">Response SLA</th>
              <th className="py-[12px] px-4">Status</th>
              <th className="py-[12px] px-4 text-center rounded-r-[7px]">
                Action
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E8E8E8]">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="py-16 text-center text-gray-500 font-semibold text-sm"
                >
                  No alerts match the selected filters. Try clearing or adjusting your
                  filters.
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => {
                const statusStyle = getStatusStyles(row.status);
                const sevStyle = getSeverityStyles(row.severity);
                const isAssignedOrDone =
                  Boolean(row.assignedTo) || row.status === 'Resolved';
                const statusSubText = row.assignedTo
                  ? `Assigned to ${row.assignedTo}`
                  : 'Assign to an attendant';

                return (
                  <tr
                    key={row.alertId}
                    className="h-[72px] border-b border-[#E8E8E8] hover:bg-gray-50/50 transition-colors"
                  >
                    {/* Parent / Alert */}
                    <td className="py-[16px] pl-[8px] pr-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center shrink-0 border border-gray-200 select-none shadow-2xs">
                          <svg
                            className="w-5 h-5 text-gray-400"
                            fill="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                          </svg>
                        </div>
                        <div className="flex flex-col leading-tight">
                          <span className="text-[15px] font-bold text-[#1A202C] leading-[18px] truncate max-w-[180px]">
                            {row.parentName}
                          </span>
                          <span className="text-[13px] font-bold text-[#D62E2E] leading-[16px] mt-0.5">
                            {row.alertType}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Time */}
                    <td className="py-[16px] px-4">
                      <div className="flex flex-col leading-tight">
                        <span className="text-[14px] font-bold text-[#1A202C] leading-[17px] tabular-nums">
                          {row.time}
                        </span>
                        <span className="text-[12px] font-bold text-[#64748B] leading-[14px] mt-0.5 tabular-nums">
                          {row.date}
                        </span>
                      </div>
                    </td>

                    {/* Place */}
                    <td className="py-[16px] px-4">
                      <button
                        type="button"
                        onClick={() => onFocusLocation(row)}
                        className="flex flex-row items-center justify-start gap-[4px] h-[18px] p-0 select-none cursor-pointer group"
                        title="Click to view location map"
                      >
                        <span className="text-[14px] font-bold text-[#1A202C] leading-[17px] truncate max-w-[120px] group-hover:underline">
                          {row.state}
                        </span>
                        <svg
                          className="w-[18px] h-[18px] text-[#11895E] shrink-0 group-hover:scale-110 transition-transform"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
                          <line x1="9" y1="3" x2="9" y2="18" />
                          <line x1="15" y1="6" x2="15" y2="21" />
                        </svg>
                      </button>
                    </td>

                    {/* Severity */}
                    <td className="py-[16px] px-4">
                      <div
                        className={`inline-flex flex-row items-center justify-center px-[8px] py-[4px] min-w-[60px] h-[24px] ${sevStyle.bg} rounded-[5px]`}
                      >
                        <span
                          className={`font-bold text-[13px] leading-[16px] ${sevStyle.text} text-center whitespace-nowrap`}
                        >
                          {row.severity}
                        </span>
                      </div>
                    </td>

                    {/* Response SLA */}
                    <td className="py-[16px] px-4">
                      <div className="flex flex-col leading-tight">
                        <span className="text-[14px] font-bold text-[#1A202C] leading-[17px] tabular-nums">
                          {row.slaTime}
                        </span>
                        <span
                          className={`text-[12px] font-bold leading-[14px] mt-0.5 ${
                            row.isBreached ? 'text-[#D62E2E]' : 'text-[#64748B]'
                          }`}
                        >
                          {row.isBreached ? 'BREACHED' : 'Within SLA'}
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-[16px] px-4">
                      <div className="w-[145px] min-h-[36px] flex flex-col justify-center items-start leading-tight p-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${statusStyle.dot} shrink-0`}
                          />
                          <span
                            className={`text-[14px] font-bold leading-[17px] ${statusStyle.text}`}
                          >
                            {statusStyle.label}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-[#64748B] leading-tight mt-0.5 truncate block w-full">
                          {statusSubText}
                        </span>
                      </div>
                    </td>

                    {/* Action */}
                    <td className="py-[16px] px-4 text-center">
                      {isAssignedOrDone ? (
                        <button
                          type="button"
                          onClick={() => onViewIncident(row)}
                          className="flex flex-row justify-center items-center bg-white border border-[#0E583E] text-[#0E583E] hover:bg-[#E6F4EA] text-[13px] font-bold leading-[16px] text-center w-[70px] h-[32px] px-[15px] py-[8px] rounded-[60px] transition-all cursor-pointer shadow-2xs whitespace-nowrap mx-auto"
                        >
                          View
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAssignClick(row)}
                          className="flex flex-row justify-center items-center bg-[#11895E] hover:bg-[#0d6b49] text-white text-[13px] font-bold leading-[16px] text-center w-[70px] h-[32px] px-[15px] py-[8px] gap-[10px] rounded-[60px] transition-all cursor-pointer shadow-2xs whitespace-nowrap mx-auto"
                        >
                          Assign
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
