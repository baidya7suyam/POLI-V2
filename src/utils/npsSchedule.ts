export type NPSPeriod = 'monthly' | 'quarterly' | 'half_yearly' | 'yearly';
export type PurchaseSource = 'poli.link booking' | 'In-studio walk-in' | 'Express supply restock';
export type RecoveryStatus = 'needs_apology' | 'sorry_sent' | 'resolved';

export interface NPSResponse {
  id: string;
  customerName: string;
  customerPhone: string;
  score: number; // 0..10
  whereBought: PurchaseSource;
  whenBoughtISO: string;
  milestone?: NPSPeriod;
  issueTag?: string;
  feedback: string;
  submittedAt: string;
  recoveryStatus?: RecoveryStatus;
  recoveryOffer?: string;
}

export interface NPSScheduleState {
  firstUsedAt: string;
  completedAt: Record<NPSPeriod, string | null>;
  snoozedUntil: Record<NPSPeriod, string | null>;
}

export interface NPSMilestoneConfig {
  id: NPSPeriod;
  label: string;
  cadenceLabel: string;
  days: number;
  headline: string;
  promptSubtitle: string;
}

export const NPS_STORAGE_KEY = 'poli_b2b_nps_v1';
export const NPS_SCHEDULE_KEY = 'poli_b2b_nps_schedule_v1';
export const NPS_UPDATED_EVENT = 'poli:nps-updated';
export const NPS_OPEN_PROMPT_EVENT = 'poli:open-nps-prompt';

export const NPS_MILESTONES: NPSMilestoneConfig[] = [
  {
    id: 'monthly',
    label: 'Monthly',
    cadenceLabel: 'Every 30 days',
    days: 30,
    headline: 'How is your first month going?',
    promptSubtitle: 'You have been running your studio on Poli for 30 days. Tell us honestly how we are doing.',
  },
  {
    id: 'quarterly',
    label: 'Quarterly',
    cadenceLabel: 'Every 90 days',
    days: 90,
    headline: 'Quarterly trust check-in',
    promptSubtitle: 'Three months together — help us fix anything that felt unclear, slow, or unfair.',
  },
  {
    id: 'half_yearly',
    label: 'Biannually',
    cadenceLabel: 'Every 180 days',
    days: 180,
    headline: '6-month partner check-in',
    promptSubtitle: 'Half a year with Poli. What should we improve in bookings, IRD billing, or restock delivery?',
  },
  {
    id: 'yearly',
    label: 'Yearly',
    cadenceLabel: 'Every 365 days',
    days: 365,
    headline: 'One year with Poli — thank you!',
    promptSubtitle: 'A full year milestone. Share where we exceeded expectations and anywhere we fell short.',
  },
];

export const ISSUE_TAGS = [
  'Price / bill confusion',
  'Wait time / delay',
  'Service quality',
  'Delivery / stock issue',
  'Staff communication',
];

function daysAgoISO(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

export const SEED_NPS_RESPONSES: NPSResponse[] = [
  {
    id: 'nps-1',
    customerName: 'Sneha Basnet',
    customerPhone: '9841008821',
    score: 10,
    whereBought: 'poli.link booking',
    whenBoughtISO: daysAgoISO(4),
    milestone: 'monthly',
    feedback: 'Instant eSewa QR booking, zero waiting, nails lasted 3 weeks.',
    submittedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
  },
  {
    id: 'nps-2',
    customerName: 'Binnie Suwal',
    customerPhone: '9851095444',
    score: 4,
    whereBought: 'In-studio walk-in',
    whenBoughtISO: daysAgoISO(7),
    milestone: 'monthly',
    issueTag: 'Price / bill confusion',
    feedback: 'I thought the gel soak-off was included in the manicure price and waited 20 min.',
    submittedAt: new Date(Date.now() - 7 * 86400000).toISOString(),
    recoveryStatus: 'needs_apology',
    recoveryOffer: 'Refund soak-off Rs. 350 or Rs. 500 studio credit + personal apology call',
  },
  {
    id: 'nps-3',
    customerName: 'Aakriti Shakya',
    customerPhone: '9801442290',
    score: 9,
    whereBought: 'poli.link booking',
    whenBoughtISO: daysAgoISO(22),
    milestone: 'monthly',
    feedback: 'Super clean studio and honest VAT invoice.',
    submittedAt: new Date(Date.now() - 22 * 86400000).toISOString(),
  },
  {
    id: 'nps-4',
    customerName: 'Roshni Thapa',
    customerPhone: '9849221108',
    score: 8,
    whereBought: 'Express supply restock',
    whenBoughtISO: daysAgoISO(58),
    milestone: 'quarterly',
    feedback: 'Good wholesale discount; arrived 20 minutes after ETA.',
    submittedAt: new Date(Date.now() - 58 * 86400000).toISOString(),
  },
  {
    id: 'nps-5',
    customerName: 'Niru Maharjan',
    customerPhone: '9841775533',
    score: 10,
    whereBought: 'In-studio walk-in',
    whenBoughtISO: daysAgoISO(135),
    milestone: 'half_yearly',
    feedback: 'Best bridal prep experience in Lalitpur.',
    submittedAt: new Date(Date.now() - 135 * 86400000).toISOString(),
  },
  {
    id: 'nps-6',
    customerName: 'Pooja Adhikari',
    customerPhone: '9803319901',
    score: 5,
    whereBought: 'Express supply restock',
    whenBoughtISO: daysAgoISO(240),
    milestone: 'yearly',
    issueTag: 'Delivery / stock issue',
    feedback: 'One serum bottle cap was loose during transit.',
    submittedAt: new Date(Date.now() - 240 * 86400000).toISOString(),
    recoveryStatus: 'resolved',
    recoveryOffer: 'Free replacement shipped same day',
  },
];

export function loadNPSResponses(): NPSResponse[] {
  try {
    const raw = window.localStorage.getItem(NPS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as NPSResponse[];
  } catch {
    // ignore storage errors
  }
  return SEED_NPS_RESPONSES;
}

export function saveNPSResponses(next: NPSResponse[]): void {
  try {
    window.localStorage.setItem(NPS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(NPS_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function createDefaultSchedule(): NPSScheduleState {
  // Default to today's start so real usage timers begin immediately
  return {
    firstUsedAt: new Date().toISOString(),
    completedAt: {monthly: null, quarterly: null, half_yearly: null, yearly: null},
    snoozedUntil: {monthly: null, quarterly: null, half_yearly: null, yearly: null},
  };
}

export function loadNPSSchedule(): NPSScheduleState {
  try {
    const raw = window.localStorage.getItem(NPS_SCHEDULE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NPSScheduleState>;
      const base = createDefaultSchedule();
      return {
        firstUsedAt: parsed.firstUsedAt || base.firstUsedAt,
        completedAt: {...base.completedAt, ...(parsed.completedAt || {})},
        snoozedUntil: {...base.snoozedUntil, ...(parsed.snoozedUntil || {})},
      };
    }
  } catch {
    // ignore storage errors
  }
  const initial = createDefaultSchedule();
  saveNPSSchedule(initial);
  return initial;
}

export function saveNPSSchedule(next: NPSScheduleState): void {
  try {
    window.localStorage.setItem(NPS_SCHEDULE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(NPS_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function getUsageDays(schedule: NPSScheduleState, nowMs = Date.now()): number {
  const start = new Date(schedule.firstUsedAt).getTime();
  if (!Number.isFinite(start)) return 0;
  return Math.max(0, Math.floor((nowMs - start) / 86400000));
}

export function getDueMilestone(
  schedule: NPSScheduleState,
  nowMs = Date.now()
): NPSMilestoneConfig | null {
  const usageDays = getUsageDays(schedule, nowMs);
  // Check highest milestone reached first so long-tenured users see the most meaningful dialog
  const ordered = [...NPS_MILESTONES].sort((a, b) => b.days - a.days);
  for (const m of ordered) {
    if (usageDays < m.days) continue;
    if (schedule.completedAt[m.id]) continue;
    const snoozed = schedule.snoozedUntil[m.id];
    if (snoozed && new Date(snoozed).getTime() > nowMs) continue;
    return m;
  }
  return null;
}

export function markMilestoneCompleted(milestone: NPSPeriod): NPSScheduleState {
  const cur = loadNPSSchedule();
  const next: NPSScheduleState = {
    ...cur,
    completedAt: {...cur.completedAt, [milestone]: new Date().toISOString()},
    snoozedUntil: {...cur.snoozedUntil, [milestone]: null},
  };
  saveNPSSchedule(next);
  return next;
}

export function snoozeMilestone(milestone: NPSPeriod, days = 3): NPSScheduleState {
  const cur = loadNPSSchedule();
  const until = new Date(Date.now() + days * 86400000).toISOString();
  const next: NPSScheduleState = {
    ...cur,
    snoozedUntil: {...cur.snoozedUntil, [milestone]: until},
  };
  saveNPSSchedule(next);
  return next;
}

export function openNPSPromptDialog(milestone: NPSPeriod): void {
  window.dispatchEvent(new CustomEvent(NPS_OPEN_PROMPT_EVENT, {detail: {milestone}}));
}
