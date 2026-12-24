import React, {useMemo, useState} from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  BillingCycle,
  InsuranceBundleId,
  InsurancePolicyRequest,
  InsuranceStatus,
} from '../types';
import {formatNpr} from '../data/studioData';

interface InsuranceViewProps {
  studioName: string;
  defaultApplicantName: string;
  defaultPhone: string;
  defaultPan: string;
  inventoryAssetValueNpr: number;
  signedConsentsCount: number;
  teamCount: number;
  academyStudentsCount: number;
  latestLoanAmountNpr: number;
  monthlyBookingsCount: number;
  policyRequests: InsurancePolicyRequest[];
  onSubmitPolicyRequest: (req: InsurancePolicyRequest) => void;
  onNotify: (msg: string) => void;
}

const PARTNER_INSURER = 'Licensed Partner Insurer (Preview)';
const PLATFORM_ADMIN_FEE_ANNUAL = 1_500;

interface BundleDef {
  id: InsuranceBundleId;
  title: string;
  shortLabel: string;
  summary: string;
  basisLine: string;
  sumInsuredNpr: number;
  annualPremiumNpr: number;
  commissionPct: number;
}

function statusMeta(status: InsuranceStatus) {
  switch (status) {
    case 'active_cover':
      return {label: 'Active cover', color: 'text-[#15803D]'};
    case 'under_review':
      return {label: 'Under review', color: 'text-[#B45309]'};
    default:
      return {label: 'Quote saved', color: 'text-[#A80D47]'};
  }
}

export const InsuranceView: React.FC<InsuranceViewProps> = ({
  studioName,
  defaultApplicantName,
  defaultPhone,
  defaultPan,
  inventoryAssetValueNpr,
  signedConsentsCount,
  teamCount,
  academyStudentsCount,
  latestLoanAmountNpr,
  monthlyBookingsCount,
  policyRequests,
  onSubmitPolicyRequest,
  onNotify,
}) => {
  const [selectedIds, setSelectedIds] = useState<InsuranceBundleId[]>([
    'studio_equipment',
    'treatment_liability',
    'loan_shield',
  ]);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('annual');
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [applicantName, setApplicantName] = useState(defaultApplicantName);
  const [contactPhone, setContactPhone] = useState(defaultPhone);
  const [panNumber, setPanNumber] = useState(defaultPan);
  const [authorized, setAuthorized] = useState(false);

  const consentDiscountEligible = signedConsentsCount > 0;
  const groupHeadcount = Math.max(4, teamCount + academyStudentsCount);
  const loanCoverPrincipal =
    latestLoanAmountNpr > 0 ? latestLoanAmountNpr : 500_000;
  const studioAssetSum = Math.max(
    450_000,
    Math.round((inventoryAssetValueNpr + 350_000) / 10_000) * 10_000
  );
  const estBookingsPerYear = Math.max(120, monthlyBookingsCount * 12);

  const bundles: BundleDef[] = useMemo(() => {
    const liabilityBase = 14_500;
    const liabilityPremium = consentDiscountEligible
      ? Math.round(liabilityBase * 0.88)
      : liabilityBase;

    return [
      {
        id: 'loan_shield',
        title: 'Loan Protection Shield',
        shortLabel: 'Loan Shield',
        summary:
          'Clears remaining Global IME Bank EMIs in case of death or permanent disability.',
        basisLine:
          latestLoanAmountNpr > 0
            ? 'Synced to your active loan request'
            : 'Baseline studio loan line',
        sumInsuredNpr: loanCoverPrincipal,
        annualPremiumNpr: Math.max(4_200, Math.round(loanCoverPrincipal * 0.0085)),
        commissionPct: 12,
      },
      {
        id: 'studio_equipment',
        title: 'Studio, Chairs & Stock Cover',
        shortLabel: 'Equipment & Stock',
        summary:
          'Fire, theft, and surge protection for nail bars, UV lamps, laser tools, and gel inventory.',
        basisLine: `Inventory ${formatNpr(inventoryAssetValueNpr)} + fit-out`,
        sumInsuredNpr: studioAssetSum,
        annualPremiumNpr: Math.max(6_500, Math.round(studioAssetSum * 0.011)),
        commissionPct: 10,
      },
      {
        id: 'treatment_liability',
        title: 'Treatment & Reaction Liability',
        shortLabel: 'Liability',
        summary:
          'Covers allergic reaction or accidental injury claims for nail, lash, brow, and facial services.',
        basisLine: consentDiscountEligible
          ? `${signedConsentsCount} signed consents · 12% discount active`
          : 'Collect check-in consent to unlock 12% off',
        sumInsuredNpr: 1_000_000,
        annualPremiumNpr: liabilityPremium,
        commissionPct: 11,
      },
      {
        id: 'staff_academy_group',
        title: 'Stylist & Academy Micro-Cover',
        shortLabel: 'Team & Academy',
        summary:
          'Accidental medical and micro-term cover for nail techs, receptionists, and students.',
        basisLine: `${groupHeadcount} covered (${teamCount} team · ${academyStudentsCount} students)`,
        sumInsuredNpr: groupHeadcount * 100_000,
        annualPremiumNpr: groupHeadcount * 950,
        commissionPct: 10,
      },
      {
        id: 'booking_cancellation',
        title: 'Bridal & Appointment Shield',
        shortLabel: 'Booking Shield',
        summary:
          'Small per-booking cancellation protection for bridal glam and high-ticket gel sessions.',
        basisLine: `Est. ${estBookingsPerYear} bookings/yr`,
        sumInsuredNpr: estBookingsPerYear * 2_500,
        annualPremiumNpr: estBookingsPerYear * 45,
        commissionPct: 15,
      },
    ];
  }, [
    academyStudentsCount,
    consentDiscountEligible,
    estBookingsPerYear,
    groupHeadcount,
    inventoryAssetValueNpr,
    latestLoanAmountNpr,
    loanCoverPrincipal,
    signedConsentsCount,
    studioAssetSum,
    teamCount,
  ]);

  const activeBundles = bundles.filter((b) => selectedIds.includes(b.id));

  const totals = useMemo(() => {
    const sumInsured = activeBundles.reduce((s, b) => s + b.sumInsuredNpr, 0);
    const annualPremium = activeBundles.reduce(
      (s, b) => s + b.annualPremiumNpr,
      0
    );
    const commissionAnnual = activeBundles.reduce(
      (s, b) => s + Math.round((b.annualPremiumNpr * b.commissionPct) / 100),
      0
    );
    const weightedPct =
      annualPremium > 0
        ? Number(((commissionAnnual / annualPremium) * 100).toFixed(1))
        : 0;
    const platformFeeAnnual =
      activeBundles.length > 0 ? PLATFORM_ADMIN_FEE_ANNUAL : 0;
    const billedPremium =
      billingCycle === 'annual'
        ? annualPremium
        : Math.round((annualPremium / 12) * 1.04);

    return {
      sumInsured,
      annualPremium,
      billedPremium,
      commissionAnnual,
      weightedPct,
      platformFeeAnnual,
      totalPoliEarningsAnnual: commissionAnnual + platformFeeAnnual,
    };
  }, [activeBundles, billingCycle]);

  const toggleBundle = (id: InsuranceBundleId) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCopyPacket = (req?: InsurancePolicyRequest) => {
    const text = req
      ? `Poli Insurance Packet (${req.refCode})\nStudio: ${studioName} · PAN: ${req.panNumber}\nCovers: ${req.selectedBundles.join(', ')}\nTotal Sum Insured: ${formatNpr(req.totalSumInsuredNpr)}\nPremium: ${formatNpr(req.billedPremiumNpr)} (${req.billingCycle})\nEst. Poli Earnings: ${formatNpr(req.poliCommissionNpr + req.platformFeeNpr)}/yr`
      : `Poli Insurance Quote Preview\nStudio: ${studioName} · PAN: ${panNumber}\nCovers: ${activeBundles.map((b) => b.shortLabel).join(', ') || 'None'}\nTotal Sum Insured: ${formatNpr(totals.sumInsured)}\nPremium: ${formatNpr(totals.billedPremium)} (${billingCycle})\nEst. Poli Earnings: ${formatNpr(totals.totalPoliEarningsAnnual)}/yr`;
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    onNotify('Insurance quote copied');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorized || activeBundles.length === 0) return;
    onSubmitPolicyRequest({
      id: `ins-${Date.now()}`,
      refCode: `POLI-INS-${Math.floor(1000 + Math.random() * 9000)}`,
      partnerInsurer: PARTNER_INSURER,
      applicantName: applicantName.trim() || defaultApplicantName,
      contactPhone: contactPhone.trim() || defaultPhone,
      panNumber: panNumber.trim() || defaultPan,
      billingCycle,
      selectedBundles: activeBundles.map((b) => b.id),
      totalSumInsuredNpr: totals.sumInsured,
      annualPremiumNpr: totals.annualPremium,
      billedPremiumNpr: totals.billedPremium,
      partnerCommissionPct: totals.weightedPct,
      poliCommissionNpr: totals.commissionAnnual,
      platformFeeNpr: totals.platformFeeAnnual,
      consentDiscountApplied:
        consentDiscountEligible &&
        activeBundles.some((b) => b.id === 'treatment_liability'),
      status: 'quote_requested',
      submittedAt: new Date().toISOString(),
    });
    setAuthorized(false);
    setQuoteModalOpen(false);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Executive Protection Hero */}
      <section
        className="overflow-hidden rounded-[28px] px-6 py-8 text-white sm:px-9 sm:py-10"
        style={{
          background:
            'linear-gradient(135deg, #1E0714 0%, #4D082B 58%, #8F1148 100%)',
        }}
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-medium text-white/75">
              <ShieldCheck className="h-3.5 w-3.5 text-[#6EE7B7]" />
              <span>Studio Protection · Embedded partner preview</span>
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.035em] text-white sm:text-5xl tabular-nums">
              {formatNpr(totals.sumInsured)}
            </h1>
            <p className="mt-2 text-sm text-white/80">
              Combined protection across {activeBundles.length} active cover
              {activeBundles.length === 1 ? '' : 's'}
              <span aria-hidden="true"> · </span>
              {consentDiscountEligible
                ? '12% consent-form discount unlocked'
                : 'Sign check-in consent to save 12%'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-full bg-white/12 p-1 backdrop-blur-sm">
              {(['annual', 'monthly'] as BillingCycle[]).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={`min-h-[38px] rounded-full px-4 text-xs font-bold transition-all cursor-pointer ${
                    billingCycle === cycle
                      ? 'bg-white text-[#2A0518] shadow-sm'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {cycle === 'annual' ? 'Annual' : 'Monthly'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleCopyPacket()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/25 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/10 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy quote</span>
            </button>
          </div>
        </div>
      </section>

      {/* Clean 2-Column Protection Builder */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Calm Hairline Coverage Switches */}
        <section className="lg:col-span-7">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-bold text-[#15050D]">
              Build your protection plan
            </h2>
            <span className="text-xs text-[#7A5C6E]">
              Toggle covers to update your quote
            </span>
          </div>

          <div className="divide-y divide-[#EFE2EA] border-y border-[#EFE2EA]">
            {bundles.map((bundle) => {
              const enabled = selectedIds.includes(bundle.id);
              const price =
                billingCycle === 'annual'
                  ? bundle.annualPremiumNpr
                  : Math.round((bundle.annualPremiumNpr / 12) * 1.04);

              return (
                <div
                  key={bundle.id}
                  onClick={() => toggleBundle(bundle.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleBundle(bundle.id);
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between gap-4 py-5 transition-opacity hover:opacity-100"
                  style={{opacity: enabled ? 1 : 0.62}}
                >
                  <div className="flex min-w-0 items-start gap-4">
                    {/* Tactile iOS-style switch */}
                    <span
                      aria-hidden="true"
                      className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        enabled ? 'bg-[#A80D47]' : 'bg-[#DDD0D8]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                          enabled ? 'translate-x-5.5' : 'translate-x-1'
                        }`}
                      />
                    </span>

                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#15050D]">
                        {bundle.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#6E5563]">
                        {bundle.summary}
                      </p>
                      <p className="mt-1.5 text-xs text-[#7A5C6E] tabular-nums">
                        Cover {formatNpr(bundle.sumInsuredNpr)} · {bundle.basisLine}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-display text-base font-extrabold text-[#15050D] tabular-nums">
                      {formatNpr(price)}
                    </p>
                    <p className="text-[11px] text-[#7A5C6E] tabular-nums">
                      /{billingCycle === 'annual' ? 'yr' : 'mo'} · {bundle.commissionPct}% fee
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Single Elevated Quote Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-6 space-y-6 rounded-[28px] border border-[#EFE2EA] bg-white p-6 shadow-[0_18px_46px_-28px_rgba(88,7,46,0.22)] sm:p-7">
            <div>
              <p className="text-xs font-medium text-[#7A5C6E]">
                Estimated {billingCycle} premium
              </p>
              <p className="mt-1 font-display text-4xl font-extrabold tracking-[-0.035em] text-[#15050D] tabular-nums">
                {formatNpr(totals.billedPremium)}
                <span className="ml-1 text-base font-medium text-[#7A5C6E]">
                  /{billingCycle === 'annual' ? 'yr' : 'mo'}
                </span>
              </p>
              <p className="mt-1 text-xs text-[#6E5563]">
                Covers {activeBundles.length} of {bundles.length} studio risk lines
              </p>
            </div>

            <dl className="space-y-3 border-y border-[#F2E9EE] py-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#6E5563]">Total sum insured</dt>
                <dd className="font-semibold text-[#15050D] tabular-nums">
                  {formatNpr(totals.sumInsured)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6E5563]">Partner commission</dt>
                <dd className="font-semibold text-[#A80D47] tabular-nums">
                  {formatNpr(totals.commissionAnnual)}/yr ({totals.weightedPct}%)
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6E5563]">Platform admin fee</dt>
                <dd className="font-semibold text-[#15050D] tabular-nums">
                  {formatNpr(totals.platformFeeAnnual)}/yr
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#F6EEF2] pt-3 text-base font-extrabold text-[#15050D]">
                <dt>Poli annual revenue</dt>
                <dd className="text-[#A80D47] tabular-nums">
                  {formatNpr(totals.totalPoliEarningsAnnual)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              disabled={activeBundles.length === 0}
              onClick={() => setQuoteModalOpen(true)}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#A80D47] px-6 text-sm font-bold text-white shadow-[0_14px_28px_-12px_rgba(168,13,71,0.5)] transition-all hover:-translate-y-0.5 hover:bg-[#890939] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <span>Request partner quote</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="text-xs leading-relaxed text-[#7A5C6E]">
              Poli does not underwrite risk directly. Live distribution runs through a licensed insurer or corporate agent complying with <strong className="text-[#3C2232]">Nepal Insurance Authority</strong> commission caps and digital payment rules.
            </p>
          </div>
        </aside>
      </div>

      {/* Saved Quote Requests */}
      <section className="space-y-3 border-t border-[#EFE2EA] pt-7">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold text-[#15050D]">
            Saved quote requests
          </h2>
          <span className="text-xs font-medium text-[#7A5C6E] tabular-nums">
            {policyRequests.length} total
          </span>
        </div>

        {policyRequests.length === 0 ? (
          <p className="text-sm text-[#6E5563]">
            No quote requests yet. Toggle your covers above and request a partner quote.
          </p>
        ) : (
          <div className="divide-y divide-[#EFE2EA]">
            {policyRequests.map((req) => {
              const status = statusMeta(req.status);
              return (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm">
                      <span className="font-mono font-bold text-[#15050D] tabular-nums">
                        {req.refCode}
                      </span>
                      <span className="text-[#DCCDD6]">·</span>
                      <span className={`font-semibold ${status.color}`}>
                        {status.label}
                      </span>
                      <span className="text-[#DCCDD6]">·</span>
                      <span className="text-xs text-[#6E5563]">
                        {req.selectedBundles.length} covers · Sum {formatNpr(req.totalSumInsuredNpr)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#6E5563] tabular-nums">
                      Est. Poli earnings {formatNpr(req.poliCommissionNpr + req.platformFeeNpr)}/yr
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-4">
                    <span className="font-display text-base font-extrabold text-[#15050D] tabular-nums">
                      {formatNpr(req.billedPremiumNpr)}
                      <span className="ml-0.5 text-xs font-normal text-[#7A5C6E]">
                        /{req.billingCycle === 'annual' ? 'yr' : 'mo'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyPacket(req)}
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

      {/* Focused Request Quote Modal */}
      {quoteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Request insurance quote"
          onClick={() => setQuoteModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-5 rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] sm:p-7"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#A80D47]">
                  {activeBundles.length} selected covers
                </p>
                <h2 className="mt-0.5 font-display text-xl font-extrabold text-[#15050D] tabular-nums">
                  {formatNpr(totals.billedPremium)} / {billingCycle === 'annual' ? 'yr' : 'mo'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setQuoteModalOpen(false)}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#7A5C6E] hover:bg-[#F5EDF2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4D3041]">
                  Authorized contact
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
                checked={authorized}
                onChange={(e) => setAuthorized(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#A80D47]"
              />
              <span>
                Share studio asset total, signed consent count, and team headcount to generate a non-binding partner insurance quote.
              </span>
            </label>

            <button
              type="submit"
              disabled={!authorized}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#A80D47] text-sm font-bold text-white transition-colors hover:bg-[#890939] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Save insurance quote</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
