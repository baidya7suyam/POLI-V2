import React, {useMemo} from 'react';
import {Copy, Mail, MessageCircle, MessageSquare, Send} from 'lucide-react';
import {
  AutoReportRule,
  ReportCadenceId,
  ReportDeliveryLog,
} from '../types';
import {formatNpr} from '../data/studioData';

interface AutoReportsPanelProps {
  studioName: string;
  rules: AutoReportRule[];
  logs: ReportDeliveryLog[];
  digestMetrics: {
    revenueNpr: number;
    appointmentsCount: number;
    completedCount: number;
    vatNpr: number;
    lowStockCount: number;
    membersMrrNpr: number;
    academyCollectedNpr: number;
    academyPendingNpr: number;
  };
  onUpdateRule: (id: ReportCadenceId, patch: Partial<AutoReportRule>) => void;
  onSendNow: (rule: AutoReportRule, summary: string) => void;
  onNotify: (msg: string) => void;
}

export const AutoReportsPanel: React.FC<AutoReportsPanelProps> = ({
  studioName,
  rules,
  logs,
  digestMetrics,
  onUpdateRule,
  onSendNow,
  onNotify,
}) => {
  const digestText = useMemo(() => {
    return `${studioName} Executive Digest: Sales ${formatNpr(digestMetrics.revenueNpr)} · ${digestMetrics.appointmentsCount} bookings (${digestMetrics.completedCount} completed) · 13% VAT ${formatNpr(digestMetrics.vatNpr)} · Memberships MRR ${formatNpr(digestMetrics.membersMrrNpr)} · Academy tuition ${formatNpr(digestMetrics.academyCollectedNpr)} collected / ${formatNpr(digestMetrics.academyPendingNpr)} pending · ${digestMetrics.lowStockCount} low-stock alerts.`;
  }, [studioName, digestMetrics]);

  const handleCopy = (label: string, text: string) => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard error
    }
    onNotify(`${label} copied`);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[#EFE2EA] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#15050D]">
              Autonomous executive reports
            </h2>
            <p className="mt-0.5 text-xs text-[#6E5563]">
              Sent automatically to Owners &amp; Managers across WhatsApp, SMS, and Email.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('Digest message', digestText)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-3.5 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] whitespace-nowrap cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy live digest</span>
          </button>
        </div>

        {/* Live Digest Preview */}
        <div className="mt-4 rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-4 text-xs leading-relaxed text-[#2F1624]">
          {digestText}
        </div>

        {/* 6 Cadences: Daily · Weekly · Monthly · Quarterly · Half-Yearly · Yearly */}
        <div className="mt-5 divide-y divide-[#F4ECF0] rounded-2xl border border-[#EFE2EA]">
          {rules.map((rule) => {
            const activeChannels = [
              rule.channels.whatsapp && 'WhatsApp',
              rule.channels.sms && 'SMS',
              rule.channels.email && 'Email',
            ].filter(Boolean) as string[];

            return (
              <div
                key={rule.id}
                className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <label className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) => onUpdateRule(rule.id, {enabled: e.target.checked})}
                        className="h-4 w-4 accent-[#A80D47]"
                      />
                      <span className="font-display text-sm font-bold text-[#15050D]">
                        {rule.label}
                      </span>
                    </label>
                    <span className="text-xs text-[#9C8693]" aria-hidden="true">·</span>
                    <span className="text-xs text-[#6E5563]">{rule.scheduleLabel}</span>
                  </div>
                  <p className="mt-0.5 pl-6 text-[11px] text-[#7A5C6E]">
                    Recipients: {rule.recipients}
                    {rule.lastSentAt
                      ? ` · Last sent ${new Date(rule.lastSentAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}`
                      : ''}
                  </p>
                </div>

                {/* 3 Channel Toggles + Send Now */}
                <div className="flex flex-wrap items-center gap-2 pl-6 lg:pl-0">
                  {(
                    [
                      {key: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle},
                      {key: 'sms', label: 'SMS', Icon: MessageSquare},
                      {key: 'email', label: 'Email', Icon: Mail},
                    ] as const
                  ).map(({key, label, Icon}) => {
                    const on = rule.channels[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          onUpdateRule(rule.id, {
                            channels: {...rule.channels, [key]: !on},
                          })
                        }
                        className={`inline-flex min-h-[32px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          on
                            ? 'border-[#A80D47] bg-[#FDF4F7] text-[#A80D47]'
                            : 'border-[#E5D5DF] bg-white text-[#8E7483]'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{label}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={activeChannels.length === 0}
                    onClick={() =>
                      onSendNow(
                        rule,
                        `Rs. ${Math.round(digestMetrics.revenueNpr).toLocaleString('en-IN')} sales · ${digestMetrics.appointmentsCount} bookings · ${digestMetrics.lowStockCount} low stock`
                      )
                    }
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#15050D] px-3.5 text-[11px] font-semibold text-white hover:bg-[#A80D47] disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    <Send className="h-3 w-3" />
                    <span>Send now ({activeChannels.length})</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delivery Log */}
      <div className="rounded-3xl border border-[#EFE2EA] bg-white p-5 sm:p-6">
        <h3 className="font-display text-sm font-bold text-[#15050D]">
          Recent multi-channel deliveries ({logs.length})
        </h3>
        <div className="mt-3 divide-y divide-[#F4ECF0]">
          {logs.map((log) => (
            <div key={log.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold text-[#15050D]">
                  {log.cadenceLabel} report · {log.channels.join(' + ')}
                </p>
                <p className="text-[11px] text-[#6E5563]">{log.summary}</p>
              </div>
              <span className="text-[11px] text-[#8E7483] tabular-nums whitespace-nowrap">
                {new Date(log.sentAt).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
