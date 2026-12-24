import React, {useMemo, useState} from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  Home,
  MapPin,
  Search,
  Sparkles,
  Star,
  Store,
  X,
} from 'lucide-react';
import {Appointment, ServiceCategory, ServiceItem} from '../types';
import {TIME_SLOTS, formatNpr, generateUpcomingDates, todayISO} from '../data/studioData';
import {ColorIcon} from './ColorIcon';

interface MarketplaceViewProps {
  services: ServiceItem[];
  appointments: Appointment[];
  studioName: string;
  studioBranch: string;
  studioSlug: string;
  onSwitchToHost: () => void;
  onGoLanding: () => void;
  onCreateBooking: (payload: {
    serviceId: string;
    serviceMode: 'salon' | 'home';
    salonName: string;
    dateISO: string;
    timeSlot: string;
    customerName: string;
    customerPhone: string;
    homeAddress?: string;
    homeArea?: string;
    homeTravelFeeNpr?: number;
  }) => void;
  onNotify: (msg: string) => void;
  userInvitesSent?: number;
  onShareUserReferral?: () => void;
}

interface PartnerSalon {
  id: string;
  name: string;
  area: string;
  city: string;
  rating: number;
  reviews: number;
  distanceKm: number;
  startingPrice: number;
  offersHome: boolean;
  homeTravelFee: number;
  badge: string;
  image: string;
  specialties: ServiceCategory[];
  isPrimary?: boolean;
}

const HOME_TRAVEL_DEFAULT_FEE = 250;

const PARTNER_SALONS: PartnerSalon[] = [
  {
    id: 'salon-poli',
    name: 'Poli Signature Studio',
    area: 'Jhamsikhel',
    city: 'Lalitpur',
    rating: 4.95,
    reviews: 318,
    distanceKm: 1.2,
    startingPrice: 850,
    offersHome: true,
    homeTravelFee: 250,
    badge: 'Flagship nail & beauty',
    image: '/src/assets/images/poli_sanctuary_interior_1798113785708.jpg',
    specialties: ['nails', 'hair', 'skin', 'lash_brow', 'bridal'],
    isPrimary: true,
  },
  {
    id: 'salon-glaze',
    name: 'Glaze Nail Bar',
    area: 'Durbar Marg',
    city: 'Kathmandu',
    rating: 4.94,
    reviews: 276,
    distanceKm: 2.1,
    startingPrice: 900,
    offersHome: true,
    homeTravelFee: 300,
    badge: 'Russian manicure & gel art',
    image: '/src/assets/images/service_gel_nails_1798110709269.jpg',
    specialties: ['nails', 'lash_brow'],
  },
  {
    id: 'salon-petal',
    name: 'Petal & Polish Bar',
    area: 'Baneshwor',
    city: 'Kathmandu',
    rating: 4.89,
    reviews: 241,
    distanceKm: 2.8,
    startingPrice: 950,
    offersHome: true,
    homeTravelFee: 250,
    badge: 'Top at-home nail team',
    image: '/src/assets/images/poli_silk_ritual_1798113787914.jpg',
    specialties: ['nails', 'skin', 'lash_brow'],
  },
  {
    id: 'salon-muse',
    name: 'Muse Nails & Gel Lab',
    area: 'Lazimpat',
    city: 'Kathmandu',
    rating: 4.91,
    reviews: 205,
    distanceKm: 3.4,
    startingPrice: 1100,
    offersHome: true,
    homeTravelFee: 300,
    badge: 'BIAB & builder overlays',
    image: '/src/assets/images/poli_beauty_tech_studio_1798121220504.jpg',
    specialties: ['nails', 'skin'],
  },
  {
    id: 'salon-velvet',
    name: 'Velvet Glow Lounge',
    area: 'Thamel',
    city: 'Kathmandu',
    rating: 4.84,
    reviews: 182,
    distanceKm: 4.1,
    startingPrice: 1200,
    offersHome: false,
    homeTravelFee: 0,
    badge: 'Skin & bridal sanctuary',
    image: '/src/assets/images/poli_beauty_hero_1798113785249.jpg',
    specialties: ['hair', 'skin', 'bridal'],
  },
  {
    id: 'salon-lotus',
    name: 'Lotus Beauty Atelier',
    area: 'Patan',
    city: 'Lalitpur',
    rating: 4.92,
    reviews: 164,
    distanceKm: 1.9,
    startingPrice: 800,
    offersHome: true,
    homeTravelFee: 200,
    badge: 'Chrome nails & lash lift',
    image: '/src/assets/images/service_lash_brow_1798110710537.jpg',
    specialties: ['nails', 'lash_brow', 'bridal'],
  },
  {
    id: 'salon-rosewood',
    name: 'Rosewood Nail Lounge',
    area: 'Boudha',
    city: 'Kathmandu',
    rating: 4.87,
    reviews: 149,
    distanceKm: 5.6,
    startingPrice: 750,
    offersHome: true,
    homeTravelFee: 300,
    badge: 'Gel extensions & spa pedi',
    image: '/src/assets/images/hero_poli_studio_1798110710106.jpg',
    specialties: ['nails', 'skin'],
  },
  {
    id: 'salon-saffron',
    name: 'Saffron Bridal & Glow',
    area: 'Durbar Marg',
    city: 'Kathmandu',
    rating: 4.96,
    reviews: 212,
    distanceKm: 2.3,
    startingPrice: 1800,
    offersHome: true,
    homeTravelFee: 450,
    badge: 'Bridal makeup & nails',
    image: '/src/assets/images/service_bridal_glam_1798110711511.jpg',
    specialties: ['bridal', 'nails', 'hair', 'lash_brow'],
  },
  {
    id: 'salon-aura',
    name: 'Aura Skin & Facial House',
    area: 'Jhamsikhel',
    city: 'Lalitpur',
    rating: 4.88,
    reviews: 133,
    distanceKm: 1.4,
    startingPrice: 1350,
    offersHome: false,
    homeTravelFee: 0,
    badge: 'Hydra facial & brow bar',
    image: '/src/assets/images/service_facial_glow_1798110711222.jpg',
    specialties: ['skin', 'lash_brow'],
  },
  {
    id: 'salon-boho',
    name: 'Boho Nail & Brow Co.',
    area: 'Pokhara Lakeside',
    city: 'Pokhara',
    rating: 4.90,
    reviews: 178,
    distanceKm: 0.9,
    startingPrice: 850,
    offersHome: true,
    homeTravelFee: 250,
    badge: 'Tourist-favorite nail bar',
    image: '/src/assets/images/poli_beauty_tech_desk_1798121202793.jpg',
    specialties: ['nails', 'lash_brow', 'hair'],
  },
  {
    id: 'salon-cloud9',
    name: 'Cloud9 Hair, Nails & Spa',
    area: 'Baneshwor',
    city: 'Kathmandu',
    rating: 4.85,
    reviews: 156,
    distanceKm: 3.0,
    startingPrice: 950,
    offersHome: false,
    homeTravelFee: 0,
    badge: 'Gloss hair & gel manicures',
    image: '/src/assets/images/service_hair_gloss_1798110710271.jpg',
    specialties: ['hair', 'nails', 'skin'],
  },
  {
    id: 'salon-koshi',
    name: 'Koshi Lash & Nail Studio',
    area: 'Bhaktapur',
    city: 'Bhaktapur',
    rating: 4.86,
    reviews: 121,
    distanceKm: 6.8,
    startingPrice: 700,
    offersHome: true,
    homeTravelFee: 300,
    badge: 'Affordable nail & brow care',
    image: '/src/assets/images/service_gel_nails_1798110709269.jpg',
    specialties: ['nails', 'lash_brow', 'bridal'],
  },
];

const AREAS = [
  'All areas',
  'Jhamsikhel',
  'Durbar Marg',
  'Baneshwor',
  'Lazimpat',
  'Patan',
  'Thamel',
  'Boudha',
  'Bhaktapur',
  'Pokhara Lakeside',
];

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  services,
  appointments,
  studioName,
  studioBranch,
  onSwitchToHost,
  onGoLanding,
  onCreateBooking,
  onNotify,
  userInvitesSent = 0,
  onShareUserReferral,
}) => {
  const [browseMode, setBrowseMode] = useState<'salon' | 'home'>('salon');
  const [areaFilter, setAreaFilter] = useState('All areas');
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | ServiceCategory>('all');
  const [showMyBookings, setShowMyBookings] = useState(false);

  // Booking modal state
  const [selectedSalon, setSelectedSalon] = useState<PartnerSalon | null>(null);
  const [bookingMode, setBookingMode] = useState<'salon' | 'home'>('salon');
  const [serviceId, setServiceId] = useState<string>(services[0]?.id || '');
  const [dateISO, setDateISO] = useState(todayISO());
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[2] || '11:00 AM');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [homeArea, setHomeArea] = useState('Jhamsikhel');
  const [homeAddress, setHomeAddress] = useState('');

  const upcomingDates = useMemo(() => generateUpcomingDates(5), []);

  const salons = useMemo(() => {
    const dynamicList = PARTNER_SALONS.map((s) =>
      s.isPrimary ? {...s, name: `${studioName} · ${studioBranch}`} : s
    );
    const q = query.trim().toLowerCase();
    return dynamicList.filter((s) => {
      if (browseMode === 'home' && !s.offersHome) return false;
      if (areaFilter !== 'All areas' && s.area !== areaFilter) return false;
      if (activeCategory !== 'all' && !s.specialties.includes(activeCategory)) return false;
      if (!q) return true;
      return `${s.name} ${s.area} ${s.city} ${s.badge}`.toLowerCase().includes(q);
    });
  }, [browseMode, areaFilter, activeCategory, query, studioName, studioBranch]);

  const userBookings = useMemo(
    () =>
      appointments
        .filter((a) => a.source === 'online' && a.status !== 'cancelled')
        .slice(0, 8),
    [appointments]
  );

  const selectedService = services.find((s) => s.id === serviceId) || services[0];
  const travelFee =
    bookingMode === 'home'
      ? selectedSalon?.homeTravelFee || HOME_TRAVEL_DEFAULT_FEE
      : 0;
  const estTotal = (selectedService?.priceNpr || 0) + travelFee;

  const openBookModal = (salon: PartnerSalon, forcedMode?: 'salon' | 'home') => {
    const mode = forcedMode || (browseMode === 'home' && salon.offersHome ? 'home' : 'salon');
    setSelectedSalon(salon);
    setBookingMode(mode);
    setHomeArea(salon.area);
    const matching =
      services.find((srv) => salon.specialties.includes(srv.category)) || services[0];
    if (matching) setServiceId(matching.id);
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSalon || !selectedService) return;
    if (!customerName.trim() || !customerPhone.trim()) {
      onNotify('Enter your name and phone number to confirm');
      return;
    }
    if (bookingMode === 'home' && !homeAddress.trim()) {
      onNotify('Enter your home address & landmark for at-home service');
      return;
    }
    onCreateBooking({
      serviceId: selectedService.id,
      serviceMode: bookingMode,
      salonName: selectedSalon.name,
      dateISO,
      timeSlot,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      homeAddress: bookingMode === 'home' ? homeAddress.trim() : undefined,
      homeArea: bookingMode === 'home' ? homeArea : undefined,
      homeTravelFeeNpr: bookingMode === 'home' ? travelFee : 0,
    });
    setSelectedSalon(null);
    setCustomerName('');
    setCustomerPhone('');
    setHomeAddress('');
  };

  return (
    <div className="min-h-screen bg-[#FFFCFD] text-[#15050D]">
      {/* Airbnb-style Top Marketplace Bar */}
      <header className="sticky top-0 z-30 border-b border-[#EFE2EA] bg-white/92 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={onGoLanding}
            className="inline-flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <img src="/poli-icon.png" alt="Poli" className="h-8 w-8 object-contain" />
            <div className="text-left leading-none">
              <span className="font-display text-lg font-extrabold tracking-[-0.04em] text-[#A80D47]">
                poli
              </span>
              <span className="ml-1.5 hidden rounded-full bg-[#FFF2F7] px-2 py-0.5 text-[10px] font-bold text-[#A80D47] sm:inline">
                User mode
              </span>
            </div>
          </button>

          {/* Center Airbnb-style Dual Experience Switch */}
          <div className="hidden items-center rounded-full border border-[#EFE2EA] bg-[#FAF5F8] p-1 md:flex">
            <button
              type="button"
              onClick={() => setBrowseMode('salon')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-all cursor-pointer ${
                browseMode === 'salon'
                  ? 'bg-white text-[#15050D] shadow-sm'
                  : 'text-[#6A4A5E] hover:text-[#15050D]'
              }`}
            >
              <Store className="h-3.5 w-3.5 text-[#A80D47]" />
              <span>In-salon</span>
            </button>
            <button
              type="button"
              onClick={() => setBrowseMode('home')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-all cursor-pointer ${
                browseMode === 'home'
                  ? 'bg-white text-[#15050D] shadow-sm'
                  : 'text-[#6A4A5E] hover:text-[#15050D]'
              }`}
            >
              <Home className="h-3.5 w-3.5 text-[#A80D47]" />
              <span>Home service</span>
            </button>
          </div>

          {/* Top-right Airbnb-style Host/User Mode Switcher + My Bookings */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowMyBookings((v) => !v)}
              className="hidden min-h-[36px] items-center gap-1.5 rounded-full border border-[#EFE2EA] bg-white px-3.5 text-xs font-semibold text-[#360725] hover:bg-[#FAF6F8] sm:inline-flex cursor-pointer"
            >
              <Calendar className="h-3.5 w-3.5 text-[#A80D47]" />
              <span>Bookings ({userBookings.length})</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToHost}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#15050D]/15 bg-[#15050D] px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#A80D47] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Host mode</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {/* Hero Search Pill (Airbnb-inspired) */}
        <section className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A80D47]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {browseMode === 'salon'
                    ? 'Book 12+ verified beauty studios & nail salons'
                    : 'Certified nail techs & beauticians at your doorstep'}
                </span>
              </p>
              <h1 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#15050D] sm:text-4xl">
                {browseMode === 'salon'
                  ? 'Where would you like to glow today?'
                  : 'Request a home beauty ritual.'}
              </h1>
            </div>

            {/* Mobile dual toggle */}
            <div className="flex w-fit rounded-full border border-[#EFE2EA] bg-[#FAF5F8] p-1 md:hidden">
              <button
                type="button"
                onClick={() => setBrowseMode('salon')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold cursor-pointer ${
                  browseMode === 'salon' ? 'bg-white text-[#15050D] shadow-sm' : 'text-[#6A4A5E]'
                }`}
              >
                <Store className="h-3.5 w-3.5 text-[#A80D47]" />
                <span>In-salon</span>
              </button>
              <button
                type="button"
                onClick={() => setBrowseMode('home')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold cursor-pointer ${
                  browseMode === 'home' ? 'bg-white text-[#15050D] shadow-sm' : 'text-[#6A4A5E]'
                }`}
              >
                <Home className="h-3.5 w-3.5 text-[#A80D47]" />
                <span>Home service</span>
              </button>
            </div>
          </div>

          {/* Search & Area Filter Bar */}
          <div className="flex flex-col gap-3 rounded-3xl border border-[#EFE2EA] bg-white p-3 shadow-[0_14px_34px_-22px_rgba(92,6,43,0.18)] sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A80D47]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search nail salon, BIAB, gel art, lash, bridal…"
                className="min-h-[42px] w-full rounded-full bg-[#FAF6F8] pl-10 pr-4 text-xs font-medium text-[#15050D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A80D47]/20"
              />
            </div>

            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:max-w-[58%]">
              {AREAS.map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setAreaFilter(area)}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                    areaFilter === area
                      ? 'bg-[#15050D] text-white'
                      : 'bg-[#F5EEF2] text-[#5E3A50] hover:text-[#15050D]'
                  }`}
                >
                  {area}
                </button>
              ))}
            </div>
          </div>

          {/* Category Strip */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                {id: 'all', label: 'All services', icon: 'crown'},
                {id: 'nails', label: 'Nails', icon: 'calendar'},
                {id: 'hair', label: 'Hair & Spa', icon: 'globe'},
                {id: 'skin', label: 'Skin & Facial', icon: 'check'},
                {id: 'lash_brow', label: 'Lash & Brow', icon: 'megaphone'},
                {id: 'bridal', label: 'Bridal', icon: 'shield'},
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-bold transition-all cursor-pointer ${
                  activeCategory === cat.id
                    ? 'border-[#A80D47] bg-[#FFF2F7] text-[#A80D47]'
                    : 'border-[#EFE2EA] bg-white text-[#5E3A50] hover:border-[#D9BACB]'
                }`}
              >
                <ColorIcon name={cat.icon} size={18} />
                <span>{cat.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Active My Bookings Drawer Strip (when toggled) */}
        {showMyBookings && (
          <section className="animate-fade-soft rounded-3xl border border-[#EFE2EA] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#15050D]">
                Your upcoming bookings ({userBookings.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowMyBookings(false)}
                className="rounded-full p-1 text-[#7A5C6E] hover:bg-[#FAF6F8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {userBookings.map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#A80D47]">
                      {b.referenceCode}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        b.serviceMode === 'home'
                          ? 'bg-[#EEF2FF] text-[#4338CA]'
                          : 'bg-[#ECFDF5] text-[#059669]'
                      }`}
                    >
                      {b.serviceMode === 'home' ? 'Home service' : 'In-salon'}
                    </span>
                  </div>
                  <p className="mt-1 font-bold text-[#15050D]">{b.serviceName}</p>
                  <p className="text-[11px] text-[#7A5C6E]">
                    {b.dateISO} · {b.timeSlot} · {formatNpr(b.totalNpr)}
                  </p>
                  {b.homeAddress && (
                    <p className="mt-1 truncate text-[11px] text-[#4338CA]">
                      {b.homeArea}: {b.homeAddress}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* User-Mode Viral Loop: Refer & Glow (Give Rs. 300, Get Rs. 300) */}
        <section className="flex flex-col gap-4 rounded-3xl border border-[#F0D5E2] bg-gradient-to-r from-[#240618] via-[#4C072B] to-[#7D0A40] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF9BC3]">
              Refer &amp; Glow
            </p>
            <h2 className="font-display text-lg font-extrabold tracking-[-0.02em] sm:text-xl">
              Invite 3 friends. Everyone gets Rs. 300 off.
            </h2>
            <p className="text-xs text-white/75 tabular-nums">
              {Math.min(3, userInvitesSent)}/3 friends invited · Free nail art add-on unlocks at 3.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Use my Poli link for Rs. 300 off your next salon or home beauty booking: https://poli.link/${studioBranch.toLowerCase().replace(/\s+/g, '')}?ref=GLOW300`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onShareUserReferral?.()}
              className="inline-flex min-h-[42px] items-center justify-center rounded-full bg-white px-5 text-xs font-bold text-[#15050D] hover:bg-[#FFE9F2] whitespace-nowrap"
            >
              Share on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => {
                try {
                  navigator.clipboard?.writeText('GLOW300');
                } catch {
                  // ignore clipboard fallback
                }
                onShareUserReferral?.();
                onNotify('Referral code GLOW300 copied — Rs. 300 off for each friend');
              }}
              className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap cursor-pointer"
            >
              Copy GLOW300
            </button>
          </div>
        </section>

        {/* Partner Salons Grid (Airbnb Listing Cards) */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {salons.map((salon) => (
            <article
              key={salon.id}
              className="group overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white transition-all hover:-translate-y-0.5 hover:shadow-[0_20px_42px_-22px_rgba(92,6,43,0.22)]"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-[#F3EBEF]">
                <img
                  src={salon.image}
                  alt={salon.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
                <span className="absolute left-3.5 top-3.5 rounded-full bg-white/92 px-3 py-1 text-[11px] font-bold text-[#15050D] backdrop-blur-sm">
                  {salon.badge}
                </span>
                {salon.offersHome && (
                  <span className="absolute bottom-3.5 left-3.5 inline-flex items-center gap-1 rounded-full bg-[#15050D]/85 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-sm">
                    <Home className="h-3 w-3 text-[#FF9BC3]" />
                    <span>Home service (+{formatNpr(salon.homeTravelFee)})</span>
                  </span>
                )}
              </div>

              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-extrabold text-[#15050D]">
                      {salon.name}
                    </h2>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#7A5C6E]">
                      <MapPin className="h-3 w-3 text-[#A80D47]" />
                      <span>
                        {salon.area}, {salon.city} · {salon.distanceKm} km
                      </span>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#15050D]">
                    <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                    {salon.rating}
                  </span>
                </div>

                <p className="mt-3 text-xs text-[#5E3A50]">
                  From <strong className="font-display text-sm text-[#15050D]">{formatNpr(salon.startingPrice)}</strong> · {salon.reviews} verified visits
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openBookModal(salon, 'salon')}
                    className={`min-h-[40px] rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      salon.offersHome
                        ? 'bg-[#A80D47] text-white hover:bg-[#890939]'
                        : 'col-span-2 bg-[#A80D47] text-white hover:bg-[#890939]'
                    }`}
                  >
                    Book in salon
                  </button>
                  {salon.offersHome && (
                    <button
                      type="button"
                      onClick={() => openBookModal(salon, 'home')}
                      className="min-h-[40px] rounded-full border border-[#E6B8CC] bg-[#FFF4F8] text-xs font-bold text-[#A80D47] hover:bg-[#FFE6F0] cursor-pointer"
                    >
                      Home request
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>

        {/* Bottom Host Invitation Strip (Airbnb-inspired) */}
        <section className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#EFE2EA] bg-gradient-to-r from-[#FFF5F9] to-white p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <ColorIcon name="crown" size={34} />
            <div>
              <h3 className="font-display text-base font-extrabold text-[#15050D]">
                Own a salon, parlor, or freelance beauty team?
              </h3>
              <p className="text-xs text-[#6C5363]">
                Switch to Host mode to manage your calendar, home requests, staff shifts, IRD bills, and express supply restocks.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSwitchToHost}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full bg-[#15050D] px-5 text-xs font-bold text-white hover:bg-[#A80D47] cursor-pointer"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Switch to Host mode</span>
          </button>
        </section>
      </main>

      {/* Dual In-Salon / Home Service Booking Modal */}
      {selectedSalon && selectedService && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1D0814]/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setSelectedSalon(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmBooking}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#A80D47]">
                  {bookingMode === 'home' ? 'At-home service request' : 'In-salon appointment'}
                </p>
                <h3 className="font-display text-lg font-extrabold text-[#15050D]">
                  {selectedSalon.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSalon(null)}
                className="rounded-full p-1.5 text-[#7A5C6E] hover:bg-[#FAF6F8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedSalon.offersHome && (
              <div className="grid grid-cols-2 rounded-full bg-[#F5EEF2] p-1">
                <button
                  type="button"
                  onClick={() => setBookingMode('salon')}
                  className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    bookingMode === 'salon' ? 'bg-white text-[#15050D] shadow-sm' : 'text-[#6A4A5E]'
                  }`}
                >
                  <Store className="h-3.5 w-3.5 text-[#A80D47]" />
                  <span>At salon</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBookingMode('home')}
                  className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    bookingMode === 'home' ? 'bg-white text-[#15050D] shadow-sm' : 'text-[#6A4A5E]'
                  }`}
                >
                  <Home className="h-3.5 w-3.5 text-[#A80D47]" />
                  <span>Home (+{formatNpr(selectedSalon.homeTravelFee)})</span>
                </button>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#7A5C6E]">
                Choose service
              </label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#E5D8E0] bg-white px-3 text-xs font-semibold text-[#15050D]"
              >
                {services.map((srv) => (
                  <option key={srv.id} value={srv.id}>
                    {srv.name} — {formatNpr(srv.priceNpr)} ({srv.durationMin} min)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#7A5C6E]">Date</label>
                <select
                  value={dateISO}
                  onChange={(e) => setDateISO(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#E5D8E0] bg-white px-3 text-xs font-semibold"
                >
                  {upcomingDates.map((d) => (
                    <option key={d.iso} value={d.iso}>
                      {d.dayShort} · {d.dateNum}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#7A5C6E]">
                  Preferred slot
                </label>
                <select
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#E5D8E0] bg-white px-3 text-xs font-semibold"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {bookingMode === 'home' && (
              <div className="space-y-2.5 rounded-2xl border border-[#E0E7FF] bg-[#F5F7FF] p-3.5">
                <p className="text-[11px] font-bold text-[#3730A3]">
                  At-home visit address (kit &amp; beautician travel +{formatNpr(travelFee)})
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <select
                    value={homeArea}
                    onChange={(e) => setHomeArea(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-[#C7D2FE] bg-white px-2.5 text-xs font-semibold"
                  >
                    <option value="Jhamsikhel">Jhamsikhel</option>
                    <option value="Lalitpur">Lalitpur</option>
                    <option value="Baneshwor">Baneshwor</option>
                    <option value="Thamel">Thamel</option>
                    <option value="Bhaktapur">Bhaktapur</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={homeAddress}
                    onChange={(e) => setHomeAddress(e.target.value)}
                    placeholder="House / street / landmark"
                    className="min-h-[38px] rounded-xl border border-[#C7D2FE] bg-white px-3 text-xs sm:col-span-2"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="min-h-[40px] rounded-xl border border-[#E5D8E0] px-3 text-xs"
              />
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className="min-h-[40px] rounded-xl border border-[#E5D8E0] px-3 text-xs"
              />
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-[#FFF4F8] px-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-[#6E1A3D]">Estimated total</p>
                <p className="text-[11px] text-[#8C5B73]">
                  {bookingMode === 'home'
                    ? `Service ${formatNpr(selectedService.priceNpr)} + Home visit ${formatNpr(travelFee)}`
                    : 'Includes instant eSewa QR confirmation'}
                </p>
              </div>
              <span className="font-display text-lg font-extrabold text-[#A80D47] tabular-nums">
                {formatNpr(estTotal)}
              </span>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#A80D47] text-xs font-bold text-white hover:bg-[#890939] cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {bookingMode === 'home'
                  ? `Request home service · ${formatNpr(estTotal)}`
                  : `Book appointment · ${formatNpr(estTotal)}`}
              </span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
