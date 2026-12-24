import React, {useEffect, useMemo, useRef, useState} from 'react';
import QRCode from 'qrcode';
import {ArrowRight, Check, X} from 'lucide-react';
import {BillingCycle, PlanId, SubscriptionState} from '../types';
import {STUDIO_PROFILE, formatNpr} from '../data/studioData';
import {ColorIcon} from './ColorIcon';

export interface SubscriptionPlanDef {
  id: PlanId;
  name: string;
  tagline: string;
  monthlyNpr: number;
  annualMonthlyNpr: number;
  features: string[];
  popular?: boolean;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlanDef[] = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'Solo nail bars & boutique parlors',
    monthlyNpr: 1999,
    annualMonthlyNpr: 1599,
    features: [
      'Up to 4 staff with fair auto-assign',
      '10–20% eSewa QR advance locks',
      'Consumable & retail stock tracking',
      'Daily sales & expense reports',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    tagline: 'Built for busy flagship studios',
    monthlyNpr: 3499,
    annualMonthlyNpr: 2799,
    popular: true,
    features: [
      'Up to 15 staff & equal-load rules',
      'IRD Nepal VAT/PAN billing & audit log',
      'Full client CRM & automated reminders',
      'Role-limited % / Rs. checkout discounts',
    ],
  },
  {
    id: 'multibranch',
    name: 'Multi-Branch',
    tagline: 'Salon groups & luxury sanctuaries',
    monthlyNpr: 6999,
    annualMonthlyNpr: 5599,
    features: [
      'Unlimited staff & branch control',
      'Centralized purchase & restock ledger',
      'Team-wise sales share & CSV exports',
      'Dedicated onboarding & priority support',
    ],
  },
];

interface SubscriptionModalProps {
  subscription: SubscriptionState;
  blocking: boolean; // True when 7-day trial has expired (paywall lock!)
  onClose: () => void;
  onActivatePlan: (payload: {
    planId: PlanId;
    billingCycle: BillingCycle;
    paymentMethod: 'eSewa QR' | 'Fonepay QR' | 'Card';
    paymentRef: string;
    amountPaidNpr: number;
  }) => void;
  onSimulateExpire: () => void;
  onSignOut: () => void;
}

const DARK_PETAL_BG = '/src/assets/images/poli_dark_petal_card_1798111778683.jpg';

export function getTrialDaysLeft(trialEndsAt: string): number {
  const diff = new Date(trialEndsAt).getTime() - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  subscription,
  blocking,
  onClose,
  onActivatePlan,
  onSimulateExpire,
  onSignOut,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<PlanId>(subscription.planId || 'growth');
  const [cycle, setCycle] = useState<BillingCycle>(subscription.billingCycle || 'monthly');
  const [method, setMethod] = useState<'eSewa QR' | 'Fonepay QR' | 'Card'>('eSewa QR');
  const [payRef, setPayRef] = useState('');
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const plan = useMemo(
    () => SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlan) || SUBSCRIPTION_PLANS[1],
    [selectedPlan]
  );

  const chargeAmount =
    cycle === 'annual' ? plan.annualMonthlyNpr * 12 : plan.monthlyNpr;

  const daysLeft = getTrialDaysLeft(subscription.trialEndsAt);

  useEffect(() => {
    if (method !== 'eSewa QR' && method !== 'Fonepay QR') return;
    if (!canvasRef.current) return;
    const payload = JSON.stringify({
      merchant: STUDIO_PROFILE.esewaMerchantName,
      provider: method,
      plan: plan.id,
      cycle,
      amountNpr: chargeAmount,
    });
    QRCode.toCanvas(canvasRef.current, payload, {
      width: 148,
      margin: 1,
      color: {dark: '#14050D', light: '#FFFFFF'},
    }).catch(() => {});
  }, [chargeAmount, cycle, method, plan.id]);

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    const ref =
      payRef.trim() ||
      `${method === 'eSewa QR' ? 'ESW' : method === 'Fonepay QR' ? 'FNP' : 'CRD'}-${Math.floor(
        100000 + Math.random() * 899999
      )}`;
    if (method === 'Card' && payRef.trim().length < 4) {
      setError('Enter the last 4 digits of your card or authorization code.');
      return;
    }
    setError('');
    onActivatePlan({
      planId: selectedPlan,
      billingCycle: cycle,
      paymentMethod: method,
      paymentRef: ref,
      amountPaidNpr: chargeAmount,
    });
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4 ${
        blocking ? 'bg-[#14040C]/92 backdrop-blur-xl' : 'bg-[#1A0812]/50 backdrop-blur-sm'
      }`}
      onClick={() => {
        if (!blocking) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Poli subscription and paywall"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-[32px] bg-white shadow-2xl sm:rounded-[32px]"
      >
        {/* Top Hero Banner */}
        <div className="relative overflow-hidden bg-[#4A0222] px-6 py-7 text-white sm:px-9">
          <img
            src={DARK_PETAL_BG}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
          />
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <ColorIcon
                name={blocking ? 'lock' : 'crown'}
                size={30}
                framed
                className="border-white/25 bg-white/95"
              />
              <div>
                <p className="text-[11px] font-semibold tracking-[0.06em] text-[#FFB8D4]">
                  {blocking
                    ? 'FREE TRIAL ENDED'
                    : subscription.status === 'active'
                      ? 'ACTIVE SUBSCRIPTION'
                      : `${daysLeft} DAY${daysLeft === 1 ? '' : 'S'} LEFT IN FREE TRIAL`}
                </p>
                <h2 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                  {blocking
                    ? 'Your 7-day free trial has ended.'
                    : subscription.status === 'active'
                      ? `Poli ${plan.name} is active.`
                      : 'Keep your studio running smoothly.'}
                </h2>
                <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-white/85 sm:text-sm">
                  {blocking
                    ? 'All your bookings, client CRM notes, IRD invoices, and inventory stay safely stored. Choose a plan to unlock your workspace immediately.'
                    : 'Choose a transparent NPR plan below. Upgrade anytime without losing a single appointment or invoice.'}
                </p>
              </div>
            </div>

            {!blocking && (
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                aria-label="Close subscription dialog"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="p-6 sm:p-9">
          {/* Monthly / Annual Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#5A4250]">Select your studio plan</p>
            <div className="inline-flex rounded-full bg-[#F5EEF2] p-1">
              <button
                type="button"
                onClick={() => setCycle('monthly')}
                className={`min-h-[34px] rounded-full px-4 text-xs font-semibold transition-all cursor-pointer ${
                  cycle === 'monthly' ? 'bg-white text-[#14050D] shadow-sm' : 'text-[#6E5563]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setCycle('annual')}
                className={`min-h-[34px] rounded-full px-4 text-xs font-semibold transition-all cursor-pointer ${
                  cycle === 'annual' ? 'bg-white text-[#14050D] shadow-sm' : 'text-[#6E5563]'
                }`}
              >
                Annual · Save 20%
              </button>
            </div>
          </div>

          {/* 3 Plans */}
          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {SUBSCRIPTION_PLANS.map((p) => {
              const active = selectedPlan === p.id;
              const price = cycle === 'annual' ? p.annualMonthlyNpr : p.monthlyNpr;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlan(p.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#A80D47] bg-[#FFF6FA] shadow-[0_10px_24px_-14px_rgba(168,13,71,0.35)]'
                      : 'border-[#ECE2E8] bg-white hover:border-[#D9A7BC]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-[#14050D]">
                        {p.name}
                      </span>
                      {p.popular && (
                        <span className="text-[11px] font-semibold text-[#A80D47]">Popular</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#6E5563]">{p.tagline}</p>
                    <p className="mt-3 font-display text-2xl font-extrabold text-[#14050D] tabular-nums">
                      NPR {price.toLocaleString('en-IN')}
                      <span className="text-xs font-medium text-[#6E5563]"> / mo</span>
                    </p>
                  </div>

                  <ul className="mt-3.5 space-y-1.5 text-[11px] text-[#4E3443]">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E8538]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>

          {/* Autonomous Billing / Instant Activation */}
          <form
            onSubmit={handlePay}
            className="mt-6 grid grid-cols-1 gap-6 rounded-3xl border border-[#EFE3EB] bg-[#FCFAFB] p-5 md:grid-cols-12 md:items-center"
          >
            <div className="flex flex-col items-center md:col-span-4">
              {method === 'Card' ? (
                <div className="flex h-[156px] w-[156px] flex-col items-center justify-center rounded-2xl border border-[#E6DCE2] bg-white text-center">
                  <ColorIcon name="pos" size={48} />
                  <p className="mt-2 text-xs font-semibold text-[#14050D]">Card Billing</p>
                  <p className="text-[11px] text-[#6E5563]">Auto-renews securely</p>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#E6DCE2] bg-white p-2 shadow-sm">
                  <canvas ref={canvasRef} className="rounded-xl" />
                </div>
              )}
              <p className="mt-2 text-[11px] text-[#6E5563]">
                {method} · Merchant {STUDIO_PROFILE.esewaId}
              </p>
            </div>

            <div className="space-y-3.5 md:col-span-8">
              <div className="grid grid-cols-3 gap-2">
                {(['eSewa QR', 'Fonepay QR', 'Card'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMethod(m);
                      setError('');
                    }}
                    className={`min-h-[38px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      method === m
                        ? 'border-[#14050D] bg-[#14050D] text-white'
                        : 'border-[#E5D8E0] bg-white text-[#4E3443]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="sub-ref" className="text-xs font-medium text-[#5A4250]">
                  {method === 'Card'
                    ? 'Last 4 digits / auth code'
                    : 'Transaction reference (optional for instant preview)'}
                </label>
                <input
                  id="sub-ref"
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder={method === 'Card' ? 'e.g. 4242' : 'e.g. ESW-9048123'}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E0D3DB] bg-white px-3.5 font-mono text-xs text-[#14050D]"
                />
              </div>

              {error && <p className="text-xs font-semibold text-[#B5134D]">{error}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div>
                  <p className="text-[11px] text-[#6E5563]">
                    {cycle === 'annual' ? 'Billed annually (12 months)' : 'Billed monthly'}
                  </p>
                  <p className="font-display text-xl font-extrabold text-[#14050D] tabular-nums">
                    {formatNpr(chargeAmount)}
                  </p>
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#A80D47] px-6 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#890939] cursor-pointer"
                >
                  <span>Activate {plan.name}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </form>

          {/* Footer helper actions */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E5563]">
            {subscription.status === 'trialing' ? (
              <button
                type="button"
                onClick={onSimulateExpire}
                className="font-medium text-[#A80D47] hover:underline cursor-pointer"
              >
                Preview expired trial paywall (Day 8)
              </button>
            ) : (
              <span>
                {subscription.status === 'active' && subscription.currentPeriodEnd
                  ? `Next billing date: ${new Date(subscription.currentPeriodEnd).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}`
                  : 'All salon records remain preserved while paused.'}
              </span>
            )}

            {blocking && (
              <button
                type="button"
                onClick={onSignOut}
                className="font-semibold text-[#3C2232] hover:text-[#A80D47] cursor-pointer"
              >
                Return to landing page
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
