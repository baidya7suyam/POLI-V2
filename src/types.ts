export type ServiceCategory = 'nails' | 'hair' | 'skin' | 'lash_brow' | 'bridal';

export type BookingStatus =
  | 'awaiting_advance'
  | 'confirmed'
  | 'checked_in'
  | 'completed'
  | 'cancelled';

export type AdvancePercent = 10 | 15 | 20;

export type UserRole = 'owner' | 'manager' | 'receptionist';

export type AppTab =
  | 'today'
  | 'book'
  | 'clients'
  | 'team'
  | 'academy'
  | 'memberships'
  | 'pos'
  | 'inventory'
  | 'marketing'
  | 'loans'
  | 'insurance'
  | 'accounts'
  | 'settings';

export type BookingChannel = 'instagram' | 'google' | 'tiktok' | 'facebook' | 'direct';

export type PaymentMethod = 'Cash' | 'Fonepay QR' | 'eSewa' | 'Card';

export type DiscountMode = 'percent' | 'amount';

export interface RolePermission {
  role: UserRole;
  label: string;
  maxDiscountPercent: number;
  maxDiscountAmount: number;
  canOverrideAssign: boolean;
  canVoidInvoice: boolean;
}

export interface StudioProfile {
  name: string;
  branchName: string;
  address: string;
  city: string;
  phone: string;
  pan: string;
  esewaId: string;
  esewaMerchantName: string;
  fiscalYear: string;
  vatRate: number; // 0.13 for Nepal 13% VAT
  defaultAdvancePercent: AdvancePercent;
  holdMinutes: number;
}

export interface RecipeItem {
  inventoryId: string;
  qty: number;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: ServiceCategory;
  categoryLabel: string;
  durationMin: number;
  priceNpr: number; // VAT-exclusive or base taxable service price? Let's show clear tax breakdown!
  image: string;
  recipe: RecipeItem[]; // Auto-deducted consumables per service
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  initials: string;
  avatarBg: string;
  avatarText: string;
  skills: ServiceCategory[];
  shiftStart: string;
  shiftEnd: string;
  offToday?: boolean;
}

export type InventoryKind = 'consumable' | 'retail';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  kind: InventoryKind;
  category: string;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  unitCostNpr: number;
  retailPriceNpr?: number; // Only for resell products
}

export interface StockLog {
  id: string;
  inventoryId: string;
  itemName: string;
  kind: InventoryKind;
  delta: number; // negative = deducted, positive = restocked
  unit: string;
  reason: string;
  refCode?: string;
  timestamp: string;
}

export interface Appointment {
  id: string;
  referenceCode: string;
  source: 'online' | 'walk_in' | 'phone';
  serviceId: string;
  serviceName: string;
  category: ServiceCategory;
  categoryLabel: string;
  assignedStaffId: string;
  assignedStaffName: string;
  assignmentReason: string;
  overriddenBy?: UserRole;
  dateISO: string;
  timeSlot: string;
  durationMin: number;
  totalNpr: number;
  advancePercent: AdvancePercent;
  advanceRequiredNpr: number;
  advancePaidNpr: number;
  balanceDueNpr: number;
  status: BookingStatus;
  esewaRef?: string;
  paidAt?: string;
  customerName: string;
  customerPhone: string;
  createdAt: string;
  holdExpiresAt?: string;
  invoiceId?: string;
  bookingChannel?: BookingChannel;
  commissionNpr?: number;
  serviceMode?: 'salon' | 'home';
  homeAddress?: string;
  homeArea?: string;
  homeTravelFeeNpr?: number;
}

export interface InvoiceLine {
  id: string;
  type: 'service' | 'retail';
  refId: string;
  name: string;
  qty: number;
  unitPriceNpr: number;
  lineTotalNpr: number;
}

export interface IRDInvoice {
  id: string;
  invoiceNumber: string; // e.g. 2083/84-000142
  fiscalYear: string;
  issuedAt: string;
  appointmentId?: string;
  bookingRef?: string;
  customerName: string;
  customerPhone?: string;
  buyerPan?: string;
  sellerPan: string;
  staffId?: string;
  staffName?: string;
  lines: InvoiceLine[];
  grossSubtotalNpr: number;
  discountMode: DiscountMode;
  discountInput: number;
  discountNpr: number;
  taxableAmountNpr: number;
  vatAmountNpr: number;
  grandTotalNpr: number;
  advanceDeductedNpr: number;
  netPaidAtCheckoutNpr: number;
  paymentMethod: PaymentMethod;
  issuedByRole: UserRole;
  printCount: number;
  status: 'active' | 'voided';
}

export type LedgerType = 'income' | 'expense';

export interface LedgerEntry {
  id: string;
  dateISO: string;
  timestamp: string;
  type: LedgerType;
  category: string;
  description: string;
  amountNpr: number;
  paymentMethod: string;
  refCode?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action:
    | 'INVOICE_ISSUED'
    | 'INVOICE_REPRINTED'
    | 'INVOICE_VOIDED'
    | 'DISCOUNT_APPLIED'
    | 'ADVANCE_VERIFIED'
    | 'AUTO_ASSIGN'
    | 'ASSIGN_OVERRIDE'
    | 'STOCK_DEDUCTED'
    | 'STOCK_RESTOCKED'
    | 'EXPENSE_LOGGED'
    | 'SUBSCRIPTION_STARTED'
    | 'SUBSCRIPTION_RENEWED'
    | 'SUPPLY_ORDER_PLACED'
    | 'SUPPLY_ORDER_DELIVERED'
    | 'MEMBERSHIP_ENROLLED'
    | 'MEMBERSHIP_REDEEMED'
    | 'MEMBERSHIP_UPDATED'
    | 'CARD_PRINT_ORDERED'
    | 'CARD_PRINT_DELIVERED'
    | 'TEAM_MEMBER_ADDED'
    | 'TEAM_INVITE_SENT'
    | 'SETTINGS_UPDATED'
    | 'CONSENT_SIGNED'
    | 'REPORT_DIGEST_SENT'
    | 'ACADEMY_PAYMENT_RECORDED'
    | 'ACADEMY_CERT_ISSUED'
    | 'ACADEMY_GOODIES_UPDATED'
    | 'REFERRAL_SHARED'
    | 'LOAN_APPLICATION_SUBMITTED'
    | 'INSURANCE_QUOTE_SUBMITTED';
  actorRole: UserRole;
  refCode: string;
  detail: string;
}

export type PlanId = 'starter' | 'growth' | 'multibranch';

export type BillingCycle = 'monthly' | 'annual';

export type SubscriptionStatus = 'trialing' | 'expired' | 'active';

export interface SubscriptionState {
  status: SubscriptionStatus;
  planId: PlanId;
  billingCycle: BillingCycle;
  trialStartedAt: string;
  trialEndsAt: string;
  activatedAt?: string;
  currentPeriodEnd?: string;
  paymentRef?: string;
  paymentMethod?: 'eSewa QR' | 'Fonepay QR' | 'Card';
  amountPaidNpr?: number;
}

export interface Booking {
  // Minimal bridge interface kept only for EsewaQRModal compatibility
  id: string;
  referenceCode: string;
  serviceId: string;
  serviceName: string;
  categoryLabel: string;
  specialistId: string;
  specialistName: string;
  branchId: string;
  branchName: string;
  dateISO: string;
  timeSlot: string;
  durationMin: number;
  totalNpr: number;
  advancePercent: AdvancePercent;
  advanceAmountNpr: number;
  balanceDueNpr: number;
  status: BookingStatus;
  esewaRef?: string;
  paidAt?: string;
  customerName: string;
  customerPhone: string;
  createdAt: string;
  holdExpiresAt?: string;
}

export interface StudioBranch {
  id: string;
  name: string;
  area: string;
  city: string;
  address: string;
  phone: string;
  esewaId: string;
  esewaMerchantName: string;
  hours: string;
}

export type NotificationChannel = 'whatsapp' | 'telegram' | 'viber' | 'email';

export type NotificationType =
  | 'confirm'
  | 'reminder_24h'
  | 'reminder_1h'
  | 'thankyou'
  | 'reactivation'
  | 'birthday'
  | 'low_stock';

export interface ClientRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  whatsappNumber?: string;
  birthday?: string; // YYYY-MM-DD
  tags: string[];
  notes?: string;
  preferredChannel: NotificationChannel;
  createdAt: string;
}

export interface NotificationLogEntry {
  id: string;
  refId: string; // clientId or appointmentId (unique guard with type + channel)
  clientName: string;
  type: NotificationType;
  channel: NotificationChannel;
  message: string;
  sentAt: string;
}

export type DeliverySpeed = 'express' | 'same_day' | 'next_day';

export type SupplyOrderStatus = 'placed' | 'packed' | 'out_for_delivery' | 'delivered';

export interface SupplyOrderLine {
  inventoryId: string;
  itemName: string;
  unit: string;
  qty: number;
  listUnitCostNpr: number;
  distributorCostNpr: number;
  lineTotalNpr: number;
}

export interface SupplyOrder {
  id: string;
  orderCode: string;
  createdAt: string;
  distributorName: string;
  hubLocation: string;
  riderName: string;
  riderPhone: string;
  etaLabel: string;
  speed: DeliverySpeed;
  lines: SupplyOrderLine[];
  subtotalNpr: number;
  salonBulkDiscountPct: number;
  salonBulkDiscountNpr: number;
  deliveryFeeNpr: number;
  totalChargedNpr: number;
  distributorRebatePct: number;
  distributorWholesaleCostNpr: number;
  riderPayoutNpr: number;
  poliNetMarginNpr: number;
  paymentMethod: 'eSewa QR' | 'Fonepay QR' | 'Cash on Delivery';
  status: SupplyOrderStatus;
  deliveredAt?: string;
}

export type MembershipTierId = 'silver' | 'gold' | 'platinum';

export type MembershipStatus = 'active' | 'expiring_soon' | 'paused' | 'expired';

export interface MembershipTierConfig {
  id: MembershipTierId;
  name: string;
  tagline: string;
  monthlyPriceNpr: number;
  annualPriceNpr: number;
  discountPercent: number;
  monthlyCredits: number;
  perks: string[];
}

export interface ClientMembership {
  id: string;
  cardNumber: string;
  clientId?: string;
  clientName: string;
  clientPhone: string;
  tierId: MembershipTierId;
  billingCycle: BillingCycle;
  status: MembershipStatus;
  startedAt: string;
  renewsAt: string;
  creditsTotal: number;
  creditsRemaining: number;
  monthlyPriceNpr: number;
  visitsUsed: number;
  totalSavedNpr: number;
  paymentMethod: PaymentMethod;
  lastRedeemedAt?: string;
}

export type CardMaterialId = 'paper' | 'pvc' | 'nfc';

export type CardPrintOrderStatus = 'placed' | 'printing' | 'out_for_delivery' | 'delivered';

export interface CardPrintOption {
  id: CardMaterialId;
  name: string;
  shortLabel: string;
  subtitle: string;
  unitPriceNpr: number;
  minQty: number;
  finish: string;
  leadTimeLabel: string;
  partnerPrinterName: string;
  hubLocation: string;
  features: string[];
}

export interface CardPrintOrderLine {
  tierId: MembershipTierId;
  tierName: string;
  qty: number;
}

export interface CardPrintOrder {
  id: string;
  orderCode: string;
  createdAt: string;
  materialId: CardMaterialId;
  materialName: string;
  unitPriceNpr: number;
  totalQty: number;
  lines: CardPrintOrderLine[];
  studioName: string;
  deliveryAddress: string;
  printerPartner: string;
  hubLocation: string;
  riderName: string;
  riderPhone: string;
  etaLabel: string;
  subtotalNpr: number;
  deliveryFeeNpr: number;
  totalChargedNpr: number;
  paymentMethod: 'eSewa QR' | 'Fonepay QR' | 'Cash on Delivery';
  includeQr: boolean;
  status: CardPrintOrderStatus;
  deliveredAt?: string;
}

export type TeamRoleId = 'owner' | 'manager' | 'expert' | 'receptionist';

export type InviteChannelMode = 'whatsapp' | 'sms' | 'both';

export type TeamAccessStatus = 'active' | 'pending' | 'no_access';

export type ScheduleRepeatRule =
  | 'weekly'
  | 'every_2_weeks'
  | 'every_3_weeks'
  | 'every_4_weeks';

export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface DayShift {
  enabled: boolean;
  start: string;
  end: string;
}

export type WeeklySchedule = Record<DayKey, DayShift>;

export interface TeamMemberRecord {
  id: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  initials: string;
  avatarBg: string;
  avatarText: string;
  performsServices: boolean;
  serviceIds: string[];
  role: TeamRoleId;
  accessStatus: TeamAccessStatus;
  phone: string;
  whatsappPhone?: string;
  email?: string;
  inviteChannel?: InviteChannelMode;
  sendInviteEnabled: boolean;
  emailAlsoSent?: boolean;
  invitedAt?: string;
  inviteCode?: string;
  scheduleRepeat: ScheduleRepeatRule;
  schedule: WeeklySchedule;
}

export interface TeamTimeOff {
  id: string;
  memberId: string;
  memberName: string;
  dateISO: string;
  reason: string;
}

export interface StudioSettings {
  businessName: string;
  branchName: string;
  address: string;
  city: string;
  phone: string;
  pan: string;
  openingHoursLabel: string;
  brandColor: string;
  instagramUrl: string;
  websiteUrl: string;
  language: 'English' | 'Nepali' | 'English + Nepali';
  depositPercent: AdvancePercent;
  holdMinutes: number;
  minAdvanceHours: number;
  maxAdvanceMonths: number;
  slotIntervalMin: 15 | 30 | 45 | 60;
  showTeamRatings: boolean;
  customBookingField: string;
  bookingFeePercent: number;
  policySummary: string;
  allowPastEdit: boolean;
  esewaEnabled: boolean;
  esewaId: string;
  esewaMerchantName: string;
  fonepayEnabled: boolean;
  giftCardsEnabled: boolean;
  tipsEnabled: boolean;
  receiptWidthMm: 80 | 58;
  requireConsentAtCheckin: boolean;
}

export type ConsentFormKind = 'blank' | 'media' | 'treatment' | 'general';

export interface ConsentFormTemplate {
  id: string;
  title: string;
  kind: ConsentFormKind;
  status: 'active' | 'draft';
  appliesToServiceIds: string[];
  clientInfoFields: string[];
  healthInfoFields: string[];
  treatmentConsentFields: string[];
  mediaConsentFields: string[];
  generalConsentFields: string[];
  updatedAt: string;
}

export interface ClientConsentRecord {
  id: string;
  formId: string;
  formTitle: string;
  appointmentId?: string;
  customerKey: string; // normalized phone digits
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  phone: string;
  allergies: string;
  pregnancy: boolean;
  medicalConditions: string;
  medication: string;
  newChangesNote: string;
  confirmAccurateInfo: boolean;
  confirmLiability: boolean;
  confirmTreatmentAgreement: boolean;
  confirmDataStorage: boolean;
  mediaConsentAllowed: boolean;
  signatureDataUrl: string;
  signedAt: string;
  visitCount: number;
  serviceName?: string;
}

export type ReportCadenceId =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'yearly';

export interface AutoReportRule {
  id: ReportCadenceId;
  label: string;
  scheduleLabel: string;
  enabled: boolean;
  recipients: string;
  channels: {
    whatsapp: boolean;
    sms: boolean;
    email: boolean;
  };
  lastSentAt?: string;
}

export interface ReportDeliveryLog {
  id: string;
  cadence: ReportCadenceId;
  cadenceLabel: string;
  sentAt: string;
  recipients: string;
  channels: string[];
  summary: string;
}

export type TuitionStatus = 'pending' | 'partial' | 'paid';

export type GoodiesStatus = 'not_opted' | 'pending' | 'packed' | 'delivered';

export type CertificateStatus = 'in_progress' | 'ready' | 'issued';

export interface AcademyStudent {
  id: string;
  name: string;
  phone: string;
  courseName: string;
  batchLabel: string;
  enrolledAt: string;
  tuitionTotalNpr: number;
  tuitionPaidNpr: number;
  tuitionStatus: TuitionStatus;
  membershipWithGoodies: boolean;
  goodiesItems: string[];
  goodiesStatus: GoodiesStatus;
  certificateStatus: CertificateStatus;
  certificateCode?: string;
  issuedAt?: string;
  progressPct: number;
}

export interface HabitLoopState {
  streakDays: number;
  lastCompletedDate: string;
  dailyTasks: {
    holdsReviewed: boolean;
    consentAndStockChecked: boolean;
    digestReviewed: boolean;
  };
  hostInvitesSent: number;
  hostInvitesConverted: number;
  userInvitesSent: number;
  userInvitesConverted: number;
  lastRewardTitle: string;
}

export type LoanMultiplier = 1 | 2 | 3;

export type LoanStatus =
  | 'submitted'
  | 'under_review'
  | 'pre_approved'
  | 'disbursed';

export interface LoanApplication {
  id: string;
  refCode: string;
  partnerBank: string;
  applicantName: string;
  contactPhone: string;
  panNumber: string;
  multiplier: LoanMultiplier;
  verifiedMonthlyRevenueNpr: number;
  eligibleLimitNpr: number;
  requestedAmountNpr: number;
  tenureMonths: number;
  annualInterestRatePct: number;
  bankRatePct: number;
  poliShareRatePct: number;
  monthlyEmiNpr: number;
  totalInterestNpr: number;
  bankInterestShareNpr: number;
  poliInterestShareNpr: number;
  totalRepayableNpr: number;
  purpose: string;
  status: LoanStatus;
  submittedAt: string;
}

export type InsuranceBundleId =
  | 'loan_shield'
  | 'studio_equipment'
  | 'treatment_liability'
  | 'staff_academy_group'
  | 'booking_cancellation';

export type InsuranceStatus =
  | 'quote_requested'
  | 'under_review'
  | 'active_cover';

export interface InsurancePolicyRequest {
  id: string;
  refCode: string;
  partnerInsurer: string;
  applicantName: string;
  contactPhone: string;
  panNumber: string;
  billingCycle: BillingCycle;
  selectedBundles: InsuranceBundleId[];
  totalSumInsuredNpr: number;
  annualPremiumNpr: number;
  billedPremiumNpr: number;
  partnerCommissionPct: number;
  poliCommissionNpr: number;
  platformFeeNpr: number;
  consentDiscountApplied: boolean;
  status: InsuranceStatus;
  submittedAt: string;
}





