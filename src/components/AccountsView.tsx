import React, {useMemo, useState} from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Download,
  FileText,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Appointment,
  AuditLogEntry,
  AutoReportRule,
  InventoryItem,
  IRDInvoice,
  LedgerEntry,
  ReportCadenceId,
  ReportDeliveryLog,
  StaffMember,
  SupplyOrder,
} from '../types';
import {
  EXPENSE_CATEGORIES,
  formatNpr,
  formatTimeNow,
  todayISO,
} from '../data/studioData';
import {ColorIcon} from './ColorIcon';
import {AutoReportsPanel} from './AutoReportsPanel';

interface AccountsViewProps {
  invoices: IRDInvoice[];
  ledger: LedgerEntry[];
  staff: StaffMember[];
  appointments: Appointment[];
  auditLogs: AuditLogEntry[];
  inventory?: InventoryItem[];
  supplyOrders?: SupplyOrder[];
  onAddExpense: (payload: {
    category: string;
    description: string;
    amountNpr: number;
    paymentMethod: string;
  }) => void;
  onViewInvoice: (invoiceId: string) => void;
  studioName?: string;
  autoReportRules?: AutoReportRule[];
  reportLogs?: ReportDeliveryLog[];
  digestMetrics?: {
    revenueNpr: number;
    appointmentsCount: number;
    completedCount: number;
    vatNpr: number;
    lowStockCount: number;
    membersMrrNpr: number;
    academyCollectedNpr: number;
    academyPendingNpr: number;
  };
  onUpdateReportRule?: (id: ReportCadenceId, patch: Partial<AutoReportRule>) => void;
  onSendReportNow?: (rule: AutoReportRule, summary: string) => void;
  onNotify?: (msg: string) => void;
}

type AccTab = 'report' | 'auto' | 'ledger' | 'team' | 'ird';

const METHOD_COLORS: Record<string, {bar: string; dot: string}> = {
  eSewa: {bar: 'bg-[#16A34A]', dot: 'bg-[#16A34A]'},
  'eSewa QR': {bar: 'bg-[#16A34A]', dot: 'bg-[#16A34A]'},
  'Fonepay QR': {bar: 'bg-[#D91B60]', dot: 'bg-[#D91B60]'},
  Card: {bar: 'bg-[#2563EB]', dot: 'bg-[#2563EB]'},
  Cash: {bar: 'bg-[#D97706]', dot: 'bg-[#D97706]'},
  Bank: {bar: 'bg-[#6D28D9]', dot: 'bg-[#6D28D9]'},
};

export const AccountsView: React.FC<AccountsViewProps> = ({
  invoices,
  ledger,
  staff,
  appointments,
  auditLogs,
  inventory = [],
  supplyOrders = [],
  onAddExpense,
  onViewInvoice,
  studioName = 'Poli Studio',
  autoReportRules = [],
  reportLogs = [],
  digestMetrics,
  onUpdateReportRule,
  onSendReportNow,
  onNotify = () => {},
}) => {
  const [tab, setTab] = useState<AccTab>('report');
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[1]);
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expMethod, setExpMethod] = useState('Cash');

  const today = todayISO();

  const dailySummary = useMemo(() => {
    const activeInv = invoices.filter((i) => i.status === 'active');
    const voidedInv = invoices.filter((i) => i.status === 'voided');
    const grossSales = activeInv.reduce((s, i) => s + i.grossSubtotalNpr, 0);
    const totalDiscounts = activeInv.reduce((s, i) => s + i.discountNpr, 0);
    const netTaxable = activeInv.reduce((s, i) => s + i.taxableAmountNpr, 0);
    const vatCollected = activeInv.reduce((s, i) => s + i.vatAmountNpr, 0);
    const totalBilled = activeInv.reduce((s, i) => s + i.grandTotalNpr, 0);

    const cashIn = ledger
      .filter((l) => l.type === 'income')
      .reduce((s, l) => s + l.amountNpr, 0);
    const expenses = ledger
      .filter((l) => l.type === 'expense')
      .reduce((s, l) => s + l.amountNpr, 0);

    // Direct cost of goods (supply restocks & product costs) for true gross margin
    const directSupplySpend = ledger
      .filter(
        (l) =>
          l.type === 'expense' &&
          /supply|restock|stock|consumable|retail|product/i.test(`${l.category} ${l.description}`)
      )
      .reduce((s, l) => s + l.amountNpr, 0);

    const supplyOrdersCost = supplyOrders.reduce((s, o) => s + o.totalChargedNpr, 0);
    const effectiveCogs = directSupplySpend > 0 ? directSupplySpend : Math.round(grossSales * 0.22);
    const grossProfitNpr = Math.max(0, cashIn - effectiveCogs);
    const grossMarginPct = cashIn > 0 ? Math.round((grossProfitNpr / cashIn) * 100) : 0;

    // Capital efficiency: shelf stock value vs revenue velocity
    const stockCapitalTiedUp = inventory.reduce(
      (s, item) => s + Math.round(item.stockQty * item.unitCostNpr),
      0
    );
    const lowStockCount = inventory.filter((i) => i.stockQty <= i.reorderLevel).length;
    const estMonthlyRev = Math.max(totalBilled * 6, cashIn * 4);
    const capitalTurnover =
      stockCapitalTiedUp > 0 ? Number((estMonthlyRev / stockCapitalTiedUp).toFixed(1)) : 0;

    // Operational efficiency: avg ticket, kept rate, digital collection %
    const avgTicket = activeInv.length > 0 ? Math.round(netTaxable / activeInv.length) : 0;
    const nonCancelled = appointments.filter((a) => a.status !== 'cancelled').length;
    const keptRatePct =
      appointments.length > 0 ? Math.round((nonCancelled / appointments.length) * 100) : 100;

    const byMethod: Record<string, number> = {};
    let digitalIn = 0;
    for (const l of ledger.filter((x) => x.type === 'income')) {
      byMethod[l.paymentMethod] = (byMethod[l.paymentMethod] || 0) + l.amountNpr;
      if (/esewa|fonepay|qr|card|bank/i.test(l.paymentMethod)) digitalIn += l.amountNpr;
    }
    const digitalSharePct = cashIn > 0 ? Math.round((digitalIn / cashIn) * 100) : 0;

    const netCashflow = cashIn - expenses;
    const operatingMarginPct = cashIn > 0 ? Math.round((netCashflow / cashIn) * 100) : 0;
    const cashSplitPct =
      cashIn + expenses > 0 ? Math.round((cashIn / (cashIn + expenses)) * 100) : 100;

    return {
      grossSales,
      totalDiscounts,
      netTaxable,
      vatCollected,
      totalBilled,
      cashIn,
      expenses,
      netCashflow,
      operatingMarginPct,
      grossProfitNpr,
      grossMarginPct,
      effectiveCogs,
      supplyOrdersCost,
      stockCapitalTiedUp,
      lowStockCount,
      capitalTurnover,
      avgTicket,
      keptRatePct,
      digitalSharePct,
      cashSplitPct,
      byMethod,
      invoiceCount: activeInv.length,
      voidedCount: voidedInv.length,
    };
  }, [invoices, ledger, inventory, supplyOrders, appointments]);

  const teamStats = useMemo(() => {
    const activeInv = invoices.filter((i) => i.status === 'active');
    const totalContrib = Math.max(
      1,
      activeInv.reduce((s, i) => s + i.taxableAmountNpr, 0)
    );
    return staff
      .map((st) => {
        const stInvoices = activeInv.filter((inv) => inv.staffId === st.id);
        const serviceRev = stInvoices.reduce(
          (sum, inv) =>
            sum +
            inv.lines
              .filter((l) => l.type === 'service')
              .reduce((a, b) => a + b.lineTotalNpr, 0),
          0
        );
        const retailRev = stInvoices.reduce(
          (sum, inv) =>
            sum +
            inv.lines
              .filter((l) => l.type === 'retail')
              .reduce((a, b) => a + b.lineTotalNpr, 0),
          0
        );
        const sessions = appointments.filter(
          (a) => a.dateISO === today && a.assignedStaffId === st.id && a.status !== 'cancelled'
        ).length;
        const total = serviceRev + retailRev;
        return {
          staff: st,
          sessions,
          serviceRev,
          retailRev,
          total,
          sharePct: Math.round((total / totalContrib) * 100),
          avgTicket: stInvoices.length > 0 ? Math.round(total / stInvoices.length) : 0,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [appointments, invoices, staff, today]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return ledger.filter((l) => {
      if (ledgerFilter !== 'all' && l.type !== ledgerFilter) return false;
      if (!q) return true;
      return `${l.description} ${l.category} ${l.paymentMethod} ${l.refCode || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [ledger, ledgerFilter, ledgerSearch]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter((inv) =>
      `${inv.invoiceNumber} ${inv.customerName} ${inv.staffName}`.toLowerCase().includes(q)
    );
  }, [invoices, invoiceSearch]);

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'Type', 'Category', 'Description', 'Method', 'Ref', 'Amount (NPR)'];
    const rows = ledger.map((l) => [
      l.timestamp,
      l.type,
      l.category,
      `"${l.description.replace(/"/g, '""')}"`,
      l.paymentMethod,
      l.refCode || '',
      String(l.amountNpr),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `poli-daily-report-${today}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(1, Number(expAmount) || 0);
    if (!amt || !expDesc.trim()) return;
    onAddExpense({
      category: expCategory,
      description: expDesc.trim(),
      amountNpr: amt,
      paymentMethod: expMethod,
    });
    setExpDesc('');
    setExpAmount('');
    setShowExpenseModal(false);
  };

  const tabCounts: {id: AccTab; label: string}[] = [
    {id: 'report', label: 'Overview & Margins'},
    {id: 'auto', label: 'Auto Reports (6)'},
    {id: 'ledger', label: `Cash Ledger (${ledger.length})`},
    {id: 'team', label: 'Team Sales'},
    {id: 'ird', label: `IRD & Audit (${invoices.length})`},
  ];

  return (
    <div className="animate-fade-soft space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#1D0814]">
            Accounting &amp; IRD
          </h1>
          <p className="mt-0.5 text-xs text-[#7A5C6E]">
            Live gross margin, capital efficiency, team revenue share, and IRD Nepal VAT compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E4D6DF] bg-white px-4 text-xs font-semibold text-[#360725] transition-colors hover:bg-[#FAF6F8] cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowExpenseModal(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#A80D47] px-4 text-xs font-bold text-white shadow-[0_6px_18px_-6px_rgba(168,13,71,0.5)] transition-colors hover:bg-[#890939] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Record expense</span>
          </button>
        </div>
      </div>

      {/* Clean Pill Sub-tabs */}
      <div className="no-scrollbar flex overflow-x-auto pb-0.5">
        <div className="inline-flex rounded-full border border-[#EFE2EA] bg-white p-1">
          {tabCounts.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] rounded-full px-4 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#A80D47] text-white'
                  : 'text-[#6A4A5E] hover:text-[#1D0814]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. EXECUTIVE FINANCIAL & EFFICIENCY OVERVIEW */}
      {tab === 'auto' && onUpdateReportRule && onSendReportNow && digestMetrics && (
        <AutoReportsPanel
          studioName={studioName}
          rules={autoReportRules}
          logs={reportLogs}
          digestMetrics={digestMetrics}
          onUpdateRule={onUpdateReportRule}
          onSendNow={onSendReportNow}
          onNotify={onNotify}
        />
      )}

      {tab === 'report' && (
        <div className="space-y-5">
          {/* Berry-to-Plum Hero Financial Card */}
          <section
            className="overflow-hidden rounded-3xl p-5 text-white shadow-[0_18px_40px_-22px_rgba(92,6,43,0.55)] sm:p-6"
            style={{
              background:
                'linear-gradient(125deg, #B91358 0%, #7C0839 55%, #3C031B 100%)',
            }}
          >
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex items-start gap-4">
                <ColorIcon name="sales" size={44} className="mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-white/75">
                    Net operating cashflow
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                    {formatNpr(dailySummary.netCashflow)}
                  </p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-white/80">
                    <span className="font-semibold text-[#6EE7B7]">
                      {dailySummary.grossMarginPct}% gross margin
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{dailySummary.operatingMarginPct}% operating margin</span>
                    <span aria-hidden="true">·</span>
                    <span>{dailySummary.invoiceCount} IRD bills active</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-white/15 pt-4 lg:border-t-0 lg:pt-0 lg:text-right">
                <div>
                  <p className="text-[11px] text-white/70">Cash in</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-[#6EE7B7] tabular-nums sm:text-base">
                    {formatNpr(dailySummary.cashIn)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-white/70">Expenses</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-[#FBCFE8] tabular-nums sm:text-base">
                    {formatNpr(dailySummary.expenses)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-white/70">VAT (13%)</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-[#FDE68A] tabular-nums sm:text-base">
                    {formatNpr(dailySummary.vatCollected)}
                  </p>
                </div>
              </div>
            </div>

            {/* Horizontal Inflow vs Outflow Split Bar */}
            <div className="mt-5">
              <div className="flex justify-between text-[11px] font-semibold text-white/80 tabular-nums">
                <span>Revenue inflow ({dailySummary.cashSplitPct}%)</span>
                <span>Operating outflow ({100 - dailySummary.cashSplitPct}%)</span>
              </div>
              <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-[#34D399] transition-all"
                  style={{width: `${Math.max(4, dailySummary.cashSplitPct)}%`}}
                />
                <div
                  className="h-full bg-[#F472B6] transition-all"
                  style={{width: `${Math.max(0, 100 - dailySummary.cashSplitPct)}%`}}
                />
              </div>
            </div>
          </section>

          {/* 3 Executive Efficiency Cards (Gross Margin · Capital Efficiency · Operational Efficiency) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Gross Margin */}
            <article className="rounded-3xl border border-[#EFE2EA] bg-white p-5 shadow-[0_8px_28px_-20px_rgba(92,6,43,0.14)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#7A5C6E]">Gross margin</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-[#1D0814] tabular-nums">
                    {dailySummary.grossMarginPct}%
                  </p>
                </div>
                <ColorIcon name="crown" size={34} />
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F3EBF0]">
                <div
                  className="h-full rounded-full bg-[#10B981]"
                  style={{width: `${Math.min(100, Math.max(4, dailySummary.grossMarginPct))}%`}}
                />
              </div>
              <p className="mt-2.5 text-xs text-[#5E3A50] tabular-nums">
                Gross profit <strong className="text-[#059669]">{formatNpr(dailySummary.grossProfitNpr)}</strong>{' '}
                after {formatNpr(dailySummary.effectiveCogs)} direct stock cost.
              </p>
            </article>

            {/* Capital Efficiency */}
            <article className="rounded-3xl border border-[#EFE2EA] bg-white p-5 shadow-[0_8px_28px_-20px_rgba(92,6,43,0.14)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#7A5C6E]">Capital efficiency</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-[#1D0814] tabular-nums">
                    {dailySummary.capitalTurnover > 0 ? `${dailySummary.capitalTurnover}×` : '—'}
                  </p>
                </div>
                <ColorIcon name="inventory" size={34} />
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-[#7A5C6E] tabular-nums">
                <span>Est. monthly shelf turn</span>
                <span className={dailySummary.lowStockCount > 0 ? 'text-[#B81054]' : 'text-[#059669]'}>
                  {dailySummary.lowStockCount > 0
                    ? `${dailySummary.lowStockCount} low SKU`
                    : 'Balanced shelf'}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#5E3A50] tabular-nums">
                Capital tied in shelf stock:{' '}
                <strong className="text-[#1D0814]">{formatNpr(dailySummary.stockCapitalTiedUp)}</strong>
              </p>
            </article>

            {/* Operational Efficiency */}
            <article className="rounded-3xl border border-[#EFE2EA] bg-white p-5 shadow-[0_8px_28px_-20px_rgba(92,6,43,0.14)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#7A5C6E]">Operational efficiency</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-[#1D0814] tabular-nums">
                    {dailySummary.digitalSharePct}%
                  </p>
                </div>
                <ColorIcon name="shield" size={34} />
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F3EBF0]">
                <div
                  className="h-full rounded-full bg-[#2563EB]"
                  style={{width: `${Math.min(100, Math.max(4, dailySummary.digitalSharePct))}%`}}
                />
              </div>
              <p className="mt-2.5 text-xs text-[#5E3A50] tabular-nums">
                Digital QR share · Avg ticket{' '}
                <strong className="text-[#1D0814]">{formatNpr(dailySummary.avgTicket)}</strong> ·{' '}
                {dailySummary.keptRatePct}% kept slots
              </p>
            </article>
          </div>

          {/* Revenue Breakdown & Payment Method Bars */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-3xl border border-[#EFE2EA] bg-white p-5 shadow-[0_8px_28px_-20px_rgba(92,6,43,0.12)] sm:p-6">
              <div className="flex items-center gap-2.5">
                <ColorIcon name="invoice" size={26} />
                <div>
                  <h2 className="font-display text-base font-bold text-[#1D0814]">
                    Tax &amp; revenue breakdown
                  </h2>
                  <p className="text-[11px] text-[#7A5C6E]">IRD Nepal 13% VAT fiscal summary</p>
                </div>
              </div>

              <dl className="mt-5 space-y-3 text-xs">
                <div className="flex items-center justify-between text-[#5E3A50]">
                  <dt>Gross service + retail sales</dt>
                  <dd className="font-mono font-bold text-[#1D0814] tabular-nums">
                    {formatNpr(dailySummary.grossSales)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-[#B5134D]">
                  <dt>Discounts allowed</dt>
                  <dd className="font-mono font-semibold tabular-nums">
                    − {formatNpr(dailySummary.totalDiscounts)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-[#5E3A50]">
                  <dt>Net taxable revenue</dt>
                  <dd className="font-mono font-bold text-[#1D0814] tabular-nums">
                    {formatNpr(dailySummary.netTaxable)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-[#5E3A50]">
                  <dt>VAT collected (13% payable)</dt>
                  <dd className="font-mono font-semibold text-[#6D28D9] tabular-nums">
                    {formatNpr(dailySummary.vatCollected)}
                  </dd>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-[#FFF4F8] px-4 py-3 text-sm font-extrabold text-[#1D0814]">
                  <dt>
                    Total IRD invoiced ({dailySummary.invoiceCount} bills)
                  </dt>
                  <dd className="font-mono text-[#A80D47] tabular-nums">
                    {formatNpr(dailySummary.totalBilled)}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-3xl border border-[#EFE2EA] bg-white p-5 shadow-[0_8px_28px_-20px_rgba(92,6,43,0.12)] sm:p-6">
              <div className="flex items-center gap-2.5">
                <ColorIcon name="pos" size={26} />
                <div>
                  <h2 className="font-display text-base font-bold text-[#1D0814]">
                    Collections by payment method
                  </h2>
                  <p className="text-[11px] text-[#7A5C6E]">Live split across cash &amp; QR rails</p>
                </div>
              </div>

              <div className="mt-5 space-y-3.5">
                {Object.entries(dailySummary.byMethod)
                  .sort((a, b) => b[1] - a[1])
                  .map(([method, amt]) => {
                    const pct = Math.round((amt / Math.max(1, dailySummary.cashIn)) * 100);
                    const palette = METHOD_COLORS[method] || {
                      bar: 'bg-[#A80D47]',
                      dot: 'bg-[#A80D47]',
                    };
                    return (
                      <div key={method} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="flex items-center gap-2 font-bold text-[#1D0814]">
                            <span className={`h-2.5 w-2.5 rounded-full ${palette.dot}`} />
                            {method}
                          </span>
                          <span className="font-mono font-semibold text-[#5E3A50]">
                            {formatNpr(amt)}{' '}
                            <span className="text-[#8C6D80]">({pct}%)</span>
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4ECF1]">
                          <div
                            className={`h-full rounded-full transition-all ${palette.bar}`}
                            style={{width: `${Math.max(4, pct)}%`}}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* 2. INCOME & EXPENSE LEDGER */}
      {tab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex w-fit rounded-full bg-[#F3ECF0] p-1">
              {(['all', 'income', 'expense'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setLedgerFilter(f)}
                  className={`min-h-[34px] rounded-full px-4 text-xs font-semibold capitalize cursor-pointer ${
                    ledgerFilter === f
                      ? 'bg-[#1D0814] text-white'
                      : 'text-[#5E3A50] hover:text-[#1D0814]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E6F82]" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search description, ref or method…"
                className="min-h-[38px] w-full rounded-full border border-[#E7DCE3] bg-white pl-9 pr-4 text-xs text-[#1D0814] focus:border-[#A80D47] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white shadow-[0_8px_28px_-20px_rgba(92,6,43,0.12)]">
            <div className="divide-y divide-[#F4ECF1]">
              {filteredLedger.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-5 py-4 text-xs transition-colors hover:bg-[#FDF9FB]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${
                        entry.type === 'income'
                          ? 'bg-[#ECFDF5] text-[#059669]'
                          : 'bg-[#FFF1F6] text-[#B81054]'
                      }`}
                    >
                      {entry.type === 'income' ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[#1D0814]">
                        {entry.description}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#7A5C6E]">
                        <span className="font-medium text-[#5E3A50]">{entry.category}</span>
                        <span>·</span>
                        <span>{entry.paymentMethod}</span>
                        <span>·</span>
                        <span>{formatTimeNow(entry.timestamp)}</span>
                        {entry.refCode && (
                          <span className="rounded bg-[#F6EEF2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5E3A50]">
                            {entry.refCode}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-sm font-extrabold tabular-nums ${
                      entry.type === 'income' ? 'text-[#059669]' : 'text-[#B81054]'
                    }`}
                  >
                    {entry.type === 'income' ? '+' : '−'} {formatNpr(entry.amountNpr)}
                  </span>
                </div>
              ))}
              {filteredLedger.length === 0 && (
                <p className="px-5 py-10 text-center text-xs text-[#7A5C6E]">
                  No matching cash ledger entries found.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. TEAM-WISE SALES CONTRIBUTION */}
      {tab === 'team' && (
        <div className="space-y-3">
          {teamStats.map((row, idx) => (
            <article
              key={row.staff.id}
              className="rounded-3xl border border-[#EFE2EA] bg-white p-5 shadow-[0_8px_24px_-18px_rgba(92,6,43,0.12)]"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <div
                    className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-extrabold"
                    style={{backgroundColor: row.staff.avatarBg, color: row.staff.avatarText}}
                  >
                    {row.staff.initials}
                    {idx === 0 && (
                      <span className="absolute -right-1.5 -top-1.5">
                        <ColorIcon name="crown" size={16} />
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-extrabold text-[#1D0814]">{row.staff.name}</p>
                      <span className="rounded-full bg-[#F7F1F4] px-2 py-0.5 text-[10px] font-bold text-[#6E5263]">
                        #{idx + 1}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#7A5C6E] tabular-nums">
                      {row.sessions} sessions today · Services{' '}
                      <strong className="text-[#1D0814]">{formatNpr(row.serviceRev)}</strong> · Retail{' '}
                      <strong className="text-[#1D0814]">{formatNpr(row.retailRev)}</strong>
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right tabular-nums">
                  <p className="font-display text-xl font-extrabold text-[#1D0814]">
                    {formatNpr(row.total)}
                  </p>
                  <p className="text-[11px] font-semibold text-[#A80D47]">
                    {row.sharePct}% share · Avg ticket {formatNpr(row.avgTicket)}
                  </p>
                </div>
              </div>
              <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-[#F4ECF1]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#D91B60] to-[#A80D47] transition-all"
                  style={{width: `${Math.max(4, row.sharePct)}%`}}
                />
              </div>
            </article>
          ))}
        </div>
      )}

      {/* 4. IRD INVOICES & IMMUTABLE AUDIT LOG */}
      {tab === 'ird' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#CBE8DA] bg-[#F0FDF7] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#059669]" />
              <div>
                <p className="text-xs font-extrabold text-[#065F46]">
                  IRD Nepal sequential fiscal log active
                </p>
                <p className="text-[11px] text-[#047857]">
                  {dailySummary.invoiceCount} active tax invoices · {dailySummary.voidedCount} voided ·{' '}
                  {auditLogs.length} tamper-evident audit entries
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#059669]" />
              <input
                type="text"
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
                placeholder="Filter invoice # or guest…"
                className="min-h-[36px] w-full rounded-full border border-[#B7E4CC] bg-white pl-8 pr-3 text-xs text-[#1D0814] focus:border-[#059669] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Issued VAT Invoices */}
            <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white shadow-[0_8px_28px_-20px_rgba(92,6,43,0.12)]">
              <div className="flex items-center justify-between border-b border-[#F2E9EE] px-5 py-4">
                <div className="flex items-center gap-2">
                  <ColorIcon name="invoice" size={22} />
                  <h2 className="font-display text-sm font-extrabold text-[#1D0814]">
                    Issued IRD VAT invoices
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-[#7A5C6E]">
                  Tap any row to preview
                </span>
              </div>
              <div className="divide-y divide-[#F4ECF1]">
                {filteredInvoices.map((inv) => {
                  const isVoid = inv.status === 'voided';
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => onViewInvoice(inv.id)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#FFF7FA] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="flex items-center gap-1.5 font-mono text-xs font-extrabold text-[#1D0814] tabular-nums">
                            <FileText className="h-3.5 w-3.5 text-[#A80D47]" />
                            {inv.invoiceNumber}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isVoid
                                ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                : 'bg-[#ECFDF5] text-[#059669]'
                            }`}
                          >
                            {isVoid ? 'VOIDED' : 'ACTIVE'}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-[#5E3A50]">
                          {inv.customerName} · Prints: {inv.printCount}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <div className="text-right font-mono tabular-nums">
                          <p className="text-xs font-extrabold text-[#1D0814]">
                            {formatNpr(inv.grandTotalNpr)}
                          </p>
                          <p className="text-[10px] text-[#7A5C6E]">
                            VAT {formatNpr(inv.vatAmountNpr)}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[#C2A4B4]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Immutable Audit Log */}
            <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white shadow-[0_8px_28px_-20px_rgba(92,6,43,0.12)]">
              <div className="flex items-center gap-2 border-b border-[#F2E9EE] px-5 py-4">
                <ColorIcon name="lock" size={22} />
                <h2 className="font-display text-sm font-extrabold text-[#1D0814]">
                  Immutable audit log
                </h2>
              </div>
              <div className="max-h-[440px] divide-y divide-[#F4ECF1] overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="px-5 py-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-[#FAF2F6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#A80D47]">
                        {log.action}
                      </span>
                      <span className="font-mono text-[11px] text-[#7A5C6E] tabular-nums">
                        {log.actorRole} · {formatTimeNow(log.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#4E3142]">
                      {log.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Expense Modal */}
      {showExpenseModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#230418]/45 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setShowExpenseModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitExpense}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-3.5 rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ColorIcon name="pos" size={24} />
                <h3 className="font-display text-base font-extrabold text-[#1D0814]">
                  Record expense
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#7A5C6E] hover:bg-[#F5EFF3] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#E0D3DB] bg-white px-3 text-xs font-medium"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Description (e.g. Monthly internet bill)"
              className="min-h-[42px] w-full rounded-xl border border-[#E0D3DB] px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                required
                min="1"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="Amount (Rs.)"
                className="min-h-[42px] rounded-xl border border-[#E0D3DB] px-3.5 font-mono text-sm tabular-nums"
              />
              <select
                value={expMethod}
                onChange={(e) => setExpMethod(e.target.value)}
                className="min-h-[42px] rounded-xl border border-[#E0D3DB] bg-white px-3 text-xs font-medium"
              >
                <option value="Cash">Cash</option>
                <option value="eSewa">eSewa</option>
                <option value="Bank">Bank Transfer</option>
                <option value="Fonepay QR">Fonepay QR</option>
              </select>
            </div>
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-full bg-[#A80D47] text-xs font-bold text-white hover:bg-[#890939] cursor-pointer"
            >
              Save expense to ledger
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
