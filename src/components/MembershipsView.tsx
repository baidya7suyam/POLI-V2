import React, {useEffect, useMemo, useState} from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Pause,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  BillingCycle,
  CardPrintOrder,
  ClientMembership,
  ClientRecord,
  MembershipStatus,
  MembershipTierConfig,
  MembershipTierId,
  PaymentMethod,
} from '../types';
import {formatNpr} from '../data/studioData';
import {PrintCardsPanel} from './PrintCardsPanel';

interface MembershipsViewProps {
  studioName: string;
  studioAddress: string;
  tiers: MembershipTierConfig[];
  memberships: ClientMembership[];
  clients: ClientRecord[];
  cardPrintOrders: CardPrintOrder[];
  onEnrollMember: (payload: {
    clientId?: string;
    clientName: string;
    clientPhone: string;
    tierId: MembershipTierId;
    billingCycle: BillingCycle;
    paymentMethod: PaymentMethod;
  }) => void;
  onRedeemCredit: (membershipId: string) => void;
  onUpdateMembership: (
    membershipId: string,
    patch: Partial<ClientMembership>,
    auditDetail: string
  ) => void;
  onUpdateTier: (tier: MembershipTierConfig) => void;
  onPlaceCardPrintOrder: (
    order: Omit<CardPrintOrder, 'id' | 'orderCode' | 'createdAt' | 'status'>
  ) => void;
  onAdvanceCardPrintOrder: (orderId: string) => void;
  onNotify: (msg: string) => void;
}

const TIER_VISUALS: Record<
  MembershipTierId,
  {
    surface: string;
    textPrimary: string;
    textMuted: string;
    divider: string;
    accentLine: string;
    buttonBg: string;
    sheen: string;
    dotColor: string;
  }
> = {
  silver: {
    surface: 'linear-gradient(135deg, #F6F7FA 0%, #D9DFE9 48%, #ECEFF5 100%)',
    textPrimary: '#1A1D24',
    textMuted: '#535B69',
    divider: 'rgba(26, 29, 36, 0.12)',
    accentLine: 'rgba(26, 29, 36, 0.22)',
    buttonBg: 'bg-[#1A1D24]/10 text-[#1A1D24] hover:bg-[#1A1D24]/16',
    sheen: 'radial-gradient(circle at 85% 18%, rgba(255,255,255,0.85), transparent 52%)',
    dotColor: '#6E7787',
  },
  gold: {
    surface: 'linear-gradient(135deg, #FDF2D4 0%, #E7C36A 52%, #C9963B 100%)',
    textPrimary: '#2A1D06',
    textMuted: '#5D4315',
    divider: 'rgba(42, 29, 6, 0.14)',
    accentLine: 'rgba(42, 29, 6, 0.24)',
    buttonBg: 'bg-[#2A1D06]/12 text-[#2A1D06] hover:bg-[#2A1D06]/20',
    sheen: 'radial-gradient(circle at 82% 16%, rgba(255,248,224,0.8), transparent 52%)',
    dotColor: '#B58227',
  },
  platinum: {
    surface: 'linear-gradient(135deg, #2D1626 0%, #10050E 52%, #3D1230 100%)',
    textPrimary: '#FFFFFF',
    textMuted: 'rgba(255, 255, 255, 0.72)',
    divider: 'rgba(255, 255, 255, 0.14)',
    accentLine: 'rgba(255, 198, 222, 0.35)',
    buttonBg: 'bg-white/12 text-white hover:bg-white/20',
    sheen: 'radial-gradient(circle at 84% 20%, rgba(240, 128, 178, 0.3), transparent 55%)',
    dotColor: '#E5B8CB',
  },
};

function daysUntil(iso: string): number {
  const diff = new Date(`${iso}T23:59:59`).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function statusLabel(status: MembershipStatus, renewsAt: string): {text: string; tone: string} {
  if (status === 'paused') return {text: 'Paused', tone: 'text-[#6E5563]'};
  if (status === 'expired') return {text: 'Expired', tone: 'text-[#B5134D]'};
  const d = daysUntil(renewsAt);
  if (status === 'expiring_soon' || (d >= 0 && d <= 7)) {
    return {text: `Renews in ${Math.max(0, d)}d`, tone: 'text-[#B45309]'};
  }
  return {text: 'Active', tone: 'text-[#15803D]'};
}

export const MembershipsView: React.FC<MembershipsViewProps> = ({
  studioName,
  studioAddress,
  tiers,
  memberships,
  clients,
  cardPrintOrders,
  onEnrollMember,
  onRedeemCredit,
  onUpdateMembership,
  onUpdateTier,
  onPlaceCardPrintOrder,
  onAdvanceCardPrintOrder,
  onNotify,
}) => {
  const [section, setSection] = useState<'members' | 'print'>('members');
  const [filter, setFilter] = useState<'all' | MembershipTierId | 'expiring'>('all');
  const [search, setSearch] = useState('');
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTier, setEditingTier] = useState<MembershipTierConfig | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Enroll form state
  const [pickClientId, setPickClientId] = useState<string>('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newTier, setNewTier] = useState<MembershipTierId>('gold');
  const [newCycle, setNewCycle] = useState<BillingCycle>('monthly');
  const [newPayMethod, setNewPayMethod] = useState<PaymentMethod>('eSewa');
  const [formErr, setFormErr] = useState('');

  // Tier editor form state
  const [tierDraft, setTierDraft] = useState<MembershipTierConfig | null>(null);

  const tierMap = useMemo(() => {
    const map = {} as Record<MembershipTierId, MembershipTierConfig>;
    tiers.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [tiers]);

  const selectedMember = useMemo(
    () => memberships.find((m) => m.id === selectedId) || null,
    [memberships, selectedId]
  );

  // Generate crisp digital pass QR code whenever a member card is inspected
  useEffect(() => {
    if (!selectedMember) {
      setQrDataUrl('');
      return;
    }
    let alive = true;
    QRCode.toDataURL(`POLI-PASS|${selectedMember.cardNumber}|${selectedMember.tierId.toUpperCase()}`, {
      width: 220,
      margin: 1,
      color: {
        dark: selectedMember.tierId === 'platinum' ? '#FFFFFF' : '#1D0814',
        light: '#00000000',
      },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl('');
      });
    return () => {
      alive = false;
    };
  }, [selectedMember]);

  const stats = useMemo(() => {
    const active = memberships.filter(
      (m) => m.status === 'active' || m.status === 'expiring_soon'
    );
    const mrr = active.reduce((sum, m) => sum + m.monthlyPriceNpr, 0);
    const creditsLeft = active.reduce((sum, m) => sum + m.creditsRemaining, 0);
    const expiring = memberships.filter(
      (m) =>
        m.status === 'expiring_soon' ||
        (m.status === 'active' && daysUntil(m.renewsAt) <= 7)
    ).length;
    return {activeCount: active.length, mrr, creditsLeft, expiring};
  }, [memberships]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memberships.filter((m) => {
      if (filter === 'expiring') {
        const exp =
          m.status === 'expiring_soon' ||
          m.status === 'expired' ||
          (m.status === 'active' && daysUntil(m.renewsAt) <= 7);
        if (!exp) return false;
      } else if (filter !== 'all' && m.tierId !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        m.clientName.toLowerCase().includes(q) ||
        m.clientPhone.includes(q) ||
        m.cardNumber.toLowerCase().includes(q)
      );
    });
  }, [memberships, filter, search]);

  const handleOpenEnroll = (presetTier: MembershipTierId = 'gold') => {
    setPickClientId('');
    setNewName('');
    setNewPhone('');
    setNewTier(presetTier);
    setNewCycle('monthly');
    setNewPayMethod('eSewa');
    setFormErr('');
    setEnrollOpen(true);
  };

  const handleSelectExistingClient = (id: string) => {
    setPickClientId(id);
    const found = clients.find((c) => c.id === id);
    if (found) {
      setNewName(found.name);
      setNewPhone(found.phone);
    }
  };

  const handleEnrollSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || newPhone.trim().length < 7) {
      setFormErr('Enter a member name and valid phone number.');
      return;
    }
    onEnrollMember({
      clientId: pickClientId || undefined,
      clientName: newName.trim(),
      clientPhone: newPhone.trim(),
      tierId: newTier,
      billingCycle: newCycle,
      paymentMethod: newPayMethod,
    });
    setEnrollOpen(false);
  };

  const openTierEditor = (tier: MembershipTierConfig) => {
    setEditingTier(tier);
    setTierDraft({...tier, perks: [...tier.perks]});
  };

  const handleSaveTier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tierDraft) return;
    onUpdateTier({
      ...tierDraft,
      perks: tierDraft.perks.map((p) => p.trim()).filter(Boolean),
    });
    setEditingTier(null);
    setTierDraft(null);
  };

  const handleCopyCard = (code: string) => {
    try {
      navigator.clipboard?.writeText(code);
    } catch {
      // ignore clipboard fallback
    }
    onNotify(`Pass ${code} copied`);
  };

  const handleCopyReminder = (m: ClientMembership) => {
    const tierName = tierMap[m.tierId]?.name || m.tierId;
    const msg = `Hi ${m.clientName}, your ${studioName} ${tierName} membership (${m.cardNumber}) renews on ${m.renewsAt}. You have ${m.creditsRemaining} ritual credit(s) left this cycle.`;
    try {
      navigator.clipboard?.writeText(msg);
    } catch {
      // ignore clipboard fallback
    }
    onNotify(`Renewal message copied for ${m.clientName}`);
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.035em] text-[#15050D] sm:text-3xl">
            Memberships
          </h1>
          <p className="mt-1 text-sm text-[#6E5563]">
            Silver, Gold, and Platinum passes built around your brand.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSection(section === 'print' ? 'members' : 'print')}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#E2D2DC] bg-white px-4 text-xs font-semibold text-[#15050D] transition-colors hover:border-[#A80D47] hover:text-[#A80D47] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>{section === 'print' ? 'Back to members' : 'Order printed cards'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenEnroll('gold')}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#A80D47] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#890939] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Enroll member</span>
          </button>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="inline-flex items-center gap-1 rounded-xl bg-[#F4ECF0] p-1">
        <button
          type="button"
          onClick={() => setSection('members')}
          className={`min-h-[36px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            section === 'members'
              ? 'bg-white text-[#15050D] shadow-sm'
              : 'text-[#6E5563] hover:text-[#15050D]'
          }`}
        >
          Members ({memberships.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('print')}
          className={`min-h-[36px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            section === 'print'
              ? 'bg-white text-[#15050D] shadow-sm'
              : 'text-[#6E5563] hover:text-[#15050D]'
          }`}
        >
          Print cards
          {cardPrintOrders.filter((o) => o.status !== 'delivered').length > 0 &&
            ` (${cardPrintOrders.filter((o) => o.status !== 'delivered').length})`}
        </button>
      </div>

      {section === 'print' ? (
        <PrintCardsPanel
          studioName={studioName}
          studioAddress={studioAddress}
          tiers={tiers}
          orders={cardPrintOrders}
          onPlaceOrder={onPlaceCardPrintOrder}
          onAdvanceOrder={onAdvanceCardPrintOrder}
          onNotify={onNotify}
        />
      ) : (
        <>
      {/* 4-Column Calm KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <p className="text-xs font-medium text-[#6E5563]">Active members</p>
          <p className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#15050D] tabular-nums">
            {stats.activeCount}
          </p>
          <p className="mt-1 text-xs text-[#7A5C6E] tabular-nums">
            {memberships.length} total passes issued
          </p>
        </div>
        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <p className="text-xs font-medium text-[#6E5563]">Monthly recurring</p>
          <p className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#15050D] tabular-nums">
            {formatNpr(stats.mrr)}
          </p>
          <p className="mt-1 text-xs text-[#15803D]">Predictable studio revenue</p>
        </div>
        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <p className="text-xs font-medium text-[#6E5563]">Unused credits</p>
          <p className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#15050D] tabular-nums">
            {stats.creditsLeft}
          </p>
          <p className="mt-1 text-xs text-[#7A5C6E]">Ready to redeem</p>
        </div>
        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <p className="text-xs font-medium text-[#6E5563]">Due within 7 days</p>
          <p className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#15050D] tabular-nums">
            {stats.expiring}
          </p>
          <p className="mt-1 text-xs text-[#B45309]">Renewal follow-up</p>
        </div>
      </div>

      {/* Signature Metallic Pass Cards — Silver · Gold · Platinum */}
      <section aria-label="Membership tiers">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {tiers.map((tier) => {
            const v = TIER_VISUALS[tier.id];
            const memberCount = memberships.filter(
              (m) => m.tierId === tier.id && (m.status === 'active' || m.status === 'expiring_soon')
            ).length;
            const isActiveFilter = filter === tier.id;

            return (
              <div
                key={tier.id}
                onClick={() => setFilter(isActiveFilter ? 'all' : tier.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFilter(isActiveFilter ? 'all' : tier.id);
                  }
                }}
                className={`group relative overflow-hidden rounded-[26px] p-6 text-left transition-transform duration-200 hover:-translate-y-1 cursor-pointer ${
                  isActiveFilter ? 'ring-2 ring-[#A80D47] ring-offset-2 ring-offset-[#FDF9FB]' : ''
                }`}
                style={{
                  background: v.surface,
                  color: v.textPrimary,
                  boxShadow:
                    tier.id === 'platinum'
                      ? '0 22px 44px -22px rgba(24, 6, 18, 0.72)'
                      : '0 18px 36px -24px rgba(34, 4, 21, 0.25)',
                }}
              >
                {/* Specular metallic sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{background: v.sheen}}
                />

                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <p
                      className="text-xs font-medium"
                      style={{color: v.textMuted}}
                    >
                      {memberCount} active {memberCount === 1 ? 'member' : 'members'}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.035em]">
                      {tier.name}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openTierEditor(tier);
                    }}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${v.buttonBg}`}
                    aria-label={`Edit ${tier.name} tier`}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                </div>

                <p className="relative z-10 mt-2 text-xs leading-relaxed" style={{color: v.textMuted}}>
                  {tier.tagline}
                </p>

                <div
                  className="relative z-10 mt-6 flex items-baseline justify-between border-t pt-4"
                  style={{borderColor: v.divider}}
                >
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-2xl font-extrabold tracking-[-0.03em] tabular-nums">
                      {formatNpr(tier.monthlyPriceNpr)}
                    </span>
                    <span className="text-xs" style={{color: v.textMuted}}>
                      / mo
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {tier.discountPercent}% off · {tier.monthlyCredits} cr
                  </span>
                </div>

                <ul className="relative z-10 mt-4 space-y-1.5 text-xs">
                  {tier.perks.slice(0, 3).map((perk) => (
                    <li key={perk} className="flex items-start gap-2" style={{color: v.textMuted}}>
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{color: v.textPrimary}} />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Member Directory Toolbar & Roster */}
      <section className="rounded-3xl border border-[#EFE2EA] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#F2E9EE] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F7F1F4] p-1">
            {(
              [
                {id: 'all', label: 'All'},
                {id: 'platinum', label: 'Platinum'},
                {id: 'gold', label: 'Gold'},
                {id: 'silver', label: 'Silver'},
                {id: 'expiring', label: 'Expiring'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-[#15050D] shadow-sm'
                    : 'text-[#6E5563] hover:text-[#15050D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E7483]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, pass ID"
              className="min-h-[38px] w-full rounded-xl border border-[#EADCE4] bg-[#FCF9FB] pl-9 pr-3 text-xs text-[#15050D] placeholder:text-[#8E7483] focus:border-[#A80D47] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Clean Single-Elevation Member Rows */}
        <div className="divide-y divide-[#F4ECF0]">
          {filteredMembers.length === 0 ? (
            <div className="py-14 text-center">
              <p className="font-display text-sm font-bold text-[#15050D]">No members match</p>
              <p className="mt-1 text-xs text-[#6E5563]">
                Try another tier filter or enroll a new member.
              </p>
            </div>
          ) : (
            filteredMembers.map((m) => {
              const tier = tierMap[m.tierId] || tiers[0];
              const visual = TIER_VISUALS[m.tierId];
              const st = statusLabel(m.status, m.renewsAt);
              const pct =
                m.creditsTotal > 0
                  ? Math.round((m.creditsRemaining / m.creditsTotal) * 100)
                  : 0;

              return (
                <div
                  key={m.id}
                  className="flex flex-col gap-4 p-5 transition-colors hover:bg-[#FDF9FB] md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-display text-xs font-extrabold"
                      style={{
                        background: visual.surface,
                        color: visual.textPrimary,
                      }}
                    >
                      {tier.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="truncate font-display text-sm font-bold text-[#15050D]">
                          {m.clientName}
                        </p>
                        <span className="text-xs text-[#9C8693]" aria-hidden="true">·</span>
                        <span className="text-xs font-medium text-[#5A4250]">{tier.name}</span>
                        <span className="text-xs text-[#9C8693]" aria-hidden="true">·</span>
                        <span className={`text-xs font-semibold ${st.tone}`}>{st.text}</span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[#7A5C6E] tabular-nums">
                        {m.cardNumber} · {m.clientPhone} · Saved {formatNpr(m.totalSavedNpr)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 md:justify-end">
                    {/* Credit Meter */}
                    <div className="w-32">
                      <div className="flex items-center justify-between text-[11px] text-[#6E5563]">
                        <span>Credits</span>
                        <span className="font-mono font-bold text-[#15050D] tabular-nums">
                          {m.creditsRemaining}/{m.creditsTotal}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE5EB]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              m.tierId === 'platinum'
                                ? '#2D1626'
                                : m.tierId === 'gold'
                                  ? '#C9963B'
                                  : '#7C8697',
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={m.creditsRemaining <= 0 || m.status === 'paused'}
                        onClick={() => onRedeemCredit(m.id)}
                        className="min-h-[36px] rounded-full border border-[#E5D5DF] bg-white px-3.5 text-xs font-semibold text-[#15050D] transition-colors hover:border-[#A80D47] hover:text-[#A80D47] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap cursor-pointer"
                      >
                        Redeem 1
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedId(m.id)}
                        className="min-h-[36px] rounded-full bg-[#15050D] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A80D47] whitespace-nowrap cursor-pointer"
                      >
                        Open pass
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
        </>
      )}

      {/* Apple Wallet-Style Digital Membership Pass Modal */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 p-0 sm:items-center sm:p-4"
          onClick={() => setSelectedId(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Member pass details"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#15050D]">Digital Pass</h3>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
                aria-label="Close pass"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Metallic Card Preview with Real QR */}
            {(() => {
              const tier = tierMap[selectedMember.tierId] || tiers[0];
              const v = TIER_VISUALS[selectedMember.tierId];
              return (
                <div
                  className="relative mt-4 overflow-hidden rounded-[24px] p-6"
                  style={{
                    background: v.surface,
                    color: v.textPrimary,
                    boxShadow: '0 24px 50px -24px rgba(20, 4, 12, 0.55)',
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{background: v.sheen}}
                  />
                  <div className="relative z-10 flex items-start justify-between">
                    <div>
                      <p className="text-[11px] font-medium" style={{color: v.textMuted}}>
                        {studioName}
                      </p>
                      <p className="mt-1 font-display text-2xl font-extrabold tracking-[-0.03em]">
                        {tier.name}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {tier.discountPercent}% off
                    </span>
                  </div>

                  <div className="relative z-10 mt-6 flex items-end justify-between gap-4">
                    <div>
                      <p className="font-display text-lg font-bold">{selectedMember.clientName}</p>
                      <button
                        type="button"
                        onClick={() => handleCopyCard(selectedMember.cardNumber)}
                        className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs tabular-nums opacity-85 hover:opacity-100 cursor-pointer"
                      >
                        <span>{selectedMember.cardNumber}</span>
                        <Copy className="h-3 w-3" />
                      </button>
                      <p className="mt-2 text-[11px]" style={{color: v.textMuted}}>
                        Renews {selectedMember.renewsAt} · {selectedMember.visitsUsed} visits
                      </p>
                    </div>
                    {qrDataUrl && (
                      <img
                        src={qrDataUrl}
                        alt={`QR code for ${selectedMember.cardNumber}`}
                        className="h-20 w-20 shrink-0 rounded-xl"
                      />
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Change Tier Control */}
            <div className="mt-5">
              <p className="text-xs font-semibold text-[#5A4250]">Move tier</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-[#F6EFF3] p-1">
                {tiers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      onUpdateMembership(
                        selectedMember.id,
                        {
                          tierId: t.id,
                          monthlyPriceNpr: t.monthlyPriceNpr,
                          creditsTotal: t.monthlyCredits,
                          creditsRemaining: Math.max(selectedMember.creditsRemaining, t.monthlyCredits),
                        },
                        `Moved ${selectedMember.clientName} to ${t.name} tier.`
                      )
                    }
                    className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      selectedMember.tierId === t.id
                        ? 'bg-white text-[#15050D] shadow-sm'
                        : 'text-[#6E5563] hover:text-[#15050D]'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Pass Actions */}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={selectedMember.creditsRemaining <= 0 || selectedMember.status === 'paused'}
                onClick={() => onRedeemCredit(selectedMember.id)}
                className="min-h-[44px] rounded-full bg-[#A80D47] px-4 text-xs font-semibold text-white hover:bg-[#890939] disabled:opacity-40 cursor-pointer"
              >
                Redeem credit ({selectedMember.creditsRemaining})
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                    .toISOString()
                    .slice(0, 10);
                  const t = tierMap[selectedMember.tierId];
                  onUpdateMembership(
                    selectedMember.id,
                    {
                      status: 'active',
                      renewsAt: nextDate,
                      creditsTotal: t.monthlyCredits,
                      creditsRemaining: t.monthlyCredits,
                    },
                    `Renewed ${selectedMember.clientName} (+30 days, credits reset).`
                  );
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-4 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Renew +30d</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateMembership(
                    selectedMember.id,
                    {
                      status: selectedMember.status === 'paused' ? 'active' : 'paused',
                    },
                    selectedMember.status === 'paused'
                      ? `Resumed ${selectedMember.clientName}'s membership.`
                      : `Paused ${selectedMember.clientName}'s membership.`
                  )
                }
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-4 text-xs font-semibold text-[#15050D] hover:bg-[#FAF5F8] cursor-pointer"
              >
                {selectedMember.status === 'paused' ? (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Resume pass</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Pause pass</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleCopyReminder(selectedMember)}
                className="min-h-[44px] rounded-full border border-[#E5D5DF] bg-white px-4 text-xs font-semibold text-[#15050D] hover:bg-[#FAF5F8] cursor-pointer"
              >
                Copy reminder
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enroll Member Modal */}
      {enrollOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 p-0 sm:items-center sm:p-4"
          onClick={() => setEnrollOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Enroll new member"
        >
          <form
            onSubmit={handleEnrollSubmit}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#15050D]">Enroll member</h3>
              <button
                type="button"
                onClick={() => setEnrollOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {clients.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-[#5A4250]">Pick existing client</label>
                <select
                  value={pickClientId}
                  onChange={(e) => handleSelectExistingClient(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-sm focus:border-[#A80D47] focus:outline-none"
                >
                  <option value="">Or type a new client below…</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.phone}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-[#5A4250]">Full name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Guest name"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm focus:border-[#A80D47] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#5A4250]">Phone</label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm focus:border-[#A80D47] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#5A4250]">Select tier</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {tiers.map((t) => {
                  const v = TIER_VISUALS[t.id];
                  const selected = newTier === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setNewTier(t.id)}
                      className={`rounded-2xl p-3 text-left transition-transform cursor-pointer ${
                        selected ? 'ring-2 ring-[#A80D47] ring-offset-1 scale-[1.02]' : 'opacity-85 hover:opacity-100'
                      }`}
                      style={{background: v.surface, color: v.textPrimary}}
                    >
                      <p className="font-display text-xs font-extrabold">{t.name}</p>
                      <p className="mt-1 font-mono text-[11px] font-semibold tabular-nums">
                        {formatNpr(newCycle === 'annual' ? t.annualPriceNpr : t.monthlyPriceNpr)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#5A4250]">Billing cycle</label>
                <select
                  value={newCycle}
                  onChange={(e) => setNewCycle(e.target.value as BillingCycle)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-sm"
                >
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual (2 mo free)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#5A4250]">Payment</label>
                <select
                  value={newPayMethod}
                  onChange={(e) => setNewPayMethod(e.target.value as PaymentMethod)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-sm"
                >
                  <option value="eSewa">eSewa</option>
                  <option value="Fonepay QR">Fonepay QR</option>
                  <option value="Card">Card</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
            </div>

            {formErr && <p className="text-xs font-semibold text-[#B5134D]">{formErr}</p>}

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-full bg-[#A80D47] text-sm font-semibold text-white hover:bg-[#890939] cursor-pointer"
            >
              Issue {tierMap[newTier].name} pass ·{' '}
              {formatNpr(
                newCycle === 'annual'
                  ? tierMap[newTier].annualPriceNpr
                  : tierMap[newTier].monthlyPriceNpr
              )}
            </button>
          </form>
        </div>
      )}

      {/* Edit Tier Config Modal */}
      {editingTier && tierDraft && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 p-0 sm:items-center sm:p-4"
          onClick={() => setEditingTier(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingTier.name} tier`}
        >
          <form
            onSubmit={handleSaveTier}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-4 rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#15050D]">
                Customize {editingTier.name} tier
              </h3>
              <button
                type="button"
                onClick={() => setEditingTier(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5A4250]">Tagline</label>
              <input
                type="text"
                value={tierDraft.tagline}
                onChange={(e) => setTierDraft({...tierDraft, tagline: e.target.value})}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm focus:border-[#A80D47] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#5A4250]">NPR / mo</label>
                <input
                  type="number"
                  min={0}
                  value={tierDraft.monthlyPriceNpr}
                  onChange={(e) =>
                    setTierDraft({
                      ...tierDraft,
                      monthlyPriceNpr: Number(e.target.value) || 0,
                      annualPriceNpr: (Number(e.target.value) || 0) * 10,
                    })
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm tabular-nums focus:border-[#A80D47] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#5A4250]">Discount %</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={tierDraft.discountPercent}
                  onChange={(e) =>
                    setTierDraft({...tierDraft, discountPercent: Number(e.target.value) || 0})
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm tabular-nums focus:border-[#A80D47] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#5A4250]">Credits / mo</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={tierDraft.monthlyCredits}
                  onChange={(e) =>
                    setTierDraft({...tierDraft, monthlyCredits: Number(e.target.value) || 0})
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm tabular-nums focus:border-[#A80D47] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5A4250]">Included perks</label>
              <div className="mt-1.5 space-y-2">
                {tierDraft.perks.map((perk, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={perk}
                    onChange={(e) => {
                      const next = [...tierDraft.perks];
                      next[idx] = e.target.value;
                      setTierDraft({...tierDraft, perks: next});
                    }}
                    className="min-h-[40px] w-full rounded-xl border border-[#E2D6DE] px-3 text-xs focus:border-[#A80D47] focus:outline-none"
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="min-h-[46px] w-full rounded-full bg-[#15050D] text-sm font-semibold text-white hover:bg-[#A80D47] cursor-pointer"
            >
              Save {editingTier.name} tier
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
