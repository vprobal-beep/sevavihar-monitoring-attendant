import React from 'react';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import type { NavRoute } from '../types/dashboard';

interface SidebarItem {
  name: string;
  link: NavRoute;
  icon: string;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { name: 'Control Panel', link: '/dashboard', icon: '/sidebar/dashboard-icon.png' },
  { name: 'Alerts Queue', link: '/alert-queue', icon: '/sidebar/alert-icon.png' },
  { name: 'Devices', link: '/devices', icon: '/sidebar/devices-icon.png' },
  { name: 'Calls', link: '/calls', icon: '/sidebar/calls-icon.png' },
  { name: 'Incidents', link: '/incidents', icon: '/sidebar/incidents-icon.png' },
  { name: 'Customers', link: '/customers', icon: '/sidebar/users-icon.png' },
  { name: 'Settings', link: '/settings', icon: '/sidebar/setting-icon.png' },
];

interface SidebarProps {
  activeRoute: NavRoute;
  onSelectRoute: (route: NavRoute) => void;
  isSidebarOpen: boolean;
  onCloseMobile: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onSelectRoute,
  isSidebarOpen,
  onCloseMobile,
  isCollapsed,
  onToggleCollapse,
}) => {
  return (
    <>
      <nav
        aria-label="Primary Sidebar"
        className={`fixed inset-y-0 left-0 h-screen z-[60] lg:z-20 bg-white w-[247px] max-w-[85vw] lg:max-w-none ${
          isCollapsed ? 'lg:w-[80px]' : 'lg:w-[247px]'
        } border-r border-gray-200 text-gray-700 flex flex-col justify-between transform transition-[transform,width] duration-300 ease-in-out pt-[70px] sm:pt-[80px] lg:pt-[100px] shadow-2xl lg:shadow-none ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Collapse Toggle Button */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden cursor-pointer lg:flex absolute -right-3 top-[112px] z-30 h-7 w-7 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm hover:bg-gray-50 hover:text-[#11895E] transition-colors"
        >
          {isCollapsed ? (
            <ChevronsRight className="h-4 w-4" />
          ) : (
            <ChevronsLeft className="h-4 w-4" />
          )}
        </button>

        <div className="flex-1 overflow-y-auto overflow-x-hidden py-2">
          <ul className="flex flex-col cursor-pointer select-none">
            {SIDEBAR_ITEMS.map((item) => {
              const isActive = activeRoute === item.link;
              return (
                <li key={item.link}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectRoute(item.link);
                      if (window.innerWidth < 1024) {
                        onCloseMobile();
                      }
                    }}
                    title={isCollapsed ? item.name : undefined}
                    className={`w-full relative flex items-center justify-between font-semibold px-6 py-4 ${
                      isCollapsed ? 'lg:px-0 lg:justify-center' : ''
                    } transition-all duration-150 border-b border-gray-100 cursor-pointer text-left ${
                      isActive
                        ? 'bg-[#E6F4EA]/60 text-[#11895E]'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <div className="flex flex-row items-center p-0 gap-[7px] h-[24px]">
                      <img
                        src={item.icon}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-[24px] h-[24px] object-contain shrink-0 transition-all"
                        style={
                          isActive
                            ? {
                                filter:
                                  'invert(37%) sepia(74%) saturate(836%) hue-rotate(114deg) brightness(94%) contrast(92%)',
                              }
                            : { opacity: 0.65 }
                        }
                      />
                      <span
                        className={`text-[16px] leading-[19px] whitespace-nowrap ${
                          isCollapsed ? 'lg:hidden' : ''
                        } ${
                          isActive
                            ? 'text-[#11895E] font-bold'
                            : 'text-gray-600 font-medium'
                        }`}
                      >
                        {item.name}
                      </span>
                    </div>
                    {isActive && (
                      <div className="absolute right-0 top-0 bottom-0 w-[4px] bg-[#11895E]" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Mobile backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-[55] lg:hidden transition-opacity duration-300"
          onClick={onCloseMobile}
        />
      )}
    </>
  );
};
