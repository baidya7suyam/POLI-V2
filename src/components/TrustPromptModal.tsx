import React, {useState} from 'react';
import {CheckCircle2, Copy, HeartHandshake, Star, X} from 'lucide-react';
import {todayISO} from '../data/studioData';
import {
  loadNPSResponses,
  saveNPSResponses,
} from '../utils/npsSchedule';

export type TrustTriggerContext =
  | 'booking_confirmed'
  | 'sale_completed'
  | 'consent_signed'
  | 'certificate_issued'
  | 'loan_submitted'
  | 'insurance_saved'
  | 'daily_ritual_done';

export interface TrustPromptEvent {
  context: TrustTriggerContext;
  headline: string;
  subtitle: string;
  sourceLabel: string;
  defaultName?: string;
}

interface TrustPromptModalProps {
  event: TrustPromptEvent;
  studioName: string;
  onClose: () => void;
  onShareReferral?: () => void;
  onNotify: (msg: string) => void;
}

const QUICK_TAGS_HAPPY = [
  'Super fast',
  'Clients love it',
  'Easy eSewa QR',
  'Clean calendar',
];

const QUICK_TAGS_CARE = [
  'Something felt confusing',
  'Price or bill question',
  'Slow loading',
  'Missing a feature',
];

export const TrustPromptModal: React.FC<TrustPromptModalProps> = ({
  event,
  studioName,
  onClose,
  onShareReferral,
  onNotify,
}) => {
  const [stars, setStars] = useState<number>(0);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const displayStars = hoverStars || stars;
  const isHappy = stars >= 4;
  const isCare = stars >= 1 && stars <= 3;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (stars === 0) return;

    const score10 = stars * 2;
    const summaryText = [
      selectedTags.length ? selectedTags.join(', ') : '',
      comment.trim(),
    ]
      .filter(Boolean)
      .join(' — ');

    const existing = loadNPSResponses();
    saveNPSResponses([
      {
        id: `trust-${Date.now()}`,
        customerName: event.defaultName || `${studioName} User`,
        customerPhone: 'In-app Trust Engine',
        score: score10,
        whereBought:
          event.context === 'booking_confirmed'
            ? 'poli.link booking'
            : 'In-studio walk-in',
        whenBoughtISO: todayISO(),
        issueTag: isCare ? selectedTags[0] || 'Needs review' : undefined,
        feedback:
          summaryText ||
          `Rated ${stars}/5 stars after ${event.sourceLabel.toLowerCase()}.`,
        submittedAt: new Date().toISOString(),
        recoveryStatus: isCare ? 'needs_apology' : undefined,
        recoveryOffer: isCare
          ? 'Priority founder follow-up & quick walkthrough to resolve this'
          : undefined,
      },
      ...existing,
    ]);

    setSubmitted(true);
    onNotify(
      isHappy
        ? 'Thank you for rating Poli!'
        : 'Thanks for telling us — our team will follow up.'
    );
  };

  const handleCopyReview = () => {
    const text =
      comment.trim() ||
      `Loving Poli for ${studioName} — smooth bookings, nail calendar, and instant QR checkouts!`;
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    onNotify('Review copied — ready to share on Google or Instagram');
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#15050D]/45 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trust-engine-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full max-w-md rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] sm:p-7"
      >
        {submitted ? (
          <div className="space-y-4 py-2 text-center">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
                isHappy ? 'bg-[#ECFDF5]' : 'bg-[#FFF1F2]'
              }`}
            >
              {isHappy ? (
                <CheckCircle2 className="h-7 w-7 text-[#059669]" />
              ) : (
                <HeartHandshake className="h-7 w-7 text-[#A80D47]" />
              )}
            </div>
            <div>
              <h3 className="font-display text-xl font-extrabold text-[#15050D]">
                {isHappy ? 'You just made our day.' : 'We hear you — thank you.'}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#6E5563]">
                {isHappy
                  ? 'Would you share your kind words with another beauty studio or nail salon owner?'
                  : 'Your honest note went straight to our Trust & Recovery desk so we can fix it fast.'}
              </p>
            </div>

            {isHappy && (
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyReview}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#A80D47] text-xs font-bold text-white hover:bg-[#890939] cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy review to share</span>
                </button>
                {onShareReferral && (
                  <button
                    type="button"
                    onClick={() => {
                      onShareReferral();
                      onClose();
                    }}
                    className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full border border-[#E5D5DF] text-xs font-semibold text-[#15050D] hover:border-[#A80D47] cursor-pointer"
                  >
                    Invite a friend salon &amp; earn reward
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] w-full rounded-full text-xs font-semibold text-[#6E5563] hover:text-[#15050D] cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#A80D47]">
                  {event.sourceLabel}
                </p>
                <h2
                  id="trust-engine-title"
                  className="mt-1 font-display text-xl font-extrabold tracking-[-0.02em] text-[#15050D]"
                >
                  {event.headline}
                </h2>
                <p className="mt-1 text-sm text-[#6E5563]">{event.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close rating dialog"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#7A5C6E] hover:bg-[#F5EDF2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Interactive 5-Star Rating */}
            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((value) => {
                const active = value <= displayStars;
                return (
                  <button
                    key={value}
                    type="button"
                    onMouseEnter={() => setHoverStars(value)}
                    onMouseLeave={() => setHoverStars(0)}
                    onClick={() => {
                      setStars(value);
                      setSelectedTags([]);
                    }}
                    aria-label={`Rate ${value} out of 5 stars`}
                    className="p-1 transition-transform hover:scale-110 cursor-pointer"
                  >
                    <Star
                      className={`h-9 w-9 transition-colors ${
                        active
                          ? 'fill-[#F59E0B] text-[#F59E0B]'
                          : 'text-[#DDD0D8]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Contextual quick-tap chips */}
            {stars > 0 && (
              <div className="space-y-3">
                <p className="text-center text-xs font-semibold text-[#5E3A50]">
                  {isHappy
                    ? 'What did you love most?'
                    : 'Tell us what we can make better'}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {(isHappy ? QUICK_TAGS_HAPPY : QUICK_TAGS_CARE).map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#A80D47] bg-[#FFF2F7] text-[#A80D47]'
                            : 'border-[#E8DCE4] bg-white text-[#5E3A50] hover:border-[#CFAFBF]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={
                    isHappy
                      ? 'Optional short review...'
                      : 'What happened so our team can fix it?'
                  }
                  className="w-full rounded-2xl border border-[#E5D5DF] p-3 text-xs text-[#15050D] focus:border-[#A80D47] focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-full px-4 text-xs font-semibold text-[#6E5563] hover:text-[#15050D] cursor-pointer"
              >
                Not now
              </button>
              <button
                type="submit"
                disabled={stars === 0}
                className="min-h-[44px] flex-1 rounded-full bg-[#A80D47] px-5 text-xs font-bold text-white transition-colors hover:bg-[#890939] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                {stars === 0 ? 'Tap a star to rate' : 'Send rating'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
