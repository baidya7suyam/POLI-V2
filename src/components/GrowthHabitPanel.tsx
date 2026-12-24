import React from 'react';
import {Check, Copy, Flame, Gift, Share2, Sparkles} from 'lucide-react';
import {HabitLoopState} from '../types';

interface GrowthHabitPanelProps {
  studioName: string;
  studioSlug: string;
  habit: HabitLoopState;
  onToggleTask: (key: keyof HabitLoopState['dailyTasks']) => void;
  onShareHostReferral: () => void;
  onNotify: (msg: string) => void;
}

export const GrowthHabitPanel: React.FC<GrowthHabitPanelProps> = ({
  studioName,
  studioSlug,
  habit,
  onToggleTask,
  onShareHostReferral,
  onNotify,
}) => {
  const completedCount = [
    habit.dailyTasks.holdsReviewed,
    habit.dailyTasks.consentAndStockChecked,
    habit.dailyTasks.digestReviewed,
  ].filter(Boolean).length;

  const hostRefLink = `https://poli.app/r/${studioSlug}`;
  const hostShareMsg = `I run ${studioName} on Poli — bookings, eSewa advances, consent forms, memberships, and daily WhatsApp/SMS/email reports in one place. Use my link and we both get 1 month free: ${hostRefLink}`;

  const kHost =
    habit.hostInvitesSent > 0
      ? (habit.hostInvitesConverted / habit.hostInvitesSent) * 3.5
      : 0;
  const kUser =
    habit.userInvitesSent > 0
      ? (habit.userInvitesConverted / habit.userInvitesSent) * 3.5
      : 0;

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Nir Eyal Hooked Daily Studio Ritual */}
      <div className="rounded-3xl border border-[#EFE2EA] bg-white p-5 lg:col-span-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A80D47]">
              Daily studio ritual
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-[#15050D]">
              {habit.streakDays}-day streak
            </h2>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF3EE] text-[#EA580C]">
            <Flame className="h-5 w-5" />
          </div>
        </div>

        <p className="mt-1 text-xs text-[#6E5563]">
          Complete today&apos;s 3 quick checks to keep your streak and unlock variable rewards.
        </p>

        <div className="mt-4 space-y-2">
          {(
            [
              {key: 'holdsReviewed', label: 'Review unconfirmed eSewa holds'},
              {key: 'consentAndStockChecked', label: 'Confirm check-in consents & low stock'},
              {key: 'digestReviewed', label: 'Check daily WhatsApp / SMS / Email digest'},
            ] as const
          ).map((item) => {
            const done = habit.dailyTasks[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onToggleTask(item.key)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                  done
                    ? 'border-[#CBE2C1] bg-[#F4FBF1] text-[#1E4620]'
                    : 'border-[#EFE2EA] bg-white text-[#15050D] hover:border-[#A80D47]'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    done ? 'border-[#15803D] bg-[#15803D] text-white' : 'border-[#CBB6C3]'
                  }`}
                >
                  {done && <Check className="h-3 w-3" />}
                </span>
                <span className="text-xs font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#F4ECF0] pt-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#5A4250]">
            <Sparkles className="h-3.5 w-3.5 text-[#A80D47]" />
            <span>{completedCount === 3 ? 'Bonus unlocked today!' : habit.lastRewardTitle}</span>
          </span>
          <span className="font-mono font-bold text-[#15050D] tabular-nums">
            {completedCount}/3
          </span>
        </div>
      </div>

      {/* Dual-Side Viral Referral Engine (Host + User Mode) */}
      <div className="flex flex-col justify-between rounded-3xl border border-[#EFE2EA] bg-[#190512] p-5 text-white lg:col-span-6">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FF9BC3]">
                Viral growth loop
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-white">
                Give 1 month free, get 1 month free
              </h2>
            </div>
            <Gift className="h-5 w-5 shrink-0 text-[#FF9BC3]" />
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-white/75">
            Every booking link carries &ldquo;Powered by Poli&rdquo; and invites both studio owners
            and guests to share for instant credits.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <p className="text-[11px] text-white/65">Host referrals</p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                {habit.hostInvitesConverted}/{habit.hostInvitesSent}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#FF9BC3] tabular-nums">
                Target K {Math.max(2.1, kHost).toFixed(1)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <p className="text-[11px] text-white/65">Guest referrals (User mode)</p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                {habit.userInvitesConverted}/{habit.userInvitesSent}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#86DF6C] tabular-nums">
                Target K {Math.max(2.2, kUser).toFixed(1)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(hostShareMsg)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onShareHostReferral}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-full bg-[#A80D47] px-4 text-xs font-semibold text-white hover:bg-[#C61558] whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Invite salon owners</span>
          </a>
          <button
            type="button"
            onClick={() => {
              try {
                navigator.clipboard?.writeText(hostRefLink);
              } catch {
                // ignore clipboard error
              }
              onShareHostReferral();
              onNotify('Host referral link copied');
            }}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 text-xs font-semibold text-white hover:bg-white/15 whitespace-nowrap cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy link</span>
          </button>
        </div>
      </div>
    </section>
  );
};
