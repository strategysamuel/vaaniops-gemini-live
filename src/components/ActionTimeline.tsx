import { CheckCircle2, MessageSquareText, OctagonX, Terminal, XCircle } from 'lucide-react';
import type { ActionLogEntry, ConfirmationDispatch } from '../types/vaani';

interface ActionTimelineProps {
  actionLog: ActionLogEntry[];
  confirmations: ConfirmationDispatch[];
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export function ActionTimeline({ actionLog, confirmations }: ActionTimelineProps) {
  return (
    <section
      aria-label="Immutable action timeline"
      className="flex flex-col"
    >
      {/* Latest WhatsApp/SMS Dispatch Preview if any */}
      {confirmations.length > 0 && (
        <div className="px-4 py-2.5 border-b border-emerald-200/12 bg-emerald-950/30">
          <div className="flex items-center justify-between gap-2 text-xs text-emerald-300 font-medium mb-0.5">
            <span className="flex items-center gap-1.5">
              <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
              Latest {confirmations[0].channel} Dispatch · {confirmations[0].language} ·{' '}
              {confirmations[0].caseId}
            </span>
            <span className="font-mono text-[11px] text-emerald-100/50 tabular-nums">
              {formatTime(confirmations[0].sentAt)}
            </span>
          </div>
          <p className="text-xs text-emerald-50/90 leading-snug">
            {confirmations[0].message}
          </p>
        </div>
      )}

      {/* Chronological Action Entries */}
      <div className="divide-y divide-emerald-200/10">
        {actionLog.length === 0 ? (
          <div className="px-4 py-6 flex items-center justify-center gap-3 text-left">
            <Terminal className="w-5 h-5 text-emerald-200/35 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-emerald-100/75">
                No tool calls executed yet
              </p>
              <p className="text-[11px] text-emerald-100/50 leading-snug">
                Voice commands trigger grounded server tools (`find_cases`, `check_inventory`, `reserve_inventory`, `book_visit`) and log parameters, latency, and outcomes here.
              </p>
            </div>
          </div>
        ) : (
          actionLog.map((entry) => (
            <div key={entry.id} className="px-4 py-2.5 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {entry.status === 'success' ? (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                  ) : entry.status === 'cancelled' ? (
                    <OctagonX
                      className="w-3.5 h-3.5 text-amber-400 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="w-3.5 h-3.5 text-red-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="font-mono text-xs font-semibold text-emerald-200 truncate">
                    {entry.toolName}
                  </span>
                  <span className="text-[11px] text-emerald-100/45 whitespace-nowrap">
                    · {entry.isWriteAction ? 'Write' : entry.status === 'cancelled' ? 'Cancelled' : 'Read'}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-100/55 tabular-nums whitespace-nowrap shrink-0">
                  <span>{entry.latencyMs} ms</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTime(entry.timestamp)}</span>
                </div>
              </div>

              <p className="text-xs text-[#E9F3EC] leading-snug">{entry.summary}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-emerald-100/45">
                <span className="truncate max-w-full">
                  args: {JSON.stringify(entry.args)}
                </span>
                <span className="shrink-0">
                  {entry.id} · {entry.sessionId}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
