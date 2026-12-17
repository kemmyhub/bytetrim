import React from 'react';
import { AlertTriangle, Info, X } from 'lucide-react';
import type { AppNotice } from '../types/image';

interface NoticesBarProps {
  notices: AppNotice[];
  onDismiss: (id: string) => void;
}

export const NoticesBar: React.FC<NoticesBarProps> = ({ notices, onDismiss }) => {
  if (notices.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="px-5 py-3 space-y-2 bg-[#0B0E14] border-b border-[#1E2430] shrink-0"
      data-testid="notices-bar"
    >
      {notices.map((notice) => {
        const isError = notice.tone === 'error';
        const isWarning = notice.tone === 'warning';
        return (
          <div
            key={notice.id}
            role={isError ? 'alert' : 'status'}
            className={`flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-[13px] ${
              isError
                ? 'bg-red-500/10 border-red-500/30 text-red-200'
                : isWarning
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  : 'bg-blue-500/10 border-blue-500/30 text-blue-200'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {isError || isWarning ? (
                <AlertTriangle
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    isError ? 'text-red-400' : 'text-amber-400'
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <Info className="w-4 h-4 mt-0.5 shrink-0 text-blue-400" aria-hidden="true" />
              )}
              <div className="min-w-0 leading-snug">
                <span className="font-semibold">{notice.title}: </span>
                <span className="opacity-90">{notice.detail}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(notice.id)}
              aria-label={`Dismiss notice: ${notice.title}`}
              className="p-1 rounded hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
