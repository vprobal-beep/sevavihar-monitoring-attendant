import React, { useMemo } from 'react';

export interface RegionSummaryItem {
  name: string;
  count: number;
  percentage: number;
}

interface RegionalAlertsSummaryProps {
  regionCounts: Array<{ name: string; count: number }>;
  totalDevices: number;
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
}

export const RegionalAlertsSummary: React.FC<RegionalAlertsSummaryProps> = ({
  regionCounts,
  totalDevices,
  selectedRegion,
  onSelectRegion,
}) => {
  const sortedSummary = useMemo<RegionSummaryItem[]>(() => {
    const sorted = [...regionCounts].sort((a, b) => {
      const diff = b.count - a.count;
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name);
    });
    const maxCount = Math.max(...sorted.map((r) => r.count), 1);
    return sorted.map((r) => ({
      name: r.name,
      count: r.count,
      percentage: Math.round((r.count / maxCount) * 100),
    }));
  }, [regionCounts]);

  return (
    <div className="bg-[#E2F4F1] border border-[#c5e4e0] rounded-2xl p-4 sm:p-5 flex flex-col shadow-sm w-full h-[500px] justify-between select-none">
      <div>
        <h2 className="text-[18px] sm:text-[20px] font-bold text-[#1A202C] leading-[24px] tracking-tight text-left">
          Regional Alerts Summary
        </h2>
      </div>

      <div className="flex-1 flex flex-col gap-2.5 my-3 overflow-y-auto overflow-x-hidden pr-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300/80 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
        {sortedSummary.map((region) => {
          const isSelected = selectedRegion === region.name;
          return (
            <button
              key={region.name}
              type="button"
              onClick={() =>
                onSelectRegion(isSelected ? 'All Regions' : region.name)
              }
              className={`flex flex-col justify-center items-start px-3.5 py-2.5 w-full h-[60px] bg-white rounded-[10px] text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)] shrink-0 box-border cursor-pointer transition-all ${
                isSelected
                  ? 'ring-2 ring-[#11895E] bg-[#F7FCFA]'
                  : 'hover:bg-[#FAFCFB]'
              }`}
            >
              <span className="text-[15px] font-bold text-[#1A202C] leading-[18px] truncate max-w-full">
                {region.name}
              </span>
              <div className="flex flex-row items-center gap-2.5 w-full mt-1.5 self-stretch shrink-0">
                <span className="text-[15px] font-bold text-[#65748E] leading-[18px] min-w-[28px] tabular-nums">
                  {region.count}
                </span>
                <div className="flex-1 h-[6px] bg-[#E8EFF5] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#11895E] rounded-full transition-all duration-500"
                    style={{ width: `${region.percentage}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-xs font-bold text-gray-800 shrink-0 pt-1">
        <span className="text-[16px] font-bold text-[#1A202C] leading-[19px]">
          Total Devices
        </span>
        <span className="text-[16px] font-bold text-[#1A202C] leading-[19px] tabular-nums">
          {totalDevices.toLocaleString()}
        </span>
      </div>
    </div>
  );
};
