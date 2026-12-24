import React, {useMemo, useState} from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ShieldCheck,
  X,
} from 'lucide-react';
import {LoanApplication, LoanMultiplier, LoanStatus} from '../types';
import {formatNpr} from '../data/studioData';

interface LoansViewProps {
  studioName: string;
  defaultApplicantName: string;
  defaultPhone: string;
  defaultPan: string;
  activeInvoicesCount: number;
  invoicesRevenueNpr: number;
  vatCollectedNpr: number;
  membershipsMrrNpr: number;
  activeMembersCount: number;
  academyCollectedNpr: number;
  completedAppointmentsCount: number;
  applications: LoanApplication[];
  onSubmitApplication: (app: LoanApplication) => void;
  onNotify: (msg: string) => void;
}

const PARTNER_BANK = 'Global IME Bank';

interface TierConfig {
  multiplier: LoanMultiplier;
  shortTitle: string;
  subtitle: string;
  fixedCapNpr: number;
  bankRatePct: number;
  poliShareRatePct: number;
}

const LOAN_TIERS: TierConfig[] = [
  {
    multiplier: 1,
    shortTitle: '1× Revenue',
    subtitle: 'Working capital · PAN & active billing',
    fixedCapNpr: 1_500_000,
    bankRatePct: 9.5,
    poliShareRatePct: 2.5,
  },
  {
    multiplier: 2,
    shortTitle: '2× Revenue',
    subtitle: 'Growth line · Consistent QR deposits',
    fixedCapNpr: 3_000_000,
    bankRatePct: 9.0,
    poliShareRatePct: 2.5,
  },
  {
    multiplier: 3,
    shortTitle: '3× Revenue',
    subtitle: 'Flagship line · Repeat clients & memberships',
    fixedCapNpr: 5_000_000,
    bankRatePct: 8.5,
    poliShareRatePct: 2.5,
  },
];

const TENURE_OPTIONS = [6, 12, 18, 24, 36];

const PURPOSE_OPTIONS = [
  'Nail stations, UV lamps & styling chairs',
  'Second branch / studio expansion',
  'Gel polish, consumables & retail stock',
  'Academy lab & artist kits',
  'Working capital & payroll bridge',
];

function calcReducingEmi(principal: number, annualRatePct: number, months: number) {
  if (principal <= 0 || months <= 0) {
    return {emi: 0, totalRepayable: 0, totalInterest: 0};
  }
  const r = annualRatePct / 12 / 100;
  if (r === 0) {
    return {
      emi: Math.round(principal / months),
      totalRepayable: Math.round(principal),
      totalInterest: 0,
    };
  }
  const factor = Math.pow(1 + r, months);
  const emi = (principal * r * factor) / (factor - 1);
  const totalRepayable = emi * months;
  return {
    emi: Math.round(emi),
    totalRepayable: Math.round(totalRepayable),
    totalInterest: Math.round(totalRepayable - principal),
  };
}

function statusMeta(status: LoanStatus) {
  switch (status) {
    case 'disbursed':
      return {label: 'Disbursed', color: 'text-[#15803D]'};
    case 'pre_approved':
      return {label: 'Pre-approved', color: 'text-[#0284C7]'};
    case 'under_review':
      return {label: 'Under review', color: 'text-[#B45309]'};
    default:
      return {label: 'Initiated', color: 'text-[#A80D47]'};
  }
}

export const LoansView: React.FC<LoansViewProps> = ({
  studioName,
  defaultApplicantName,
  defaultPhone,
  defaultPan,
  activeInvoicesCount,
  invoicesRevenueNpr,
  vatCollectedNpr,
  membershipsMrrNpr,
  activeMembersCount,
  academyCollectedNpr,
  completedAppointmentsCount,
  applications,
  onSubmitApplication,
  onNotify,
}) => {
  const [selectedMultiplier, setSelectedMultiplier] = useState<LoanMultiplier>(2);
  const [tenureMonths, setTenureMonths] = useState<number>(12);
  const [purpose, setPurpose] = useState<string>(PURPOSE_OPTIONS[0]);
  const [showProof, setShowProof] = useState(false);

  // Slide-over / Modal confirmation drawer keeps primary screen calm & uncluttered
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applicantName, setApplicantName] = useState(defaultApplicantName);
  const [contactPhone, setContactPhone] = useState(defaultPhone);
  const [panNumber, setPanNumber] = useState(defaultPan);
  const [consentChecked, setConsentChecked] = useState(false);

  const rawMonthlyRevenue =
    invoicesRevenueNpr + membershipsMrrNpr + academyCollectedNpr;
  const isBaselineDemo = rawMonthlyRevenue < 50_000;
  const verifiedMonthlyRevenue = isBaselineDemo ? 120_000 : rawMonthlyRevenue;

  const activeTier =
    LOAN_TIERS.find((t) => t.multiplier === selectedMultiplier) ?? LOAN_TIERS[1];

  const eligibleLimitNpr = Math.max(
    50_000,
    Math.min(verifiedMonthlyRevenue * activeTier.multiplier, activeTier.fixedCapNpr)
  );

  const [requestedAmount, setRequestedAmount] = useState<number>(
    Math.round((eligibleLimitNpr * 0.65) / 5_000) * 5_000
  );
  const clampedRequested = Math.max(
    25_000,
    Math.min(requestedAmount, eligibleLimitNpr)
  );

  const totalRatePct = Number(
    (activeTier.bankRatePct + activeTier.poliShareRatePct).toFixed(2)
  );

  const quote = useMemo(() => {
    const base = calcReducingEmi(clampedRequested, totalRatePct, tenureMonths);
    const bankShare = Math.round(
      (base.totalInterest * activeTier.bankRatePct) / totalRatePct
    );
    const poliShare = Math.max(0, base.totalInterest - bankShare);
    const bankPct =
      base.totalInterest > 0 ? Math.round((bankShare / base.totalInterest) * 100) : 78;
    return {...base, bankShare, poliShare, bankPct};
  }, [clampedRequested, totalRatePct, tenureMonths, activeTier.bankRatePct]);

  const handleSelectTier = (m: LoanMultiplier) => {
    setSelectedMultiplier(m);
    const tier = LOAN_TIERS.find((t) => t.multiplier === m)!;
    const cap = Math.min(verifiedMonthlyRevenue * tier.multiplier, tier.fixedCapNpr);
    setRequestedAmount((prev) => Math.min(cap, Math.max(25_000, prev)));
  };

  const applyPreset = (ratio: number) => {
    const val = Math.round((eligibleLimitNpr * ratio) / 5_000) * 5_000;
    setRequestedAmount(Math.max(25_000, Math.min(eligibleLimitNpr, val)));
  };

  const handleCopySummary = (app?: LoanApplication) => {
    const text = app
      ? `${PARTNER_BANK} Loan Packet (${app.refCode})\nStudio: ${studioName} · PAN: ${app.panNumber}\nVerified Monthly Revenue: ${formatNpr(app.verifiedMonthlyRevenueNpr)}\nTier: ${app.multiplier}× (Limit: ${formatNpr(app.eligibleLimitNpr)})\nAmount: ${formatNpr(app.requestedAmountNpr)} · Tenure: ${app.tenureMonths} months\nRate: ${app.annualInterestRatePct}% p.a. (${app.bankRatePct}% ${PARTNER_BANK} + ${app.poliShareRatePct}% Poli)\nEMI: ${formatNpr(app.monthlyEmiNpr)}/mo · Poli Share: ${formatNpr(app.poliInterestShareNpr)}`
      : `${PARTNER_BANK} Pre-Qualification Summary\nStudio: ${studioName} · PAN: ${panNumber}\nVerified Monthly Revenue: ${formatNpr(verifiedMonthlyRevenue)}\nSelected Tier: ${activeTier.multiplier}× · Max Limit: ${formatNpr(eligibleLimitNpr)}\nRequested: ${formatNpr(clampedRequested)} for ${tenureMonths} months\nRate: ${totalRatePct.toFixed(1)}% p.a. (${activeTier.bankRatePct}% ${PARTNER_BANK} + ${activeTier.poliShareRatePct}% Poli)\nEst. EMI: ${formatNpr(quote.emi)}/mo`;
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    onNotify('Loan summary copied');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentChecked) return;
    const refCode = `GIME-POLI-${Math.floor(1000 + Math.random() * 9000)}`;
    const app: LoanApplication = {
      id: `loan-${Date.now()}`,
      refCode,
      partnerBank: PARTNER_BANK,
      applicantName: applicantName.trim() || defaultApplicantName,
      contactPhone: contactPhone.trim() || defaultPhone,
      panNumber: panNumber.trim() || defaultPan,
      multiplier: activeTier.multiplier,
      verifiedMonthlyRevenueNpr: verifiedMonthlyRevenue,
      eligibleLimitNpr,
      requestedAmountNpr: clampedRequested,
      tenureMonths,
      annualInterestRatePct: totalRatePct,
      bankRatePct: activeTier.bankRatePct,
      poliShareRatePct: activeTier.poliShareRatePct,
      monthlyEmiNpr: quote.emi,
      totalInterestNpr: quote.totalInterest,
      bankInterestShareNpr: quote.bankShare,
      poliInterestShareNpr: quote.poliShare,
      totalRepayableNpr: quote.totalRepayable,
      purpose,
      status: 'submitted',
      submittedAt: new Date().toISOString(),
    };
    onSubmitApplication(app);
    setConsentChecked(false);
    setApplyModalOpen(false);
  };

  const proofItems = [
    {label: 'Active IRD invoices', value: `${activeInvoicesCount} · ${formatNpr(invoicesRevenueNpr)}`},
    {label: '13% VAT reported', value: formatNpr(vatCollectedNpr)},
    {label: 'Membership MRR', value: `${activeMembersCount} active · ${formatNpr(membershipsMrrNpr)}`},
    {label: 'Academy tuition collected', value: formatNpr(academyCollectedNpr)},
    {label: 'Completed studio visits', value: `${completedAppointmentsCount} visits`},
    {label: 'Registered PAN', value: panNumber || defaultPan},
  ];

  return (
    <div className="space-y-8 pb-12">
      {/* Executive Capital Hero — single focal anchor inspired by Stripe Capital */}
      <section
        className="overflow-hidden rounded-[28px] px-6 py-8 text-white sm:px-9 sm:py-10"
        style={{
          background:
            'linear-gradient(135deg, #210513 0%, #58072E 58%, #98104B 100%)',
        }}
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-medium text-white/75">
              <Building2 className="h-3.5 w-3.5 text-[#FFA8CB]" />
              <span>Capital · Partnered with {PARTNER_BANK}</span>
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.035em] text-white sm:text-5xl tabular-nums">
              {formatNpr(eligibleLimitNpr)}
            </h1>
            <p className="mt-2 text-sm text-white/80">
              Pre-qualified studio credit limit based on{' '}
              <span className="font-semibold text-white tabular-nums">
                {formatNpr(verifiedMonthlyRevenue)}/mo
              </span>{' '}
              {isBaselineDemo ? 'demo revenue' : 'verified sales'} × {activeTier.multiplier}
              <span aria-hidden="true"> · </span>
              Fixed cap {formatNpr(activeTier.fixedCapNpr)}
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            {/* Segmented multiplier toggle */}
            <div className="inline-flex rounded-full bg-white/12 p-1 backdrop-blur-sm">
              {LOAN_TIERS.map((tier) => {
                const active = tier.multiplier === selectedMultiplier;
                return (
                  <button
                    key={tier.multiplier}
                    type="button"
                    onClick={() => handleSelectTier(tier.multiplier)}
                    className={`min-h-[38px] rounded-full px-4 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#2A0518] shadow-sm'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {tier.multiplier}× Rev
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => handleCopySummary()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/25 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy packet</span>
            </button>
          </div>
        </div>
      </section>

      {/* Clean 2-Column Workspace (no nested box soup) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Calm Amount & Tenure Configurator */}
        <section className="space-y-8 lg:col-span-7">
          {/* Amount */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label
                htmlFor="loan-slider-input"
                className="text-sm font-semibold text-[#5E3A50]"
              >
                How much capital do you need?
              </label>
              <span className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#15050D] tabular-nums">
                {formatNpr(clampedRequested)}
              </span>
            </div>

            <input
              id="loan-slider-input"
              type="range"
              min={25_000}
              max={eligibleLimitNpr}
              step={5_000}
              value={clampedRequested}
              onChange={(e) => setRequestedAmount(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#EFE2EA] accent-[#A80D47]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#7A5C6E] tabular-nums">
                Min Rs. 25,000 · Max {formatNpr(eligibleLimitNpr)}
              </span>
              <div className="flex items-center gap-1.5">
                {[
                  {label: '25%', ratio: 0.25},
                  {label: '50%', ratio: 0.5},
                  {label: '75%', ratio: 0.75},
                  {label: 'Max', ratio: 1},
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset.ratio)}
                    className="min-h-[30px] rounded-full bg-[#F5EDF2] px-3 text-xs font-semibold text-[#4D3041] transition-colors hover:bg-[#EADAE4] hover:text-[#15050D] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Payback period */}
          <div className="space-y-3 border-t border-[#EFE2EA] pt-7">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-[#5E3A50]">Payback period</p>
              <span className="text-xs text-[#7A5C6E]">{activeTier.subtitle}</span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {TENURE_OPTIONS.map((m) => {
                const active = tenureMonths === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTenureMonths(m)}
                    className={`flex min-h-[46px] flex-col items-center justify-center rounded-2xl border text-xs font-bold transition-all cursor-pointer tabular-nums ${
                      active
                        ? 'border-[#15050D] bg-[#15050D] text-white'
                        : 'border-[#E9DCE4] bg-white text-[#3C2232] hover:border-[#A80D47]'
                    }`}
                  >
                    <span>{m} mo</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Purpose */}
          <div className="space-y-2.5 border-t border-[#EFE2EA] pt-7">
            <label htmlFor="loan-purpose" className="block text-sm font-semibold text-[#5E3A50]">
              Primary use of funds
            </label>
            <select
              id="loan-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="min-h-[46px] w-full rounded-2xl border border-[#E5D5DF] bg-white px-4 text-sm font-medium text-[#15050D] focus:border-[#A80D47] focus:outline-none"
            >
              {PURPOSE_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Visual Interest Split Bar */}
          <div className="space-y-3 border-t border-[#EFE2EA] pt-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-[#5E3A50]">
                Transparent interest split
              </p>
              <span className="text-xs font-semibold text-[#15050D] tabular-nums">
                {totalRatePct.toFixed(1)}% p.a. reducing balance
              </span>
            </div>

            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#F3E9EF]">
              <div
                className="h-full bg-[#1E0815] transition-all duration-300"
                style={{width: `${quote.bankPct}%`}}
              />
              <div
                className="h-full bg-[#C71B62] transition-all duration-300"
                style={{width: `${100 - quote.bankPct}%`}}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#1E0815]" />
                <span className="text-[#5E3A50]">
                  {PARTNER_BANK} ({activeTier.bankRatePct}%)
                </span>
                <span className="font-bold text-[#15050D] tabular-nums">
                  {formatNpr(quote.bankShare)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#C71B62]" />
                <span className="text-[#5E3A50]">
                  Poli partner share ({activeTier.poliShareRatePct}%)
                </span>
                <span className="font-bold text-[#A80D47] tabular-nums">
                  {formatNpr(quote.poliShare)}
                </span>
              </div>
            </div>
          </div>

          {/* Collapsible Verified Proof */}
          <div className="border-t border-[#EFE2EA] pt-5">
            <button
              type="button"
              onClick={() => setShowProof((v) => !v)}
              className="flex w-full items-center justify-between py-1 text-left text-sm font-semibold text-[#15050D] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                <span>6 verified revenue signals attached</span>
              </span>
              {showProof ? (
                <ChevronUp className="h-4 w-4 text-[#7A5C6E]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#7A5C6E]" />
              )}
            </button>

            {showProof && (
              <dl className="mt-3 divide-y divide-[#F2E9EE] text-xs">
                {proofItems.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between py-2.5"
                  >
                    <dt className="text-[#6E5563]">{item.label}</dt>
                    <dd className="font-semibold text-[#15050D] tabular-nums">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>

        {/* Right: Single Elevated Summary Card */}
        <aside className="lg:col-span-5">
          <div className="sticky top-6 space-y-6 rounded-[28px] border border-[#EFE2EA] bg-white p-6 shadow-[0_18px_46px_-28px_rgba(88,7,46,0.22)] sm:p-7">
            <div>
              <p className="text-xs font-medium text-[#7A5C6E]">
                Monthly repayment estimate
              </p>
              <p className="mt-1 font-display text-4xl font-extrabold tracking-[-0.035em] text-[#15050D] tabular-nums">
                {formatNpr(quote.emi)}
                <span className="ml-1 text-base font-medium text-[#7A5C6E]">/mo</span>
              </p>
              <p className="mt-1 text-xs text-[#6E5563]">
                {tenureMonths} fixed payments · {totalRatePct.toFixed(1)}% annual rate
              </p>
            </div>

            <dl className="space-y-3 border-y border-[#F2E9EE] py-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#6E5563]">Principal</dt>
                <dd className="font-semibold text-[#15050D] tabular-nums">
                  {formatNpr(clampedRequested)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6E5563]">Total interest</dt>
                <dd className="font-semibold text-[#15050D] tabular-nums">
                  {formatNpr(quote.totalInterest)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6E5563]">Poli partner earnings</dt>
                <dd className="font-semibold text-[#A80D47] tabular-nums">
                  {formatNpr(quote.poliShare)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#F6EEF2] pt-3 text-base font-extrabold text-[#15050D]">
                <dt>Total repayable</dt>
                <dd className="tabular-nums">{formatNpr(quote.totalRepayable)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => setApplyModalOpen(true)}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#A80D47] px-6 text-sm font-bold text-white shadow-[0_14px_28px_-12px_rgba(168,13,71,0.5)] transition-all hover:-translate-y-0.5 hover:bg-[#890939] cursor-pointer"
            >
              <span>Review &amp; apply with {PARTNER_BANK}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="flex items-start gap-2 text-xs leading-relaxed text-[#7A5C6E]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
              <span>
                Preview mode: saves a non-binding referral packet locally. Final underwriting and disbursement are handled by {PARTNER_BANK}.
              </span>
            </p>
          </div>
        </aside>
      </div>

      {/* Initiated Applications Ledger */}
      <section className="space-y-3 border-t border-[#EFE2EA] pt-7">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold text-[#15050D]">
            Initiated applications
          </h2>
          <span className="text-xs font-medium text-[#7A5C6E] tabular-nums">
            {applications.length} total
          </span>
        </div>

        {applications.length === 0 ? (
          <p className="text-sm text-[#6E5563]">
            No applications yet. Adjust the slider above and review your offer to generate a {PARTNER_BANK} packet.
          </p>
        ) : (
          <div className="divide-y divide-[#EFE2EA]">
            {applications.map((app) => {
              const status = statusMeta(app.status);
              return (
                <div
                  key={app.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm">
                      <span className="font-mono font-bold text-[#15050D] tabular-nums">
                        {app.refCode}
                      </span>
                      <span className="text-[#DCCDD6]">·</span>
                      <span className={`font-semibold ${status.color}`}>
                        {status.label}
                      </span>
                      <span className="text-[#DCCDD6]">·</span>
                      <span className="text-xs text-[#6E5563]">
                        {app.multiplier}× tier · {app.tenureMonths} mo
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#6E5563] tabular-nums">
                      {app.purpose} · EMI {formatNpr(app.monthlyEmiNpr)}/mo · Poli share {formatNpr(app.poliInterestShareNpr)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-4">
                    <span className="font-display text-base font-extrabold text-[#15050D] tabular-nums">
                      {formatNpr(app.requestedAmountNpr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopySummary(app)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-3.5 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean Focused Application Modal */}
      {applyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm loan application"
          onClick={() => setApplyModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-5 rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] sm:p-7"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#A80D47]">{PARTNER_BANK}</p>
                <h2 className="mt-0.5 font-display text-xl font-extrabold text-[#15050D] tabular-nums">
                  {formatNpr(clampedRequested)} · {tenureMonths} mo
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setApplyModalOpen(false)}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#7A5C6E] hover:bg-[#F5EDF2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4D3041]">
                  Authorized applicant
                </label>
                <input
                  type="text"
                  required
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E5D5DF] px-3.5 text-sm focus:border-[#A80D47] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D3041]">
                    Mobile number
                  </label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5D5DF] px-3 font-mono text-xs focus:border-[#A80D47] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D3041]">
                    Studio PAN
                  </label>
                  <input
                    type="text"
                    required
                    value={panNumber}
                    onChange={(e) => setPanNumber(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5D5DF] px-3 font-mono text-xs focus:border-[#A80D47] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[#5E3A50]">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#A80D47]"
              />
              <span>
                Share verified monthly revenue ({formatNpr(verifiedMonthlyRevenue)}), active invoices, and PAN with {PARTNER_BANK} to initiate this credit review.
              </span>
            </label>

            <button
              type="submit"
              disabled={!consentChecked}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#A80D47] text-sm font-bold text-white transition-colors hover:bg-[#890939] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Submit application packet</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
