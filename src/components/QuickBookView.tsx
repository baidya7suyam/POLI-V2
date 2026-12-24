import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Lock,
  QrCode,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  AdvancePercent,
  Appointment,
  InventoryItem,
  RolePermission,
  ServiceItem,
  StaffMember,
} from '../types';
import {
  TIME_SLOTS,
  calcAdvance,
  formatNpr,
  generateUpcomingDates,
} from '../data/studioData';
import {autoAssignStaff} from '../utils/autoAssign';
import {ImageWithFallback} from './ImageWithFallback';

interface QuickBookViewProps {
  services: ServiceItem[];
  staff: StaffMember[];
  appointments: Appointment[];
  inventory: InventoryItem[];
  defaultAdvancePercent: AdvancePercent;
  permission: RolePermission;
  initialClient?: {name: string; phone: string};
  onCreateBooking: (payload: {
    service: ServiceItem;
    assignedStaff: StaffMember;
    assignmentReason: string;
    overridden: boolean;
    dateISO: string;
    timeSlot: string;
    advancePercent: AdvancePercent;
    source: 'online' | 'walk_in';
    customerName: string;
    customerPhone: string;
  }) => void;
}

const ADVANCE_PCTS: AdvancePercent[] = [10, 15, 20];

export const QuickBookView: React.FC<QuickBookViewProps> = ({
  services,
  staff,
  appointments,
  inventory,
  defaultAdvancePercent,
  permission,
  initialClient,
  onCreateBooking,
}) => {
  const dates = useMemo(() => generateUpcomingDates(7), []);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(services[0].id);
  const [selectedDateISO, setSelectedDateISO] = useState<string>(dates[0].iso);
  const [selectedSlot, setSelectedSlot] = useState<string>(TIME_SLOTS[4]);
  const [advancePercent, setAdvancePercent] = useState<AdvancePercent>(defaultAdvancePercent);
  const [customerName, setCustomerName] = useState<string>(initialClient?.name || '');
  const [customerPhone, setCustomerPhone] = useState<string>(initialClient?.phone || '');
  const [showOverride, setShowOverride] = useState<boolean>(false);
  const [overrideStaffId, setOverrideStaffId] = useState<string>('');

  useEffect(() => {
    if (initialClient) {
      setCustomerName(initialClient.name);
      setCustomerPhone(initialClient.phone);
    }
  }, [initialClient]);

  const service = services.find((s) => s.id === selectedServiceId) || services[0];

  // Auto-assign engine runs live on every service/date/slot change (salon-first!)
  const autoResult = useMemo(
    () =>
      autoAssignStaff(
        service.category,
        selectedDateISO,
        selectedSlot,
        staff,
        appointments
      ),
    [appointments, selectedDateISO, selectedSlot, service.category, staff]
  );

  const effectiveStaff = useMemo(() => {
    if (showOverride && permission.canOverrideAssign && overrideStaffId) {
      return staff.find((s) => s.id === overrideStaffId) || autoResult.staff;
    }
    return autoResult.staff;
  }, [autoResult.staff, overrideStaffId, permission.canOverrideAssign, showOverride, staff]);

  const isOverridden = effectiveStaff.id !== autoResult.staff.id && showOverride && permission.canOverrideAssign;

  const {advance, balance} = useMemo(
    () => calcAdvance(service.priceNpr, advancePercent),
    [service.priceNpr, advancePercent]
  );

  const recipeLabels = useMemo(() => {
    return service.recipe.map((r) => {
      const inv = inventory.find((i) => i.id === r.inventoryId);
      return inv ? `${r.qty} ${inv.unit} ${inv.name}` : `${r.qty} units`;
    });
  }, [inventory, service.recipe]);

  const handleSubmit = (source: 'online' | 'walk_in') => {
    onCreateBooking({
      service,
      assignedStaff: effectiveStaff,
      assignmentReason: isOverridden
        ? `Manager override by ${permission.label}`
        : autoResult.reason,
      overridden: isOverridden,
      dateISO: selectedDateISO,
      timeSlot: selectedSlot,
      advancePercent,
      source,
      customerName: customerName.trim() || 'Guest Client',
      customerPhone: customerPhone.trim() || '9800000000',
    });
  };

  return (
    <div className="animate-fade-soft space-y-5 pb-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#230418]">
            Book in 3 clicks
          </h1>
          <p className="mt-0.5 text-xs text-[#7A5C6E]">
            Clients book with Poli Studio — never a specific artist. Staff is auto-assigned fairly.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E3A50]">
          <ShieldCheck className="h-4 w-4 text-[#D91B60]" />
          <span>Salon-first brand loyalty active</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left: Click 1 + Click 2 */}
        <div className="space-y-5 lg:col-span-7 xl:col-span-8">
          {/* CLICK 1: Service */}
          <section className="rounded-3xl border border-[#E7DCE3] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#230418]">
                Click 1 · Choose service
              </h2>
              <span className="text-[11px] text-[#7A5C6E]">Auto-deducts consumables</span>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {services.map((srv) => {
                const active = srv.id === service.id;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => setSelectedServiceId(srv.id)}
                    className={`flex min-h-[72px] items-center gap-3 rounded-2xl border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D91B60] bg-[#FFF5F9]'
                        : 'border-[#ECE2E8] bg-white hover:bg-[#FAF8FA]'
                    }`}
                  >
                    <ImageWithFallback
                      src={srv.image}
                      alt={srv.name}
                      fallbackLabel={srv.categoryLabel}
                      className="h-12 w-14 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#230418]">{srv.name}</p>
                      <p className="mt-0.5 text-xs text-[#7A5C6E] tabular-nums">
                        {srv.durationMin} min · {formatNpr(srv.priceNpr)}
                      </p>
                    </div>
                    {active && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D91B60] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Recipe preview */}
            <p className="mt-3.5 text-[11px] text-[#6C5363]">
              Auto-deducted at checkout:{' '}
              <span className="font-medium text-[#230418]">{recipeLabels.join(' · ')}</span>
            </p>
          </section>

          {/* CLICK 2: Date & Slot */}
          <section className="rounded-3xl border border-[#E7DCE3] bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#230418]">
              Click 2 · Pick date &amp; time
            </h2>

            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
              {dates.map((d) => {
                const active = d.iso === selectedDateISO;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => setSelectedDateISO(d.iso)}
                    className={`flex min-h-[60px] min-w-[60px] shrink-0 flex-col items-center justify-center rounded-2xl border px-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#230418] bg-[#230418] text-white'
                        : 'border-[#ECE2E8] bg-white text-[#360725] hover:bg-[#FAF8FA]'
                    }`}
                  >
                    <span className={`text-[11px] ${active ? 'text-white/80' : 'text-[#7A5C6E]'}`}>
                      {d.dayShort}
                    </span>
                    <span className="font-display text-sm font-bold tabular-nums">{d.dateNum}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TIME_SLOTS.map((slot) => {
                const active = selectedSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`min-h-[42px] rounded-xl border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D91B60] bg-[#D91B60] text-white'
                        : 'border-[#E7DCE3] bg-white text-[#360725] hover:bg-[#FFF5F9]'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Optional client details */}
          <section className="rounded-3xl border border-[#E7DCE3] bg-white p-5">
            <h2 className="font-display text-sm font-bold text-[#230418]">
              Guest details (optional for fast walk-in)
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Guest name (default: Guest Client)"
                className="min-h-[44px] w-full rounded-xl border border-[#E0D3DB] px-3.5 text-sm text-[#230418] focus:border-[#D91B60] focus:outline-none focus:ring-2 focus:ring-[#D91B60]/15"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Mobile number (98XXXXXXXX)"
                className="min-h-[44px] w-full rounded-xl border border-[#E0D3DB] px-3.5 font-mono text-sm tabular-nums text-[#230418] focus:border-[#D91B60] focus:outline-none focus:ring-2 focus:ring-[#D91B60]/15"
              />
            </div>
          </section>
        </div>

        {/* Right: Live Auto-Assign Preview + Click 3 */}
        <aside className="space-y-4 lg:sticky lg:top-8 lg:col-span-5 xl:col-span-4">
          {/* Auto-Assigned Staff Card */}
          <div className="rounded-3xl border border-[#E7DCE3] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#230418]">
                <UserCheck className="h-4 w-4 text-[#D91B60]" />
                <span>Auto-assigned artist</span>
              </h2>
              <span className="text-[11px] font-medium text-[#7A5C6E]">Equal load</span>
            </div>

            <div className="mt-3.5 flex items-center gap-3 rounded-2xl bg-[#FAF6F8] p-3.5">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-bold"
                style={{backgroundColor: effectiveStaff.avatarBg, color: effectiveStaff.avatarText}}
              >
                {effectiveStaff.initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#230418]">{effectiveStaff.name}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[#6C5363]">
                  {isOverridden
                    ? `Overridden manually by ${permission.label} (audited)`
                    : autoResult.reason}
                </p>
              </div>
            </div>

            {/* Permission-gated override */}
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[11px] text-[#7A5C6E]">
                Anti-poaching: hidden from D2C link
              </span>
              {permission.canOverrideAssign ? (
                <button
                  type="button"
                  onClick={() => setShowOverride((v) => !v)}
                  className="text-[11px] font-semibold text-[#D91B60] hover:underline cursor-pointer"
                >
                  {showOverride ? 'Use auto-assign' : 'Override'}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#9C8091]">
                  <Lock className="h-3 w-3" />
                  <span>Manager only</span>
                </span>
              )}
            </div>

            {showOverride && permission.canOverrideAssign && (
              <div className="mt-2.5">
                <select
                  value={overrideStaffId || autoResult.staff.id}
                  onChange={(e) => setOverrideStaffId(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#DFD2DA] bg-white px-3 text-xs text-[#230418]"
                >
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.skills.join(', ')})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Click 3: Confirm with 10-20% eSewa Advance OR Walk-in */}
          <div className="rounded-3xl border border-[#E7DCE3] bg-white p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#230418]">
              Click 3 · Confirm slot
            </h2>

            <div>
              <p className="text-xs font-medium text-[#5E3A50]">
                Online advance deposit (reduces cancellations)
              </p>
              <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-[#F3ECF0] p-1">
                {ADVANCE_PCTS.map((pct) => {
                  const active = advancePercent === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setAdvancePercent(pct)}
                      className={`min-h-[38px] rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        active ? 'bg-white text-[#230418] shadow-sm' : 'text-[#6A4A5E]'
                      }`}
                    >
                      {pct}%
                    </button>
                  );
                })}
              </div>
            </div>

            <dl className="space-y-1.5 border-y border-[#F1E9EE] py-3 text-xs">
              <div className="flex justify-between text-[#5E3A50]">
                <dt>Service total (excl. VAT)</dt>
                <dd className="font-mono font-medium tabular-nums">{formatNpr(service.priceNpr)}</dd>
              </div>
              <div className="flex justify-between font-semibold text-[#3A7A28]">
                <dt>{advancePercent}% eSewa QR advance</dt>
                <dd className="font-mono tabular-nums">{formatNpr(advance)}</dd>
              </div>
              <div className="flex justify-between text-[#5E3A50]">
                <dt>Balance at checkout</dt>
                <dd className="font-mono tabular-nums">{formatNpr(balance)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => handleSubmit('online')}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#4C9B36] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#3A7A28] cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span>Collect {formatNpr(advance)} eSewa QR</span>
            </button>

            <button
              type="button"
              onClick={() => handleSubmit('walk_in')}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#E4D6DF] bg-white px-4 text-xs font-semibold text-[#360725] transition-colors hover:bg-[#FAF6F8] cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#D91B60]" />
              <span>Confirm desk walk-in (no QR needed)</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
