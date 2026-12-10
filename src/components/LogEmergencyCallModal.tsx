import React, { useEffect, useState } from 'react';
import { ClipboardPen, X } from 'lucide-react';

export interface EmergencyCallLogEntry {
  date: string;
  time: string;
  callReference: string;
  summary: string;
  savedAtLabel: string;
}

interface LogEmergencyCallModalProps {
  isOpen: boolean;
  modalTitle?: string;
  initialDate: string;
  initialTime: string;
  initialCallReference: string;
  initialSummary: string;
  onClose: () => void;
  onSave: (entry: Omit<EmergencyCallLogEntry, 'savedAtLabel'>) => void;
}

const MAX_CHARS = 1000;

export const LogEmergencyCallModal: React.FC<LogEmergencyCallModalProps> = ({
  isOpen,
  modalTitle = 'Log Emergency Coordination Notes',
  initialDate,
  initialTime,
  initialCallReference,
  initialSummary,
  onClose,
  onSave,
}) => {
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const [callReference, setCallReference] = useState(initialCallReference);
  const [summary, setSummary] = useState(initialSummary.slice(0, MAX_CHARS));

  useEffect(() => {
    if (isOpen) {
      setDate(initialDate);
      setTime(initialTime);
      setCallReference(initialCallReference);
      setSummary(initialSummary.slice(0, MAX_CHARS));
    }
  }, [isOpen, initialDate, initialTime, initialCallReference, initialSummary]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const canSave = date.trim().length > 0 && time.trim().length > 0 && summary.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    onSave({
      date: date.trim(),
      time: time.trim(),
      callReference: callReference.trim(),
      summary: summary.trim(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-emergency-call-title"
      className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] rounded-[24px] bg-white shadow-[0px_24px_48px_-12px_rgba(0,0,0,0.28)] p-6 sm:p-7 text-left select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardPen
              className="w-5 h-5 text-[#11895E] shrink-0"
              aria-hidden="true"
            />
            <h2
              id="log-emergency-call-title"
              className="text-[19px] sm:text-[21px] font-bold text-[#1A202C] leading-6 truncate"
            >
              {modalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-full text-[#64748B] hover:text-[#1A202C] hover:bg-[#F1F5F9] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="call-log-date"
                className="block text-[15.5px] font-semibold text-[#1A202C] mb-1.5"
              >
                Date
              </label>
              <input
                id="call-log-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 rounded-[10px] bg-[#F3F4F6] border border-[#E5E7EB] px-3.5 text-[15.5px] font-medium text-[#1A202C] tabular-nums focus:outline-none focus:bg-white focus:border-[#11895E] focus:ring-2 focus:ring-[#11895E]/15 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="call-log-time"
                className="block text-[15.5px] font-semibold text-[#1A202C] mb-1.5"
              >
                Time
              </label>
              <input
                id="call-log-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full h-11 rounded-[10px] bg-[#F3F4F6] border border-[#E5E7EB] px-3.5 text-[15.5px] font-medium text-[#1A202C] tabular-nums focus:outline-none focus:bg-white focus:border-[#11895E] focus:ring-2 focus:ring-[#11895E]/15 transition-colors"
              />
            </div>
          </div>

          {/* Prefilled Call & Incident Details */}
          <div>
            <label
              htmlFor="call-log-reference"
              className="block text-[15.5px] font-semibold text-[#1A202C] mb-1.5"
            >
              Call &amp; Incident Details
            </label>
            <input
              id="call-log-reference"
              type="text"
              value={callReference}
              onChange={(e) => setCallReference(e.target.value)}
              placeholder="Incident code, person, and emergency line contacted"
              className="w-full h-11 rounded-[10px] bg-[#F3F4F6] border border-[#E5E7EB] px-3.5 text-[15px] font-medium text-[#1A202C] focus:outline-none focus:bg-white focus:border-[#11895E] focus:ring-2 focus:ring-[#11895E]/15 transition-colors"
            />
          </div>

          {/* Situation Updates / Call Summary */}
          <div>
            <label
              htmlFor="call-log-summary"
              className="block text-[15.5px] font-semibold text-[#1A202C]"
            >
              Situation Updates
            </label>
            <p className="text-[14px] text-[#64748B] mt-0.5 mb-2">
              Review or edit the prefilled call summary and coordination details.
            </p>
            <div className="relative rounded-[12px] border border-[#E2E8F0] bg-white focus-within:border-[#11895E] focus-within:ring-2 focus-within:ring-[#11895E]/15 transition-colors">
              <textarea
                id="call-log-summary"
                rows={5}
                maxLength={MAX_CHARS}
                value={summary}
                onChange={(e) => setSummary(e.target.value.slice(0, MAX_CHARS))}
                placeholder="Enter situation updates (e.g., current condition, actions taken, observations...)"
                className="w-full rounded-[12px] bg-transparent px-3.5 pt-3 pb-8 text-[15px] leading-[1.55] text-[#1A202C] placeholder:text-[#94A3B8] resize-none focus:outline-none"
              />
              <span className="pointer-events-none absolute bottom-2.5 right-3.5 text-[13px] text-[#64748B] tabular-nums">
                {summary.length} / {MAX_CHARS} Characters
              </span>
            </div>
          </div>

          {/* Save CTA */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={!canSave}
              className="w-full h-[46px] rounded-full bg-[#064E3B] hover:bg-[#053E2F] disabled:opacity-50 disabled:cursor-not-allowed text-white text-[16px] font-semibold transition-colors cursor-pointer"
            >
              Save note
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
