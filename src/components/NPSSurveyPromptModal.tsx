import React, {useState} from 'react';
import {CheckCircle2, Clock, HeartHandshake, X} from 'lucide-react';
import {todayISO} from '../data/studioData';
import {
  ISSUE_TAGS,
  NPS_MILESTONES,
  NPSPeriod,
  NPSResponse,
  PurchaseSource,
  loadNPSResponses,
  markMilestoneCompleted,
  saveNPSResponses,
  snoozeMilestone,
} from '../utils/npsSchedule';
import {ColorIcon} from './ColorIcon';

interface NPSSurveyPromptModalProps {
  milestone: NPSPeriod;
  usageDays: number;
  studioName: string;
  defaultName?: string;
  defaultPhone?: string;
  isPreview?: boolean;
  onClose: () => void;
  onSubmitted: (entry: NPSResponse) => void;
}

export const NPSSurveyPromptModal: React.FC<NPSSurveyPromptModalProps> = ({
  milestone,
  usageDays,
  studioName,
  defaultName = '',
  defaultPhone = '',
  isPreview = false,
  onClose,
  onSubmitted,
}) => {
  const cfg = NPS_MILESTONES.find((m) => m.id === milestone) || NPS_MILESTONES[0];

  const [score, setScore] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState(defaultName);
  const [customerPhone, setCustomerPhone] = useState(defaultPhone);
  const [whereBought, setWhereBought] = useState<PurchaseSource>('poli.link booking');
  const [whenBoughtISO, setWhenBoughtISO] = useState(todayISO());
  const [issueTag, setIssueTag] = useState(ISSUE_TAGS[0]);
  const [feedback, setFeedback] = useState('');
  const [submittedEntry, setSubmittedEntry] = useState<NPSResponse | null>(null);

  const isDetractor = score !== null && score <= 6;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (score === null) return;
    const entry: NPSResponse = {
      id: `nps-${Date.now()}`,
      customerName: customerName.trim() || `${studioName} Owner`,
      customerPhone: customerPhone.trim() || 'Not provided',
      score,
      whereBought,
      whenBoughtISO,
      milestone,
      issueTag: isDetractor ? issueTag : undefined,
      feedback:
        feedback.trim() ||
        (isDetractor
          ? `Flagged during ${cfg.label} usage check-in — needs personal follow-up.`
          : `${cfg.label} usage check-in feedback.`),
      submittedAt: new Date().toISOString(),
      recoveryStatus: isDetractor ? 'needs_apology' : undefined,
      recoveryOffer: isDetractor
        ? 'Personal founder apology call + Rs. 500 goodwill credit or full issue review'
        : undefined,
    };

    const existing = loadNPSResponses();
    saveNPSResponses([entry, ...existing]);
    if (!isPreview) {
      markMilestoneCompleted(milestone);
    }
    setSubmittedEntry(entry);
    onSubmitted(entry);
  };

  const handleSnooze = () => {
    if (!isPreview) snoozeMilestone(milestone, 3);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#1D0814]/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nps-dialog-title"
    >
      <div className="animate-sheet-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]">
        {submittedEntry ? (
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5]">
              {submittedEntry.score <= 6 ? (
                <HeartHandshake className="h-7 w-7 text-[#B81054]" />
              ) : (
                <CheckCircle2 className="h-7 w-7 text-[#059669]" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#A80D47]">
                {cfg.label} Check-in Saved
              </p>
              <h3 className="mt-1 font-display text-xl font-extrabold text-[#1D0814]">
                {submittedEntry.score <= 6
                  ? 'We are truly sorry — help is on the way'
                  : 'Thank you for helping us improve!'}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6C5363]">
                {submittedEntry.score <= 6
                  ? `We logged your ${submittedEntry.score}/10 feedback from ${submittedEntry.whereBought} (${submittedEntry.whenBoughtISO}) directly inside Marketing → Trust & NPS so our team apologizes and makes it right.`
                  : `Your ${submittedEntry.score}/10 ${cfg.label.toLowerCase()} pulse is saved inside Marketing → Trust & NPS.`}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] w-full rounded-full bg-[#1D0814] text-xs font-bold text-white hover:bg-[#3A0C27] cursor-pointer"
            >
              Back to Poli
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <ColorIcon name={isDetractor ? 'alert' : 'megaphone'} size={34} />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#FFF2F7] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#A80D47]">
                      {cfg.label} · {cfg.cadenceLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A5C6E]">
                      <Clock className="h-3 w-3" />
                      Day {Math.max(usageDays, isPreview ? cfg.days : usageDays)}
                    </span>
                  </div>
                  <h2
                    id="nps-dialog-title"
                    className="mt-1 font-display text-lg font-extrabold text-[#1D0814]"
                  >
                    {cfg.headline}
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#6C5363]">
                    {cfg.promptSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSnooze}
                aria-label="Close survey dialog"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#7A5C6E] hover:bg-[#F5EFF3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 0–10 Rating Scale */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
                <span className="text-[#BE123C]">0 · Not at all likely</span>
                <span className="text-[#059669]">10 · Definitely recommend</span>
              </div>
              <div className="grid grid-cols-11 gap-1">
                {Array.from({length: 11}, (_, i) => {
                  const selected = score === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setScore(i)}
                      className={`flex h-9 items-center justify-center rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                        selected
                          ? i >= 9
                            ? 'scale-105 bg-[#059669] text-white shadow-sm'
                            : i >= 7
                              ? 'scale-105 bg-[#F59E0B] text-white shadow-sm'
                              : 'scale-105 bg-[#BE123C] text-white shadow-sm'
                          : 'bg-[#F6F0F4] text-[#4E3142] hover:bg-[#ECE1E8]'
                      }`}
                    >
                      {i}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Empathetic apology banner if unhappy */}
            {isDetractor && (
              <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] p-3.5 text-xs text-[#881337]">
                <p className="font-bold">We are genuinely sorry we fell short.</p>
                <p className="mt-0.5 leading-relaxed text-[#9F1239]">
                  Tell us where and when it happened so our team can apologize personally and fix it — no one should ever feel cheated or ignored.
                </p>
              </div>
            )}

            {/* Name + Phone */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your name (optional)"
                className="min-h-[40px] rounded-xl border border-[#E5D8E0] px-3 text-xs text-[#1D0814] focus:border-[#A80D47] focus:outline-none"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Phone for follow-up (98XXXXXXXX)"
                className="min-h-[40px] rounded-xl border border-[#E5D8E0] px-3 text-xs text-[#1D0814] focus:border-[#A80D47] focus:outline-none"
              />
            </div>

            {/* Where & When */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#7A5C6E]">
                  Where did you buy / interact?
                </label>
                <select
                  value={whereBought}
                  onChange={(e) => setWhereBought(e.target.value as PurchaseSource)}
                  className="min-h-[40px] w-full rounded-xl border border-[#E5D8E0] bg-white px-3 text-xs font-semibold text-[#1D0814] focus:border-[#A80D47] focus:outline-none"
                >
                  <option value="poli.link booking">poli.link booking</option>
                  <option value="In-studio walk-in">In-studio walk-in</option>
                  <option value="Express supply restock">Express supply restock</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#7A5C6E]">
                  When did it happen?
                </label>
                <input
                  type="date"
                  value={whenBoughtISO}
                  onChange={(e) => setWhenBoughtISO(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#E5D8E0] px-3 text-xs text-[#1D0814] focus:border-[#A80D47] focus:outline-none"
                />
              </div>
            </div>

            {/* Issue tag if detractor */}
            {isDetractor && (
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#9F1239]">
                  What went wrong?
                </label>
                <select
                  value={issueTag}
                  onChange={(e) => setIssueTag(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#FECDD3] bg-[#FFF8F9] px-3 text-xs font-semibold text-[#9F1239]"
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
              placeholder={
                isDetractor
                  ? 'Please share exactly what happened so we can make this right...'
                  : 'What is working well, or what should we make even better?'
              }
              className="w-full rounded-xl border border-[#E5D8E0] p-3 text-xs text-[#1D0814] focus:border-[#A80D47] focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleSnooze}
                className="min-h-[42px] rounded-full border border-[#E4D6DF] px-4 text-xs font-semibold text-[#5E3A50] hover:bg-[#FAF6F8] cursor-pointer"
              >
                {isPreview ? 'Close preview' : 'Remind me in 3 days'}
              </button>
              <button
                type="submit"
                disabled={score === null}
                className="min-h-[42px] flex-1 rounded-full bg-[#A80D47] px-5 text-xs font-bold text-white transition-colors hover:bg-[#890939] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                {score === null
                  ? 'Pick a score (0–10)'
                  : isDetractor
                    ? 'Send & start apology recovery'
                    : `Submit ${cfg.label} feedback`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
