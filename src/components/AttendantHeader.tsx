import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  LogOut,
  Mail,
  User,
} from 'lucide-react';

interface AttendantHeaderProps {
  isConnected: boolean;
  inIncident?: boolean;
  isAvailable?: boolean;
  onAvailabilityChange?: (available: boolean) => void;
}

export const AttendantHeader: React.FC<AttendantHeaderProps> = ({
  isConnected,
  inIncident = false,
  isAvailable = true,
  onAvailabilityChange,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [profileOpen, setProfileOpen] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutNotice, setLogoutNotice] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setStatusMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setStatusMenuOpen(false);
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

  useEffect(() => {
    if (!isConnected || inIncident) {
      setStatusMenuOpen(false);
    }
  }, [isConnected, inIncident]);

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

  return (
    <>
      <header className="w-full bg-[#F1EEED] relative lg:sticky lg:top-[44px] z-40 h-[70px] sm:h-[80px] lg:h-[100px] flex items-center justify-between px-4 sm:px-6 lg:px-8 xl:px-10 select-none">
        {/* Left: SevaVihar Logo + Brand Name + Monitoring Attendant Role Identifier */}
        <div className="flex items-center gap-2 sm:gap-3 w-auto shrink-0 min-w-0">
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
            <span className="text-[12px] sm:text-[14px] lg:text-[15px] font-semibold leading-[18px] lg:leading-[22px] text-[#64748B] whitespace-nowrap mt-0.5">
              Remote Monitoring for Elders
            </span>
          </div>
        </div>

        {/* Right: System Availability Indicator + Profile / Clock / Logout Capsule */}
        <div className="flex flex-row items-center p-0 gap-2 sm:gap-3 h-[48px] sm:h-[56px] lg:h-[63px] shrink-0">
          {/* Availability Status Dropdown (interactive in standby; locked during incident/offline) */}
          <div ref={statusRef} className="relative shrink-0">
            {isConnected && !inIncident && onAvailabilityChange ? (
              <>
                <button
                  type="button"
                  onClick={() => setStatusMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={statusMenuOpen}
                  aria-label="Change availability status"
                  className={`h-[36px] sm:h-[44px] px-3 sm:px-4 rounded-[64px] bg-white border flex items-center gap-2 shadow-2xs shrink-0 cursor-pointer transition-colors ${
                    isAvailable
                      ? 'border-[#C6ECD9] hover:border-[#11895E]'
                      : 'border-[#CBD5E1] hover:border-[#94A3B8]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isAvailable ? 'bg-[#11895E]' : 'bg-[#64748B]'
                    }`}
                  />
                  <span
                    className={`text-[13px] font-bold leading-none whitespace-nowrap ${
                      isAvailable ? 'text-[#0D6E4B]' : 'text-[#334155]'
                    }`}
                  >
                    {isAvailable ? 'Available' : 'Not Available'}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#64748B] transition-transform duration-150 ${
                      statusMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {statusMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Availability status options"
                    className="absolute right-0 mt-2 w-48 rounded-[14px] bg-white border border-[#E8E8E8] shadow-lg py-1.5 z-50"
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={isAvailable}
                      onClick={() => {
                        onAvailabilityChange(true);
                        setStatusMenuOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isAvailable
                          ? 'bg-[#EBF7F2] text-[#0D6E4B] font-bold'
                          : 'text-[#1A202C] hover:bg-[#F8FAFC] font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#11895E] shrink-0" />
                        <span>Available</span>
                      </span>
                      {isAvailable && (
                        <Check
                          className="w-3.5 h-3.5 text-[#11895E] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      role="option"
                      aria-selected={!isAvailable}
                      onClick={() => {
                        onAvailabilityChange(false);
                        setStatusMenuOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        !isAvailable
                          ? 'bg-[#F1F5F9] text-[#334155] font-bold'
                          : 'text-[#1A202C] hover:bg-[#F8FAFC] font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#64748B] shrink-0" />
                        <span>Not Available</span>
                      </span>
                      {!isAvailable && (
                        <Check
                          className="w-3.5 h-3.5 text-[#334155] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div
                role="status"
                aria-live="polite"
                className={`h-[36px] sm:h-[42px] px-3.5 sm:px-4 rounded-[64px] border flex items-center gap-2 shadow-2xs shrink-0 ${
                  !isConnected
                    ? 'bg-[#FFF8EC] border-[#F2D9AC]'
                    : inIncident
                    ? 'bg-[#FEF0F0] border-[#F7C5C5]'
                    : isAvailable
                    ? 'bg-white border-[#C6ECD9]'
                    : 'bg-white border-[#CBD5E1]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    !isConnected
                      ? 'bg-[#D97706]'
                      : inIncident
                      ? 'bg-[#DC2626]'
                      : isAvailable
                      ? 'bg-[#11895E]'
                      : 'bg-[#64748B]'
                  }`}
                />
                <span
                  className={`text-[13px] font-bold leading-none whitespace-nowrap ${
                    !isConnected
                      ? 'text-[#953D00]'
                      : inIncident
                      ? 'text-[#B91C1C]'
                      : isAvailable
                      ? 'text-[#0D6E4B]'
                      : 'text-[#334155]'
                  }`}
                >
                  {!isConnected
                    ? 'Reconnecting'
                    : inIncident
                    ? 'Busy'
                    : isAvailable
                    ? 'Available'
                    : 'Not Available'}
                </span>
              </div>
            )}
          </div>

          {/* Profile Avatar + Live Time/Date + Logout Capsule */}
          <div ref={profileRef} className="relative shrink-0">
            <div className="flex flex-row items-center px-1.5 sm:px-3 lg:px-[12px] py-1 sm:py-2 lg:py-[8px] gap-1.5 sm:gap-[10px] w-auto lg:w-[221px] h-[36px] sm:h-[54px] lg:h-[63px] bg-white rounded-[64px] shadow-2xs shrink-0">
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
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

            {/* Profile Details Popover */}
            {profileOpen && (
              <div className="fixed inset-x-2.5 top-[65px] sm:top-full sm:inset-auto sm:right-0 sm:absolute sm:mt-3 w-auto sm:w-[360px] max-w-[calc(100vw-20px)] bg-white rounded-[24px] shadow-[0px_20px_35px_-5px_rgba(0,0,0,0.15),0px_10px_15px_-5px_rgba(0,0,0,0.05)] border border-gray-100 z-[100] overflow-hidden select-none text-left">
                <div className="p-4 sm:p-5 pb-3 sm:pb-4 bg-[#F7FAF8] border-b border-gray-100/80">
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full ring-3 ring-[#11895E]/20 bg-[#11895E] text-white flex items-center justify-center font-bold text-base sm:text-lg shrink-0 shadow-xs">
                      PN
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[16px] sm:text-[17px] font-extrabold text-[#1A202C] leading-snug truncate">
                        Priya Nair
                      </h3>
                      <span className="text-[12px] sm:text-[13px] text-[#64748B] flex items-center gap-1 mt-0.5 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                        <span className="truncate">priya.nair@sevavihar.com</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-bold">
                        <span className="px-2.5 py-0.5 rounded-full uppercase tracking-wider bg-[#EBF7F2] text-[#0D6E4B] border border-[#C6ECD9]">
                          MONITORING ATTENDANT
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold flex items-center gap-1.5 ${
                            !isConnected
                              ? 'bg-[#FFF8EC] text-[#953D00]'
                              : inIncident
                              ? 'bg-[#FEF0F0] text-[#B91C1C]'
                              : isAvailable
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'bg-[#F1F5F9] text-[#475569]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              !isConnected
                                ? 'bg-[#D97706]'
                                : inIncident
                                ? 'bg-[#DC2626]'
                                : isAvailable
                                ? 'bg-[#15803D]'
                                : 'bg-[#64748B]'
                            }`}
                          />
                          <span>
                            {!isConnected
                              ? 'Reconnecting'
                              : inIncident
                              ? 'Busy'
                              : isAvailable
                              ? 'Available'
                              : 'Not Available'}
                          </span>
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
                        <span>Shift Started</span>
                      </span>
                      <span className="text-[12px] font-bold text-[#1E293B] mt-0.5 truncate">
                        08:00 AM
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-gray-100 flex flex-col min-w-0">
                      <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#94A3B8] shrink-0" />
                        <span>Current Time</span>
                      </span>
                      <span className="text-[12px] font-bold text-[#1E293B] mt-0.5 truncate tabular-nums">
                        {formattedTime}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-[#FBFBFB] flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setLogoutConfirmOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-4 rounded-full bg-[#FCF3F2] hover:bg-[#FEE2E2] text-xs font-bold text-[#B52217] cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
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
              Are you sure you want to log out of your Monitoring Attendant shift?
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
                  setLogoutNotice(true);
                  setTimeout(() => setLogoutNotice(false), 3000);
                }}
                className="px-4 py-2 rounded-full bg-[#11895E] hover:bg-[#0d6b49] text-sm font-bold text-white cursor-pointer"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {logoutNotice && (
        <div className="fixed bottom-12 right-6 z-[130] bg-[#1A202C] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-lg">
          Attendant shift sign-out requested.
        </div>
      )}
    </>
  );
};
