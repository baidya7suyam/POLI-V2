import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  MessageCircle,
  Plus,
  QrCode,
  RefreshCw,
  Star,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  AdvancePercent,
  Appointment,
  BookingChannel,
  ServiceCategory,
  ServiceItem,
  StaffMember,
  StudioProfile,
} from '../types';
import {
  SERVICE_IMAGES,
  TIME_SLOTS,
  calcAdvance,
  formatNpr,
  generateUpcomingDates,
  todayISO,
} from '../data/studioData';
import {autoAssignStaff} from '../utils/autoAssign';
import {ColorIcon} from './ColorIcon';
import {TrustNPSPanel} from './TrustNPSPanel';
import {WhatsAppMessagingPanel} from './WhatsAppMessagingPanel';

type MarketingTab = 'link' | 'whatsapp' | 'messages' | 'promotions' | 'trust';

interface AutoMessageRule {
  id: string;
  group: 'noshow' | 'retention';
  title: string;
  subtitle: string;
  active: boolean;
  template: string;
}

interface PromotionItem {
  id: string;
  title: string;
  code: string;
  offer: string;
  active: boolean;
  uses: number;
}

interface MarketingViewProps {
  studio: StudioProfile;
  services: ServiceItem[];
  staff: StaffMember[];
  appointments: Appointment[];
  studioSlug: string;
  onChangeSlug: (slug: string) => void;
  onCreateOnlineBooking: (payload: {
    service: ServiceItem;
    assignedStaff: StaffMember;
    assignmentReason: string;
    dateISO: string;
    timeSlot: string;
    advancePercent: AdvancePercent;
    customerName: string;
    customerPhone: string;
    bookingChannel: BookingChannel;
    commissionNpr: number;
  }) => void;
  onNotify: (msg: string) => void;
}

const DEFAULT_MESSAGES: AutoMessageRule[] = [
  {
    id: 'msg-confirm',
    group: 'noshow',
    title: 'Appointment confirmation',
    subtitle: 'Let clients know their appointment is locked in after eSewa QR advance.',
    active: true,
    template:
      'Hi {name}, your {service} at {studio} is confirmed for {date} at {time}. Manage via {link}.',
  },
  {
    id: 'msg-remind',
    group: 'noshow',
    title: 'Appointment reminders',
    subtitle: 'Send timely 24h & 2h reminders via WhatsApp, Viber, or SMS.',
    active: true,
    template:
      'Reminder: See you at {studio} tomorrow at {time} for {service}. Reply to reschedule.',
  },
  {
    id: 'msg-update',
    group: 'noshow',
    title: 'Appointment updates',
    subtitle: 'Notify clients automatically if their time slot or room changes.',
    active: true,
    template:
      'Update from {studio}: your {service} booking has moved to {date} at {time}.',
  },
  {
    id: 'msg-cancel',
    group: 'noshow',
    title: 'Appointment cancellation',
    subtitle: 'Confirm cancellations clearly and explain deposit policy.',
    active: true,
    template:
      'Your {service} appointment at {studio} has been cancelled. Book again anytime at {link}.',
  },
  {
    id: 'msg-review',
    group: 'noshow',
    title: 'Thank you & Google review',
    subtitle: 'Thank clients after checkout and invite them to leave a 5-star review.',
    active: true,
    template:
      'Thank you for visiting {studio}! Loved your look? Share a quick Google review here.',
  },
  {
    id: 'msg-rebook',
    group: 'retention',
    title: 'Re-booking reminders',
    subtitle: 'Nudge gel nail and facial clients every 3–4 weeks to book their next visit.',
    active: true,
    template:
      'Time for a fresh glow, {name}? Reserve your next visit in 30 seconds at {link}.',
  },
];

const DEFAULT_PROMOS: PromotionItem[] = [
  {
    id: 'prm-midweek',
    title: 'Midweek Gel Glow',
    code: 'GLOW10',
    offer: '10% off Mon–Wed bookings via link',
    active: true,
    uses: 18,
  },
  {
    id: 'prm-refer',
    title: 'Bring a Friend',
    code: 'POLI200',
    offer: 'Rs. 200 off both visits on first online booking',
    active: true,
    uses: 11,
  },
  {
    id: 'prm-bridal',
    title: 'Bridal Trial Bonus',
    code: 'BRIDEFREE',
    offer: 'Free rose cuticle oil pen with Bridal Trial',
    active: false,
    uses: 4,
  },
];

const CHANNELS: {
  id: BookingChannel;
  label: string;
  query: string;
  description: string;
  accent: string;
  badge: string;
}[] = [
  {
    id: 'instagram',
    label: 'Add to Instagram',
    query: 'ig',
    description: 'Turn profile visits & Reels into confirmed bookings via your bio link.',
    accent: 'bg-[#FFF0F6] text-[#C21459]',
    badge: 'IG',
  },
  {
    id: 'google',
    label: 'Add to Google Business',
    query: 'google',
    description: 'Capture customers searching salons near you directly on Google Maps.',
    accent: 'bg-[#EFF6FF] text-[#1D4ED8]',
    badge: 'G',
  },
  {
    id: 'tiktok',
    label: 'Add to TikTok Bio',
    query: 'tiktok',
    description: 'Convert viral nail art and hair transformation views into paid deposits.',
    accent: 'bg-[#F5F3FF] text-[#6D28D9]',
    badge: 'TT',
  },
  {
    id: 'facebook',
    label: 'Add to Facebook',
    query: 'fb',
    description: 'Make it easy for page followers to book directly without DM back-and-forth.',
    accent: 'bg-[#ECFDF5] text-[#047857]',
    badge: 'FB',
  },
];

const CATEGORY_CARDS: {id: ServiceCategory; label: string; image: string}[] = [
  {id: 'nails', label: 'NAILS & GEL', image: SERVICE_IMAGES.nails},
  {id: 'hair', label: 'HAIR STUDIO', image: SERVICE_IMAGES.hair},
  {id: 'skin', label: 'SKIN & FACIALS', image: SERVICE_IMAGES.skin},
  {id: 'lash_brow', label: 'LASH & BROW', image: SERVICE_IMAGES.lash_brow},
  {id: 'bridal', label: 'BRIDAL GLAM', image: SERVICE_IMAGES.bridal},
];

const COMMISSION_RATE = 0.05; // 5% platform fee on online link bookings

export const MarketingView: React.FC<MarketingViewProps> = ({
  studio,
  services,
  staff,
  appointments,
  studioSlug,
  onChangeSlug,
  onCreateOnlineBooking,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<MarketingTab>('link');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingSlug, setEditingSlug] = useState(false);
  const [slugDraft, setSlugDraft] = useState(studioSlug);

  // Auto-messages persisted in localStorage
  const [messages, setMessages] = useState<AutoMessageRule[]>(() => {
    try {
      const raw = window.localStorage.getItem('poli_b2b_automessages_v1');
      if (raw) return JSON.parse(raw) as AutoMessageRule[];
    } catch {
      // ignore
    }
    return DEFAULT_MESSAGES;
  });
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [msgDraft, setMsgDraft] = useState('');

  // Promotions
  const [promos, setPromos] = useState<PromotionItem[]>(() => {
    try {
      const raw = window.localStorage.getItem('poli_b2b_promos_v1');
      if (raw) return JSON.parse(raw) as PromotionItem[];
    } catch {
      // ignore
    }
    return DEFAULT_PROMOS;
  });
  const [newPromoTitle, setNewPromoTitle] = useState('');
  const [newPromoOffer, setNewPromoOffer] = useState('');

  // Standee QR preview
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // Live Customer-Facing Storefront Preview (Screenshots 4 & 5!)
  const [storefrontOpen, setStorefrontOpen] = useState(false);
  const [storefrontChannel, setStorefrontChannel] = useState<BookingChannel>('instagram');
  const [storefrontCategory, setStorefrontCategory] = useState<ServiceCategory | null>(null);
  const [storefrontService, setStorefrontService] = useState<ServiceItem | null>(null);
  const [sfDate, setSfDate] = useState(todayISO());
  const [sfSlot, setSfSlot] = useState(TIME_SLOTS[2]);
  const [sfName, setSfName] = useState('');
  const [sfPhone, setSfPhone] = useState('');

  const upcomingDates = useMemo(() => generateUpcomingDates(5), []);

  const baseUrl = `poli.link/${studioSlug}`;

  const saveMessages = (next: AutoMessageRule[]) => {
    setMessages(next);
    try {
      window.localStorage.setItem('poli_b2b_automessages_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const savePromos = (next: PromotionItem[]) => {
    setPromos(next);
    try {
      window.localStorage.setItem('poli_b2b_promos_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const copyLink = (text: string, key: string, label: string) => {
    try {
      navigator.clipboard?.writeText(`https://${text}`);
    } catch {
      // ignore
    }
    setCopiedKey(key);
    onNotify(`${label} copied — paste it into your profile`);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const openQrStandee = async () => {
    try {
      const url = await QRCode.toDataURL(`https://${baseUrl}?src=qr`, {
        width: 240,
        margin: 1,
        color: {dark: '#230418', light: '#FFFFFF'},
      });
      setQrDataUrl(url);
    } catch {
      onNotify('Could not generate QR preview');
    }
  };

  // Live 5% commission metrics computed from real online bookings
  const linkStats = useMemo(() => {
    const onlineAppts = appointments.filter(
      (a) => a.source === 'online' && a.status !== 'cancelled'
    );
    const gross = onlineAppts.reduce((sum, a) => sum + a.totalNpr, 0);
    const commission = onlineAppts.reduce(
      (sum, a) => sum + (a.commissionNpr ?? Math.round(a.totalNpr * COMMISSION_RATE)),
      0
    );
    const byChannel: Record<BookingChannel, number> = {
      instagram: 0,
      google: 0,
      tiktok: 0,
      facebook: 0,
      direct: 0,
    };
    onlineAppts.forEach((a) => {
      const ch = a.bookingChannel || 'instagram';
      byChannel[ch] = (byChannel[ch] || 0) + 1;
    });
    return {count: onlineAppts.length, gross, commission, netPayout: gross - commission, byChannel};
  }, [appointments]);

  const handleConfirmStorefrontBooking = () => {
    if (!storefrontService) return;
    if (!sfName.trim() || !sfPhone.trim()) {
      onNotify('Enter your name and phone number to confirm');
      return;
    }
    const auto = autoAssignStaff(
      storefrontService.category,
      sfDate,
      sfSlot,
      staff,
      appointments
    );
    const commissionNpr = Math.round(storefrontService.priceNpr * COMMISSION_RATE);

    onCreateOnlineBooking({
      service: storefrontService,
      assignedStaff: auto.staff,
      assignmentReason: `Online link (${storefrontChannel}) · ${auto.reason}`,
      dateISO: sfDate,
      timeSlot: sfSlot,
      advancePercent: studio.defaultAdvancePercent,
      customerName: sfName.trim(),
      customerPhone: sfPhone.trim(),
      bookingChannel: storefrontChannel,
      commissionNpr,
    });

    setStorefrontOpen(false);
    setStorefrontService(null);
    setStorefrontCategory(null);
    setSfName('');
    setSfPhone('');
  };

  const renderMsgIcon = (id: string) => {
    switch (id) {
      case 'msg-confirm':
        return <Calendar className="h-4 w-4 text-[#1E0815]" />;
      case 'msg-remind':
        return <Clock className="h-4 w-4 text-[#1E0815]" />;
      case 'msg-update':
        return <Edit3 className="h-4 w-4 text-[#1E0815]" />;
      case 'msg-cancel':
        return <X className="h-4 w-4 text-[#1E0815]" />;
      case 'msg-review':
        return <Star className="h-4 w-4 text-[#1E0815]" />;
      default:
        return <RefreshCw className="h-4 w-4 text-[#1E0815]" />;
    }
  };

  const navTabs: {id: MarketingTab; label: string}[] = [
    {id: 'link', label: 'Booking page'},
    {id: 'whatsapp', label: 'WhatsApp'},
    {id: 'messages', label: 'Auto-messages'},
    {id: 'promotions', label: 'Promotions'},
    {id: 'trust', label: 'Trust & NPS'},
  ];

  const categoryServices = storefrontCategory
    ? services.filter((s) => s.category === storefrontCategory)
    : [];

  return (
    <div className="animate-fade-soft space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#1E0815]">
            Marketing
          </h1>
          <p className="text-xs text-[#7A5C6E]">
            Your branded booking store, social tracking links, and automated reminders.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setStorefrontChannel('direct');
            setStorefrontCategory(null);
            setStorefrontService(null);
            setStorefrontOpen(true);
          }}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#B81054] px-4 text-xs font-bold text-white shadow-[0_6px_18px_-6px_rgba(184,16,84,0.55)] hover:bg-[#9D0C47] cursor-pointer"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Preview storefront</span>
        </button>
      </div>

      {/* Serene 2-Pane Container (exact match to user's uploaded reference!) */}
      <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white shadow-[0_8px_30px_-18px_rgba(92,6,43,0.12)] lg:grid lg:grid-cols-[220px_1fr]">
        {/* Left Sub-Navigation */}
        <nav
          aria-label="Marketing sections"
          className="flex gap-1 overflow-x-auto border-b border-[#F2E9EE] p-3 lg:flex-col lg:border-b-0 lg:border-r lg:p-5"
        >
          {navTabs.map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`relative shrink-0 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer lg:rounded-none lg:border-r-2 lg:bg-transparent lg:px-2 ${
                  active
                    ? 'bg-[#FFF2F7] text-[#B81054] lg:border-[#B81054]'
                    : 'text-[#5E3A50] hover:text-[#1E0815] lg:border-transparent'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* Right Pane */}
        <div className="p-5 sm:p-7">
          {/* TAB 1: BOOKING PAGE & 5% COMMISSION LINK */}
          {subTab === 'link' && (
            <div className="space-y-6">
              {/* Live Branded Storefront Link Card */}
              <div className="rounded-2xl border border-[#EFE2EA] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFF0F6] text-[#B81054]">
                      <Globe className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      {editingSlug ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-[#7A5C6E]">poli.link/</span>
                          <input
                            type="text"
                            value={slugDraft}
                            onChange={(e) =>
                              setSlugDraft(
                                e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                              )
                            }
                            className="w-36 rounded-lg border border-[#B81054] px-2 py-1 text-xs font-bold text-[#1E0815] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (slugDraft.trim()) onChangeSlug(slugDraft.trim());
                              setEditingSlug(false);
                              onNotify('Storefront link updated');
                            }}
                            className="rounded-lg bg-[#B81054] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <p className="truncate font-display text-sm font-bold text-[#1E0815]">
                            {baseUrl}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSlugDraft(studioSlug);
                              setEditingSlug(true);
                            }}
                            className="text-[11px] font-semibold text-[#B81054] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>
                      )}
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#7A5C6E]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                        <span>Your e-commerce booking store is live · 5% fee per link booking</span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => copyLink(baseUrl, 'main', 'Booking link')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EFE2EA] bg-[#FCF9FB] px-3.5 text-xs font-bold text-[#B81054] hover:bg-[#FFF2F7] cursor-pointer"
                  >
                    {copiedKey === 'main' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 5% Commission Live Economics Strip */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-[#F2E9EE] bg-[#FCF9FB] p-3.5">
                  <p className="text-[11px] font-medium text-[#7A5C6E]">
                    Link bookings ({linkStats.count})
                  </p>
                  <p className="mt-1 font-display text-base font-extrabold text-[#1E0815] tabular-nums sm:text-lg">
                    {formatNpr(linkStats.gross)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#F6D6E3] bg-[#FFF4F8] p-3.5">
                  <p className="text-[11px] font-medium text-[#8C1146]">
                    Poli 5% fee
                  </p>
                  <p className="mt-1 font-display text-base font-extrabold text-[#B81054] tabular-nums sm:text-lg">
                    {formatNpr(linkStats.commission)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#CBE8DA] bg-[#F0FDF7] p-3.5">
                  <p className="text-[11px] font-medium text-[#065F46]">
                    Studio payout
                  </p>
                  <p className="mt-1 font-display text-base font-extrabold text-[#047857] tabular-nums sm:text-lg">
                    {formatNpr(linkStats.netPayout)}
                  </p>
                </div>
              </div>

              {/* Bring Visitors to Your Page (Social & Google Channel Links) */}
              <div className="space-y-2.5">
                <h2 className="font-display text-sm font-bold text-[#1E0815]">
                  Bring visitors to your page
                </h2>
                {CHANNELS.map((ch) => {
                  const fullUrl = `${baseUrl}?src=${ch.query}`;
                  const bookingsCount = linkStats.byChannel[ch.id] || 0;
                  return (
                    <div
                      key={ch.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EFE2EA] p-4 transition-colors hover:border-[#E8CBD8]"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-extrabold ${ch.accent}`}
                        >
                          {ch.badge}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E0815]">
                            {ch.label}
                            {bookingsCount > 0 && (
                              <span className="ml-2 text-[11px] font-semibold text-[#059669]">
                                · {bookingsCount} booked
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[#7A5C6E]">{ch.description}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyLink(fullUrl, ch.id, ch.label)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#E8DCE4] bg-white px-3 text-[11px] font-bold text-[#5E3A50] hover:border-[#B81054] hover:text-[#B81054] cursor-pointer"
                        >
                          {copiedKey === ch.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedKey === ch.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStorefrontChannel(ch.id);
                            setStorefrontCategory(null);
                            setStorefrontService(null);
                            setStorefrontOpen(true);
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#FFF2F7] px-3 text-[11px] font-bold text-[#B81054] hover:bg-[#FFE3EE] cursor-pointer"
                        >
                          <span>Test</span>
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optimize Your Bookings (2 clean cards matching Screenshot 3!) */}
              <div className="space-y-2.5">
                <h2 className="font-display text-sm font-bold text-[#1E0815]">
                  Optimize your bookings
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col justify-between rounded-2xl border border-[#EFE2EA] p-4">
                    <div>
                      <p className="text-xs font-bold text-[#1E0815]">
                        eSewa QR advance protection
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#7A5C6E]">
                        Every online link booking collects {studio.defaultAdvancePercent}% advance via eSewa QR before locking a slot.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onNotify(`Active: ${studio.defaultAdvancePercent}% eSewa QR required on all online bookings`)
                      }
                      className="mt-4 min-h-[38px] w-full rounded-xl bg-[#B81054] text-xs font-bold text-white hover:bg-[#9D0C47] cursor-pointer"
                    >
                      Deposit active ({studio.defaultAdvancePercent}%)
                    </button>
                  </div>

                  <div className="flex flex-col justify-between rounded-2xl border border-[#EFE2EA] p-4">
                    <div>
                      <p className="text-xs font-bold text-[#1E0815]">
                        Mirror & reception QR standee
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#7A5C6E]">
                        Let walk-in guests scan once to re-book next month right from their phone.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openQrStandee}
                      className="mt-4 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6B8CC] bg-white text-xs font-bold text-[#B81054] hover:bg-[#FFF4F8] cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>Show desk QR</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: AUTO-MESSAGES (Exact match to Screenshot 1!) */}
          {subTab === 'messages' && (
            <div className="space-y-6">
              {(['noshow', 'retention'] as const).map((group) => {
                const list = messages.filter((m) => m.group === group);
                return (
                  <div
                    key={group}
                    className="overflow-hidden rounded-2xl border border-[#EFE2EA]"
                  >
                    <div className="border-b border-[#F2E9EE] bg-[#FCF9FB] px-5 py-3.5">
                      <h2 className="font-display text-sm font-bold text-[#1E0815]">
                        {group === 'noshow' ? 'Reduce no-shows' : 'Bring clients back'}
                      </h2>
                    </div>
                    <div className="divide-y divide-[#F2E9EE]">
                      {list.map((rule) => {
                        const isEditing = editingMsgId === rule.id;
                        return (
                          <div key={rule.id} className="px-5 py-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-3.5">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F3F5]">
                                  {renderMsgIcon(rule.id)}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p className="text-xs font-bold text-[#1E0815]">
                                      {rule.title}
                                    </p>
                                    <span
                                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                        rule.active
                                          ? 'bg-[#ECFDF5] text-[#059669]'
                                          : 'bg-[#F1F5F9] text-[#64748B]'
                                      }`}
                                    >
                                      {rule.active ? 'Active' : 'Paused'}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[11px] text-[#7A5C6E]">
                                    {rule.subtitle}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingMsgId(null);
                                  } else {
                                    setEditingMsgId(rule.id);
                                    setMsgDraft(rule.template);
                                  }
                                }}
                                className="min-h-[34px] rounded-xl border border-[#E6B8CC] bg-white px-4 text-xs font-bold text-[#B81054] hover:bg-[#FFF4F8] cursor-pointer"
                              >
                                {isEditing ? 'Close' : 'Edit'}
                              </button>
                            </div>

                            {isEditing && (
                              <div className="mt-3 space-y-2.5 rounded-xl bg-[#FCF9FB] p-3.5">
                                <textarea
                                  rows={2}
                                  value={msgDraft}
                                  onChange={(e) => setMsgDraft(e.target.value)}
                                  className="w-full rounded-xl border border-[#E5D8E0] bg-white p-2.5 text-xs text-[#1E0815] focus:border-[#B81054] focus:outline-none"
                                />
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      saveMessages(
                                        messages.map((m) =>
                                          m.id === rule.id ? {...m, active: !m.active} : m
                                        )
                                      );
                                      onNotify(
                                        `${rule.title} ${rule.active ? 'paused' : 'activated'}`
                                      );
                                    }}
                                    className="text-xs font-bold text-[#5E3A50] hover:text-[#B81054] cursor-pointer"
                                  >
                                    {rule.active ? 'Pause message' : 'Enable message'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      saveMessages(
                                        messages.map((m) =>
                                          m.id === rule.id ? {...m, template: msgDraft} : m
                                        )
                                      );
                                      setEditingMsgId(null);
                                      onNotify(`${rule.title} template saved`);
                                    }}
                                    className="rounded-xl bg-[#B81054] px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                                  >
                                    Save template
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB: WHATSAPP (Evolution API v2 Proxy + Quota Tracking) */}
          {subTab === 'whatsapp' && (
            <WhatsAppMessagingPanel studioName={studio.name} onNotify={onNotify} />
          )}

          {/* TAB 3: PROMOTIONS */}
          {subTab === 'promotions' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                {promos.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EFE2EA] p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-[#1E0815]">{p.title}</p>
                        <span className="rounded-md bg-[#F7F1F4] px-2 py-0.5 font-mono text-[10px] font-bold text-[#B81054]">
                          {p.code}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#7A5C6E]">
                        {p.offer} · {p.uses} bookings used
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          savePromos(
                            promos.map((item) =>
                              item.id === p.id ? {...item, active: !item.active} : item
                            )
                          );
                        }}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                          p.active
                            ? 'bg-[#ECFDF5] text-[#059669]'
                            : 'bg-[#F1F5F9] text-[#64748B]'
                        }`}
                      >
                        {p.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyLink(`${baseUrl}?code=${p.code}`, p.id, `Promo ${p.code}`)
                        }
                        className="rounded-xl border border-[#E6B8CC] px-3 py-1.5 text-[11px] font-bold text-[#B81054] cursor-pointer"
                      >
                        Share
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-4">
                <p className="text-xs font-bold text-[#1E0815]">Create quick offer</p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <input
                    type="text"
                    value={newPromoTitle}
                    onChange={(e) => setNewPromoTitle(e.target.value)}
                    placeholder="Offer title (e.g. Festive Hair Spa)"
                    className="min-h-[38px] rounded-xl border border-[#E5D8E0] bg-white px-3 text-xs focus:border-[#B81054] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newPromoOffer}
                    onChange={(e) => setNewPromoOffer(e.target.value)}
                    placeholder="Discount detail (e.g. 15% off Tue–Thu)"
                    className="min-h-[38px] rounded-xl border border-[#E5D8E0] bg-white px-3 text-xs focus:border-[#B81054] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPromoTitle.trim()) return;
                      const code = newPromoTitle
                        .replace(/[^A-Za-z]/g, '')
                        .toUpperCase()
                        .slice(0, 6) + '10';
                      savePromos([
                        {
                          id: `prm-${Date.now()}`,
                          title: newPromoTitle.trim(),
                          code,
                          offer: newPromoOffer.trim() || 'Special link offer',
                          active: true,
                          uses: 0,
                        },
                        ...promos,
                      ]);
                      setNewPromoTitle('');
                      setNewPromoOffer('');
                      onNotify(`Promotion ${code} live on your booking link`);
                    }}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#B81054] px-4 text-xs font-bold text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: TRUST ENGINE & NPS SURVEYS */}
          {subTab === 'trust' && (
            <TrustNPSPanel studioName={studio.name} onNotify={onNotify} />
          )}
        </div>
      </div>

      {/* Desk / Mirror QR Standee Modal */}
      {qrDataUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D0814]/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl">
            <img src="/poli-icon.png" alt="Poli" className="mx-auto h-9 w-9 object-contain" />
            <h3 className="mt-2 font-display text-base font-extrabold text-[#1E0815]">
              {studio.branchName}
            </h3>
            <p className="text-[11px] text-[#7A5C6E]">Scan to book your next visit</p>
            <img
              src={qrDataUrl}
              alt="Storefront booking QR code"
              className="mx-auto my-4 h-48 w-48 rounded-2xl border border-[#EFE2EA] p-2"
            />
            <p className="font-mono text-xs font-bold text-[#B81054]">{baseUrl}</p>
            <button
              type="button"
              onClick={() => setQrDataUrl(null)}
              className="mt-5 min-h-[40px] w-full rounded-xl bg-[#1E0815] text-xs font-bold text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* LIVE CUSTOMER-FACING E-COMMERCE STOREFRONT PREVIEW (Exact match to Screenshots 4 & 5!) */}
      {storefrontOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#FAFAFA] overflow-y-auto">
          {/* Simulated Customer Storefront Top Bar */}
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EAEAEA] bg-white px-5 py-3.5 sm:px-8">
            <div className="flex items-center gap-3">
              <img src="/poli-icon.png" alt="Poli" className="h-7 w-7 object-contain" />
              <div>
                <p className="font-display text-sm font-extrabold text-[#111827]">
                  {studio.name}
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  {baseUrl}?src={storefrontChannel} · Live customer preview
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setStorefrontOpen(false);
                setStorefrontService(null);
                setStorefrontCategory(null);
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Close preview</span>
            </button>
          </div>

          <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-6 px-5 py-8 md:grid-cols-[1fr_260px]">
            {/* Left Storefront Content */}
            <div>
              {!storefrontCategory && !storefrontService && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {CATEGORY_CARDS.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setStorefrontCategory(cat.id)}
                      className="group overflow-hidden rounded-2xl border border-[#ECECEC] bg-white text-center shadow-sm transition-all hover:shadow-md cursor-pointer"
                    >
                      <div className="h-36 w-full overflow-hidden">
                        <img
                          src={cat.image}
                          alt={cat.label}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <p className="py-3.5 text-xs font-bold tracking-wider text-[#1F2937]">
                        {cat.label}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {storefrontCategory && !storefrontService && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setStorefrontCategory(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#374151] hover:text-[#B81054] cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>
                      {CATEGORY_CARDS.find((c) => c.id === storefrontCategory)?.label}
                    </span>
                  </button>

                  <div className="space-y-3">
                    {categoryServices.map((srv) => (
                      <div
                        key={srv.id}
                        className="flex flex-col gap-4 rounded-2xl border border-[#ECECEC] bg-white p-4 sm:flex-row"
                      >
                        <img
                          src={srv.image}
                          alt={srv.name}
                          className="h-32 w-full shrink-0 rounded-xl object-cover sm:w-44"
                        />
                        <div className="flex flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-display text-sm font-bold text-[#111827]">
                                {srv.name}
                              </h3>
                              <span className="shrink-0 text-sm font-extrabold text-[#111827] tabular-nums">
                                NPR {srv.priceNpr.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#6B7280]">
                              {srv.durationMin} min studio ritual · Expert assigned by {studio.branchName}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setStorefrontService(srv)}
                            className="mt-3 w-fit rounded-xl border border-[#B81054] bg-white px-4 py-2 text-xs font-bold text-[#B81054] hover:bg-[#B81054] hover:text-white transition-colors cursor-pointer"
                          >
                            Book Service
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {storefrontService && (
                <div className="space-y-4 rounded-2xl border border-[#ECECEC] bg-white p-5 sm:p-6">
                  <button
                    type="button"
                    onClick={() => setStorefrontService(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#374151] hover:text-[#B81054] cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back to services</span>
                  </button>

                  <div className="flex items-center justify-between gap-3 border-b border-[#F3F4F6] pb-3">
                    <div>
                      <h3 className="font-display text-base font-extrabold text-[#111827]">
                        {storefrontService.name}
                      </h3>
                      <p className="text-xs text-[#6B7280]">
                        {storefrontService.durationMin} min · Brand-assigned specialist (no extra wait)
                      </p>
                    </div>
                    <span className="font-display text-base font-extrabold text-[#111827] tabular-nums">
                      {formatNpr(storefrontService.priceNpr)}
                    </span>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-bold text-[#111827]">Choose date</p>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {upcomingDates.map((d) => (
                        <button
                          key={d.iso}
                          type="button"
                          onClick={() => setSfDate(d.iso)}
                          className={`shrink-0 rounded-xl border px-3 py-2 text-center text-xs cursor-pointer ${
                            sfDate === d.iso
                              ? 'border-[#B81054] bg-[#FFF2F7] font-bold text-[#B81054]'
                              : 'border-[#E5E7EB] text-[#374151]'
                          }`}
                        >
                          <div className="text-[10px] opacity-75">{d.dayShort}</div>
                          <div>{d.dateNum}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-bold text-[#111827]">Choose time</p>
                    <div className="flex flex-wrap gap-2">
                      {TIME_SLOTS.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSfSlot(slot)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            sfSlot === slot
                              ? 'border-[#B81054] bg-[#B81054] text-white'
                              : 'border-[#E5E7EB] text-[#374151]'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={sfName}
                      onChange={(e) => setSfName(e.target.value)}
                      placeholder="Your full name"
                      className="min-h-[42px] rounded-xl border border-[#D1D5DB] px-3 text-xs focus:border-[#B81054] focus:outline-none"
                    />
                    <input
                      type="tel"
                      value={sfPhone}
                      onChange={(e) => setSfPhone(e.target.value)}
                      placeholder="Phone number (98XXXXXXXX)"
                      className="min-h-[42px] rounded-xl border border-[#D1D5DB] px-3 text-xs focus:border-[#B81054] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-[#F9FAFB] p-3.5 text-xs">
                    <span className="text-[#4B5563]">
                      {studio.defaultAdvancePercent}% eSewa QR advance locks your slot
                    </span>
                    <span className="font-bold text-[#111827] tabular-nums">
                      Pay now:{' '}
                      {formatNpr(
                        calcAdvance(storefrontService.priceNpr, studio.defaultAdvancePercent).advance
                      )}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmStorefrontBooking}
                    className="min-h-[46px] w-full rounded-xl bg-[#B81054] text-sm font-bold text-white hover:bg-[#9D0C47] cursor-pointer"
                  >
                    Confirm & pay eSewa QR deposit
                  </button>
                </div>
              )}
            </div>

            {/* Right Studio Info Card (Exact match to Screenshots 4 & 5!) */}
            <div className="h-fit space-y-4 rounded-2xl border border-[#ECECEC] bg-white p-5 text-xs">
              <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-3">
                <span className="text-[#6B7280]">Sunday – Saturday</span>
                <span className="font-semibold text-[#111827]">09:30 – 20:00</span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-[#6B7280]">Address</span>
                <span className="text-right font-semibold text-[#111827]">
                  {studio.address}
                  <br />
                  {studio.city}
                </span>
              </div>
              <div className="rounded-xl bg-[#FFF4F8] p-3 text-[11px] text-[#8C1146]">
                <p className="flex items-center gap-1.5 font-bold">
                  <MessageCircle className="h-3.5 w-3.5" />
                  Powered by Poli
                </p>
                <p className="mt-1 opacity-85">
                  Bookings from this link automatically appear on your Calendar with 5% commission tracked.
                </p>
              </div>
            </div>
          </div>

          <footer className="border-t border-[#EAEAEA] bg-white py-5 text-center text-[11px] text-[#6B7280]">
            <p className="inline-flex items-center gap-1.5">
              <ColorIcon name="shield" size={14} />
              <span>© {new Date().getFullYear()} {studio.name} · Online booking powered by Poli</span>
            </p>
          </footer>
        </div>
      )}
    </div>
  );
};
