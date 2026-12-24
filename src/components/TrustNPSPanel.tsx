import React, {useEffect, useMemo, useState} from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  HeartHandshake,
  MessageCircle,
  Plus,
  X,
} from 'lucide-react';
import {todayISO} from '../data/studioData';
import {
  ISSUE_TAGS,
  NPS_MILESTONES,
  NPS_UPDATED_EVENT,
  NPSPeriod,
  NPSResponse,
  NPSScheduleState,
  PurchaseSource,
  RecoveryStatus,
  getDueMilestone,
  getUsageDays,
  loadNPSResponses,
  loadNPSSchedule,
  openNPSPromptDialog,
  saveNPSResponses,
  saveNPSSchedule,
} from '../utils/npsSchedule';
import {ColorIcon} from './ColorIcon';

export type {NPSPeriod, PurchaseSource, RecoveryStatus, NPSResponse};

interface TrustNPSPanelProps {
  studioName: string;
  onNotify: (msg: string) => void;
}

const PERIODS: {id: NPSPeriod; label: string; days: number}[] = NPS_MILESTONES.map((m) => ({
  id: m.id,
  label: m.label,
  days: m.days,
}));

export const TrustNPSPanel: React.FC<TrustNPSPanelProps> = ({studioName, onNotify}) => {
  const [period, setPeriod] = useState<NPSPeriod>('monthly');
  const [responses, setResponses] = useState<NPSResponse[]>(() => loadNPSResponses());
  const [schedule, setSchedule] = useState<NPSScheduleState>(() => loadNPSSchedule());

  useEffect(() => {
    const sync = () => {
      setResponses(loadNPSResponses());
      setSchedule(loadNPSSchedule());
    };
    window.addEventListener(NPS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(NPS_UPDATED_EVENT, sync);
  }, []);

  const [showSurveyModal, setShowSurveyModal] = useState(false);
  const [apologyItem, setApologyItem] = useState<NPSResponse | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // New survey form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [score, setScore] = useState<number>(8);
  const [whereBought, setWhereBought] = useState<PurchaseSource>('poli.link booking');
  const [whenBoughtISO, setWhenBoughtISO] = useState(todayISO());
  const [issueTag, setIssueTag] = useState(ISSUE_TAGS[0]);
  const [feedback, setFeedback] = useState('');

  const persist = (next: NPSResponse[]) => {
    setResponses(next);
    saveNPSResponses(next);
  };

  const usageDays = getUsageDays(schedule);
  const dueMilestone = getDueMilestone(schedule);

  const simulateUsageMilestone = (days: number) => {
    const next: NPSScheduleState = {
      firstUsedAt: new Date(Date.now() - days * 86400000).toISOString(),
      completedAt: {monthly: null, quarterly: null, half_yearly: null, yearly: null},
      snoozedUntil: {monthly: null, quarterly: null, half_yearly: null, yearly: null},
    };
    saveNPSSchedule(next);
    setSchedule(next);
    const due = getDueMilestone(next);
    if (due) {
      openNPSPromptDialog(due.id);
      onNotify(`Simulated Day ${days} — ${due.label} NPS prompt triggered`);
    } else {
      onNotify('Usage timer reset to Day 0');
    }
  };

  const activePeriod = PERIODS.find((p) => p.id === period) || PERIODS[0];

  const metrics = useMemo(() => {
    const cutoff = Date.now() - activePeriod.days * 86400000;
    const filtered = responses.filter(
      (r) => new Date(r.submittedAt).getTime() >= cutoff
    );
    const total = filtered.length;
    const promoters = filtered.filter((r) => r.score >= 9).length;
    const passives = filtered.filter((r) => r.score >= 7 && r.score <= 8).length;
    const detractors = filtered.filter((r) => r.score <= 6).length;
    const nps =
      total > 0 ? Math.round(((promoters - detractors) / total) * 100) : 0;
    const openRecoveries = responses.filter(
      (r) => r.score <= 6 && r.recoveryStatus !== 'resolved'
    );
    return {filtered, total, promoters, passives, detractors, nps, openRecoveries};
  }, [responses, activePeriod.days]);

  const handleSubmitSurvey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      onNotify('Enter customer name and phone number');
      return;
    }
    const isDetractor = score <= 6;
    const entry: NPSResponse = {
      id: `nps-${Date.now()}`,
      customerName: name.trim(),
      customerPhone: phone.trim(),
      score,
      whereBought,
      whenBoughtISO,
      issueTag: isDetractor ? issueTag : undefined,
      feedback: feedback.trim() || (isDetractor ? 'Requested follow-up on visit.' : 'Great visit!'),
      submittedAt: new Date().toISOString(),
      recoveryStatus: isDetractor ? 'needs_apology' : undefined,
      recoveryOffer: isDetractor
        ? 'Rs. 500 goodwill credit or complimentary fix + transparent bill review'
        : undefined,
    };
    const next = [entry, ...responses];
    persist(next);
    setShowSurveyModal(false);
    setName('');
    setPhone('');
    setFeedback('');
    setScore(8);
    if (isDetractor) {
      setApologyItem(entry);
      onNotify(`Alert: ${entry.customerName} scored ${score}/10 — recovery apology opened`);
    } else {
      onNotify(`NPS response saved (${score}/10)`);
    }
  };

  const buildApologyText = (r: NPSResponse) =>
    [
      `Hi ${r.customerName.split(' ')[0]}, this is the founder at ${studioName}.`,
      ``,
      `I personally saw your ${r.score}/10 feedback from your **${r.whereBought}** on **${r.whenBoughtISO}**${r.issueTag ? ` regarding "${r.issueTag}"` : ''}.`,
      ``,
      `I'm genuinely sorry we let you down. We never want you to feel misled or cheated. Could you reply with what happened so we fix it for our whole team?`,
      ``,
      `To make this right immediately, we'd like to offer: ${r.recoveryOffer || 'a complimentary fix or Rs. 500 goodwill credit / full refund review'}.`,
      ``,
      `Thank you for helping us earn your trust back.`,
    ].join('\n');

  const updateRecovery = (id: string, status: RecoveryStatus) => {
    const next = responses.map((r) => (r.id === id ? {...r, recoveryStatus: status} : r));
    persist(next);
    if (apologyItem?.id === id) setApologyItem({...apologyItem, recoveryStatus: status});
    onNotify(status === 'sorry_sent' ? 'Marked as apology sent' : 'Case marked resolved — trust restored');
  };

  const copyMsg = (text: string, id: string) => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore
    }
    setCopiedId(id);
    onNotify('Personal apology message copied — send via WhatsApp or call now');
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header + Period Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-extrabold text-[#1E0815]">
            NPS Survey &amp; Trust Recovery Engine
          </h2>
          <p className="text-xs text-[#7A5C6E]">
            Track happiness across every window and turn unhappy moments into lifelong trust.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSurveyModal(true)}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#B81054] px-4 text-xs font-bold text-white hover:bg-[#9D0C47] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Log / Send Survey</span>
        </button>
      </div>

      {/* Period Toggle */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-1 w-fit">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPeriod(p.id)}
            className={`min-h-[34px] rounded-xl px-3.5 text-xs font-bold transition-colors cursor-pointer ${
              period === p.id
                ? 'bg-[#B81054] text-white shadow-sm'
                : 'text-[#5E3A50] hover:text-[#1E0815]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Live NPS KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#F0C8DA] bg-gradient-to-br from-[#FFF4F8] to-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#8C1146]">
              {activePeriod.label} NPS
            </span>
            <ColorIcon name="sales" size={20} />
          </div>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#1E0815] tabular-nums">
            {metrics.nps >= 0 ? `+${metrics.nps}` : metrics.nps}
          </p>
          <p className="text-[10px] text-[#7A5C6E]">{metrics.total} responses</p>
        </div>

        <div className="rounded-2xl border border-[#CBE8DA] bg-[#F0FDF7] p-4">
          <p className="text-[11px] font-semibold text-[#065F46]">Promoters (9–10)</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#047857] tabular-nums">
            {metrics.promoters}
          </p>
          <p className="text-[10px] text-[#059669]">Ready for Google review</p>
        </div>

        <div className="rounded-2xl border border-[#F3E2BC] bg-[#FFFBEB] p-4">
          <p className="text-[11px] font-semibold text-[#92400E]">Passives (7–8)</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#B45309] tabular-nums">
            {metrics.passives}
          </p>
          <p className="text-[10px] text-[#92400E]">One nudge from loyalty</p>
        </div>

        <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] p-4">
          <p className="text-[11px] font-semibold text-[#9F1239]">Detractors (0–6)</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#BE123C] tabular-nums">
            {metrics.detractors}
          </p>
          <p className="text-[10px] text-[#9F1239]">
            {metrics.openRecoveries.length} need apology follow-up
          </p>
        </div>
      </div>

      {/* Automatic Usage-Timed Dialog Schedule */}
      <div className="overflow-hidden rounded-2xl border border-[#EFE2EA] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2E9EE] bg-[#FCF9FB] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-[#A80D47]" />
            <div>
              <h3 className="font-display text-sm font-bold text-[#1E0815]">
                Auto-prompt timing schedule
              </h3>
              <p className="text-[11px] text-[#7A5C6E]">
                Dialog pops up automatically based on active usage · Current usage: Day {usageDays}
                {dueMilestone ? ` · ${dueMilestone.label} due now` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C6D80]">
              Test timer:
            </span>
            {([30, 90, 180, 365] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => simulateUsageMilestone(d)}
                className="rounded-lg border border-[#E5D8E0] bg-white px-2 py-1 text-[10px] font-bold text-[#5E3A50] hover:border-[#A80D47] hover:text-[#A80D47] cursor-pointer"
              >
                Day {d}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {NPS_MILESTONES.map((m) => {
            const doneAt = schedule.completedAt[m.id];
            const snoozedAt = schedule.snoozedUntil[m.id];
            const isSnoozed = Boolean(snoozedAt && new Date(snoozedAt).getTime() > Date.now());
            const isDue = !doneAt && !isSnoozed && usageDays >= m.days;
            const daysLeft = Math.max(0, m.days - usageDays);

            const statusBadge = doneAt
              ? {text: 'Completed', cls: 'bg-[#ECFDF5] text-[#059669]'}
              : isDue
                ? {text: 'Due now', cls: 'bg-[#FFF2F7] text-[#B81054]'}
                : isSnoozed
                  ? {text: 'Snoozed', cls: 'bg-[#FFFBEB] text-[#B45309]'}
                  : {text: `In ${daysLeft}d`, cls: 'bg-[#F5EFF3] text-[#6E5563]'};

            return (
              <div
                key={m.id}
                className="flex flex-col justify-between rounded-2xl border border-[#EFE2EA] p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#1E0815]">{m.label}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusBadge.cls}`}>
                      {statusBadge.text}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-[#7A5C6E]">{m.cadenceLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => openNPSPromptDialog(m.id)}
                  className="mt-3 min-h-[32px] w-full rounded-xl border border-[#E6B8CC] bg-[#FFF8FA] text-[11px] font-bold text-[#A80D47] hover:bg-[#FFE6F0] cursor-pointer"
                >
                  Preview dialog
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Automatic "Sorry & Fix It" Trust Recovery Queue */}
      <div className="overflow-hidden rounded-2xl border border-[#EFE2EA]">
        <div className="flex items-center justify-between border-b border-[#F2E9EE] bg-[#FFF8FA] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-4 w-4 text-[#B81054]" />
            <h3 className="font-display text-sm font-bold text-[#1E0815]">
              Open Trust Recovery Queue ({metrics.openRecoveries.length})
            </h3>
          </div>
          <span className="text-[11px] font-medium text-[#7A5C6E]">
            No customer ever feels cheated
          </span>
        </div>

        {metrics.openRecoveries.length === 0 ? (
          <div className="px-5 py-6 text-center text-xs text-[#059669] font-semibold">
            Zero unresolved complaints — every unhappy customer has been followed up.
          </div>
        ) : (
          <div className="divide-y divide-[#F2E9EE]">
            {metrics.openRecoveries.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#BE123C] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {r.score}/10
                    </span>
                    <p className="text-xs font-bold text-[#1E0815]">{r.customerName}</p>
                    <span className="text-[11px] text-[#7A5C6E]">
                      · {r.whereBought} · {r.whenBoughtISO}
                    </span>
                  </div>
                  {r.issueTag && (
                    <p className="mt-1 text-[11px] font-semibold text-[#9F1239]">
                      Issue: {r.issueTag}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs text-[#5E3A50]">"{r.feedback}"</p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setApologyItem(r)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#B81054] px-3.5 text-xs font-bold text-white hover:bg-[#9D0C47] cursor-pointer"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{r.recoveryStatus === 'sorry_sent' ? 'Follow up' : 'Say sorry & fix'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Period Response History */}
      <div className="overflow-hidden rounded-2xl border border-[#EFE2EA]">
        <div className="border-b border-[#F2E9EE] bg-[#FCF9FB] px-5 py-3">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#6C5363]">
            {activePeriod.label} responses ({metrics.filtered.length})
          </h3>
        </div>
        <div className="divide-y divide-[#F4ECF1] text-xs">
          {metrics.filtered.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
            >
              <div className="min-w-0">
                <span className="font-bold text-[#1E0815]">{r.customerName}</span>
                <span className="ml-2 text-[#7A5C6E]">
                  {r.whereBought} · Bought {r.whenBoughtISO}
                </span>
                <p className="mt-0.5 text-[#5E3A50]">{r.feedback}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {r.recoveryStatus === 'resolved' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                    <CheckCircle2 className="h-3 w-3" />
                    Resolved
                  </span>
                )}
                <span
                  className={`rounded-lg px-2 py-1 font-mono text-xs font-extrabold tabular-nums ${
                    r.score >= 9
                      ? 'bg-[#ECFDF5] text-[#059669]'
                      : r.score >= 7
                        ? 'bg-[#FFFBEB] text-[#B45309]'
                        : 'bg-[#FFF1F2] text-[#BE123C]'
                  }`}
                >
                  {r.score}/10
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Log / Preview Survey Modal */}
      {showSurveyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D0814]/45 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSubmitSurvey}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-[#1E0815]">
                Customer NPS Pulse Survey
              </h3>
              <button
                type="button"
                onClick={() => setShowSurveyModal(false)}
                className="rounded-full p-1 text-[#7A5C6E] hover:bg-[#FAF6F8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Customer name"
                className="min-h-[40px] rounded-xl border border-[#E5D8E0] px-3 text-xs focus:border-[#B81054] focus:outline-none"
              />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className="min-h-[40px] rounded-xl border border-[#E5D8E0] px-3 text-xs focus:border-[#B81054] focus:outline-none"
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-bold text-[#1E0815]">
                How likely are you to recommend us? ({score}/10)
              </p>
              <div className="grid grid-cols-11 gap-1">
                {Array.from({length: 11}, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setScore(i)}
                    className={`h-8 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      score === i
                        ? i >= 9
                          ? 'bg-[#059669] text-white'
                          : i >= 7
                            ? 'bg-[#F59E0B] text-white'
                            : 'bg-[#BE123C] text-white'
                        : 'bg-[#F6F0F4] text-[#5E3A50]'
                    }`}
                  >
                    {i}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#7A5C6E]">
                  Where did they buy?
                </label>
                <select
                  value={whereBought}
                  onChange={(e) => setWhereBought(e.target.value as PurchaseSource)}
                  className="min-h-[38px] w-full rounded-xl border border-[#E5D8E0] px-2.5 text-xs font-semibold text-[#1E0815]"
                >
                  <option value="poli.link booking">poli.link booking</option>
                  <option value="In-studio walk-in">In-studio walk-in</option>
                  <option value="Express supply restock">Express supply restock</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#7A5C6E]">
                  When did they buy?
                </label>
                <input
                  type="date"
                  value={whenBoughtISO}
                  onChange={(e) => setWhenBoughtISO(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-[#E5D8E0] px-2.5 text-xs"
                />
              </div>
            </div>

            {score <= 6 && (
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#9F1239]">
                  What went wrong? (Auto-opens apology flow)
                </label>
                <select
                  value={issueTag}
                  onChange={(e) => setIssueTag(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-2.5 text-xs font-semibold text-[#9F1239]"
                >
                  {ISSUE_TAGS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <textarea
              rows={2}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Customer's exact words..."
              className="w-full rounded-xl border border-[#E5D8E0] p-3 text-xs focus:border-[#B81054] focus:outline-none"
            />

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-[#B81054] text-xs font-bold text-white hover:bg-[#9D0C47] cursor-pointer"
            >
              {score <= 6 ? 'Save & open apology recovery' : 'Save NPS response'}
            </button>
          </form>
        </div>
      )}

      {/* Personal Apology & Recovery Modal */}
      {apologyItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D0814]/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#BE123C]">
                  Trust Engine · {apologyItem.score}/10 recovery
                </p>
                <h3 className="font-display text-base font-extrabold text-[#1E0815]">
                  Apologize to {apologyItem.customerName}
                </h3>
                <p className="text-[11px] text-[#7A5C6E]">
                  {apologyItem.whereBought} · Bought {apologyItem.whenBoughtISO} · {apologyItem.customerPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApologyItem(null)}
                className="rounded-full p-1 text-[#7A5C6E] hover:bg-[#FAF6F8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap rounded-2xl border border-[#F0D6E0] bg-[#FFF8FA] p-4 font-sans text-xs leading-relaxed text-[#3B0C2A]">
              {buildApologyText(apologyItem)}
            </pre>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copyMsg(buildApologyText(apologyItem), apologyItem.id)}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 text-xs font-bold text-white cursor-pointer"
              >
                {copiedId === apologyItem.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copiedId === apologyItem.id ? 'Copied' : 'Copy WhatsApp apology'}</span>
              </button>
              <button
                type="button"
                onClick={() => updateRecovery(apologyItem.id, 'sorry_sent')}
                className="min-h-[42px] rounded-xl border border-[#E5D8E0] px-3 text-xs font-bold text-[#1E0815] cursor-pointer"
              >
                Mark sent
              </button>
              <button
                type="button"
                onClick={() => {
                  updateRecovery(apologyItem.id, 'resolved');
                  setApologyItem(null);
                }}
                className="min-h-[42px] rounded-xl bg-[#1E0815] px-3 text-xs font-bold text-white cursor-pointer"
              >
                Resolved
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
