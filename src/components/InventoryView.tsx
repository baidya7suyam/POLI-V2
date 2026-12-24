import React, {useMemo, useState} from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Smartphone,
  X,
} from 'lucide-react';
import {
  Appointment,
  ClientRecord,
  DeliverySpeed,
  InventoryItem,
  InventoryKind,
  IRDInvoice,
  ServiceItem,
  StockLog,
  StudioProfile,
  SupplyOrder,
  SupplyOrderLine,
  SupplyOrderStatus,
} from '../types';
import {
  DELIVERY_OPTIONS,
  DISTRIBUTORS,
  calcSalonBulkDiscountPct,
  formatNpr,
  formatTimeNow,
} from '../data/studioData';
import {ColorIcon} from './ColorIcon';

interface InventoryViewProps {
  inventory: InventoryItem[];
  services: ServiceItem[];
  stockLogs: StockLog[];
  supplyOrders: SupplyOrder[];
  invoices: IRDInvoice[];
  appointments: Appointment[];
  clients: ClientRecord[];
  studio: StudioProfile;
  onRestock: (itemId: string, qty: number, totalCostNpr: number) => void;
  onPlaceSupplyOrder: (order: Omit<SupplyOrder, 'id' | 'orderCode' | 'createdAt' | 'status'>) => void;
  onAdvanceSupplyOrder: (orderId: string) => void;
  onAddItem: (item: Omit<InventoryItem, 'id'>) => void;
  onNotify: (msg: string) => void;
}

type InvTab = 'consumable' | 'retail' | 'orders' | 'backend' | 'log';

const ORDER_STAGES: {id: SupplyOrderStatus; label: string}[] = [
  {id: 'placed', label: 'Placed'},
  {id: 'packed', label: 'Packed'},
  {id: 'out_for_delivery', label: 'On the way'},
  {id: 'delivered', label: 'Delivered'},
];

const NEXT_STAGE_LABEL: Record<SupplyOrderStatus, string> = {
  placed: 'Pack at hub',
  packed: 'Dispatch rider',
  out_for_delivery: 'Confirm delivered & stock in',
  delivered: 'Delivered',
};

const RIDERS = [
  {name: 'Bikash Tamang', phone: '9841992201'},
  {name: 'Sujan Gurung', phone: '9801887742'},
  {name: 'Pradip Shrestha', phone: '9851123490'},
];

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventory,
  services,
  stockLogs,
  supplyOrders,
  invoices,
  appointments,
  clients,
  studio,
  onRestock,
  onPlaceSupplyOrder,
  onAdvanceSupplyOrder,
  onAddItem,
  onNotify,
}) => {
  const [tab, setTab] = useState<InvTab>('consumable');
  const [showAddModal, setShowAddModal] = useState(false);

  // Zero-inventory Distributor Dispatch previews
  const [ticketOrderId, setTicketOrderId] = useState<string | null>(null);
  const [dispatchOrderId, setDispatchOrderId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Express Supply Checkout Drawer state
  const [expressModalOpen, setExpressModalOpen] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState<'express' | 'manual'>('express');
  const [cart, setCart] = useState<{item: InventoryItem; qty: number}[]>([]);
  const [deliverySpeed, setDeliverySpeed] = useState<DeliverySpeed>('express');
  const [paymentMethod, setPaymentMethod] = useState<'eSewa QR' | 'Fonepay QR' | 'Cash on Delivery'>('eSewa QR');
  const [manualQty, setManualQty] = useState('20');

  // Add SKU form state
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<InventoryKind>('consumable');
  const [newCategory, setNewCategory] = useState('Nails');
  const [newUnit, setNewUnit] = useState('ml');
  const [newStock, setNewStock] = useState('50');
  const [newReorder, setNewReorder] = useState('15');
  const [newCost, setNewCost] = useState('10');
  const [newRetailPrice, setNewRetailPrice] = useState('650');

  const lowStockItems = useMemo(
    () => inventory.filter((i) => i.stockQty <= i.reorderLevel),
    [inventory]
  );

  const activeOrdersCount = useMemo(
    () => supplyOrders.filter((o) => o.status !== 'delivered').length,
    [supplyOrders]
  );

  const filteredItems = useMemo(
    () => inventory.filter((i) => i.kind === tab),
    [inventory, tab]
  );

  const getUsedBy = (invId: string) =>
    services
      .filter((s) => s.recipe.some((r) => r.inventoryId === invId))
      .map((s) => {
        const entry = s.recipe.find((r) => r.inventoryId === invId);
        return `${s.name} (${entry?.qty ?? 0})`;
      });

  const openSingleRestock = (item: InventoryItem) => {
    const suggestedQty =
      item.unit === 'ml'
        ? Math.max(200, item.reorderLevel * 3)
        : Math.max(10, item.reorderLevel * 2);
    setCart([{item, qty: suggestedQty}]);
    setManualQty(String(suggestedQty));
    setCheckoutMode('express');
    setDeliverySpeed('express');
    setExpressModalOpen(true);
  };

  const openBundleAllLowStock = () => {
    const bundle = lowStockItems.map((item) => ({
      item,
      qty:
        item.unit === 'ml'
          ? Math.max(250, item.reorderLevel * 3)
          : Math.max(12, item.reorderLevel * 2),
    }));
    setCart(bundle);
    setCheckoutMode('express');
    setDeliverySpeed('express');
    setExpressModalOpen(true);
  };

  const updateCartQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev.map((entry) => {
        if (entry.item.id !== id) return entry;
        const step = entry.item.unit === 'ml' ? 50 : 1;
        return {...entry, qty: Math.max(step, entry.qty + delta * step)};
      })
    );
  };

  // Live supply pricing & distributor rebate calculation
  const orderMath = useMemo(() => {
    const subtotalNpr = cart.reduce((s, c) => s + Math.round(c.qty * c.item.unitCostNpr), 0);
    const bulkPct = calcSalonBulkDiscountPct(subtotalNpr);
    const bulkDiscountNpr = Math.round((subtotalNpr * bulkPct) / 100);
    const speedCfg = DELIVERY_OPTIONS.find((d) => d.id === deliverySpeed) || DELIVERY_OPTIONS[0];
    const deliveryFeeNpr =
      speedCfg.freeOverNpr && subtotalNpr >= speedCfg.freeOverNpr ? 0 : speedCfg.feeNpr;
    const totalChargedNpr = Math.max(0, subtotalNpr - bulkDiscountNpr) + deliveryFeeNpr;

    // Pick matched distributor by primary category
    const primaryCat = cart[0]?.item.category.toLowerCase() || '';
    const distributor =
      primaryCat.includes('skin') || primaryCat.includes('hair')
        ? DISTRIBUTORS[1]
        : primaryCat.includes('retail') || primaryCat.includes('lash') || primaryCat.includes('gift')
          ? DISTRIBUTORS[2]
          : DISTRIBUTORS[0];

    const distributorWholesaleCostNpr = Math.round(subtotalNpr * (1 - distributor.rebatePct / 100));
    const poliNetMarginNpr = totalChargedNpr - distributorWholesaleCostNpr - speedCfg.riderPayoutNpr;

    return {
      subtotalNpr,
      bulkPct,
      bulkDiscountNpr,
      speedCfg,
      deliveryFeeNpr,
      totalChargedNpr,
      distributor,
      distributorWholesaleCostNpr,
      poliNetMarginNpr,
    };
  }, [cart, deliverySpeed]);

  // Platform supply backend aggregate metrics
  const backendMetrics = useMemo(() => {
    const gmv = supplyOrders.reduce((s, o) => s + o.totalChargedNpr, 0);
    const rebates = supplyOrders.reduce(
      (s, o) => s + Math.max(0, o.subtotalNpr - o.distributorWholesaleCostNpr),
      0
    );
    const deliveryCollected = supplyOrders.reduce((s, o) => s + o.deliveryFeeNpr, 0);
    const riderPayouts = supplyOrders.reduce((s, o) => s + o.riderPayoutNpr, 0);
    const netProfit = supplyOrders.reduce((s, o) => s + o.poliNetMarginNpr, 0);
    const supplyMarginPct = gmv > 0 ? Math.round((netProfit / gmv) * 100) : 0;
    return {gmv, rebates, deliveryCollected, riderPayouts, netProfit, supplyMarginPct};
  }, [supplyOrders]);

  // Capital & Margin Efficiency metrics across shelf stock
  const stockEfficiency = useMemo(() => {
    const shelfCapitalNpr = inventory.reduce(
      (s, i) => s + Math.round(i.stockQty * i.unitCostNpr),
      0
    );
    const retailSkus = inventory.filter((i) => i.kind === 'retail' && i.retailPriceNpr);
    const retailRevenuePotentialNpr = retailSkus.reduce(
      (s, i) => s + Math.round(i.stockQty * (i.retailPriceNpr || 0)),
      0
    );
    const retailCostBasisNpr = retailSkus.reduce(
      (s, i) => s + Math.round(i.stockQty * i.unitCostNpr),
      0
    );
    const retailProfitPotentialNpr = Math.max(0, retailRevenuePotentialNpr - retailCostBasisNpr);
    const projectedRetailMarginPct =
      retailRevenuePotentialNpr > 0
        ? Math.round((retailProfitPotentialNpr / retailRevenuePotentialNpr) * 100)
        : 0;
    const healthyCount = inventory.filter((i) => i.stockQty > i.reorderLevel).length;
    const healthyPct =
      inventory.length > 0 ? Math.round((healthyCount / inventory.length) * 100) : 100;
    return {
      shelfCapitalNpr,
      retailRevenuePotentialNpr,
      retailProfitPotentialNpr,
      projectedRetailMarginPct,
      healthyCount,
      healthyPct,
    };
  }, [inventory]);

  // Live Salon Credit Health Score (underwriting preview calculated from real studio metrics)
  const creditHealth = useMemo(() => {
    const activeInvoices = invoices.filter((i) => i.status === 'active');
    const grossSales = activeInvoices.reduce((s, i) => s + i.grandTotalNpr, 0);
    const projectedMonthly = Math.max(grossSales * 6, 35000); // conservative run-rate from live POS

    const nonCancelled = appointments.filter((a) => a.status !== 'cancelled');
    const completedCount = appointments.filter((a) => a.status === 'completed').length;
    const completionRate =
      appointments.length > 0 ? Math.round((nonCancelled.length / appointments.length) * 100) : 100;

    // Count repeat clients via tags or multiple visits across appointments
    const phoneVisits = new Map<string, number>();
    appointments.forEach((a) => {
      const k = a.customerPhone.replace(/\D/g, '').slice(-10);
      if (k) phoneVisits.set(k, (phoneVisits.get(k) || 0) + 1);
    });
    const repeatTagged = clients.filter((c) =>
      c.tags.some((t) => /vip|repeat|loyal|regular/i.test(t))
    ).length;
    const repeatRatio =
      clients.length > 0
        ? Math.min(
            1,
            (repeatTagged + Array.from(phoneVisits.values()).filter((v) => v > 1).length) /
              clients.length
          )
        : 0;

    const deliveredOrders = supplyOrders.filter((o) => o.status === 'delivered');
    const paidSupplyGmv = deliveredOrders.reduce((s, o) => s + o.totalChargedNpr, 0);

    // Weighted 0–100 score components
    const salesScore = Math.min(30, Math.round(12 + (activeInvoices.length * 4) + (grossSales / 2000)));
    const bookingScore = Math.min(25, Math.round((completionRate / 100) * 20 + Math.min(5, completedCount)));
    const repeatScore = Math.min(25, Math.round(10 + repeatRatio * 15));
    const supplyScore = Math.min(20, Math.round(deliveredOrders.length * 8 + paidSupplyGmv / 3000));

    const score = Math.min(98, Math.max(35, salesScore + bookingScore + repeatScore + supplyScore));
    const tier =
      score >= 75
        ? {label: 'Tier A · Pre-qualified', color: 'text-[#059669]', bg: 'bg-[#ECFDF5]', bar: 'bg-[#059669]', pct: 0.22}
        : score >= 58
          ? {label: 'Tier B · Growing', color: 'text-[#B45309]', bg: 'bg-[#FFFBEB]', bar: 'bg-[#F59E0B]', pct: 0.15}
          : {label: 'Tier C · Building', color: 'text-[#B81054]', bg: 'bg-[#FFF2F7]', bar: 'bg-[#B81054]', pct: 0.1};

    const suggestedLimit = Math.max(10000, Math.round((projectedMonthly * tier.pct) / 1000) * 1000);
    const weeklyRepayCap = Math.round(suggestedLimit * 0.15);

    return {
      score,
      tier,
      grossSales,
      projectedMonthly,
      activeInvoiceCount: activeInvoices.length,
      completionRate,
      repeatPct: Math.round(repeatRatio * 100),
      deliveredSupplyCount: deliveredOrders.length,
      paidSupplyGmv,
      suggestedLimit,
      weeklyRepayCap,
      components: [
        {label: 'POS & IRD sales velocity', pts: salesScore, max: 30, detail: `${formatNpr(grossSales)} billed (${activeInvoices.length} bills)`},
        {label: 'On-time bookings & low cancels', pts: bookingScore, max: 25, detail: `${completionRate}% kept rate`},
        {label: 'Repeat client loyalty', pts: repeatScore, max: 25, detail: `${Math.round(repeatRatio * 100)}% returning ratio`},
        {label: 'Paid restock history', pts: supplyScore, max: 20, detail: `${deliveredOrders.length} settled (${formatNpr(paidSupplyGmv)})`},
      ],
    };
  }, [invoices, appointments, clients, supplyOrders]);

  const ticketOrder = supplyOrders.find((o) => o.id === ticketOrderId) || null;
  const dispatchOrder = supplyOrders.find((o) => o.id === dispatchOrderId) || null;

  const buildWhatsappTicket = (order: SupplyOrder) => {
    const skuLines = order.lines
      .map((l) => `• ${l.qty} ${l.unit} ${l.itemName}`)
      .join('\n');
    const confirmUrl = `https://poli.link/d/${order.orderCode}`;
    return [
      `POLI SUPPLY DISPATCH — ${order.orderCode}`,
      `Type: Prepaid Zero-Inventory Dropship`,
      `Hub: ${order.distributorName} (${order.hubLocation})`,
      ``,
      `Items to pack:`,
      skuLines,
      ``,
      `Deliver to: ${studio.name} (${studio.branchName})`,
      `Address: ${studio.address}, ${studio.city}`,
      `Contact: ${studio.phone}`,
      `Speed: ${order.etaLabel}`,
      `Wholesale payout: ${formatNpr(order.distributorWholesaleCostNpr)} (Poli settles directly)`,
      ``,
      `1-Tap Distributor Status Link (no login):`,
      confirmUrl,
    ].join('\n');
  };

  const copyText = (text: string, key: string, toastMsg: string) => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard fallback
    }
    setCopiedKey(key);
    onNotify(toastMsg);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const handlePlaceExpressOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    if (checkoutMode === 'manual') {
      const target = cart[0].item;
      const qty = Math.max(1, Number(manualQty) || cart[0].qty);
      onRestock(target.id, qty, Math.round(qty * target.unitCostNpr));
      setExpressModalOpen(false);
      return;
    }

    const lines: SupplyOrderLine[] = cart.map((c) => {
      const lineTotal = Math.round(c.qty * c.item.unitCostNpr);
      const distUnit = Number(
        (c.item.unitCostNpr * (1 - orderMath.distributor.rebatePct / 100)).toFixed(2)
      );
      return {
        inventoryId: c.item.id,
        itemName: c.item.name,
        unit: c.item.unit,
        qty: c.qty,
        listUnitCostNpr: c.item.unitCostNpr,
        distributorCostNpr: distUnit,
        lineTotalNpr: lineTotal,
      };
    });

    const rider = RIDERS[Math.floor(Math.random() * RIDERS.length)];

    onPlaceSupplyOrder({
      distributorName: orderMath.distributor.name,
      hubLocation: orderMath.distributor.hub,
      riderName: rider.name,
      riderPhone: rider.phone,
      etaLabel:
        orderMath.speedCfg.id === 'express'
          ? 'Dispatching (~2–4 hrs)'
          : orderMath.speedCfg.id === 'same_day'
            ? 'Arriving before 6 PM'
            : 'Next morning slot',
      speed: orderMath.speedCfg.id,
      lines,
      subtotalNpr: orderMath.subtotalNpr,
      salonBulkDiscountPct: orderMath.bulkPct,
      salonBulkDiscountNpr: orderMath.bulkDiscountNpr,
      deliveryFeeNpr: orderMath.deliveryFeeNpr,
      totalChargedNpr: orderMath.totalChargedNpr,
      distributorRebatePct: orderMath.distributor.rebatePct,
      distributorWholesaleCostNpr: orderMath.distributorWholesaleCostNpr,
      riderPayoutNpr: orderMath.speedCfg.riderPayoutNpr,
      poliNetMarginNpr: orderMath.poliNetMarginNpr,
      paymentMethod,
    });

    setExpressModalOpen(false);
    setTab('orders');
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const skuPrefix = newKind === 'consumable' ? 'CON' : 'RET';
    onAddItem({
      sku: `${skuPrefix}-${Math.floor(600 + Math.random() * 399)}`,
      name: newName.trim(),
      kind: newKind,
      category: newCategory.trim() || 'General',
      unit: newUnit.trim() || 'pcs',
      stockQty: Math.max(0, Number(newStock) || 0),
      reorderLevel: Math.max(1, Number(newReorder) || 1),
      unitCostNpr: Math.max(0, Number(newCost) || 0),
      retailPriceNpr: newKind === 'retail' ? Math.max(0, Number(newRetailPrice) || 0) : undefined,
    });
    setNewName('');
    setShowAddModal(false);
    setTab(newKind);
  };

  return (
    <div className="animate-fade-soft space-y-5 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#1D0814]">
            Inventory &amp; Express Supply
          </h1>
          <p className="mt-0.5 text-xs text-[#7A5C6E]">
            One-click restock delivered from Poli distributor hubs with bulk savings and live rider tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {lowStockItems.length > 0 && (
            <button
              type="button"
              onClick={openBundleAllLowStock}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#A80D47] px-4 text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer whitespace-nowrap"
            >
              <ColorIcon name="inventory" size={16} />
              <span>Restock all low stock ({lowStockItems.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#E4D6DF] bg-white px-4 text-xs font-semibold text-[#230418] hover:bg-[#FAF6F8] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add SKU</span>
          </button>
        </div>
      </div>

      {/* Capital & Margin Efficiency Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-3xl border border-[#EFE2EA] bg-white p-4 shadow-[0_8px_24px_-18px_rgba(92,6,43,0.12)]">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-semibold text-[#7A5C6E]">Shelf stock capital</p>
            <ColorIcon name="inventory" size={26} />
          </div>
          <p className="mt-1.5 font-display text-xl font-extrabold text-[#1D0814] tabular-nums sm:text-2xl">
            {formatNpr(stockEfficiency.shelfCapitalNpr)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#7A5C6E]">
            Across {inventory.length} active SKUs
          </p>
        </div>

        <div className="rounded-3xl border border-[#EFE2EA] bg-white p-4 shadow-[0_8px_24px_-18px_rgba(92,6,43,0.12)]">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-semibold text-[#7A5C6E]">Projected retail margin</p>
            <ColorIcon name="sales" size={26} />
          </div>
          <p className="mt-1.5 font-display text-xl font-extrabold text-[#059669] tabular-nums sm:text-2xl">
            {stockEfficiency.projectedRetailMarginPct}%
          </p>
          <p className="mt-0.5 text-[11px] text-[#7A5C6E] tabular-nums">
            +{formatNpr(stockEfficiency.retailProfitPotentialNpr)} profit upside
          </p>
        </div>

        <div className="rounded-3xl border border-[#EFE2EA] bg-white p-4 shadow-[0_8px_24px_-18px_rgba(92,6,43,0.12)]">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-semibold text-[#7A5C6E]">Stock readiness</p>
            <ColorIcon name={lowStockItems.length > 0 ? 'alert' : 'check'} size={26} />
          </div>
          <p
            className={`mt-1.5 font-display text-xl font-extrabold tabular-nums sm:text-2xl ${
              lowStockItems.length > 0 ? 'text-[#B45309]' : 'text-[#059669]'
            }`}
          >
            {stockEfficiency.healthyPct}%
          </p>
          <p className="mt-0.5 text-[11px] text-[#7A5C6E]">
            {lowStockItems.length > 0
              ? `${lowStockItems.length} SKUs need restock`
              : 'All SKUs healthy'}
          </p>
        </div>

        <div className="rounded-3xl border border-[#F2D1DF] bg-gradient-to-br from-[#FFF5F9] to-white p-4 shadow-[0_8px_24px_-18px_rgba(168,13,71,0.18)]">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-semibold text-[#8C1146]">Supply net margin</p>
            <ColorIcon name="crown" size={26} />
          </div>
          <p className="mt-1.5 font-display text-xl font-extrabold text-[#A80D47] tabular-nums sm:text-2xl">
            {backendMetrics.supplyMarginPct}%
          </p>
          <p className="mt-0.5 text-[11px] text-[#7A5C6E] tabular-nums">
            {activeOrdersCount > 0 ? `${activeOrdersCount} live deliveries` : `${formatNpr(backendMetrics.netProfit)} net earned`}
          </p>
        </div>
      </div>

      {/* Low Stock Banner */}
      {lowStockItems.length > 0 && tab !== 'orders' && tab !== 'backend' && (
        <div className="flex flex-col gap-3 rounded-3xl border border-[#EFE0C7] bg-[#FFFBF2] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <ColorIcon name="alert" size={24} className="mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#92580E]">
                {lowStockItems.length} low-stock items ready for express dispatch
              </p>
              <p className="mt-0.5 text-xs text-[#5E4A2E]">
                {lowStockItems.map((i) => `${i.name} (${i.stockQty} ${i.unit})`).join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openBundleAllLowStock}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#92580E] px-4 text-xs font-semibold text-white hover:bg-[#7A4A0B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Bundle &amp; deliver now</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="no-scrollbar flex overflow-x-auto pb-0.5">
        <div className="inline-flex rounded-full border border-[#EFE2EA] bg-white p-1">
          {(
            [
              {id: 'consumable', label: `Consumables (${inventory.filter((i) => i.kind === 'consumable').length})`},
              {id: 'retail', label: `Retail (${inventory.filter((i) => i.kind === 'retail').length})`},
              {id: 'orders', label: `Supply orders${activeOrdersCount > 0 ? ` (${activeOrdersCount})` : ''}`},
              {id: 'backend', label: 'Supply backend'},
              {id: 'log', label: `Usage log (${stockLogs.length})`},
            ] as {id: InvTab; label: string}[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id ? 'bg-[#A80D47] text-white' : 'text-[#6A4A5E] hover:text-[#230418]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* CONSUMABLE / RETAIL TAB */}
      {(tab === 'consumable' || tab === 'retail') && (
        <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white shadow-[0_8px_30px_-18px_rgba(116,16,66,0.12)]">
          <div className="divide-y divide-[#F5EDF2]">
            {filteredItems.map((item) => {
              const isLow = item.stockQty <= item.reorderLevel;
              const isCritical = item.stockQty <= Math.max(1, item.reorderLevel * 0.45);
              const ratio = Math.min(1, item.stockQty / Math.max(1, item.reorderLevel * 2.5));
              const usedBy = tab === 'consumable' ? getUsedBy(item.id) : [];
              const retailMarginPct =
                item.retailPriceNpr && item.retailPriceNpr > 0
                  ? Math.round(((item.retailPriceNpr - item.unitCostNpr) / item.retailPriceNpr) * 100)
                  : 0;

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#FDF9FB] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md bg-[#F6EEF2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#6A4E5F]">
                        {item.sku}
                      </span>
                      <span className="text-[#5E3A50]">{item.category}</span>
                      {isLow ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isCritical
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : 'bg-[#FEF3C7] text-[#B45309]'
                          }`}
                        >
                          {isCritical ? 'Critical' : 'Low stock'}
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                          Healthy
                        </span>
                      )}
                      {tab === 'retail' && retailMarginPct > 0 && (
                        <span className="rounded-full bg-[#FFF2F7] px-2 py-0.5 text-[10px] font-bold text-[#A80D47]">
                          {retailMarginPct}% margin
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[#1D0814]">{item.name}</h3>
                    {usedBy.length > 0 && (
                      <p className="mt-0.5 truncate text-[11px] text-[#7A5C6E]">
                        Auto-deducted by: {usedBy.join(', ')}
                      </p>
                    )}
                    {tab === 'retail' && item.retailPriceNpr !== undefined && (
                      <p className="mt-0.5 text-[11px] text-[#5E3A50] tabular-nums">
                        Sell: {formatNpr(item.retailPriceNpr)} · Wholesale: {formatNpr(item.unitCostNpr)}{' '}
                        · Profit: <strong className="text-[#059669]">{formatNpr(item.retailPriceNpr - item.unitCostNpr)}/unit</strong>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                    <div className="w-32">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span
                          className={`font-mono font-extrabold ${
                            isCritical
                              ? 'text-[#B91C1C]'
                              : isLow
                                ? 'text-[#B45309]'
                                : 'text-[#1D0814]'
                          }`}
                        >
                          {item.stockQty} {item.unit}
                        </span>
                        <span className="text-[11px] text-[#7A5C6E]">min {item.reorderLevel}</span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F1EBEF]">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isCritical
                              ? 'bg-[#DC2626]'
                              : isLow
                                ? 'bg-[#F59E0B]'
                                : 'bg-[#10B981]'
                          }`}
                          style={{width: `${Math.max(6, Math.round(ratio * 100))}%`}}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openSingleRestock(item)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isLow
                          ? 'bg-[#A80D47] text-white hover:bg-[#890939]'
                          : 'border border-[#E4D6DF] bg-white text-[#230418] hover:bg-[#FFF5F9] hover:border-[#EAB6CA]'
                      }`}
                    >
                      <ColorIcon name="inventory" size={14} />
                      <span>Order restock</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* LIVE SUPPLY ORDERS & DELIVERY TRACKING TAB */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {supplyOrders.length === 0 ? (
            <div className="rounded-3xl border border-[#EFE2EA] bg-white px-6 py-12 text-center">
              <ColorIcon name="inventory" size={44} className="mx-auto" />
              <p className="mt-4 font-display text-base font-bold text-[#1D0814]">
                No restock deliveries yet
              </p>
              <p className="mt-1 text-xs text-[#7A5C6E]">
                Tap Order restock on any consumable or retail SKU for fast delivery from our distributor hubs.
              </p>
            </div>
          ) : (
            supplyOrders.map((order) => {
              const stageIdx = ORDER_STAGES.findIndex((s) => s.id === order.status);
              const isDone = order.status === 'delivered';
              return (
                <article
                  key={order.id}
                  className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white p-5 shadow-[0_8px_28px_-18px_rgba(116,16,66,0.14)]"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                      <ColorIcon
                        name={isDone ? 'check' : order.status === 'out_for_delivery' ? 'clock' : 'inventory'}
                        size={32}
                      />
                      <div>
                        <p className="font-mono text-xs font-bold text-[#1D0814]">
                          {order.orderCode}{' '}
                          <span className="font-sans font-normal text-[#7A5C6E]">
                            · {order.distributorName} ({order.hubLocation})
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-[#5E3A50]">
                          {order.etaLabel} · {order.paymentMethod} ·{' '}
                          <strong className="font-mono text-[#1D0814] tabular-nums">
                            {formatNpr(order.totalChargedNpr)}
                          </strong>{' '}
                          (incl. {order.deliveryFeeNpr === 0 ? 'FREE delivery' : `${formatNpr(order.deliveryFeeNpr)} delivery`})
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTicketOrderId(order.id)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#CBE8DA] bg-[#F0FDF7] px-3 text-[11px] font-bold text-[#047857] hover:bg-[#DCFCE7] cursor-pointer whitespace-nowrap"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WhatsApp ticket</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDispatchOrderId(order.id)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#EFE2EA] bg-[#FCF9FB] px-3 text-[11px] font-bold text-[#5E3A50] hover:border-[#B81054] hover:text-[#B81054] cursor-pointer whitespace-nowrap"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>1-tap link</span>
                      </button>

                      {!isDone && (
                        <button
                          type="button"
                          onClick={() => onAdvanceSupplyOrder(order.id)}
                          className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full bg-[#4C9B36] px-4 text-xs font-semibold text-white hover:bg-[#3A7A28] cursor-pointer whitespace-nowrap"
                        >
                          <span>{NEXT_STAGE_LABEL[order.status]}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4-Stage Fulfillment Progress */}
                  <div className="mt-5 grid grid-cols-4 gap-2">
                    {ORDER_STAGES.map((st, idx) => {
                      const reached = idx <= stageIdx;
                      return (
                        <div key={st.id}>
                          <div
                            className={`h-1.5 w-full rounded-full ${
                              reached ? (isDone ? 'bg-[#4C9B36]' : 'bg-[#A80D47]') : 'bg-[#EFE6EC]'
                            }`}
                          />
                          <p
                            className={`mt-1.5 text-[11px] font-semibold ${
                              reached ? 'text-[#1D0814]' : 'text-[#9C8091]'
                            }`}
                          >
                            {st.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Line Items + Rider Info */}
                  <div className="mt-4 flex flex-col gap-3 border-t border-[#F4ECF1] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-[#5E3A50]">
                      {order.lines.map((l) => `${l.qty} ${l.unit} ${l.itemName}`).join(' · ')}
                    </p>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6C5363] shrink-0">
                      <Phone className="h-3 w-3 text-[#A80D47]" />
                      <span>
                        Rider: {order.riderName} ({order.riderPhone})
                      </span>
                    </p>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* SUPPLY CHAIN BACKEND & DISTRIBUTOR BULK ECONOMICS */}
      {tab === 'backend' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
            <div className="rounded-3xl border border-[#EFE2EA] bg-white p-4">
              <ColorIcon name="sales" size={32} />
              <p className="mt-3 font-display text-2xl font-extrabold text-[#1D0814] tabular-nums">
                {formatNpr(backendMetrics.gmv)}
              </p>
              <p className="text-xs font-medium text-[#6C5363]">Total supply GMV</p>
            </div>

            <div className="rounded-3xl border border-[#EFE2EA] bg-white p-4">
              <ColorIcon name="shield" size={32} />
              <p className="mt-3 font-display text-2xl font-extrabold text-[#2E8538] tabular-nums">
                {formatNpr(backendMetrics.rebates)}
              </p>
              <p className="text-xs font-medium text-[#6C5363]">Distributor bulk rebates</p>
            </div>

            <div className="rounded-3xl border border-[#EFE2EA] bg-white p-4">
              <ColorIcon name="clock" size={32} />
              <p className="mt-3 font-display text-2xl font-extrabold text-[#1D0814] tabular-nums">
                {formatNpr(backendMetrics.deliveryCollected - backendMetrics.riderPayouts)}
              </p>
              <p className="text-xs font-medium text-[#6C5363]">
                Delivery spread ({formatNpr(backendMetrics.deliveryCollected)} − {formatNpr(backendMetrics.riderPayouts)})
              </p>
            </div>

            <div className="rounded-3xl border border-[#A80D47]/25 bg-[#FFF5F9] p-4">
              <ColorIcon name="crown" size={32} />
              <p className="mt-3 font-display text-2xl font-extrabold text-[#A80D47] tabular-nums">
                {formatNpr(backendMetrics.netProfit)}
              </p>
              <p className="text-xs font-semibold text-[#6E1A3D]">Poli net supply profit</p>
            </div>
          </div>

          {/* Salon Credit Health Score & Embedded Microloan Eligibility Preview */}
          <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white p-5 shadow-[0_10px_32px_-20px_rgba(92,6,43,0.18)] sm:p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#1E0815] text-white">
                  <span className="font-display text-2xl font-extrabold leading-none tabular-nums">
                    {creditHealth.score}
                  </span>
                  <span className="mt-0.5 text-[10px] font-medium text-white/70">/ 100</span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-extrabold text-[#1E0815]">
                      Salon Credit Health Score
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${creditHealth.tier.bg} ${creditHealth.tier.color}`}
                    >
                      {creditHealth.tier.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#6C5363]">
                    Live underwriting preview built from POS bills, kept appointments, repeat clients, and paid supply orders — ready for partner banks &amp; microfinance lenders.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  copyText(
                    [
                      `POLI LENDING UNDERWRITING SNAPSHOT — ${studio.name}`,
                      `Credit Health Score: ${creditHealth.score}/100 (${creditHealth.tier.label})`,
                      `Est. Monthly Run-Rate: ${formatNpr(creditHealth.projectedMonthly)}`,
                      `Suggested Restock Credit Line: ${formatNpr(creditHealth.suggestedLimit)}`,
                      `Auto-Repay Model: 10–15% deducted from poli.link online payouts (~${formatNpr(creditHealth.weeklyRepayCap)}/wk cap)`,
                      `Signals: ${creditHealth.activeInvoiceCount} IRD bills · ${creditHealth.completionRate}% kept rate · ${creditHealth.repeatPct}% repeat clients · ${creditHealth.deliveredSupplyCount} paid restocks`,
                    ].join('\n'),
                    'lender',
                    'Lender snapshot copied — ready to share with lending partners'
                  )
                }
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E6B8CC] bg-[#FFF4F8] px-4 text-xs font-bold text-[#A80D47] hover:bg-[#FFE6F0] cursor-pointer"
              >
                {copiedKey === 'lender' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'lender' ? 'Copied' : 'Copy lender snapshot'}</span>
              </button>
            </div>

            {/* Microloan Limit Strip */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-3.5">
                <p className="text-[11px] font-medium text-[#7A5C6E]">Suggested restock credit limit</p>
                <p className="mt-1 font-display text-xl font-extrabold text-[#1E0815] tabular-nums">
                  {formatNpr(creditHealth.suggestedLimit)}
                </p>
                <p className="text-[10px] text-[#8A7080]">
                  {Math.round(creditHealth.tier.pct * 100)}% of est. monthly sales
                </p>
              </div>
              <div className="rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-3.5">
                <p className="text-[11px] font-medium text-[#7A5C6E]">Auto-repayment structure</p>
                <p className="mt-1 font-display text-xl font-extrabold text-[#059669] tabular-nums">
                  10–15% split
                </p>
                <p className="text-[10px] text-[#8A7080]">Deducted from settled poli.link payouts</p>
              </div>
              <div className="rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-3.5">
                <p className="text-[11px] font-medium text-[#7A5C6E]">Weekly safe repay cap</p>
                <p className="mt-1 font-display text-xl font-extrabold text-[#1E0815] tabular-nums">
                  {formatNpr(creditHealth.weeklyRepayCap)}
                </p>
                <p className="text-[10px] text-[#8A7080]">
                  Partner bank/NBFC supplies capital
                </p>
              </div>
            </div>

            {/* 4 Live Underwriting Bars */}
            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {creditHealth.components.map((c) => (
                <div key={c.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1E0815]">{c.label}</span>
                    <span className="font-mono font-bold text-[#5E3A50] tabular-nums">
                      {c.pts}/{c.max}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F3E9EF]">
                    <div
                      className={`h-full rounded-full transition-all ${creditHealth.tier.bar}`}
                      style={{width: `${Math.round((c.pts / c.max) * 100)}%`}}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#7A5C6E]">{c.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Partner Distributors Table */}
          <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white">
            <div className="border-b border-[#F4ECF1] px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-[#1D0814]">
                Connected wholesale distributors &amp; bulk rebates
              </h2>
            </div>
            <div className="divide-y divide-[#F5EDF2]">
              {DISTRIBUTORS.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-bold text-[#1D0814]">{d.name}</p>
                    <p className="text-xs text-[#6C5363]">
                      {d.hub} · {d.categories}
                    </p>
                  </div>
                  <div className="flex items-center gap-6 text-xs">
                    <span className="font-medium text-[#5E3A50]">{d.leadTime}</span>
                    <span className="font-mono font-bold text-[#2E8538] tabular-nums">
                      {d.rebatePct}% bulk rebate
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Per-order Margin Breakdown */}
          <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white">
            <div className="border-b border-[#F4ECF1] px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-[#1D0814]">
                Order-level margin ledger
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F2E9EF] bg-[#FCFAFB] text-[11px] font-semibold text-[#7A5C6E]">
                    <th className="px-5 py-3">Order</th>
                    <th className="px-4 py-3 text-right">Charged</th>
                    <th className="px-4 py-3 text-right">Wholesale</th>
                    <th className="px-4 py-3 text-right">Rider cost</th>
                    <th className="px-5 py-3 text-right">Poli net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5EDF2] tabular-nums">
                  {supplyOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-5 py-3">
                        <p className="font-mono font-semibold text-[#1D0814]">{o.orderCode}</p>
                        <p className="text-[11px] text-[#7A5C6E]">
                          {o.distributorName} ({o.distributorRebatePct}% off)
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{formatNpr(o.totalChargedNpr)}</td>
                      <td className="px-4 py-3 text-right font-mono text-[#6C5363]">
                        {formatNpr(o.distributorWholesaleCostNpr)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#6C5363]">
                        {formatNpr(o.riderPayoutNpr)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-bold text-[#2E8538]">
                        {formatNpr(o.poliNetMarginNpr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* USAGE LOG TAB */}
      {tab === 'log' && (
        <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white">
          <div className="divide-y divide-[#F2EBF0]">
            {stockLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  {log.delta < 0 ? (
                    <ArrowDownRight className="mt-0.5 h-4 w-4 shrink-0 text-[#B5134D]" />
                  ) : (
                    <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#3A7A28]" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#230418]">{log.itemName}</p>
                    <p className="mt-0.5 text-[11px] text-[#7A5C6E]">
                      {log.reason} {log.refCode ? `· ${log.refCode}` : ''} · {formatTimeNow(log.timestamp)}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono font-bold tabular-nums shrink-0 ${
                    log.delta < 0 ? 'text-[#B5134D]' : 'text-[#3A7A28]'
                  }`}
                >
                  {log.delta > 0 ? `+${log.delta}` : log.delta} {log.unit}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* POLI SUPPLY EXPRESS CHECKOUT MODAL */}
      {expressModalOpen && cart.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1A0812]/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setExpressModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Order express restock delivery"
        >
          <form
            onSubmit={handlePlaceExpressOrder}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ColorIcon name="inventory" size={28} />
                <div>
                  <h3 className="font-display text-base font-bold text-[#14040C]">
                    Poli Supply Express
                  </h3>
                  <p className="text-[11px] text-[#7A5C6E]">
                    Dispatched from {orderMath.distributor.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExpressModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#7A5C6E] hover:bg-[#F5EFF3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {cart.length === 1 && (
              <div className="mt-4 grid grid-cols-2 rounded-full bg-[#F4EEF2] p-1">
                <button
                  type="button"
                  onClick={() => setCheckoutMode('express')}
                  className={`min-h-[34px] rounded-full text-xs font-semibold cursor-pointer ${
                    checkoutMode === 'express' ? 'bg-white text-[#14040C] shadow-sm' : 'text-[#6E5563]'
                  }`}
                >
                  Deliver via Poli
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutMode('manual')}
                  className={`min-h-[34px] rounded-full text-xs font-semibold cursor-pointer ${
                    checkoutMode === 'manual' ? 'bg-white text-[#14040C] shadow-sm' : 'text-[#6E5563]'
                  }`}
                >
                  Manual stock add
                </button>
              </div>
            )}

            {checkoutMode === 'manual' && cart.length === 1 ? (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-[#5E3A50]">
                  Already purchased <strong>{cart[0].item.name}</strong> locally? Log qty straight to your shelf.
                </p>
                <input
                  type="number"
                  min="1"
                  value={manualQty}
                  onChange={(e) => setManualQty(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E0D3DB] px-3.5 font-mono text-sm font-semibold tabular-nums"
                />
                <button
                  type="submit"
                  className="min-h-[46px] w-full rounded-full bg-[#4C9B36] text-xs font-semibold text-white hover:bg-[#3A7A28] cursor-pointer"
                >
                  Add stock &amp; log expense ({formatNpr((Number(manualQty) || 0) * cart[0].item.unitCostNpr)})
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {/* Line Items with Steppers */}
                <div className="divide-y divide-[#F4ECF1] rounded-2xl border border-[#EFE2EA] bg-[#FCFAFB] px-3.5">
                  {cart.map((entry) => (
                    <div key={entry.item.id} className="flex items-center justify-between gap-2 py-3 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#14040C]">{entry.item.name}</p>
                        <p className="text-[11px] text-[#7A5C6E] tabular-nums">
                          {formatNpr(entry.item.unitCostNpr)} / {entry.item.unit}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartQty(entry.item.id, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E2D6DE] bg-white cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-16 text-center font-mono font-bold tabular-nums">
                          {entry.qty} {entry.item.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(entry.item.id, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E2D6DE] bg-white cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bulk Discount Hint */}
                <p className="rounded-2xl bg-[#EEF8EC] px-3.5 py-2.5 text-[11px] font-medium text-[#2A6320]">
                  {orderMath.bulkPct === 15
                    ? 'Maximum 15% bulk wholesale savings unlocked!'
                    : orderMath.bulkPct === 8
                      ? `8% bulk savings unlocked · Add ${formatNpr(10000 - orderMath.subtotalNpr)} more to save 15%`
                      : `Add ${formatNpr(4000 - orderMath.subtotalNpr)} more to unlock 8% bulk savings`}
                </p>

                {/* Delivery Speed Selection */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#14040C]">Delivery speed</p>
                  <div className="grid grid-cols-3 gap-2">
                    {DELIVERY_OPTIONS.map((opt) => {
                      const active = deliverySpeed === opt.id;
                      const fee =
                        opt.freeOverNpr && orderMath.subtotalNpr >= opt.freeOverNpr
                          ? 0
                          : opt.feeNpr;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDeliverySpeed(opt.id)}
                          className={`rounded-2xl border p-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#A80D47] bg-[#FFF5F9]'
                              : 'border-[#ECE2E8] bg-white'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#14040C]">{opt.label}</p>
                          <p className="text-[10px] text-[#7A5C6E]">{opt.window}</p>
                          <p className="mt-1 font-mono text-[11px] font-bold text-[#A80D47] tabular-nums">
                            {fee === 0 ? 'FREE' : `+${formatNpr(fee)}`}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Payment Method */}
                <div className="grid grid-cols-3 gap-2">
                  {(['eSewa QR', 'Fonepay QR', 'Cash on Delivery'] as const).map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`min-h-[36px] rounded-xl border text-[11px] font-semibold cursor-pointer ${
                        paymentMethod === pm
                          ? 'border-[#14040C] bg-[#14040C] text-white'
                          : 'border-[#E5D8E0] bg-white text-[#4E3443]'
                      }`}
                    >
                      {pm === 'Cash on Delivery' ? 'COD' : pm}
                    </button>
                  ))}
                </div>

                {/* Breakdown */}
                <dl className="space-y-1.5 border-y border-[#F2E9EF] py-3 text-xs tabular-nums">
                  <div className="flex justify-between text-[#5E3A50]">
                    <dt>Supplies subtotal</dt>
                    <dd className="font-mono">{formatNpr(orderMath.subtotalNpr)}</dd>
                  </div>
                  {orderMath.bulkDiscountNpr > 0 && (
                    <div className="flex justify-between font-semibold text-[#2E8538]">
                      <dt>Bulk volume discount (−{orderMath.bulkPct}%)</dt>
                      <dd className="font-mono">−{formatNpr(orderMath.bulkDiscountNpr)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between text-[#5E3A50]">
                    <dt>{orderMath.speedCfg.label} delivery fee</dt>
                    <dd className="font-mono">
                      {orderMath.deliveryFeeNpr === 0 ? 'FREE' : formatNpr(orderMath.deliveryFeeNpr)}
                    </dd>
                  </div>
                  <div className="flex justify-between pt-1 text-sm font-bold text-[#14040C]">
                    <dt>Total payable</dt>
                    <dd className="font-mono">{formatNpr(orderMath.totalChargedNpr)}</dd>
                  </div>
                </dl>

                <button
                  type="submit"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
                >
                  <span>Place express order · {formatNpr(orderMath.totalChargedNpr)}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* Add SKU Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#230418]/45 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setShowAddModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateItem}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-3 rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#230418]">Add inventory SKU</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7A5C6E] hover:bg-[#F5EFF3] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F3ECF0] p-1">
              {(['consumable', 'retail'] as InventoryKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setNewKind(k)}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                    newKind === k ? 'bg-white text-[#230418] shadow-sm' : 'text-[#6A4A5E]'
                  }`}
                >
                  {k === 'consumable' ? 'Salon consumable' : 'Retail resale'}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Product or consumable name"
              className="min-h-[42px] w-full rounded-xl border border-[#E0D3DB] px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Category"
                className="min-h-[42px] rounded-xl border border-[#E0D3DB] px-3 text-xs"
              />
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder="Unit (ml, pcs)"
                className="min-h-[42px] rounded-xl border border-[#E0D3DB] px-3 text-xs"
              />
              <input
                type="number"
                value={newStock}
                onChange={(e) => setNewStock(e.target.value)}
                placeholder="Initial qty"
                className="min-h-[42px] rounded-xl border border-[#E0D3DB] px-3 font-mono text-xs tabular-nums"
              />
              <input
                type="number"
                value={newReorder}
                onChange={(e) => setNewReorder(e.target.value)}
                placeholder="Low-stock alert at"
                className="min-h-[42px] rounded-xl border border-[#E0D3DB] px-3 font-mono text-xs tabular-nums"
              />
              <input
                type="number"
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                placeholder="Unit cost (Rs.)"
                className="min-h-[42px] rounded-xl border border-[#E0D3DB] px-3 font-mono text-xs tabular-nums"
              />
              {newKind === 'retail' && (
                <input
                  type="number"
                  value={newRetailPrice}
                  onChange={(e) => setNewRetailPrice(e.target.value)}
                  placeholder="Selling price (Rs.)"
                  className="min-h-[42px] rounded-xl border border-[#E0D3DB] px-3 font-mono text-xs tabular-nums"
                />
              )}
            </div>
            <button
              type="submit"
              className="mt-2 min-h-[44px] w-full rounded-xl bg-[#D91B60] text-xs font-semibold text-white hover:bg-[#BE1452] cursor-pointer"
            >
              Save SKU
            </button>
          </form>
        </div>
      )}

      {/* WhatsApp Order Ticket Preview Modal */}
      {ticketOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D0814]/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFE2EA] px-5 py-4">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-[#059669]" />
                <h3 className="font-display text-sm font-extrabold text-[#1E0815]">
                  Distributor WhatsApp Ticket · {ticketOrder.orderCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTicketOrderId(null)}
                aria-label="Close ticket preview"
                className="rounded-full p-1 text-[#7A5C6E] hover:bg-[#FAF6F8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              <p className="mb-2 text-[11px] font-medium text-[#7A5C6E]">
                Pre-formatted zero-inventory dropship message sent to {ticketOrder.distributorName}:
              </p>
              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-[#DCEEE4] bg-[#F0FDF7] p-4 font-mono text-[11px] leading-relaxed text-[#064E3B]">
                {buildWhatsappTicket(ticketOrder)}
              </pre>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      buildWhatsappTicket(ticketOrder),
                      `wa-${ticketOrder.id}`,
                      `Order ticket ${ticketOrder.orderCode} copied for WhatsApp`
                    )
                  }
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#059669] text-xs font-bold text-white hover:bg-[#047857] cursor-pointer"
                >
                  {copiedKey === `wa-${ticketOrder.id}` ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copy WhatsApp message</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = ticketOrder.id;
                    setTicketOrderId(null);
                    setDispatchOrderId(id);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#EFE2EA] px-3.5 text-xs font-bold text-[#1E0815] hover:bg-[#FAF6F8] cursor-pointer"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Open 1-tap link</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1-Tap Zero-Login Distributor Mobile Dispatch Preview */}
      {dispatchOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D0814]/55 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm overflow-hidden rounded-[2rem] border-4 border-[#230418] bg-[#FCF9FB] shadow-2xl">
            <div className="flex items-center justify-between bg-[#230418] px-5 py-3.5 text-white">
              <div>
                <p className="font-mono text-[10px] text-[#FFD1E3]">
                  poli.link/d/{dispatchOrder.orderCode}
                </p>
                <p className="font-display text-sm font-bold">Distributor 1-Tap Dispatch</p>
              </div>
              <button
                type="button"
                onClick={() => setDispatchOrderId(null)}
                aria-label="Close distributor view"
                className="rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-2xl border border-[#EFE2EA] bg-white p-4">
                <p className="text-[11px] font-semibold text-[#7A5C6E]">
                  No-login link · {dispatchOrder.distributorName}
                </p>
                <p className="mt-1 font-display text-sm font-extrabold text-[#1E0815]">
                  Drop off at {studio.branchName}
                </p>
                <p className="text-xs text-[#5E3A50]">
                  {studio.address}, {studio.city} · {studio.phone}
                </p>
                <div className="mt-3 border-t border-[#F4ECF1] pt-2.5 text-xs text-[#1E0815]">
                  {dispatchOrder.lines.map((l) => (
                    <div key={l.inventoryId} className="flex justify-between py-0.5">
                      <span>{l.itemName}</span>
                      <span className="font-mono font-bold">
                        {l.qty} {l.unit}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-[#F4ECF1] pt-2.5 text-xs">
                  <span className="text-[#7A5C6E]">Poli settles wholesale</span>
                  <span className="font-mono font-extrabold text-[#059669] tabular-nums">
                    {formatNpr(dispatchOrder.distributorWholesaleCostNpr)}
                  </span>
                </div>
              </div>

              {/* 3 Giant Tactile One-Tap Status Buttons */}
              <div className="space-y-2.5">
                {([
                  {target: 'packed', label: '1. Mark Packed & Ready'},
                  {target: 'out_for_delivery', label: '2. Rider On The Way'},
                  {target: 'delivered', label: '3. Confirm Delivered'},
                ] as {target: SupplyOrderStatus; label: string}[]).map((step, idx) => {
                  const currentIdx = ORDER_STAGES.findIndex((s) => s.id === dispatchOrder.status);
                  const stepIdx = idx + 1;
                  const done = currentIdx >= stepIdx;
                  const isNext = currentIdx === stepIdx - 1;
                  return (
                    <button
                      key={step.target}
                      type="button"
                      disabled={!isNext}
                      onClick={() => onAdvanceSupplyOrder(dispatchOrder.id)}
                      className={`flex min-h-[50px] w-full items-center justify-between rounded-2xl px-4 text-xs font-extrabold transition-all ${
                        done
                          ? 'bg-[#ECFDF5] text-[#047857]'
                          : isNext
                            ? 'bg-[#B81054] text-white shadow-lg hover:bg-[#9D0C47] cursor-pointer'
                            : 'border border-[#EFE2EA] bg-white text-[#A08A98] cursor-not-allowed'
                      }`}
                    >
                      <span>{step.label}</span>
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                      ) : isNext ? (
                        <ArrowRight className="h-4 w-4" />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {dispatchOrder.status === 'delivered' && (
                <p className="text-center text-[11px] font-semibold text-[#059669]">
                  Stock added to salon inventory &amp; expense posted to Accounts automatically.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
