import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  LogOut,
  Mail,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import type { NavRoute, NotificationItem } from '../types/dashboard';

interface HeaderProps {
  onToggleMobileSidebar: () => void;
  isMobileSidebarOpen: boolean;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onDeleteNotification: (id: string) => void;
  onSelectNotification: (item: NotificationItem) => void;
  onNavigate: (route: NavRoute) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleMobileSidebar,
  isMobileSidebarOpen,
  searchQuery,
  onSearchChange,
  onClearSearch,
  notifications,
  onMarkAllRead,
  onMarkRead,
  onDeleteNotification,
  onSelectNotification,
  onNavigate,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggedOutToast, setLoggedOutToast] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setNotificationsOpen(false);
        setLogoutConfirmOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const formattedTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const formattedDate = now.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <>
      <header className="w-full bg-[#F1EEED] fixed top-0 left-0 flex items-center justify-between h-[70px] sm:h-[80px] lg:h-[100px] z-[70] lg:z-40 px-2 sm:px-6 lg:px-[30px] py-2 sm:py-3 lg:py-[20px] gap-1.5 sm:gap-2 lg:gap-[10px] select-none">
        {/* Left Brand Zone */}
        <div className="flex items-center gap-1.5 sm:gap-3 w-auto shrink-0 min-w-0">
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="lg:hidden p-1 text-gray-700 hover:text-gray-900 cursor-pointer shrink-0"
            aria-label="Toggle sidebar"
          >
            {isMobileSidebarOpen ? (
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            ) : (
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="flex items-center gap-1.5 sm:gap-3 text-left cursor-pointer"
          >
            <div className="h-[34px] w-[34px] sm:h-[50px] sm:w-[50px] lg:h-[55px] lg:w-[55px] overflow-hidden relative shrink-0">
              <img
                src="/seva-vihar-logo.png"
                alt="SevaVihar Logo"
                referrerPolicy="no-referrer"
                className="absolute left-0 top-0 h-full w-auto max-w-none object-cover object-left"
              />
            </div>

            <div className="flex flex-col text-left min-w-0">
              <span className="text-[15px] sm:text-[20px] font-extrabold text-gray-900 leading-none tracking-tight whitespace-nowrap">
                <span>Seva</span>
                <span className="text-[#11895E]">Vihar</span>
              </span>
              <span className="hidden sm:block text-[13px] sm:text-[14px] lg:text-[16px] font-semibold leading-[18px] lg:leading-[22px] text-[#1A202C] whitespace-nowrap">
                System Administrator
              </span>
            </div>
          </button>
        </div>

        {/* Right Controls Zone */}
        <div className="flex flex-row items-center p-0 gap-1.5 sm:gap-2 lg:gap-[10px] h-[48px] sm:h-[56px] lg:h-[63px] shrink-0">
          {/* Mobile search toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
            className="md:hidden h-[36px] w-[36px] sm:h-[42px] sm:w-[42px] rounded-full bg-white flex items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors shrink-0 shadow-2xs focus:outline-none"
            title="Search"
            aria-label="Search"
          >
            <Search className="w-4 h-4 text-gray-700 stroke-[2]" />
          </button>

          {/* Desktop Search Pill */}
          <div className="hidden md:flex flex-row items-center pl-[16px] pr-[12px] py-[10px] gap-[8px] w-[200px] md:w-[240px] lg:w-[360px] h-[36px] bg-[#E8E8E8] border border-[#D8D8D8] rounded-full">
            <Search className="w-4 h-4 text-gray-700 shrink-0 stroke-[2]" />
            <input
              type="text"
              placeholder="Search by alert ID, customer name, device ID, location..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full text-xs font-medium text-gray-800 bg-transparent placeholder-[#5F6368] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                className="p-0.5 text-gray-500 hover:text-gray-700 cursor-pointer shrink-0 rounded-full hover:bg-gray-300/60 transition-colors"
                title="Clear search"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* User Avatar + Live Clock + Logout Capsule */}
          <div ref={profileRef} className="relative shrink-0">
            <div className="flex flex-row items-center px-1.5 sm:px-3 lg:px-[12px] py-1 sm:py-2 lg:py-[8px] gap-1.5 sm:gap-[10px] w-auto lg:w-[221px] h-[36px] sm:h-[54px] lg:h-[63px] bg-white rounded-[64px] shadow-2xs shrink-0">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                className="w-7 h-7 sm:w-9 sm:h-9 lg:w-11 lg:h-11 rounded-full bg-[#E2E8F0] hover:ring-2 hover:ring-[#11895E] hover:ring-offset-1 flex items-center justify-center shrink-0 overflow-hidden text-[#475569] font-bold text-xs sm:text-sm lg:text-base select-none cursor-pointer transition-all active:scale-95 group focus:outline-none"
                title="View Profile Details"
                aria-label="Open User Profile"
              >
                <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-gray-500 group-hover:text-[#11895E] transition-colors" />
              </button>

              <div className="hidden sm:flex flex-col justify-center items-center text-center leading-none select-none min-w-0 flex-1 w-auto lg:w-[98px] h-auto lg:h-[38px]">
                <span className="text-[13px] lg:text-[16px] font-bold text-[#1A202C] leading-[16px] lg:leading-[19px] truncate w-full block tabular-nums">
                  {formattedTime}
                </span>
                <span className="text-[12px] lg:text-[16px] text-[#64748B] font-bold mt-0.5 truncate w-full block leading-[15px] lg:leading-[19px] tabular-nums">
                  {formattedDate}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(true)}
                className="hover:opacity-80 transition-opacity p-1 cursor-pointer shrink-0"
                title="Logout"
                aria-label="Logout"
              >
                <img
                  src="/header/logout-icon.png"
                  alt="Logout"
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 object-contain"
                />
              </button>
            </div>

            {/* Profile Popover */}
            {profileOpen && (
              <div className="fixed inset-x-2.5 top-[65px] sm:top-full sm:inset-auto sm:right-0 sm:absolute sm:mt-3 w-auto sm:w-[380px] max-w-[calc(100vw-20px)] bg-white rounded-[24px] shadow-[0px_20px_35px_-5px_rgba(0,0,0,0.15),0px_10px_15px_-5px_rgba(0,0,0,0.05)] border border-gray-100 z-[100] overflow-hidden select-none text-left">
                <div className="p-4 sm:p-5 pb-3 sm:pb-4 bg-gradient-to-b from-[#F7FAF8] to-white border-b border-gray-100/80">
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full ring-3 ring-[#11895E]/20 bg-[#11895E] text-white flex items-center justify-center font-bold text-base sm:text-lg shrink-0 shadow-xs">
                      SA
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[16px] sm:text-[17px] font-extrabold text-[#1A202C] leading-snug truncate">
                        System Administrator
                      </h3>
                      <span className="text-[12px] sm:text-[13px] text-[#64748B] flex items-center gap-1 mt-0.5 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                        <span className="truncate">ops@sevavihar.com</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-bold">
                        <span className="px-2.5 py-0.5 rounded-full uppercase tracking-wider bg-[#EBF7F2] text-[#11895E] border border-[#C6ECD9]">
                          ADMIN
                        </span>
                        <span className="px-2 py-0.5 rounded-full font-semibold flex items-center gap-1.5 bg-[#DCFCE7] text-[#15803D]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
                          <span>Active</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-white flex flex-col gap-2 border-b border-gray-100">
                  <div className="grid grid-cols-2 gap-2 text-left">
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-gray-100 flex flex-col min-w-0">
                      <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#94A3B8] shrink-0" />
                        <span>Joined</span>
                      </span>
                      <span className="text-[12px] font-bold text-[#1E293B] mt-0.5 truncate">
                        Jan 14, 2025
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-gray-100 flex flex-col min-w-0">
                      <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#94A3B8] shrink-0" />
                        <span>Last Active</span>
                      </span>
                      <span className="text-[12px] font-bold text-[#1E293B] mt-0.5 truncate tabular-nums">
                        {formattedTime}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-[#FBFBFB] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate('/settings');
                    }}
                    className="flex-1 py-2 px-3 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-[#1A202C] cursor-pointer transition-colors whitespace-nowrap"
                  >
                    Account Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setLogoutConfirmOpen(true);
                    }}
                    className="flex items-center justify-center gap-1.5 py-2 px-4 rounded-full bg-[#FCF3F2] hover:bg-[#FEE2E2] text-xs font-bold text-[#B52217] cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Notification Bell Button + Popover */}
          <div ref={notifRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              className="h-[36px] w-[36px] sm:h-[54px] sm:w-[54px] lg:h-[63px] lg:w-[63px] rounded-full bg-white flex items-center justify-center relative cursor-pointer hover:bg-gray-50 active:scale-95 transition-all shrink-0 shadow-2xs focus:outline-none"
              title="Notifications"
              aria-label="View notifications"
            >
              <img
                src="/header/bell-icon.png"
                alt="Notifications"
                referrerPolicy="no-referrer"
                className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 object-contain"
              />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 sm:top-2 sm:right-2 lg:top-3 lg:right-3 flex items-center justify-center min-w-[15px] h-[15px] sm:min-w-[18px] sm:h-[18px] px-1 text-[9px] sm:text-[10px] font-extrabold text-white bg-[#E53E3E] border-2 border-white rounded-full shadow-xs tabular-nums">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="fixed inset-x-2.5 top-[65px] sm:top-full sm:inset-auto sm:right-0 sm:absolute sm:mt-3 w-auto sm:w-[390px] max-w-[calc(100vw-20px)] bg-white rounded-[20px] shadow-[0px_20px_35px_-5px_rgba(0,0,0,0.15),0px_10px_15px_-5px_rgba(0,0,0,0.05)] border border-gray-100 z-[100] overflow-hidden select-none text-left">
                <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between bg-[#F7FAF8]">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[15px] font-extrabold text-[#1A202C]">
                      Notifications
                    </h3>
                    {unreadCount > 0 && (
                      <span className="text-[11px] font-bold text-[#11895E] bg-[#EBF7F2] px-2 py-0.5 rounded-full tabular-nums">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-xs font-bold text-[#11895E] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>

                <div className="max-h-[340px] overflow-y-auto divide-y divide-gray-100">
                  {notifications.length > 0 ? (
                    notifications.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => {
                          onMarkRead(item.id);
                          onSelectNotification(item);
                          setNotificationsOpen(false);
                        }}
                        className={`group p-3.5 flex items-start gap-3 cursor-pointer transition-colors hover:bg-[#F8FAFC] ${
                          item.read ? 'bg-white' : 'bg-[#F4FBF8]'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[13px] font-bold text-[#1A202C] truncate">
                              {item.title}
                            </p>
                            <span className="text-[11px] text-[#64748B] whitespace-nowrap shrink-0">
                              {item.timeAgo}
                            </span>
                          </div>
                          <p className="text-[12px] text-[#475569] mt-0.5 leading-snug">
                            {item.message}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            {item.type === 'new_alert' && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-bold bg-red-50 text-red-600 border border-red-200">
                                New Alert
                              </span>
                            )}
                            {item.type === 'sla_breach' && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                SLA Breach
                              </span>
                            )}
                            {item.type === 'escalated' && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-bold bg-orange-50 text-orange-700 border border-orange-200">
                                Escalated
                              </span>
                            )}
                            {item.deviceId && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-bold bg-[#EBF7F2] text-[#11895E] border border-[#C6ECD9] font-mono">
                                Device: {item.deviceId}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#11895E] ml-auto">
                              <span>View details</span>
                              <ArrowRight className="w-3 h-3" />
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0 mt-0.5">
                          {!item.read && (
                            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteNotification(item.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 rounded-full hover:bg-gray-100 transition-all cursor-pointer"
                            title="Delete notification"
                            aria-label="Delete notification"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-12 px-4 text-center">
                      <p className="text-[14px] font-bold text-gray-700">
                        No notifications
                      </p>
                      <p className="text-[12px] text-gray-400 mt-0.5">
                        Live alerts, SLA breaches, and updates will appear here.
                      </p>
                    </div>
                  )}
                </div>

                {notifications.length > 0 && (
                  <div className="px-4 py-2 bg-gray-50/70 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                    <span>Real-time admin alerts</span>
                    <span>{notifications.length} loaded</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Search Overlay */}
        {mobileSearchOpen && (
          <div className="md:hidden absolute inset-x-0 top-0 h-full bg-[#F1EEED] px-4 flex items-center gap-2 z-40">
            <div className="flex flex-row items-center px-4 py-2 gap-2 flex-1 h-[40px] bg-[#E8E8E8] border border-[#D8D8D8] rounded-full">
              <Search className="w-4 h-4 text-gray-700 shrink-0" />
              <input
                type="text"
                placeholder="Search by alert ID, customer name, device ID..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                autoFocus
                className="w-full text-xs font-medium text-gray-800 bg-transparent placeholder-[#5F6368] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="p-0.5 text-gray-500 hover:text-gray-700 cursor-pointer shrink-0"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              className="p-1 text-gray-600 hover:text-gray-900 text-xs font-bold shrink-0 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </header>

      {/* Logout Confirmation Modal */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLogoutConfirmOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-sm w-full p-6 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[#1A202C]">Confirm Logout</h3>
            <p className="text-sm text-[#64748B] mt-2">
              Are you sure you want to log out of the SevaVihar Control Panel?
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="px-4 py-2 rounded-full border border-gray-200 text-sm font-bold text-[#1A202C] hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  setLoggedOutToast(true);
                  setTimeout(() => setLoggedOutToast(false), 3000);
                }}
                className="px-4 py-2 rounded-full bg-[#11895E] hover:bg-[#0d6b49] text-sm font-bold text-white cursor-pointer"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {loggedOutToast && (
        <div className="fixed bottom-5 right-5 z-[130] bg-[#1A202C] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-lg">
          Demo session active — signed out confirmation triggered.
        </div>
      )}
    </>
  );
};
