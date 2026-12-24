import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronRight,
} from 'lucide-react';
import {ColorIcon} from './ColorIcon';
import {
  Appointment,
  HabitLoopState,
  InventoryItem,
  IRDInvoice,
  LedgerEntry,
  RolePermission,
} from '../types';
import {formatNpr, todayISO} from '../data/studioData';
import {GrowthHabitPanel} from './GrowthHabitPanel';

interface DashboardViewProps {
  ownerName: string;
  permission: RolePermission;
  appointments: Appointment[];
  inventory: InventoryItem[];
  invoices: IRDInvoice[];
  ledger: LedgerEntry[];
  searchQuery: string;
  onQuickBook: () => void;
  onStartCheckout: (appointmentId?: string) => void;
  onOpenEsewaModal: (appointmentId: string) => void;
  onOpenAppointments: () => void;
  onOpenInventory: () => void;
  onOpenReports: () => void;
  onOpenConsentCheckin?: (appointmentId: string) => void;
  signedAppointmentIds?: string[];
  studioName?: string;
  studioSlug?: string;
  habit?: HabitLoopState;
  onToggleHabitTask?: (key: keyof HabitLoopState['dailyTasks']) => void;
  onShareHostReferral?: () => void;
  onNotify?: (msg: string) => void;
}

type ChartRange = '7D' | '30D' | '1Y';

const SILK_WAVE_BG = '/src/assets/images/poli_silk_wave_bg_1798111777801.jpg';
const DARK_PETAL_BG = '/src/assets/images/poli_dark_petal_card_1798111778683.jpg';

const CHART_SERIES: Record<
  ChartRange,
  {labels: string[]; values: number[]; trendPct: number; compareLabel: string; baseSum: number}
> = {
  '7D': {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    values: [2800, 3400, 3100, 4600, 4100, 5800, 6200],
    trendPct: 14,
    compareLabel: 'vs previous 7 days',
    baseSum: 0,
  },
  '30D': {
    labels: ['Apr 1', 'Apr 8', 'Apr 15', 'Apr 22', 'Apr 30'],
    values: [2200, 2900, 2500, 3700, 3400, 4800, 4500, 5800, 6200, 6800],
    trendPct: 18,
    compareLabel: 'vs previous 30 days',
    baseSum: 26731, // Adds live today invoices on top to feel real & responsive (~NPR 31,000+)
  },
  '1Y': {
    labels: ['May', 'Aug', 'Nov', 'Feb', 'Apr'],
    values: [18500, 22400, 26000, 24800, 29500, 31200, 34800, 33600, 38400, 42100],
    trendPct: 32,
    compareLabel: 'vs previous year',
    baseSum: 318000,
  },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  ownerName,
  permission,
  appointments,
  inventory,
  invoices,
  searchQuery,
  onStartCheckout,
  onOpenEsewaModal,
  onOpenAppointments,
  onOpenInventory,
  onOpenReports,
  onOpenConsentCheckin,
  signedAppointmentIds = [],
  studioName = 'Poli Studio',
  studioSlug = 'jhamsikhel',
  habit,
  onToggleHabitTask,
  onShareHostReferral,
  onNotify = () => {},
}) => {
  const [range, setRange] = useState<ChartRange>('30D');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const today = todayISO();

  const stats = useMemo(() => {
    const todayAppts = appointments.filter((a) => a.dateISO === today);
    const scheduled = todayAppts.filter(
      (a) => a.status === 'confirmed' || a.status === 'checked_in' || a.status === 'awaiting_advance'
    ).length;
    const completed = todayAppts.filter((a) => a.status === 'completed').length;
    const cancelled = todayAppts.filter((a) => a.status === 'cancelled').length;
    const salesToday = invoices
      .filter((i) => i.status === 'active')
      .reduce((sum, i) => sum + i.grandTotalNpr, 0);
    const lowStockCount = inventory.filter((i) => i.stockQty <= i.reorderLevel).length;
    const pendingAdvance = appointments.filter((a) => a.status === 'awaiting_advance');
    return {scheduled, completed, cancelled, salesToday, lowStockCount, pendingAdvance};
  }, [appointments, inventory, invoices, today]);

  const chartData = useMemo(() => {
    const cfg = CHART_SERIES[range];
    const values = [...cfg.values];
    const liveTail = Math.max(0, stats.salesToday);
    if (range === '30D') {
      values[values.length - 1] = values[values.length - 1] + Math.round(liveTail * 0.25);
    } else if (range === '7D') {
      values[values.length - 1] = liveTail > 0 ? liveTail : values[values.length - 1];
    }
    const total =
      range === '7D'
        ? values.reduce((a, b) => a + b, 0)
        : cfg.baseSum + stats.salesToday;
    const maxV = Math.max(...values) * 1.18;
    const minV = Math.min(...values) * 0.65;
    return {...cfg, values, total, maxV, minV};
  }, [range, stats.salesToday]);

  // Smooth cubic bezier SVG path for the magenta silk sales chart
  const svgChart = useMemo(() => {
    const w = 640;
    const h = 190;
    const padX = 18;
    const padTop = 26;
    const padBottom = 16;
    const innerW = w - padX * 2;
    const innerH = h - padTop - padBottom;

    const pts = chartData.values.map((val, idx) => {
      const x = padX + (idx / Math.max(1, chartData.values.length - 1)) * innerW;
      const norm = (val - chartData.minV) / Math.max(1, chartData.maxV - chartData.minV);
      const y = padTop + innerH - norm * innerH;
      return {x, y, val};
    });

    let lineD = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cx = (prev.x + curr.x) / 2;
      lineD += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }

    const areaD = `${lineD} L ${pts[pts.length - 1].x} ${h} L ${pts[0].x} ${h} Z`;
    return {w, h, pts, lineD, areaD};
  }, [chartData]);

  const activePtIndex = hoverIdx ?? svgChart.pts.length - 1;
  const activePt = svgChart.pts[activePtIndex];

  const matchingQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = appointments.filter((a) => a.status !== 'cancelled');
    if (!q) return list.slice(0, 4);
    return list.filter(
      (a) =>
        a.customerName.toLowerCase().includes(q) ||
        a.serviceName.toLowerCase().includes(q) ||
        a.assignedStaffName.toLowerCase().includes(q) ||
        a.referenceCode.toLowerCase().includes(q)
    );
  }, [appointments, searchQuery]);

  const activeBookingsCount = appointments.filter((a) => a.status !== 'cancelled').length;

  return (
    <div className="relative animate-fade-soft space-y-5 pb-8">
      {/* Silky pink petal wave backdrop across top-right (matches user mockup) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-0 top-0 -z-0 hidden h-[420px] w-[72%] overflow-hidden opacity-75 lg:block"
      >
        <img
          src={SILK_WAVE_BG}
          alt=""
          className="h-full w-full object-cover object-right-top"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-transparent via-[#FDF9FB]/40 to-[#FDF9FB]" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#FDF9FB]" />
      </div>

      {/* Welcome Greeting */}
      <div className="relative z-10 pt-1">
        <h1 className="font-display text-[1.85rem] font-normal leading-tight tracking-[-0.025em] text-[#230418] sm:text-[2.35rem]">
          Welcome to{' '}
          <span className="font-extrabold text-[#B81054]">Poli</span>
          <img
            src="/poli-icon.png"
            alt=""
            className="ml-1.5 inline-block h-7 w-7 -translate-y-1 object-contain sm:h-8 sm:w-8"
          />
        </h1>
        <p className="font-display text-[1.6rem] font-extrabold leading-tight tracking-[-0.03em] text-[#1D0814] sm:text-[2.1rem]">
          {ownerName}
        </p>
        <p className="mt-1 text-xs font-medium text-[#6C5363]">
          {permission.label} · Max discount {permission.maxDiscountPercent}%
        </p>
      </div>

      {/* 4 KPI Stat Cards using unified colorful icon system */}
      <section className="relative z-10 grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        {/* Scheduled */}
        <button
          type="button"
          onClick={onOpenAppointments}
          className="group flex items-center gap-3.5 rounded-3xl border border-[#F0E4EC] bg-white/95 p-4 text-left shadow-[0_6px_24px_-12px_rgba(116,16,66,0.12)] backdrop-blur-sm transition-all hover:border-[#E8B8CE] hover:-translate-y-0.5 cursor-pointer"
        >
          <ColorIcon name="calendar" size={38} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-2xl font-extrabold text-[#1E0815] tabular-nums">
                {stats.scheduled}
              </span>
              <ChevronRight className="h-4 w-4 text-[#9C7F90] transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-xs font-semibold text-[#3C2232]">Scheduled</p>
            <p className="text-[11px] text-[#8A7080] tabular-nums">
              {stats.pendingAdvance.length} awaiting QR
            </p>
          </div>
        </button>

        {/* Completed */}
        <button
          type="button"
          onClick={onOpenReports}
          className="group flex items-center gap-3.5 rounded-3xl border border-[#F0E4EC] bg-white/95 p-4 text-left shadow-[0_6px_24px_-12px_rgba(116,16,66,0.12)] backdrop-blur-sm transition-all hover:border-[#CBE2C1] hover:-translate-y-0.5 cursor-pointer"
        >
          <ColorIcon name="check" size={38} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-2xl font-extrabold text-[#1E0815] tabular-nums">
                {stats.completed}
              </span>
              <ChevronRight className="h-4 w-4 text-[#9C7F90] transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-xs font-semibold text-[#3C2232]">Completed</p>
            <p className="text-[11px] text-[#8A7080]">Auto-deducted</p>
          </div>
        </button>

        {/* No shows / Cancellations */}
        <button
          type="button"
          onClick={onOpenAppointments}
          className="group flex items-center gap-3.5 rounded-3xl border border-[#F0E4EC] bg-white/95 p-4 text-left shadow-[0_6px_24px_-12px_rgba(116,16,66,0.12)] backdrop-blur-sm transition-all hover:border-[#F3C2CF] hover:-translate-y-0.5 cursor-pointer"
        >
          <ColorIcon name="cancel" size={38} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-2xl font-extrabold text-[#1E0815] tabular-nums">
                {stats.cancelled}
              </span>
              <ChevronRight className="h-4 w-4 text-[#9C7F90] transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="truncate text-xs font-semibold text-[#3C2232]">No shows / Cancels</p>
            <p className="text-[11px] text-[#8A7080]">eSewa protected</p>
          </div>
        </button>

        {/* Sales Today */}
        <button
          type="button"
          onClick={onOpenReports}
          className="group flex items-center gap-3.5 rounded-3xl border border-[#F0E4EC] bg-white/95 p-4 text-left shadow-[0_6px_24px_-12px_rgba(116,16,66,0.12)] backdrop-blur-sm transition-all hover:border-[#C5DAF5] hover:-translate-y-0.5 cursor-pointer"
        >
          <ColorIcon name="sales" size={38} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="truncate font-display text-lg font-extrabold text-[#1E0815] tabular-nums sm:text-xl">
                NPR {stats.salesToday.toLocaleString('en-IN')}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#9C7F90] transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-xs font-semibold text-[#3C2232]">Sales Today</p>
            <p className="text-[11px] text-[#8A7080]">Incl. 13% VAT</p>
          </div>
        </button>
      </section>

      {/* Main Split: Sales Chart (8 cols) + Appointments & Insight Card (4 cols) */}
      <section className="relative z-10 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Sales Area Chart Card */}
        <div className="flex flex-col rounded-3xl border border-[#F0E4EC] bg-white p-5 shadow-[0_8px_30px_-16px_rgba(116,16,66,0.14)] sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ColorIcon name="sales" size={28} />
              <div>
                <h2 className="font-display text-base font-bold text-[#1E0815]">Sales</h2>
                <p className="text-xs text-[#7A5C6E]">Your revenue at a glance</p>
              </div>
            </div>

            {/* 7D / 30D / 1Y segmented selector */}
            <div className="inline-flex items-center gap-1 rounded-full border border-[#F0E4EC] bg-[#FBF8FA] p-1">
              {(['7D', '30D', '1Y'] as ChartRange[]).map((r) => {
                const active = range === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setRange(r);
                      setHoverIdx(null);
                    }}
                    className={`min-h-[30px] rounded-full px-3.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#A80D47] text-white shadow-sm'
                        : 'text-[#6C5363] hover:text-[#230418]'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4">
            <p className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#1A0512] tabular-nums sm:text-[2.25rem]">
              NPR {chartData.total.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#2E8538]">
              <ArrowUp className="h-3.5 w-3.5" />
              <span>+{chartData.trendPct}%</span>
              <span className="font-normal text-[#6C5363]">{chartData.compareLabel}</span>
            </p>
          </div>

          {/* Interactive SVG Area Chart */}
          <div className="relative mt-4 flex-1">
            <svg
              viewBox={`0 0 ${svgChart.w} ${svgChart.h}`}
              className="h-44 w-full overflow-visible sm:h-52"
              role="img"
              aria-label={`Sales revenue trend over ${range}`}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="poliSalesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E91E73" stopOpacity="0.42" />
                  <stop offset="65%" stopColor="#F8A8CB" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Soft horizontal gridlines */}
              {[0.25, 0.5, 0.75, 1].map((t) => (
                <line
                  key={t}
                  x1="18"
                  x2={svgChart.w - 18}
                  y1={26 + (svgChart.h - 42) * t}
                  y2={26 + (svgChart.h - 42) * t}
                  stroke="#F4EAF0"
                  strokeWidth="1"
                />
              ))}

              {/* Area + magenta line */}
              <path d={svgChart.areaD} fill="url(#poliSalesFill)" />
              <path
                d={svgChart.lineD}
                fill="none"
                stroke="#DF1669"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Hover guide line */}
              <line
                x1={activePt.x}
                x2={activePt.x}
                y1={activePt.y}
                y2={svgChart.h}
                stroke="#F2B8CF"
                strokeWidth="1"
                strokeDasharray="3 3"
              />

              {/* Active point dot */}
              <circle cx={activePt.x} cy={activePt.y} r="9" fill="#FFFFFF" stroke="#FCE0EB" strokeWidth="2" />
              <circle cx={activePt.x} cy={activePt.y} r="5" fill="#DF1669" />

              {/* Interactive hit columns */}
              {svgChart.pts.map((pt, i) => (
                <rect
                  key={i}
                  x={pt.x - 28}
                  y={0}
                  width="56"
                  height={svgChart.h}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={() => setHoverIdx(i)}
                />
              ))}
            </svg>

            {/* Floating tooltip bubble matching mockup */}
            <div
              className="pointer-events-none absolute -top-1 rounded-2xl border border-[#F0E4EC] bg-white px-3 py-1.5 text-center shadow-[0_6px_18px_-6px_rgba(116,16,66,0.18)]"
              style={{
                left: `clamp(0px, calc(${(activePt.x / svgChart.w) * 100}% - 58px), calc(100% - 122px))`,
              }}
            >
              <p className="font-mono text-xs font-bold text-[#1A0512] tabular-nums whitespace-nowrap">
                NPR {(hoverIdx === null ? chartData.total : activePt.val).toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] text-[#7A5C6E] whitespace-nowrap">
                {hoverIdx === null
                  ? range === '7D'
                    ? '7 days'
                    : range === '30D'
                      ? '30 days'
                      : '1 year'
                  : `Period ${activePtIndex + 1}`}
              </p>
            </div>

            {/* X-axis labels */}
            <div className="mt-1 flex items-center justify-between px-4 text-[11px] font-medium text-[#7A5C6E]">
              {chartData.labels.map((lbl) => (
                <span key={lbl}>{lbl}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Stack: Appointments Summary + Dark Magenta Insight Card */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          {/* Appointments Summary */}
          <div className="rounded-3xl border border-[#F0E4EC] bg-white p-5 shadow-[0_8px_30px_-16px_rgba(116,16,66,0.14)]">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#1E0815]">
                <ColorIcon name="calendar" size={22} />
                <span>Appointments</span>
              </h2>
              <button
                type="button"
                onClick={onOpenAppointments}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#C21459] hover:underline cursor-pointer"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 divide-y divide-[#F4ECF1] text-sm">
              <div className="flex items-center justify-between py-2.5">
                <span className="flex items-center gap-2.5 text-[#3C2232]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F0387A]" />
                  <span>Yesterday</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#1E0815] tabular-nums">
                  <span>1</span>
                  <ArrowDown className="h-3.5 w-3.5 text-[#C81D4D]" />
                </span>
              </div>

              <div className="flex items-center justify-between py-2.5">
                <span className="flex items-center gap-2.5 text-[#3C2232]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#DF1669]" />
                  <span>Last 7 days</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#1E0815] tabular-nums">
                  <span>{10 + activeBookingsCount}</span>
                  <ArrowUp className="h-3.5 w-3.5 text-[#2E8538]" />
                </span>
              </div>

              <div className="flex items-center justify-between py-2.5">
                <span className="flex items-center gap-2.5 text-[#3C2232]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F7A3C6]" />
                  <span>Last 30 days</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#1E0815] tabular-nums">
                  <span>{14 + activeBookingsCount}</span>
                  <ArrowUp className="h-3.5 w-3.5 text-[#2E8538]" />
                </span>
              </div>
            </div>
          </div>

          {/* Velvety Dark Petal INSIGHT Card (exact match to mockup) */}
          <div className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-3xl bg-[#660530] p-6 text-white shadow-[0_14px_34px_-16px_rgba(102,5,48,0.5)]">
            <img
              src={DARK_PETAL_BG}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-right-bottom opacity-95"
            />
            <div className="relative z-10">
              <p className="text-[11px] font-semibold tracking-[0.09em] text-white/75">
                INSIGHT
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-extrabold leading-tight">
                You're growing!
              </h3>
              <p className="mt-1.5 max-w-[230px] text-xs leading-relaxed text-white/85">
                Your sales are up {chartData.trendPct}% compared to last month.
                {stats.lowStockCount > 0 && ` ${stats.lowStockCount} stock items need restocking.`}
              </p>
            </div>
            <div className="relative z-10 mt-5">
              <button
                type="button"
                onClick={onOpenReports}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/35 bg-white/10 px-4 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 cursor-pointer"
              >
                <span>View details</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Operational Quick Queue & Alerts Strip */}
      <section className="relative z-10 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="overflow-hidden rounded-3xl border border-[#F0E4EC] bg-white lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#F4ECF1] px-5 py-3.5">
            <h2 className="font-display text-sm font-bold text-[#1E0815]">
              Today's active queue {searchQuery ? `· Filtered for "${searchQuery}"` : ''}
            </h2>
            <button
              type="button"
              onClick={onOpenAppointments}
              className="text-xs font-semibold text-[#C21459] hover:underline cursor-pointer"
            >
              Manage all
            </button>
          </div>
          <div className="divide-y divide-[#F5EDF2]">
            {matchingQueue.length === 0 ? (
              <p className="px-5 py-6 text-center text-xs text-[#7A5C6E]">
                No matching appointments found.
              </p>
            ) : (
              matchingQueue.map((apt) => {
                const isPending = apt.status === 'awaiting_advance';
                return (
                  <div
                    key={apt.id}
                    className="flex flex-col gap-2.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-[68px] shrink-0 font-mono text-xs font-semibold text-[#230418] tabular-nums">
                        {apt.timeSlot}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#1E0815]">
                          {apt.customerName} · {apt.serviceName}
                        </p>
                        <p className="text-[11px] text-[#7A5C6E]">
                          Auto-assigned: {apt.assignedStaffName}
                          {isPending ? ` · Awaiting ${apt.advancePercent}% eSewa` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {apt.status !== 'completed' && onOpenConsentCheckin && (
                        <button
                          type="button"
                          onClick={() => onOpenConsentCheckin(apt.id)}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            signedAppointmentIds.includes(apt.id) || apt.status === 'checked_in'
                              ? 'border-[#CBE2C1] bg-[#F4FBF1] text-[#1E4620]'
                              : 'border-[#E2D2DC] bg-white text-[#15050D] hover:border-[#A80D47] hover:text-[#A80D47]'
                          }`}
                        >
                          <span>
                            {signedAppointmentIds.includes(apt.id)
                              ? 'Consent saved'
                              : apt.status === 'checked_in'
                                ? 'Update consent'
                                : 'Check in'}
                          </span>
                        </button>
                      )}
                      {isPending ? (
                        <button
                          type="button"
                          onClick={() => onOpenEsewaModal(apt.id)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#4C9B36] px-3.5 text-xs font-semibold text-white hover:bg-[#3A7A28] cursor-pointer"
                        >
                          <ColorIcon name="qr" size={16} />
                          <span>Verify QR</span>
                        </button>
                      ) : apt.status !== 'completed' ? (
                        <button
                          type="button"
                          onClick={() => onStartCheckout(apt.id)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#A80D47] px-3.5 text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
                        >
                          <ColorIcon name="pos" size={16} />
                          <span>Checkout</span>
                        </button>
                      ) : (
                        <span className="font-mono text-xs text-[#6C5363] tabular-nums">
                          {formatNpr(apt.totalNpr)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Low Stock & Pending Hold Compact Alert Card */}
        <div className="flex flex-col justify-between gap-3 rounded-3xl border border-[#F0E4EC] bg-white p-5 lg:col-span-4">
          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold text-[#1E0815]">Studio alerts</h2>
            <button
              type="button"
              onClick={onOpenInventory}
              className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#FFFBF2] px-3.5 py-3 text-left transition-colors hover:bg-[#FFF5DE] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-[#8C530A]">
                <ColorIcon name="alert" size={20} />
                <span>{stats.lowStockCount} low-stock SKUs</span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#A9752F]" />
            </button>

            <button
              type="button"
              onClick={() =>
                stats.pendingAdvance[0]
                  ? onOpenEsewaModal(stats.pendingAdvance[0].id)
                  : onOpenAppointments()
              }
              className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#FFF3F8] px-3.5 py-3 text-left transition-colors hover:bg-[#FFE6F0] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-[#A80D47]">
                <ColorIcon name="clock" size={20} />
                <span>{stats.pendingAdvance.length} unconfirmed eSewa holds</span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#C21459]" />
            </button>
          </div>
          <p className="text-[11px] text-[#7A5C6E]">
            Tip: Switch role in sidebar or avatar menu to test discount permission limits.
          </p>
        </div>
      </section>

      {habit && onToggleHabitTask && onShareHostReferral && (
        <GrowthHabitPanel
          studioName={studioName}
          studioSlug={studioSlug}
          habit={habit}
          onToggleTask={onToggleHabitTask}
          onShareHostReferral={onShareHostReferral}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
