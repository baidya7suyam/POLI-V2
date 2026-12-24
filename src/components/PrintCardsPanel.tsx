import React, {useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Minus,
  Plus,
  Printer,
  QrCode,
  Truck,
  Wifi,
} from 'lucide-react';
import {
  CardMaterialId,
  CardPrintOrder,
  CardPrintOrderLine,
  CardPrintOrderStatus,
  MembershipTierConfig,
  MembershipTierId,
} from '../types';
import {CARD_PRINT_OPTIONS, formatNpr} from '../data/studioData';

export const TIER_CARD_SURFACES: Record<
  MembershipTierId,
  {
    surface: string;
    textPrimary: string;
    textMuted: string;
    sheen: string;
    chipBorder: string;
  }
> = {
  silver: {
    surface: 'linear-gradient(135deg, #F6F7FA 0%, #D9DFE9 48%, #ECEFF5 100%)',
    textPrimary: '#1A1D24',
    textMuted: '#535B69',
    sheen: 'radial-gradient(circle at 85% 18%, rgba(255,255,255,0.85), transparent 52%)',
    chipBorder: 'rgba(26, 29, 36, 0.25)',
  },
  gold: {
    surface: 'linear-gradient(135deg, #FDF2D4 0%, #E7C36A 52%, #C9963B 100%)',
    textPrimary: '#2A1D06',
    textMuted: '#5D4315',
    sheen: 'radial-gradient(circle at 82% 16%, rgba(255,248,224,0.8), transparent 52%)',
    chipBorder: 'rgba(42, 29, 6, 0.28)',
  },
  platinum: {
    surface: 'linear-gradient(135deg, #2D1626 0%, #10050E 52%, #3D1230 100%)',
    textPrimary: '#FFFFFF',
    textMuted: 'rgba(255, 255, 255, 0.72)',
    sheen: 'radial-gradient(circle at 84% 20%, rgba(240, 128, 178, 0.3), transparent 55%)',
    chipBorder: 'rgba(255, 255, 255, 0.28)',
  },
};

const PRINT_STAGES: {id: CardPrintOrderStatus; label: string}[] = [
  {id: 'placed', label: 'Placed'},
  {id: 'printing', label: 'Printing'},
  {id: 'out_for_delivery', label: 'Out for delivery'},
  {id: 'delivered', label: 'Delivered'},
];

const NEXT_STAGE_CTA: Record<CardPrintOrderStatus, string> = {
  placed: 'Start printing',
  printing: 'Dispatch rider',
  out_for_delivery: 'Mark delivered',
  delivered: 'Delivered',
};

const DELIVERY_FEE_NPR = 150;
const FREE_DELIVERY_THRESHOLD_NPR = 2500;

const RIDER_POOL = [
  {name: 'Prakash Magar', phone: '9841554321'},
  {name: 'Suman Shrestha', phone: '9801443322'},
  {name: 'Dipesh Karki', phone: '9849331100'},
];

interface PrintCardsPanelProps {
  studioName: string;
  studioAddress: string;
  tiers: MembershipTierConfig[];
  orders: CardPrintOrder[];
  onPlaceOrder: (order: Omit<CardPrintOrder, 'id' | 'orderCode' | 'createdAt' | 'status'>) => void;
  onAdvanceOrder: (orderId: string) => void;
  onNotify: (msg: string) => void;
}

export const PrintCardsPanel: React.FC<PrintCardsPanelProps> = ({
  studioName,
  studioAddress,
  tiers,
  orders,
  onPlaceOrder,
  onAdvanceOrder,
  onNotify,
}) => {
  const [materialId, setMaterialId] = useState<CardMaterialId>('nfc');
  const [previewTier, setPreviewTier] = useState<MembershipTierId>('gold');
  const [quantities, setQuantities] = useState<Record<MembershipTierId, number>>({
    silver: 0,
    gold: 10,
    platinum: 0,
  });
  const [includeQr, setIncludeQr] = useState(true);
  const [deliveryAddress, setDeliveryAddress] = useState(studioAddress);
  const [paymentMethod, setPaymentMethod] = useState<'eSewa QR' | 'Fonepay QR' | 'Cash on Delivery'>(
    'eSewa QR'
  );
  const [formErr, setFormErr] = useState('');

  const selectedOption = useMemo(
    () => CARD_PRINT_OPTIONS.find((o) => o.id === materialId) || CARD_PRINT_OPTIONS[0],
    [materialId]
  );

  const totalQty = quantities.silver + quantities.gold + quantities.platinum;
  const meetsMin = totalQty >= selectedOption.minQty;
  const subtotalNpr = totalQty * selectedOption.unitPriceNpr;
  const deliveryFeeNpr =
    totalQty === 0 || subtotalNpr >= FREE_DELIVERY_THRESHOLD_NPR ? 0 : DELIVERY_FEE_NPR;
  const totalChargedNpr = subtotalNpr + deliveryFeeNpr;

  const previewTierConfig = tiers.find((t) => t.id === previewTier) || tiers[0];
  const previewVisual = TIER_CARD_SURFACES[previewTier];

  const adjustQty = (tierId: MembershipTierId, delta: number) => {
    setFormErr('');
    setPreviewTier(tierId);
    setQuantities((prev) => ({
      ...prev,
      [tierId]: Math.max(0, prev[tierId] + delta),
    }));
  };

  const setExactQty = (tierId: MembershipTierId, raw: string) => {
    setFormErr('');
    const parsed = Math.max(0, Math.min(2000, parseInt(raw || '0', 10) || 0));
    setQuantities((prev) => ({...prev, [tierId]: parsed}));
  };

  const applyPreset = (qty: number) => {
    setFormErr('');
    setQuantities({
      silver: previewTier === 'silver' ? qty : 0,
      gold: previewTier === 'gold' ? qty : 0,
      platinum: previewTier === 'platinum' ? qty : 0,
    });
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetsMin) {
      setFormErr(`Order at least ${selectedOption.minQty} cards total to send to our print partner.`);
      return;
    }
    if (!deliveryAddress.trim()) {
      setFormErr('Enter your studio delivery address.');
      return;
    }

    const lines: CardPrintOrderLine[] = tiers
      .filter((t) => quantities[t.id] > 0)
      .map((t) => ({
        tierId: t.id,
        tierName: t.name,
        qty: quantities[t.id],
      }));

    const rider = RIDER_POOL[orders.length % RIDER_POOL.length];

    onPlaceOrder({
      materialId: selectedOption.id,
      materialName: selectedOption.name,
      unitPriceNpr: selectedOption.unitPriceNpr,
      totalQty,
      lines,
      studioName,
      deliveryAddress: deliveryAddress.trim(),
      printerPartner: selectedOption.partnerPrinterName,
      hubLocation: selectedOption.hubLocation,
      riderName: rider.name,
      riderPhone: rider.phone,
      etaLabel: selectedOption.leadTimeLabel,
      subtotalNpr,
      deliveryFeeNpr,
      totalChargedNpr,
      paymentMethod,
      includeQr,
    });

    setFormErr('');
  };

  const copyPartnerTicket = (order: CardPrintOrder) => {
    const breakdown = order.lines.map((l) => `${l.qty} ${l.tierName}`).join(', ');
    const msg = `Poli Print Order ${order.orderCode} | ${order.studioName} | ${order.totalQty}x ${order.materialName} (${breakdown}) | QR: ${order.includeQr ? 'Yes' : 'No'} | Deliver to: ${order.deliveryAddress} | Total: ${formatNpr(order.totalChargedNpr)} (${order.paymentMethod})`;
    try {
      navigator.clipboard?.writeText(msg);
    } catch {
      // ignore clipboard errors
    }
    onNotify(`Order ticket ${order.orderCode} copied`);
  };

  const formatShortDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', {month: 'short', day: 'numeric'});

  return (
    <div className="space-y-8">
      {/* Interactive Print Studio */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Live Card Preview & Material Selector */}
        <div className="space-y-5 lg:col-span-7">
          {/* Live CR80 Physical Card Preview */}
          <div className="rounded-3xl border border-[#EFE2EA] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-[#15050D]">
                  Live card preview
                </h2>
                <p className="mt-0.5 text-xs text-[#6E5563]">
                  {selectedOption.name} · {selectedOption.finish}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl bg-[#F7F1F4] p-1">
                {tiers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPreviewTier(t.id)}
                    className={`min-h-[30px] rounded-lg px-3 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      previewTier === t.id
                        ? 'bg-white text-[#15050D] shadow-sm'
                        : 'text-[#6E5563] hover:text-[#15050D]'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center rounded-2xl bg-[#FAF6F8] py-9 px-4">
              <div
                className="relative aspect-[1.586/1] w-full max-w-[360px] overflow-hidden rounded-[20px] p-6 transition-all duration-300"
                style={{
                  background: previewVisual.surface,
                  color: previewVisual.textPrimary,
                  boxShadow:
                    previewTier === 'platinum'
                      ? '0 26px 50px -22px rgba(20, 4, 14, 0.72)'
                      : '0 22px 42px -22px rgba(34, 4, 21, 0.34)',
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{background: previewVisual.sheen}}
                />

                {/* Top row */}
                <div className="relative z-10 flex items-start justify-between">
                  <div>
                    <p
                      className="text-[10px] font-semibold uppercase tracking-[0.14em]"
                      style={{color: previewVisual.textMuted}}
                    >
                      {studioName}
                    </p>
                    <p className="mt-1 font-display text-2xl font-extrabold tracking-[-0.03em]">
                      {previewTierConfig.name}
                    </p>
                  </div>

                  {materialId === 'nfc' ? (
                    <Wifi
                      className="h-5 w-5 rotate-90 opacity-85"
                      aria-label="NFC contactless chip enabled"
                    />
                  ) : (
                    <span
                      className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
                      style={{color: previewVisual.textMuted}}
                    >
                      {selectedOption.shortLabel}
                    </span>
                  )}
                </div>

                {/* Bottom row */}
                <div className="relative z-10 mt-auto flex h-[calc(100%-64px)] items-end justify-between">
                  <div>
                    <p className="font-mono text-[11px] font-medium tracking-[0.08em] opacity-85 tabular-nums">
                      POLI-{previewTier.slice(0, 3).toUpperCase()}-0042
                    </p>
                    <p className="mt-1 text-[10px]" style={{color: previewVisual.textMuted}}>
                      Member pass · Make your mark
                    </p>
                  </div>
                  {includeQr && (
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-lg border"
                      style={{borderColor: previewVisual.chipBorder}}
                      aria-label="QR code placement"
                    >
                      <QrCode className="h-7 w-7 opacity-90" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 3 Material Choices — Paper (Rs. 5) · PVC (Rs. 35) · NFC (Rs. 100) */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            {CARD_PRINT_OPTIONS.map((opt) => {
              const active = materialId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setMaterialId(opt.id);
                    setFormErr('');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#A80D47] bg-[#FDF7FA] ring-1 ring-[#A80D47]'
                      : 'border-[#EFE2EA] bg-white hover:border-[#D7BCCB]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#15050D]">
                        {opt.shortLabel}
                      </span>
                      {active && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#A80D47] text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-display text-xl font-extrabold tracking-[-0.03em] text-[#15050D] tabular-nums">
                      Rs. {opt.unitPriceNpr}
                      <span className="ml-1 text-[11px] font-medium text-[#6E5563]">/ card</span>
                    </p>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#6E5563]">
                      {opt.subtitle}
                    </p>
                  </div>

                  <p className="mt-3 border-t border-[#F2E9EE] pt-2.5 text-[11px] font-medium text-[#7A5C6E]">
                    Min {opt.minQty} · {opt.leadTimeLabel}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Quantity Split & Partner Order Checkout */}
        <form
          onSubmit={handleSubmitOrder}
          className="flex flex-col justify-between rounded-3xl border border-[#EFE2EA] bg-white p-6 lg:col-span-5"
        >
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-[#15050D]">
                  Print order
                </h2>
                <p className="mt-0.5 text-xs text-[#6E5563]">
                  Printed by {selectedOption.partnerPrinterName} · Min {selectedOption.minQty} cards
                </p>
              </div>
              <Printer className="h-5 w-5 shrink-0 text-[#A80D47]" />
            </div>

            {/* Quick Qty Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-[#6E5563]">
                Set {previewTierConfig.name}:
              </span>
              {[10, 25, 50, 100].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="min-h-[30px] rounded-full border border-[#E6D7E0] bg-white px-3 text-[11px] font-semibold text-[#15050D] transition-colors hover:border-[#A80D47] hover:text-[#A80D47] tabular-nums whitespace-nowrap cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Tier Quantity Split */}
            <div className="divide-y divide-[#F4ECF0] rounded-2xl border border-[#EFE2EA]">
              {tiers.map((t) => {
                const v = TIER_CARD_SURFACES[t.id];
                const q = quantities[t.id];
                return (
                  <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-6 w-9 shrink-0 rounded-md border border-black/10"
                        style={{background: v.surface}}
                      />
                      <span className="truncate font-display text-sm font-bold text-[#15050D]">
                        {t.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => adjustQty(t.id, -5)}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5D5DF] text-[#15050D] hover:border-[#A80D47] cursor-pointer"
                        aria-label={`Remove 5 ${t.name} cards`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={2000}
                        value={q}
                        onChange={(e) => setExactQty(t.id, e.target.value)}
                        aria-label={`${t.name} card quantity`}
                        className="h-8 w-14 rounded-lg border border-[#E5D5DF] text-center font-mono text-xs font-bold text-[#15050D] tabular-nums focus:border-[#A80D47] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => adjustQty(t.id, 5)}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5D5DF] text-[#15050D] hover:border-[#A80D47] cursor-pointer"
                        aria-label={`Add 5 ${t.name} cards`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* QR Option */}
            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#EFE2EA] px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-[#15050D]">Print unique QR code</p>
                <p className="text-[11px] text-[#6E5563]">
                  Scans straight to each member&apos;s pass
                </p>
              </div>
              <input
                type="checkbox"
                checked={includeQr}
                onChange={(e) => setIncludeQr(e.target.checked)}
                className="h-4 w-4 accent-[#A80D47]"
              />
            </label>

            {/* Delivery & Payment */}
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[#5A4250]">Delivery address</label>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Branch street, city"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-xs text-[#15050D] focus:border-[#A80D47] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#5A4250]">Payment method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(
                      e.target.value as 'eSewa QR' | 'Fonepay QR' | 'Cash on Delivery'
                    )
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-xs text-[#15050D] focus:border-[#A80D47] focus:outline-none"
                >
                  <option value="eSewa QR">eSewa QR</option>
                  <option value="Fonepay QR">Fonepay QR</option>
                  <option value="Cash on Delivery">Cash on Delivery</option>
                </select>
              </div>
            </div>
          </div>

          {/* Pricing Breakdown & Submit */}
          <div className="mt-6 space-y-3 border-t border-[#F2E9EE] pt-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#6E5563]">
                <span className="tabular-nums">
                  {totalQty} × {selectedOption.shortLabel} (Rs. {selectedOption.unitPriceNpr})
                </span>
                <span className="font-mono font-semibold text-[#15050D] tabular-nums">
                  {formatNpr(subtotalNpr)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#6E5563]">
                <span>Studio delivery</span>
                <span className="font-mono font-semibold text-[#15050D] tabular-nums">
                  {deliveryFeeNpr === 0 ? (totalQty > 0 ? 'Free' : 'Rs. 0') : formatNpr(deliveryFeeNpr)}
                </span>
              </div>
              {totalQty > 0 && subtotalNpr < FREE_DELIVERY_THRESHOLD_NPR && (
                <p className="text-[11px] text-[#7A5C6E]">
                  Free delivery on print orders of {formatNpr(FREE_DELIVERY_THRESHOLD_NPR)}+.
                </p>
              )}
              <div className="flex items-center justify-between border-t border-[#F2E9EE] pt-2 text-sm font-bold text-[#15050D]">
                <span>Total</span>
                <span className="font-display text-lg font-extrabold tabular-nums">
                  {formatNpr(totalChargedNpr)}
                </span>
              </div>
            </div>

            {!meetsMin && (
              <p className="text-xs font-medium text-[#B45309]">
                Add {selectedOption.minQty - totalQty} more{' '}
                {selectedOption.minQty - totalQty === 1 ? 'card' : 'cards'} to meet minimum order (
                {selectedOption.minQty}).
              </p>
            )}
            {formErr && <p className="text-xs font-semibold text-[#B5134D]">{formErr}</p>}

            <button
              type="submit"
              className="min-h-[46px] w-full rounded-full bg-[#A80D47] text-xs font-semibold text-white transition-colors hover:bg-[#890939] whitespace-nowrap cursor-pointer"
            >
              Request printing · {formatNpr(totalChargedNpr)}
            </button>
          </div>
        </form>
      </section>

      {/* Print Partner Deliveries Tracker */}
      <section className="rounded-3xl border border-[#EFE2EA] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2E9EE] p-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#15050D]">
              Print &amp; delivery orders
            </h2>
            <p className="mt-0.5 text-xs text-[#6E5563]">
              Track cards from our printer partners to your studio door.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#6E5563] tabular-nums">
            <Truck className="h-4 w-4 text-[#A80D47]" />
            <span>{orders.filter((o) => o.status !== 'delivered').length} active</span>
          </div>
        </div>

        <div className="divide-y divide-[#F4ECF0]">
          {orders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-display text-sm font-bold text-[#15050D]">No print orders yet</p>
              <p className="mt-1 text-xs text-[#6E5563]">
                Choose Paper, PVC, or NFC cards above to send your first batch.
              </p>
            </div>
          ) : (
            orders.map((order) => {
              const stageIdx = PRINT_STAGES.findIndex((s) => s.id === order.status);
              const breakdown = order.lines.map((l) => `${l.qty} ${l.tierName}`).join(' · ');
              return (
                <div key={order.id} className="space-y-4 p-5">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-xs font-bold text-[#15050D] tabular-nums">
                          {order.orderCode}
                        </span>
                        <span className="text-xs text-[#9C8693]" aria-hidden="true">·</span>
                        <span className="text-xs font-semibold text-[#5A4250]">
                          {order.materialName}
                        </span>
                        <span className="text-xs text-[#9C8693]" aria-hidden="true">·</span>
                        <span className="text-xs text-[#6E5563]">{order.etaLabel}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#6E5563] tabular-nums">
                        {order.totalQty} cards ({breakdown}) · {order.printerPartner} ·{' '}
                        {formatShortDate(order.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mr-1 font-display text-sm font-extrabold text-[#15050D] tabular-nums">
                        {formatNpr(order.totalChargedNpr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyPartnerTicket(order)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-3 text-[11px] font-semibold text-[#15050D] hover:border-[#A80D47] whitespace-nowrap cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Copy ticket</span>
                      </button>
                      {order.status !== 'delivered' && (
                        <button
                          type="button"
                          onClick={() => onAdvanceOrder(order.id)}
                          className="min-h-[34px] rounded-full bg-[#15050D] px-3.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#A80D47] whitespace-nowrap cursor-pointer"
                        >
                          {NEXT_STAGE_CTA[order.status]}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4-Stage Progress Bar */}
                  <div className="grid grid-cols-4 gap-2">
                    {PRINT_STAGES.map((stage, idx) => {
                      const done = idx <= stageIdx;
                      return (
                        <div key={stage.id}>
                          <div
                            className={`h-1.5 w-full rounded-full transition-colors ${
                              done ? 'bg-[#A80D47]' : 'bg-[#F0E6EC]'
                            }`}
                          />
                          <p
                            className={`mt-1 text-[10px] font-medium ${
                              done ? 'text-[#15050D]' : 'text-[#8E7483]'
                            }`}
                          >
                            {stage.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {order.status !== 'delivered' && (
                    <p className="text-[11px] text-[#7A5C6E]">
                      Rider: {order.riderName} · {order.riderPhone} · Deliver to{' '}
                      {order.deliveryAddress}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};
