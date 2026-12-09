import React from 'react';
import type { DashboardMetrics } from '../types/dashboard';

interface MetricCardProps {
  title: string;
  value: string;
  trend: string;
  icon: string;
}

const MetricCard: React.FC<MetricCardProps> = ({ title, value, trend, icon }) => {
  const isUp = !trend || trend.startsWith('↑');
  const trendText = trend ? trend.replace(/^[↑↓]\s*/, '') : '';

  return (
    <div className="bg-white border border-[#E8E8E8] rounded-[10px] p-[10px] xl:p-[15px] flex flex-col justify-between shadow-2xs hover:shadow-xs transition-all w-full min-h-[105px] h-full select-none gap-[8px]">
      <div className="flex flex-row items-center gap-[10px] w-full min-w-0">
        <img
          src={icon}
          alt={title}
          referrerPolicy="no-referrer"
          className="w-[36px] h-[36px] object-contain shrink-0"
        />
        <div className="flex flex-col items-start leading-tight min-w-0 flex-1">
          <span className="text-[16px] font-bold text-[#1A202C] leading-[19px] truncate w-full">
            {title}
          </span>
          <span className="text-[25px] font-bold text-[#1C1C1C] leading-[30px] mt-0.5 truncate w-full tabular-nums">
            {value}
          </span>
        </div>
      </div>

      {trendText ? (
        <div className="flex items-center gap-1 w-full min-w-0">
          <img
            src={
              isUp
                ? '/dashborad/up-arrow-icon.png'
                : '/dashborad/down-arrow-icon.png'
            }
            alt={isUp ? 'Up' : 'Down'}
            referrerPolicy="no-referrer"
            className="w-[20px] h-[20px] object-contain shrink-0"
          />
          <span className="text-[16px] font-bold text-[#65748E] leading-[19px] truncate">
            {trendText}
          </span>
        </div>
      ) : (
        <div className="h-[20px]" />
      )}
    </div>
  );
};

interface MetricsCardsProps {
  metrics: DashboardMetrics;
}

export const MetricsCards: React.FC<MetricsCardsProps> = ({ metrics }) => {
  const cards: MetricCardProps[] = [
    {
      title: 'Active Devices',
      value: metrics.activeDevices.total.toLocaleString(),
      trend: metrics.activeDevices.text,
      icon: '/dashborad/active-devices-icon.png',
    },
    {
      title: 'Active Alerts',
      value: metrics.activeAlerts.total.toLocaleString(),
      trend: metrics.activeAlerts.text,
      icon: '/dashborad/active-alert-icon.png',
    },
    {
      title: 'Active Customers',
      value: metrics.activeUsers.total.toLocaleString(),
      trend: metrics.activeUsers.text,
      icon: '/dashborad/active-users-icon.png',
    },
    {
      title: 'Total Incidents',
      value: metrics.totalIncidents.total.toLocaleString(),
      trend: metrics.totalIncidents.text,
      icon: '/dashborad/total-incident-icon.png',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[10px] xl:gap-[15px] w-full h-auto select-none">
      {cards.map((card) => (
        <MetricCard key={card.title} {...card} />
      ))}
    </div>
  );
};
