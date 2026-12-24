import React, {useEffect, useState} from 'react';
import {ArrowLeftRight, ArrowRight, Check, CheckCircle2, ChevronDown, Star, X} from 'lucide-react';
import {BillingCycle, PlanId, UserRole} from '../types';
import {BeautyTechScene} from './BeautyTechScene';
import {ColorIcon, ColorIconName} from './ColorIcon';
import {SUBSCRIPTION_PLANS} from './SubscriptionModal';
import {useScrollReveal} from '../hooks/useScrollReveal';

interface LandingViewProps {
  onEnterWorkspace: (options?: {
    role?: UserRole;
    userName?: string;
    planId?: PlanId;
    billingCycle?: BillingCycle;
    startTrial?: boolean;
  }) => void;
  onOpenUserMode: () => void;
}

const BEAUTY_TECH_STUDIO = '/src/assets/images/poli_beauty_tech_studio_1798121220504.jpg';
const SANCTUARY_INTERIOR = '/src/assets/images/poli_sanctuary_interior_1798113785708.jpg';
const DASHBOARD_MOCKUP = '/assets/aistudio/Poli_Spa_Dashboard_Overview_9267f22b.png';
const DARK_PETAL_BG = '/src/assets/images/poli_dark_petal_card_1798111778683.jpg';

const Reveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}> = ({children, className = '', delayMs = 0}) => {
  const {ref, visible} = useScrollReveal<HTMLDivElement>(0.12);
  return (
    <div
      ref={ref}
      className={`reveal-base ${visible ? 'reveal-in' : ''} ${className}`}
      style={delayMs ? {transitionDelay: `${delayMs}ms`} : undefined}
    >
      {children}
    </div>
  );
};

const AnimatedMetric: React.FC<{
  target: number;
  prefix?: string;
  suffix?: string;
  label: string;
  active: boolean;
}> = ({target, prefix = '', suffix = '', label, active}) => {
  const [val, setVal] = useState(target);

  useEffect(() => {
    if (!active) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setVal(target);
      return;
    }
    const start = performance.now();
    const duration = 850;
    let raf = 0;
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(target * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [active, target]);

  return (
    <div>
      <p className="font-display text-3xl font-extrabold tracking-[-0.035em] text-white tabular-nums sm:text-4xl">
        {prefix}
        {val}
        {suffix}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-white/70">{label}</p>
    </div>
  );
};

const PRIMARY_PILLARS: {icon: ColorIconName; title: string; body: string}[] = [
  {
    icon: 'calendar',
    title: 'Booked in 3 clicks.',
    body: 'Guests book your brand. Poli balances your team.',
  },
  {
    icon: 'cancel',
    title: 'Empty chairs, gone.',
    body: 'eSewa QR holds lock slots before anyone flakes.',
  },
  {
    icon: 'check',
    title: 'Paid in 2 clicks.',
    body: 'Stock deducts itself. IRD invoices send cleanly.',
  },
  {
    icon: 'sales',
    title: 'Real profit. Tonight.',
    body: 'See what you actually kept before closing.',
  },
];

const SECONDARY_CAPABILITIES: {icon: ColorIconName; title: string; body: string}[] = [
  {
    icon: 'qr',
    title: 'eSewa QR Holds',
    body: '10-minute lock. Auto-release if unpaid.',
  },
  {
    icon: 'clients',
    title: 'Client Memory',
    body: 'Formulas, notes, and reminders. All yours.',
  },
  {
    icon: 'inventory',
    title: 'Auto Stock',
    body: 'Every drop tracked right at checkout.',
  },
  {
    icon: 'invoice',
    title: 'IRD Tax Ready',
    body: '13% VAT, PAN, and sequential numbers.',
  },
];

const TRIAL_STEPS: {icon: ColorIconName; day: string; title: string; body: string}[] = [
  {
    icon: 'crown',
    day: 'Day 1',
    title: 'Everything unlocks.',
    body: 'Real bookings, deposits, POS, and billing. Live today.',
  },
  {
    icon: 'bell',
    day: 'Day 6',
    title: 'A quiet nudge.',
    body: 'We remind you two days before your trial ends.',
  },
  {
    icon: 'shield',
    day: 'Day 8',
    title: 'Your call.',
    body: 'Continue via eSewa, Fonepay, or Card. Or walk away cleanly.',
  },
];

const STUDIO_TRUST_NAMES = [
  'Glaze Nail Bar',
  'Petal & Polish',
  'Muse Nails & Gel Lab',
  'Lotus Beauty Atelier',
  'Saffron Bridal',
  'Velvet Glow Lounge',
  'Boho Nail & Brow',
  'Rosewood Nail Lounge',
];

const REVIEWS = [
  {
    quote:
      'I stopped chasing Rs. 500 gel deposits on Instagram at midnight. Our weekend nail no-shows dropped from 28% to 6% in three weeks.',
    name: 'Kritika Shakya',
    studio: 'Petal & Polish · Lalitpur',
    metric: '−78% no-shows',
  },
  {
    quote:
      'Every nail tech sees her exact chair and BIAB refill timing on one fullscreen screen. We book 42% more repeat gel clients every month.',
    name: 'Shruti Tamang',
    studio: 'Glaze Nail Bar · Durbar Marg',
    metric: '+42% repeat nails',
  },
  {
    quote:
      'When my senior stylist left, I kept every single client. Poli put my studio brand first — not the phone in someone’s pocket.',
    name: 'Ramesh Adhikari',
    studio: 'Velvet Glow · Kathmandu',
    metric: '100% retained',
  },
  {
    quote:
      'Check-in consent forms take 20 seconds on an iPad and save automatically for lash lifts and gel allergies. Zero paper binders left.',
    name: 'Nisha Shrestha',
    studio: 'Lotus Beauty Atelier · Patan',
    metric: '100% paperless',
  },
  {
    quote:
      'Three notebooks and a broken Excel sheet became one screen. Closing our nail desk with 13% VAT takes four minutes now.',
    name: 'Anjali Gurung',
    studio: 'Boho Nail & Brow · Pokhara',
    metric: 'Rs. 18,500/mo saved',
  },
  {
    quote:
      'Our academy students track tuition, starter nail kits, and verified certificates inside the exact same platform as our salon chairs.',
    name: 'Prativa Maharjan',
    studio: 'Muse Nails & Gel Lab · Lazimpat',
    metric: '3× faster onboarding',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is Poli built specifically for nail salons and beauty studios?',
    a: 'Yes. Every workflow — multi-chair fullscreen calendars, gel/BIAB service recipes, allergy & treatment consent forms, bridal package holds, and nail academy kits — is tailored for beauty studios and nail bars in Nepal.',
  },
  {
    q: 'How do eSewa QR holds stop no-shows?',
    a: 'When a guest books online, Poli holds the chair for 10 minutes with a 10–20% eSewa QR advance. If unpaid, the slot automatically opens back up so Saturday chairs never sit empty.',
  },
  {
    q: 'Do I own my client list, formulas, and consent history?',
    a: '100%. Every client phone number, nail color formula, visit note, and signed consent form belongs strictly to your studio brand — never locked to an individual stylist.',
  },
  {
    q: 'What happens after the 7-day free trial?',
    a: 'You receive a quiet reminder before Day 7. Continue with monthly or annual billing via eSewa, Fonepay QR, or Card — or cancel cleanly with zero fees or contracts.',
  },
  {
    q: 'Does Poli handle IRD-ready 13% VAT invoices and revenue-based financing?',
    a: 'Yes. Checkout generates sequential IRD-compliant invoices with 13% VAT and PAN fields automatically. Verified monthly revenue can also substantiate credit pre-qualification previews with our partner bank (Global IME Bank) and studio protection quotes.',
  },
  {
    q: 'Is my studio data private and secure?',
    a: 'Yes. Credentials are never exposed to the browser, sensitive gateway settings stay encrypted server-side, and consent forms remain accessible only to authorized studio roles. Read the full Privacy Policy below.',
  },
];

export const LandingView: React.FC<LandingViewProps> = ({
  onEnterWorkspace,
  onOpenUserMode,
}) => {
  const [cycle, setCycle] = useState<BillingCycle>('annual');
  const {ref: metricsRef, visible: metricsVisible} = useScrollReveal<HTMLDivElement>(0.2);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'trial' | 'owner' | 'demo'>('trial');
  const [studioInput, setStudioInput] = useState('');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [pendingPlan, setPendingPlan] = useState<PlanId>('growth');

  const [callModalOpen, setCallModalOpen] = useState(false);
  const [callStudio, setCallStudio] = useState('');
  const [callContact, setCallContact] = useState('');
  const [callCity, setCallCity] = useState('Kathmandu');
  const [callError, setCallError] = useState('');
  const [callDone, setCallDone] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const openTrialFlow = (planId: PlanId = 'growth', tab: 'trial' | 'owner' | 'demo' = 'trial') => {
    setPendingPlan(planId);
    setAuthTab(tab);
    setLoginError('');
    setAuthModalOpen(true);
  };

  const handleTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studioInput.trim()) {
      setLoginError('Enter your salon or owner name to begin your 7-day trial.');
      return;
    }
    setAuthModalOpen(false);
    onEnterWorkspace({
      role: 'owner',
      userName: studioInput.trim(),
      planId: pendingPlan,
      billingCycle: cycle,
      startTrial: true,
    });
  };

  const handleOwnerLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginId.trim().length < 4 || password.trim().length < 4) {
      setLoginError('Enter your email/phone and password (4+ characters).');
      return;
    }
    const displayName = loginId.includes('@')
      ? loginId
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : 'Studio Owner';
    setAuthModalOpen(false);
    onEnterWorkspace({
      role: 'owner',
      userName: displayName,
      planId: pendingPlan,
      billingCycle: cycle,
      startTrial: true,
    });
  };

  const handleCallSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!callStudio.trim() || callContact.trim().length < 7) {
      setCallError('Enter your studio name and a valid phone number or email.');
      return;
    }
    setCallError('');
    setCallDone(true);
  };

  return (
    <div className="min-h-screen bg-white text-[#15050D] selection:bg-[#FFE3EE] selection:text-[#8F0A40]">
      {/* Pure 3-Zone Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#F2ECEF] bg-white/86 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          <a href="#top" className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img src="/poli-icon.png" alt="Poli" className="h-11 w-11 object-contain sm:h-12 sm:w-12" />
            <span className="font-display text-[1.6rem] font-extrabold tracking-[-0.045em] text-[#220415]">
              poli
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-[#5A4250] md:flex">
            <a href="#product" className="transition-colors hover:text-[#15050D] whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#stories" className="transition-colors hover:text-[#15050D] whitespace-nowrap shrink-0">
              Reviews
            </a>
            <a href="#pricing" className="transition-colors hover:text-[#15050D] whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#faq" className="transition-colors hover:text-[#15050D] whitespace-nowrap shrink-0">
              FAQs
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenUserMode}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E7D6E0] bg-white px-3.5 text-xs font-bold text-[#220415] transition-colors hover:border-[#A80D47] hover:text-[#A80D47] whitespace-nowrap cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#A80D47]" />
              <span>User mode</span>
            </button>
            <button
              type="button"
              onClick={() => openTrialFlow('growth', 'owner')}
              className="hidden min-h-[38px] items-center rounded-full px-3 text-xs font-semibold text-[#5A4250] transition-colors hover:text-[#A80D47] sm:inline-flex whitespace-nowrap cursor-pointer"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => openTrialFlow('growth', 'trial')}
              className="inline-flex min-h-[38px] items-center rounded-full bg-[#15050D] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A80D47] whitespace-nowrap cursor-pointer sm:px-5"
            >
              Host mode
            </button>
          </div>
        </div>
      </header>

      {/* ACT I — Interactive Beauty-Tech Three.js Hero */}
      <section
        id="top"
        className="relative overflow-hidden bg-[radial-gradient(ellipse_at_78%_42%,#FBE8F0_0%,#FBF5F8_40%,#FFFFFF_78%)]"
      >
        <div className="relative mx-auto grid min-h-[620px] max-w-6xl items-center gap-6 px-5 py-12 sm:px-8 lg:min-h-[720px] lg:grid-cols-12 lg:gap-4 lg:py-8">
          <div className="relative z-10 max-w-xl lg:col-span-6">
            <p
              className="animate-hero-rise text-[13px] font-semibold tracking-[0.01em] text-[#A80D47]"
              style={{animationDelay: '40ms'}}
            >
              Built for Beauty Studios &amp; Nail Salons · Nepal
            </p>

            <h1
              className="animate-hero-rise mt-4 font-display text-[3.1rem] font-extrabold leading-[0.98] tracking-[-0.048em] text-[#14040C] text-balance sm:text-[4.5rem] lg:text-[5.25rem]"
              style={{animationDelay: '100ms'}}
            >
              Make your
              <br />
              mark.
            </h1>

            <p
              className="animate-hero-rise mt-5 max-w-md text-lg leading-snug text-[#4E3845] sm:text-xl"
              style={{animationDelay: '170ms'}}
            >
              Every nail chair, lash bed, client formula, and rupee. Run effortlessly in one calm app.
            </p>

            <div
              className="animate-hero-rise mt-8 flex flex-wrap items-center gap-3.5"
              style={{animationDelay: '230ms'}}
            >
              <button
                type="button"
                onClick={() => openTrialFlow('growth', 'trial')}
                className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[#A80D47] px-7 text-sm font-semibold text-white shadow-[0_14px_30px_-10px_rgba(168,13,71,0.48)] transition-all hover:-translate-y-0.5 hover:bg-[#890939] whitespace-nowrap cursor-pointer"
              >
                <span>Start 7 days free</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onOpenUserMode}
                className="inline-flex min-h-[50px] items-center gap-2 rounded-full border border-[#E5D3DD] bg-white px-6 text-sm font-semibold text-[#15050D] transition-all hover:-translate-y-0.5 hover:border-[#A80D47] hover:text-[#A80D47] whitespace-nowrap cursor-pointer"
              >
                <span>Browse 12+ studios</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <p
              className="animate-hero-rise mt-4 text-xs font-medium text-[#765D6B]"
              style={{animationDelay: '280ms'}}
            >
              No card required · Free nail menu setup · Only 12 white-glove onboarding spots left this month
            </p>

            {/* Cialdini Social Proof: 5-star rating + relatable owner quote */}
            <div
              className="animate-hero-rise mt-8 border-t border-[#EADCE4] pt-6"
              style={{animationDelay: '340ms'}}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A4250]">
                <span className="inline-flex gap-0.5 text-[#E59819]" aria-label="5 out of 5 stars">
                  {Array.from({length: 5}).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </span>
                <span className="font-mono font-bold text-[#14040C] tabular-nums">4.9 / 5</span>
                <span aria-hidden="true">·</span>
                <span>240+ beauty studios &amp; nail salons</span>
              </div>
              <p className="mt-2.5 max-w-md text-[14px] leading-relaxed text-[#2A101E]">
                “Saturday used to mean chasing gel deposits on Viber. Now every chair is booked, paid, and calm before I unlock the door.”
              </p>
              <p className="mt-1.5 text-xs font-medium text-[#6E5563]">
                Kritika Shakya · Petal &amp; Polish Nail Bar, Lalitpur
              </p>
            </div>
          </div>

          {/* Unobstructed Interactive Three.js Sculpture */}
          <div className="relative h-[380px] sm:h-[450px] lg:col-span-6 lg:h-[600px]">
            <BeautyTechScene className="h-full w-full" />
          </div>
        </div>

        {/* Cialdini Social Proof & Authority Strip */}
        <div className="border-t border-[#EFE2EA] bg-white/80 py-5">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 sm:flex-row sm:px-8">
            <p className="shrink-0 text-xs font-semibold text-[#7A5C6E]">
              Trusted by leading studios across Nepal
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-bold tracking-[-0.01em] text-[#4C3141]">
              {STUDIO_TRUST_NAMES.map((name) => (
                <span key={name} className="opacity-80">
                  {name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ACT II — Deep Velvet-Obsidian Keynote Stage */}
      <section className="relative overflow-hidden bg-[#12040B] py-20 text-white lg:py-28">
        <div
          aria-hidden="true"
          className="animate-aura-drift pointer-events-none absolute left-1/2 top-0 h-[420px] w-[900px] rounded-full bg-[#A80D47]/28 blur-[130px]"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-[13px] font-medium text-[#FF9BC3]">One screen</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] text-white text-balance sm:text-5xl">
              Total calm.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/75 sm:text-base">
              Bookings, deposits, stock, and profit. Know your day in three seconds.
            </p>
          </Reveal>

          <Reveal delayMs={120} className="mx-auto mt-12 max-w-5xl rounded-[28px] border border-white/15 bg-white/[0.06] p-2 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.8)] sm:rounded-[34px] sm:p-3">
            <img
              src={DASHBOARD_MOCKUP}
              alt="Poli dashboard displaying real-time appointments, completed services, cancellations, revenue trend, and studio insights"
              loading="lazy"
              decoding="async"
              className="w-full rounded-[20px] object-cover sm:rounded-[24px]"
              referrerPolicy="no-referrer"
            />
          </Reveal>

          <div
            ref={metricsRef}
            className="mx-auto mt-14 grid max-w-5xl grid-cols-2 gap-8 border-t border-white/12 pt-10 lg:grid-cols-4"
          >
            <AnimatedMetric
              target={78}
              prefix="−"
              suffix="%"
              label="No-shows with eSewa QR advance"
              active={metricsVisible}
            />
            <AnimatedMetric
              target={3}
              suffix=" clicks"
              label="To book & auto-assign staff"
              active={metricsVisible}
            />
            <AnimatedMetric
              target={2}
              suffix=" clicks"
              label="To bill & issue IRD invoice"
              active={metricsVisible}
            />
            <AnimatedMetric
              target={13}
              suffix="%"
              label="Nepal VAT & PAN built in"
              active={metricsVisible}
            />
          </div>
        </div>
      </section>

      {/* ACT III — Vivid Consistent Colorful Icon Pillars */}
      <section id="product" className="bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-[13px] font-semibold text-[#A80D47]">Built for owners</p>
            <h2 className="mt-2.5 font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.035em] text-[#14040C] text-balance sm:text-5xl">
              Less admin.
              <br />
              More craft.
            </h2>
          </Reveal>

          <div className="mt-16 grid grid-cols-1 gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {PRIMARY_PILLARS.map((item, idx) => (
              <Reveal
                key={item.title}
                delayMs={idx * 70}
                className="group border-t border-[#EAE0E6] pt-7"
              >
                <div className={idx % 2 === 0 ? 'animate-float-gentle inline-block' : 'animate-float-slow inline-block'}>
                  <ColorIcon name={item.icon} size={42} className="icon-spring" />
                </div>
                <h3 className="mt-5 font-display text-lg font-bold tracking-[-0.02em] text-[#14040C]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#644B59]">{item.body}</p>
              </Reveal>
            ))}
          </div>

          <div className="mt-16 grid grid-cols-1 gap-x-10 gap-y-10 border-t border-[#EAE0E6] pt-12 sm:grid-cols-2 lg:grid-cols-4">
            {SECONDARY_CAPABILITIES.map((item, idx) => (
              <Reveal key={item.title} delayMs={idx * 60} className="group flex items-start gap-3.5">
                <ColorIcon name={item.icon} size={32} className="icon-spring shrink-0" />
                <div>
                  <h4 className="font-display text-sm font-bold text-[#14040C]">{item.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B5260]">{item.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ACT IV — Dual Architectural Beauty-Tech Chapters */}
      <section className="border-t border-[#F2ECEF] bg-[#FCFAFB] py-20 lg:py-28">
        <div className="mx-auto max-w-6xl space-y-24 px-5 sm:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
            <Reveal className="overflow-hidden rounded-[28px] bg-[#F3EBEF] lg:col-span-6">
              <img
                src={BEAUTY_TECH_STUDIO}
                alt="Minimalist travertine beauty-tech reception counter with scheduling tablet and contactless payment terminal"
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                referrerPolicy="no-referrer"
              />
            </Reveal>
            <Reveal delayMs={100} className="lg:col-span-6">
              <div className="flex items-center gap-2.5">
                <ColorIcon name="clients" size={26} />
                <span className="text-[13px] font-semibold text-[#A80D47]">Keep what you built</span>
              </div>
              <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.035em] text-[#14040C] text-balance sm:text-[2.85rem]">
                Your clients stay yours.
              </h2>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-[#5B4351]">
                Stylists come and go. Your client list shouldn’t. Every visit, formula, and note stays under your brand.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
            <Reveal delayMs={100} className="order-2 lg:order-1 lg:col-span-5">
              <div className="flex items-center gap-2.5">
                <ColorIcon name="invoice" size={26} />
                <span className="text-[13px] font-semibold text-[#A80D47]">Zero spreadsheets</span>
              </div>
              <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.035em] text-[#14040C] text-balance sm:text-[2.85rem]">
                Close on time.
              </h2>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-[#5B4351]">
                Deposits, stock, retail, and VAT balance while you work. Lock up and go home.
              </p>
            </Reveal>
            <Reveal className="order-1 overflow-hidden rounded-[28px] bg-[#F3EBEF] lg:order-2 lg:col-span-7">
              <img
                src={SANCTUARY_INTERIOR}
                alt="Architectural sunlit beauty studio interior with warm oak stations and rose-tinted glass"
                loading="lazy"
                decoding="async"
                className="aspect-[16/10] w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                referrerPolicy="no-referrer"
              />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ACT V — Autonomous 7-Day Free Trial Promise */}
      <section id="trial" className="border-t border-[#F2ECEF] bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[13px] font-semibold text-[#A80D47]">Try it first</p>
            <h2 className="mt-2.5 font-display text-3xl font-extrabold tracking-[-0.035em] text-[#14040C] sm:text-5xl">
              Seven days. On us.
            </h2>
            <p className="mt-3 text-sm text-[#644B59] sm:text-base">
              No card. No catch. Just run your floor.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-3">
            {TRIAL_STEPS.map((step) => (
              <div key={step.day} className="border-t border-[#EAE0E6] pt-7">
                <div className="flex items-center justify-between">
                  <ColorIcon name={step.icon} size={30} framed />
                  <span className="font-mono text-xs font-semibold text-[#7A5C6E]">{step.day}</span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-[#14040C]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#644B59]">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ACT VI — Quiet 5-Star Voices */}
      <section id="stories" className="border-t border-[#F2ECEF] bg-[#FCFAFB] py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[13px] font-semibold text-[#A80D47]">Social proof · Real outcomes</p>
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.035em] text-[#14040C] sm:text-4xl">
                240+ beauty &amp; nail studios already switched.
              </h2>
            </div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#5A4250]">
              <span className="inline-flex gap-0.5 text-[#E59819]" aria-label="5 out of 5 stars">
                {Array.from({length: 5}).map((_, i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-current" />
                ))}
              </span>
              <span className="font-mono font-bold text-[#14040C] tabular-nums">4.9 / 5</span>
              <span aria-hidden="true">·</span>
              <span>Verified owners</span>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            {REVIEWS.map((rev) => (
              <article
                key={rev.name}
                className="flex flex-col justify-between border-t border-[#EAE0E6] pt-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex gap-0.5 text-[#E59819]" aria-label="5 stars">
                      {Array.from({length: 5}).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </span>
                    <span className="text-xs font-semibold text-[#15803D]">{rev.metric}</span>
                  </div>
                  <p className="mt-4 text-[15px] leading-relaxed text-[#2A101E]">
                    "{rev.quote}"
                  </p>
                </div>

                <div className="mt-6">
                  <p className="text-sm font-bold text-[#14040C]">{rev.name}</p>
                  <p className="mt-0.5 text-xs text-[#6E5563]">{rev.studio}</p>
                </div>
              </article>
            ))}
          </div>

          {/* Mid-page high-intent CTA */}
          <div className="mt-14 flex flex-wrap items-center justify-center gap-4 border-t border-[#EAE0E6] pt-10">
            <button
              type="button"
              onClick={() => openTrialFlow('growth', 'trial')}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#A80D47] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#890939] cursor-pointer"
            >
              <span>Join 240+ studios free</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenUserMode}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#DFD2DA] bg-white px-6 text-sm font-semibold text-[#15050D] transition-colors hover:border-[#A80D47] cursor-pointer"
            >
              <span>Explore user mode</span>
            </button>
          </div>
        </div>
      </section>

      {/* ACT VII — Transparent NPR Pricing with Annual Savings Toggle */}
      <section id="pricing" className="border-t border-[#F2ECEF] bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-[#14040C] sm:text-5xl">
              One price. Zero surprises.
            </h2>
            <p className="mt-3 text-sm text-[#644B59] sm:text-base">
              Start free for 7 days.
            </p>

            <div className="mt-7 inline-flex rounded-full bg-[#F4EEF2] p-1">
              <button
                type="button"
                onClick={() => setCycle('monthly')}
                className={`min-h-[36px] rounded-full px-5 text-xs font-semibold transition-all cursor-pointer ${
                  cycle === 'monthly' ? 'bg-white text-[#14040C] shadow-sm' : 'text-[#6E5563]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setCycle('annual')}
                className={`min-h-[36px] rounded-full px-5 text-xs font-semibold transition-all cursor-pointer ${
                  cycle === 'annual' ? 'bg-white text-[#14040C] shadow-sm' : 'text-[#6E5563]'
                }`}
              >
                Annual · Save 20%
              </button>
            </div>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {SUBSCRIPTION_PLANS.map((plan) => {
              const displayPrice = cycle === 'annual' ? plan.annualMonthlyNpr : plan.monthlyNpr;
              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col justify-between overflow-hidden rounded-[28px] p-8 ${
                    plan.popular
                      ? 'bg-[#540427] text-white shadow-[0_24px_60px_-24px_rgba(84,4,39,0.55)]'
                      : 'border border-[#EDE5EA] bg-[#FCFAFB] text-[#14040C]'
                  }`}
                >
                  {plan.popular && (
                    <img
                      src={DARK_PETAL_BG}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      decoding="async"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-90"
                    />
                  )}

                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-xl font-bold">{plan.name}</h3>
                      {plan.popular && (
                        <span className="text-xs font-semibold text-[#FFC2DA]">Most chosen</span>
                      )}
                    </div>
                    <p
                      className={`mt-1 text-xs ${
                        plan.popular ? 'text-white/75' : 'text-[#6E5563]'
                      }`}
                    >
                      {plan.tagline}
                    </p>

                    <div className="mt-7 flex items-baseline gap-1.5">
                      <span
                        className={`text-sm font-semibold ${
                          plan.popular ? 'text-white/80' : 'text-[#6E5563]'
                        }`}
                      >
                        NPR
                      </span>
                      <span className="font-display text-4xl font-extrabold tracking-[-0.035em] tabular-nums">
                        {displayPrice.toLocaleString('en-IN')}
                      </span>
                      <span
                        className={`text-xs ${
                          plan.popular ? 'text-white/70' : 'text-[#6E5563]'
                        }`}
                      >
                        / month
                      </span>
                    </div>

                    <ul className="mt-8 space-y-3 text-sm">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              plan.popular ? 'text-[#FF9CC4]' : 'text-[#A80D47]'
                            }`}
                          />
                          <span className={plan.popular ? 'text-white/95' : 'text-[#3F2433]'}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => openTrialFlow(plan.id, 'trial')}
                    className={`relative z-10 mt-9 min-h-[48px] w-full rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                      plan.popular
                        ? 'bg-white text-[#6C0532] hover:bg-[#FFF0F6]'
                        : 'bg-[#15050D] text-white hover:bg-[#A80D47]'
                    }`}
                  >
                    Start 7-day free trial
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ACT VII-B — FAQs & Privacy Commitment */}
      <section id="faq" className="border-t border-[#F2ECEF] bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-4xl px-5 sm:px-8">
          <div className="text-center">
            <p className="text-[13px] font-semibold text-[#A80D47]">Clear answers</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.035em] text-[#14040C] sm:text-4xl">
              Frequently asked questions
            </h2>
            <p className="mt-2 text-sm text-[#644B59]">
              Everything beauty studio and nail salon owners ask before switching.
            </p>
          </div>

          <div className="mt-10 divide-y divide-[#EAE0E6] border-y border-[#EAE0E6]">
            {FAQ_ITEMS.map((item, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer"
                  >
                    <span className="font-display text-base font-bold text-[#14040C]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#7A5C6E] transition-transform duration-200 ${
                        open ? 'rotate-180 text-[#A80D47]' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <p className="pb-5 text-sm leading-relaxed text-[#5B4351]">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="text-xs font-semibold text-[#A80D47] underline underline-offset-4 hover:text-[#890939] cursor-pointer"
            >
              Read our full Privacy Policy &amp; Data Protection terms
            </button>
          </div>
        </div>
      </section>

      {/* ACT VIII — Signature Finale */}
      <section className="border-t border-[#F2ECEF] bg-[#FCFAFB] py-24 lg:py-32">
        <div className="mx-auto max-w-2xl px-5 text-center sm:px-8">
          <img
            src="/poli-icon.png"
            alt="Poli"
            className="mx-auto h-24 w-24 object-contain sm:h-28 sm:w-28"
          />
          <h2 className="mt-6 font-display text-4xl font-extrabold tracking-[-0.048em] text-[#14040C] sm:text-6xl">
            Make your mark.
          </h2>
          <p className="mt-2 font-display text-xl font-bold tracking-[-0.03em] text-[#A80D47]">
            Poli · Beauty Studios &amp; Nail Salons
          </p>
          <p className="mt-4 text-base text-[#644B59]">
            Live in 60 seconds. Or claim one of this month&apos;s free setup calls with our Kathmandu team.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => openTrialFlow('growth', 'trial')}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[#A80D47] px-8 text-sm font-semibold text-white transition-colors hover:bg-[#890939] whitespace-nowrap cursor-pointer"
            >
              <span>Start 7 days free</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCallDone(false);
                setCallError('');
                setCallModalOpen(true);
              }}
              className="inline-flex min-h-[50px] items-center rounded-full border border-[#DFD2DA] bg-white px-6 text-sm font-semibold text-[#15050D] transition-colors hover:bg-[#F8F3F6] whitespace-nowrap cursor-pointer"
            >
              Book setup call
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#F0E8ED] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-xs text-[#6E5563] sm:flex-row sm:px-8">
          <div className="flex items-center gap-2.5">
            <img src="/poli-icon.png" alt="Poli" className="h-7 w-7 object-contain" />
            <span className="font-display text-sm font-bold text-[#15050D]">poli</span>
            <span>·</span>
            <span>Make your mark.</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#faq" className="hover:text-[#15050D]">
              FAQs
            </a>
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="hover:text-[#15050D] cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => openTrialFlow('growth', 'owner')}
              className="hover:text-[#15050D] cursor-pointer"
            >
              Owner sign in
            </button>
            <span>© {new Date().getFullYear()} Poli Studio · Kathmandu</span>
          </div>
        </div>
      </footer>

      {/* Privacy Policy Modal */}
      {privacyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setPrivacyOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Poli Privacy Policy"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up max-h-[86vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] sm:p-8"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#A80D47]">Poli Privacy Policy</p>
                <h3 className="mt-1 font-display text-xl font-extrabold text-[#14040C]">
                  Your studio data stays yours.
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label="Close privacy policy"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F6EFF3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#4D3041]">
              <div>
                <h4 className="font-bold text-[#14040C]">1. Data ownership</h4>
                <p className="mt-1 text-xs text-[#644B59]">
                  Customer profiles, booking history, nail formulas, inventory records, and invoices belong solely to your studio. We never sell client contact lists to competing salons.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#14040C]">2. Digital consent forms</h4>
                <p className="mt-1 text-xs text-[#644B59]">
                  Allergy notes, skin sensitivity answers, and signed check-in consents are stored strictly for treatment safety and repeat-visit continuity, visible only to authorized studio staff.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#14040C]">3. Messaging credentials &amp; opt-outs</h4>
                <p className="mt-1 text-xs text-[#644B59]">
                  When live messaging is configured, API keys and SMSGate passwords are encrypted server-side and never sent back to the browser. Customer SMS opt-outs are honored automatically before sending.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#14040C]">4. Financing &amp; insurance referrals</h4>
                <p className="mt-1 text-xs text-[#644B59]">
                  Revenue packets or insurance quote summaries are only generated and shared when you explicitly authorize submission for a bank (such as Global IME Bank) or licensed insurer review.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#14040C]">5. Deletion &amp; contact</h4>
                <p className="mt-1 text-xs text-[#644B59]">
                  You may export or request deletion of your studio data at any time through our Kathmandu support desk.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPrivacyOpen(false)}
              className="mt-6 min-h-[44px] w-full rounded-full bg-[#15050D] text-xs font-bold text-white hover:bg-[#A80D47] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Auth / Autonomous Trial Onboarding Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setAuthModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Start trial or sign in to Poli"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md rounded-t-[28px] bg-white p-7 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/poli-icon.png" alt="Poli" className="h-8 w-8 object-contain" />
                <h3 className="font-display text-lg font-bold text-[#14040C]">
                  {authTab === 'trial'
                    ? 'Start your 7-day free trial'
                    : authTab === 'owner'
                      ? 'Owner sign in'
                      : 'Preview by role'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F6EFF3] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 rounded-full bg-[#F4EEF2] p-1">
              {(
                [
                  {id: 'trial', label: 'Free trial'},
                  {id: 'owner', label: 'Sign in'},
                  {id: 'demo', label: 'Roles'},
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setAuthTab(t.id);
                    setLoginError('');
                  }}
                  className={`min-h-[34px] rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    authTab === t.id
                      ? 'bg-white text-[#14040C] shadow-sm'
                      : 'text-[#6E5563]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {authTab === 'trial' && (
              <form onSubmit={handleTrialSubmit} className="mt-5 space-y-3.5">
                <div>
                  <label htmlFor="trial-studio" className="text-xs font-medium text-[#5A4250]">
                    Your name or salon name
                  </label>
                  <input
                    id="trial-studio"
                    type="text"
                    value={studioInput}
                    onChange={(e) => setStudioInput(e.target.value)}
                    placeholder="e.g. Petal & Polish Studio"
                    className="mt-1 min-h-[46px] w-full rounded-xl border border-[#E2D6DE] px-3.5 text-sm focus:border-[#A80D47] focus:outline-none"
                  />
                </div>
                <p className="rounded-2xl bg-[#FDF5F9] px-3.5 py-2.5 text-xs text-[#5E3A50]">
                  Selected plan: <strong className="text-[#14040C] capitalize">{pendingPlan}</strong> · 7 days completely free, then choose your plan when the trial paywall activates.
                </p>
                {loginError && <p className="text-xs font-semibold text-[#B5134D]">{loginError}</p>}
                <button
                  type="submit"
                  className="min-h-[48px] w-full rounded-full bg-[#A80D47] text-sm font-semibold text-white hover:bg-[#890939] cursor-pointer"
                >
                  Launch 7-day free trial
                </button>
              </form>
            )}

            {authTab === 'owner' && (
              <form onSubmit={handleOwnerLogin} className="mt-5 space-y-3.5">
                <input
                  type="text"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="Email or mobile number"
                  className="min-h-[46px] w-full rounded-xl border border-[#E2D6DE] px-3.5 text-sm focus:border-[#A80D47] focus:outline-none"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="min-h-[46px] w-full rounded-xl border border-[#E2D6DE] px-3.5 text-sm focus:border-[#A80D47] focus:outline-none"
                />
                {loginError && <p className="text-xs font-semibold text-[#B5134D]">{loginError}</p>}
                <button
                  type="submit"
                  className="min-h-[48px] w-full rounded-full bg-[#15050D] text-sm font-semibold text-white hover:bg-[#A80D47] cursor-pointer"
                >
                  Sign in to studio
                </button>
              </form>
            )}

            {authTab === 'demo' && (
              <div className="mt-5 space-y-2.5">
                {(
                  [
                    {
                      role: 'owner' as UserRole,
                      icon: 'crown' as ColorIconName,
                      title: 'Owner',
                      sub: 'Full access · 50% discount · Void invoices',
                      name: 'Suyam Vaidya',
                    },
                    {
                      role: 'manager' as UserRole,
                      icon: 'clients' as ColorIconName,
                      title: 'Manager',
                      sub: '20% discount · Override auto-assign',
                      name: 'Priya Maharjan',
                    },
                    {
                      role: 'receptionist' as UserRole,
                      icon: 'pos' as ColorIconName,
                      title: 'Front Desk',
                      sub: '10% discount · Fast book & checkout',
                      name: 'Asha Lama',
                    },
                  ]
                ).map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => {
                      setAuthModalOpen(false);
                      onEnterWorkspace({
                        role: item.role,
                        userName: item.name,
                        planId: pendingPlan,
                        billingCycle: cycle,
                        startTrial: true,
                      });
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#ECE2E8] p-3.5 text-left transition-colors hover:border-[#D9A7BC] hover:bg-[#FDF6F9] cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <ColorIcon name={item.icon} size={24} framed />
                      <div>
                        <p className="text-sm font-bold text-[#14040C]">{item.title}</p>
                        <p className="text-xs text-[#6E5563]">{item.sub}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#A80D47]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Onboarding Walkthrough Call Modal */}
      {callModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setCallModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Schedule onboarding call"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md rounded-t-[28px] bg-white p-7 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#14040C]">
                Book a 15-minute setup call
              </h3>
              <button
                type="button"
                onClick={() => setCallModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F6EFF3] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {callDone ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[#2E8538]" />
                <p className="mt-3 font-display text-base font-bold text-[#14040C]">
                  Request received
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#644B59]">
                  Our Kathmandu team will contact {callContact} regarding {callStudio} ({callCity}) within one business day.
                </p>
              </div>
            ) : (
              <form onSubmit={handleCallSubmit} className="mt-5 space-y-3">
                <input
                  type="text"
                  value={callStudio}
                  onChange={(e) => setCallStudio(e.target.value)}
                  placeholder="Beauty brand or studio name"
                  className="min-h-[46px] w-full rounded-xl border border-[#E2D6DE] px-3.5 text-sm focus:border-[#A80D47] focus:outline-none"
                />
                <input
                  type="text"
                  value={callContact}
                  onChange={(e) => setCallContact(e.target.value)}
                  placeholder="Phone (98XXXXXXXX) or email"
                  className="min-h-[46px] w-full rounded-xl border border-[#E2D6DE] px-3.5 text-sm focus:border-[#A80D47] focus:outline-none"
                />
                <select
                  value={callCity}
                  onChange={(e) => setCallCity(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3.5 text-sm"
                >
                  <option>Kathmandu</option>
                  <option>Lalitpur</option>
                  <option>Bhaktapur</option>
                  <option>Pokhara</option>
                  <option>Chitwan</option>
                  <option>Other</option>
                </select>
                {callError && <p className="text-xs font-semibold text-[#B5134D]">{callError}</p>}
                <button
                  type="submit"
                  className="mt-2 min-h-[48px] w-full rounded-full bg-[#15050D] text-sm font-semibold text-white hover:bg-[#A80D47] cursor-pointer"
                >
                  Schedule call
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
