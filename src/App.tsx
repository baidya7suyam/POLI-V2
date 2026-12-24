/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Pin,
  PinOff,
  Search,
} from 'lucide-react';
import {
  AcademyStudent,
  AdvancePercent,
  AppTab,
  Appointment,
  AuditLogEntry,
  AutoReportRule,
  BillingCycle,
  Booking,
  BookingChannel,
  CardPrintOrder,
  CardPrintOrderStatus,
  ClientConsentRecord,
  ClientMembership,
  ClientRecord,
  ConsentFormTemplate,
  DiscountMode,
  GoodiesStatus,
  HabitLoopState,
  InsurancePolicyRequest,
  InviteChannelMode,
  InventoryItem,
  InvoiceLine,
  IRDInvoice,
  LedgerEntry,
  LoanApplication,
  MembershipTierConfig,
  MembershipTierId,
  NotificationChannel,
  NotificationLogEntry,
  NotificationType,
  PaymentMethod,
  PlanId,
  ReportCadenceId,
  ReportDeliveryLog,
  ServiceItem,
  StaffMember,
  StockLog,
  StudioBranch,
  StudioSettings,
  SubscriptionState,
  SupplyOrder,
  SupplyOrderStatus,
  TeamMemberRecord,
  TeamRoleId,
  TeamTimeOff,
  UserRole,
} from './types';
import {
  DEFAULT_AUTO_REPORT_RULES,
  DEFAULT_GOODIES_KIT,
  DEFAULT_HABIT_STATE,
  DEFAULT_MEMBERSHIP_TIERS,
  DEFAULT_STUDIO_SETTINGS,
  INITIAL_ACADEMY_STUDENTS,
  INITIAL_APPOINTMENTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CARD_PRINT_ORDERS,
  INITIAL_CLIENTS,
  INITIAL_CONSENT_FORMS,
  INITIAL_CONSENT_RECORDS,
  INITIAL_INVENTORY,
  INITIAL_INVOICES,
  INITIAL_LEDGER,
  INITIAL_MEMBERSHIPS,
  INITIAL_NOTIFICATION_LOGS,
  INITIAL_REPORT_LOGS,
  INITIAL_STOCK_LOGS,
  INITIAL_SUPPLY_ORDERS,
  INITIAL_TEAM_MEMBERS,
  INITIAL_TIME_OFF,
  ROLE_PERMISSIONS,
  SERVICES,
  STAFF,
  STUDIO_PROFILE,
  calcAdvance,
  formatInvoiceNumber,
  formatNpr,
  generateBookingRef,
  todayISO,
} from './data/studioData';
import {PWAInstallButton} from './components/PWAInstallBanner';
import {OfflineIndicator} from './components/OfflineIndicator';
import {ColorIcon, ColorIconName} from './components/ColorIcon';
import {autoAssignStaff} from './utils/autoAssign';
import {DashboardView} from './components/DashboardView';
import {LandingView} from './components/LandingView';
import {CalendarStudioView} from './components/CalendarStudioView';
import {CRMView} from './components/CRMView';
import {TeamView} from './components/TeamView';
import {AcademyView} from './components/AcademyView';
import {MembershipsView} from './components/MembershipsView';
import {POSCheckoutView} from './components/POSCheckoutView';
import {InventoryView} from './components/InventoryView';
import {MarketingView} from './components/MarketingView';
import {LoansView} from './components/LoansView';
import {InsuranceView} from './components/InsuranceView';
import {AccountsView} from './components/AccountsView';
import {SettingsView} from './components/SettingsView';
import {ConsentIntakeModal} from './components/ConsentIntakeModal';
import {EsewaQRModal} from './components/EsewaQRModal';
import {IRDInvoiceModal} from './components/IRDInvoiceModal';
import {
  SUBSCRIPTION_PLANS,
  SubscriptionModal,
  getTrialDaysLeft,
} from './components/SubscriptionModal';
import {MarketplaceView} from './components/MarketplaceView';
import {NPSSurveyPromptModal} from './components/NPSSurveyPromptModal';
import {
  TrustPromptEvent,
  TrustPromptModal,
} from './components/TrustPromptModal';
import {
  NPS_OPEN_PROMPT_EVENT,
  NPSPeriod,
  getDueMilestone,
  getUsageDays,
  loadNPSSchedule,
} from './utils/npsSchedule';

const STORAGE_KEYS = {
  appointments: 'poli_b2b_appointments_v1',
  inventory: 'poli_b2b_inventory_v1',
  stockLogs: 'poli_b2b_stock_logs_v1',
  invoices: 'poli_b2b_invoices_v1',
  invoiceSeq: 'poli_b2b_invoice_seq_v1',
  ledger: 'poli_b2b_ledger_v1',
  auditLogs: 'poli_b2b_audit_logs_v1',
  clients: 'poli_b2b_clients_v1',
  notifications: 'poli_b2b_notifications_v1',
  role: 'poli_b2b_role_v1',
  session: 'poli_b2b_session_v1',
  subscription: 'poli_b2b_subscription_v1',
  supplyOrders: 'poli_b2b_supply_orders_v1',
  studioSlug: 'poli_b2b_slug_v1',
  memberships: 'poli_b2b_memberships_v1',
  membershipTiers: 'poli_b2b_membership_tiers_v1',
  cardPrintOrders: 'poli_b2b_card_print_orders_v1',
  teamMembers: 'poli_b2b_team_members_v1',
  teamTimeOffs: 'poli_b2b_team_time_offs_v1',
  studioSettings: 'poli_b2b_studio_settings_v1',
  consentForms: 'poli_b2b_consent_forms_v1',
  consentRecords: 'poli_b2b_consent_records_v1',
  seenAlertsSig: 'poli_b2b_seen_alerts_sig_v1',
  autoReportRules: 'poli_b2b_auto_reports_v1',
  reportLogs: 'poli_b2b_report_logs_v1',
  academyStudents: 'poli_b2b_academy_students_v1',
  habitState: 'poli_b2b_habit_state_v1',
  loanApplications: 'poli_b2b_loan_apps_v1',
  insurancePolicies: 'poli_b2b_insurance_policies_v1',
  sidebarPinned: 'poli_b2b_sidebar_pinned_v1',
};

function makeTrialSubscription(
  planId: PlanId = 'growth',
  billingCycle: BillingCycle = 'monthly'
): SubscriptionState {
  const now = new Date();
  const ends = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    status: 'trialing',
    planId,
    billingCycle,
    trialStartedAt: now.toISOString(),
    trialEndsAt: ends.toISOString(),
  };
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

const DARK_PETAL_BG = '/src/assets/images/poli_dark_petal_card_1798111778683.jpg';

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const STUDIO_BRANCH: StudioBranch = {
  id: 'jhamsikhel',
  name: STUDIO_PROFILE.name,
  area: STUDIO_PROFILE.branchName,
  city: STUDIO_PROFILE.city,
  address: STUDIO_PROFILE.address,
  phone: STUDIO_PROFILE.phone,
  esewaId: STUDIO_PROFILE.esewaId,
  esewaMerchantName: STUDIO_PROFILE.esewaMerchantName,
  hours: '9:30 AM – 8:00 PM',
};

const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  owner: 'Suyam Vaidya',
  manager: 'Priya Maharjan',
  receptionist: 'Asha Lama',
};

export default function App() {
  // Always greet visitors on the Landing Page first when hitting the site; dashboard opens only after login/trial start
  const [session, setSession] = useState<{loggedIn: boolean; userName?: string}>({
    loggedIn: false,
  });
  const [appMode, setAppMode] = useState<'host' | 'user'>('host');
  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [role, setRole] = useState<UserRole>(() =>
    readStore<UserRole>(STORAGE_KEYS.role, 'owner')
  );
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    readStore<Appointment[]>(STORAGE_KEYS.appointments, INITIAL_APPOINTMENTS)
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    readStore<InventoryItem[]>(STORAGE_KEYS.inventory, INITIAL_INVENTORY)
  );
  const [stockLogs, setStockLogs] = useState<StockLog[]>(() =>
    readStore<StockLog[]>(STORAGE_KEYS.stockLogs, INITIAL_STOCK_LOGS)
  );
  const [invoices, setInvoices] = useState<IRDInvoice[]>(() =>
    readStore<IRDInvoice[]>(STORAGE_KEYS.invoices, INITIAL_INVOICES)
  );
  const [nextInvoiceSeq, setNextInvoiceSeq] = useState<number>(() =>
    readStore<number>(STORAGE_KEYS.invoiceSeq, 142)
  );
  const [ledger, setLedger] = useState<LedgerEntry[]>(() =>
    readStore<LedgerEntry[]>(STORAGE_KEYS.ledger, INITIAL_LEDGER)
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    readStore<AuditLogEntry[]>(STORAGE_KEYS.auditLogs, INITIAL_AUDIT_LOGS)
  );
  const [clients, setClients] = useState<ClientRecord[]>(() =>
    readStore<ClientRecord[]>(STORAGE_KEYS.clients, INITIAL_CLIENTS)
  );
  const [memberships, setMemberships] = useState<ClientMembership[]>(() =>
    readStore<ClientMembership[]>(STORAGE_KEYS.memberships, INITIAL_MEMBERSHIPS)
  );
  const [membershipTiers, setMembershipTiers] = useState<MembershipTierConfig[]>(() =>
    readStore<MembershipTierConfig[]>(STORAGE_KEYS.membershipTiers, DEFAULT_MEMBERSHIP_TIERS)
  );
  const [cardPrintOrders, setCardPrintOrders] = useState<CardPrintOrder[]>(() =>
    readStore<CardPrintOrder[]>(STORAGE_KEYS.cardPrintOrders, INITIAL_CARD_PRINT_ORDERS)
  );
  const [teamMembers, setTeamMembers] = useState<TeamMemberRecord[]>(() =>
    readStore<TeamMemberRecord[]>(STORAGE_KEYS.teamMembers, INITIAL_TEAM_MEMBERS)
  );
  const [teamTimeOffs, setTeamTimeOffs] = useState<TeamTimeOff[]>(() =>
    readStore<TeamTimeOff[]>(STORAGE_KEYS.teamTimeOffs, INITIAL_TIME_OFF)
  );
  const [studioSettings, setStudioSettings] = useState<StudioSettings>(() =>
    readStore<StudioSettings>(STORAGE_KEYS.studioSettings, DEFAULT_STUDIO_SETTINGS)
  );
  const [consentForms, setConsentForms] = useState<ConsentFormTemplate[]>(() =>
    readStore<ConsentFormTemplate[]>(STORAGE_KEYS.consentForms, INITIAL_CONSENT_FORMS)
  );
  const [consentRecords, setConsentRecords] = useState<ClientConsentRecord[]>(() =>
    readStore<ClientConsentRecord[]>(STORAGE_KEYS.consentRecords, INITIAL_CONSENT_RECORDS)
  );
  const [consentCheckinAptId, setConsentCheckinAptId] = useState<string | null>(null);
  const [seenAlertsSig, setSeenAlertsSig] = useState<string>(() =>
    readStore<string>(STORAGE_KEYS.seenAlertsSig, '')
  );
  const [autoReportRules, setAutoReportRules] = useState<AutoReportRule[]>(() =>
    readStore<AutoReportRule[]>(STORAGE_KEYS.autoReportRules, DEFAULT_AUTO_REPORT_RULES)
  );
  const [reportLogs, setReportLogs] = useState<ReportDeliveryLog[]>(() =>
    readStore<ReportDeliveryLog[]>(STORAGE_KEYS.reportLogs, INITIAL_REPORT_LOGS)
  );
  const [academyStudents, setAcademyStudents] = useState<AcademyStudent[]>(() =>
    readStore<AcademyStudent[]>(STORAGE_KEYS.academyStudents, INITIAL_ACADEMY_STUDENTS)
  );
  const [habitState, setHabitState] = useState<HabitLoopState>(() =>
    readStore<HabitLoopState>(STORAGE_KEYS.habitState, DEFAULT_HABIT_STATE)
  );
  const [loanApplications, setLoanApplications] = useState<LoanApplication[]>(() =>
    readStore<LoanApplication[]>(STORAGE_KEYS.loanApplications, [])
  );
  const [insurancePolicies, setInsurancePolicies] = useState<InsurancePolicyRequest[]>(() =>
    readStore<InsurancePolicyRequest[]>(STORAGE_KEYS.insurancePolicies, [])
  );
  const [sidebarPinned, setSidebarPinned] = useState<boolean>(() =>
    readStore<boolean>(STORAGE_KEYS.sidebarPinned, false)
  );
  const [sidebarHovered, setSidebarHovered] = useState<boolean>(false);
  const sidebarOpenTimerRef = useRef<number | null>(null);
  const sidebarCloseTimerRef = useRef<number | null>(null);
  const alertsContainerRef = useRef<HTMLDivElement | null>(null);
  const [notificationLogs, setNotificationLogs] = useState<NotificationLogEntry[]>(() =>
    readStore<NotificationLogEntry[]>(STORAGE_KEYS.notifications, INITIAL_NOTIFICATION_LOGS)
  );

  const [subscription, setSubscription] = useState<SubscriptionState>(() =>
    readStore<SubscriptionState>(STORAGE_KEYS.subscription, makeTrialSubscription())
  );
  const [supplyOrders, setSupplyOrders] = useState<SupplyOrder[]>(() =>
    readStore<SupplyOrder[]>(STORAGE_KEYS.supplyOrders, INITIAL_SUPPLY_ORDERS)
  );
  const [studioSlug, setStudioSlug] = useState<string>(() =>
    readStore<string>(STORAGE_KEYS.studioSlug, 'jhamsikhel')
  );
  const [showBillingModal, setShowBillingModal] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAlerts, setShowAlerts] = useState<boolean>(false);
  const [showRoleMenu, setShowRoleMenu] = useState<boolean>(false);
  const [checkoutAptId, setCheckoutAptId] = useState<string | undefined>(undefined);
  const [prefillClient, setPrefillClient] = useState<{name: string; phone: string} | undefined>(
    undefined
  );
  const [esewaAptId, setEsewaAptId] = useState<string | null>(null);
  const [viewingInvoiceId, setViewingInvoiceId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [npsPrompt, setNpsPrompt] = useState<{
    milestone: NPSPeriod;
    isPreview: boolean;
    usageDays: number;
  } | null>(null);
  const [trustPrompt, setTrustPrompt] = useState<TrustPromptEvent | null>(null);
  const trustTimerRef = useRef<number | null>(null);
  const lastIssuedInvoiceIdRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (trustTimerRef.current) window.clearTimeout(trustTimerRef.current);
    };
  }, []);

  const triggerTrustPrompt = (event: TrustPromptEvent, delayMs = 700) => {
    try {
      const lastTs = Number(window.localStorage.getItem('poli_trust_prompt_last_v1') || '0');
      if (lastTs && Date.now() - lastTs < 10 * 60 * 1000) return;
      window.localStorage.setItem('poli_trust_prompt_last_v1', String(Date.now()));
    } catch {
      // ignore storage errors
    }
    if (trustTimerRef.current) window.clearTimeout(trustTimerRef.current);
    trustTimerRef.current = window.setTimeout(() => {
      setTrustPrompt((prev) => prev || event);
    }, delayMs);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.role, JSON.stringify(role));
      window.localStorage.setItem(STORAGE_KEYS.appointments, JSON.stringify(appointments));
      window.localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(inventory));
      window.localStorage.setItem(STORAGE_KEYS.stockLogs, JSON.stringify(stockLogs));
      window.localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(invoices));
      window.localStorage.setItem(STORAGE_KEYS.invoiceSeq, JSON.stringify(nextInvoiceSeq));
      window.localStorage.setItem(STORAGE_KEYS.ledger, JSON.stringify(ledger));
      window.localStorage.setItem(STORAGE_KEYS.auditLogs, JSON.stringify(auditLogs));
      window.localStorage.setItem(STORAGE_KEYS.clients, JSON.stringify(clients));
      window.localStorage.setItem(STORAGE_KEYS.notifications, JSON.stringify(notificationLogs));
      window.localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
      window.localStorage.setItem(STORAGE_KEYS.subscription, JSON.stringify(subscription));
      window.localStorage.setItem(STORAGE_KEYS.supplyOrders, JSON.stringify(supplyOrders));
      window.localStorage.setItem(STORAGE_KEYS.studioSlug, JSON.stringify(studioSlug));
      window.localStorage.setItem(STORAGE_KEYS.memberships, JSON.stringify(memberships));
      window.localStorage.setItem(STORAGE_KEYS.membershipTiers, JSON.stringify(membershipTiers));
      window.localStorage.setItem(STORAGE_KEYS.cardPrintOrders, JSON.stringify(cardPrintOrders));
      window.localStorage.setItem(STORAGE_KEYS.teamMembers, JSON.stringify(teamMembers));
      window.localStorage.setItem(STORAGE_KEYS.teamTimeOffs, JSON.stringify(teamTimeOffs));
      window.localStorage.setItem(STORAGE_KEYS.studioSettings, JSON.stringify(studioSettings));
      window.localStorage.setItem(STORAGE_KEYS.consentForms, JSON.stringify(consentForms));
      window.localStorage.setItem(STORAGE_KEYS.consentRecords, JSON.stringify(consentRecords));
      window.localStorage.setItem(STORAGE_KEYS.seenAlertsSig, JSON.stringify(seenAlertsSig));
      window.localStorage.setItem(STORAGE_KEYS.autoReportRules, JSON.stringify(autoReportRules));
      window.localStorage.setItem(STORAGE_KEYS.reportLogs, JSON.stringify(reportLogs));
      window.localStorage.setItem(STORAGE_KEYS.academyStudents, JSON.stringify(academyStudents));
      window.localStorage.setItem(STORAGE_KEYS.habitState, JSON.stringify(habitState));
      window.localStorage.setItem(
        STORAGE_KEYS.loanApplications,
        JSON.stringify(loanApplications)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.insurancePolicies,
        JSON.stringify(insurancePolicies)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.sidebarPinned,
        JSON.stringify(sidebarPinned)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    academyStudents,
    appointments,
    auditLogs,
    autoReportRules,
    cardPrintOrders,
    clients,
    consentForms,
    consentRecords,
    habitState,
    insurancePolicies,
    inventory,
    invoices,
    ledger,
    loanApplications,
    memberships,
    sidebarPinned,
    membershipTiers,
    nextInvoiceSeq,
    notificationLogs,
    reportLogs,
    role,
    seenAlertsSig,
    session,
    stockLogs,
    studioSettings,
    studioSlug,
    subscription,
    supplyOrders,
    teamMembers,
    teamTimeOffs,
  ]);

  // Close notification popover on outside click or Escape key
  useEffect(() => {
    if (!showAlerts) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        alertsContainerRef.current &&
        !alertsContainerRef.current.contains(e.target as Node)
      ) {
        setShowAlerts(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAlerts(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showAlerts]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sidebarHovered && !sidebarPinned) {
        setSidebarHovered(false);
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('keydown', handleEsc);
      if (sidebarOpenTimerRef.current) window.clearTimeout(sidebarOpenTimerRef.current);
      if (sidebarCloseTimerRef.current) window.clearTimeout(sidebarCloseTimerRef.current);
    };
  }, [sidebarHovered, sidebarPinned]);

  const scheduleSidebarOpen = () => {
    if (sidebarCloseTimerRef.current) {
      window.clearTimeout(sidebarCloseTimerRef.current);
      sidebarCloseTimerRef.current = null;
    }
    if (sidebarHovered || sidebarOpenTimerRef.current) return;
    sidebarOpenTimerRef.current = window.setTimeout(() => {
      setSidebarHovered(true);
      sidebarOpenTimerRef.current = null;
    }, 60);
  };

  const scheduleSidebarClose = () => {
    if (sidebarOpenTimerRef.current) {
      window.clearTimeout(sidebarOpenTimerRef.current);
      sidebarOpenTimerRef.current = null;
    }
    if (sidebarPinned) return;
    if (sidebarCloseTimerRef.current) window.clearTimeout(sidebarCloseTimerRef.current);
    sidebarCloseTimerRef.current = window.setTimeout(() => {
      setSidebarHovered(false);
      setShowRoleMenu(false);
      sidebarCloseTimerRef.current = null;
    }, 220);
  };

  // Autonomous trial-expiration watcher: flips status to 'expired' automatically at Day 7 cutoff
  useEffect(() => {
    const checkExpiry = () => {
      setSubscription((prev) => {
        if (prev.status !== 'trialing') return prev;
        if (Date.now() >= new Date(prev.trialEndsAt).getTime()) {
          return {...prev, status: 'expired'};
        }
        return prev;
      });
    };
    checkExpiry();
    const timer = window.setInterval(checkExpiry, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const shownLoadNpsRef = useRef(false);

  // Automatic usage-timed NPS survey prompt + demo popup shown on every workspace load
  useEffect(() => {
    const checkDue = () => {
      if (!session.loggedIn || subscription.status === 'expired') return;
      if (shownLoadNpsRef.current) return;
      shownLoadNpsRef.current = true;
      const schedule = loadNPSSchedule();
      const due = getDueMilestone(schedule);
      if (due) {
        setNpsPrompt({milestone: due.id, isPreview: false, usageDays: getUsageDays(schedule)});
      } else {
        setNpsPrompt({milestone: 'monthly', isPreview: true, usageDays: 30});
      }
    };
    const timer = window.setTimeout(checkDue, 600);
    const interval = window.setInterval(() => {
      if (!session.loggedIn || subscription.status === 'expired') return;
      const schedule = loadNPSSchedule();
      const due = getDueMilestone(schedule);
      if (due) {
        setNpsPrompt((cur) =>
          cur ? cur : {milestone: due.id, isPreview: false, usageDays: getUsageDays(schedule)}
        );
      }
    }, 60000);

    const onOpenPreview = (e: Event) => {
      const detail = (e as CustomEvent<{milestone: NPSPeriod}>).detail;
      if (!detail?.milestone) return;
      const schedule = loadNPSSchedule();
      setNpsPrompt({
        milestone: detail.milestone,
        isPreview: true,
        usageDays: getUsageDays(schedule),
      });
    };
    window.addEventListener(NPS_OPEN_PROMPT_EVENT, onOpenPreview);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener(NPS_OPEN_PROMPT_EVENT, onOpenPreview);
    };
  }, [session.loggedIn, subscription.status]);

  const permission = ROLE_PERMISSIONS[role];
  const activeUserName = session.userName || ROLE_DISPLAY_NAMES[role];
  const userInitial = activeUserName[0];
  const trialDaysLeft = getTrialDaysLeft(subscription.trialEndsAt);
  const activePlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === subscription.planId) || SUBSCRIPTION_PLANS[1];
  const isPaywallLocked = subscription.status === 'expired';

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  const appendAudit = (
    action: AuditLogEntry['action'],
    refCode: string,
    detail: string
  ) => {
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        timestamp: new Date().toISOString(),
        action,
        actorRole: role,
        refCode,
        detail,
      },
      ...prev,
    ]);
  };

  const lowStockItems = useMemo(
    () => inventory.filter((i) => i.stockQty <= i.reorderLevel),
    [inventory]
  );

  const pendingHolds = useMemo(
    () => appointments.filter((a) => a.status === 'awaiting_advance'),
    [appointments]
  );

  const totalAlertCount = lowStockItems.length + pendingHolds.length;
  const alertsSignature = useMemo(
    () =>
      [
        ...pendingHolds.map((h) => h.id),
        ...lowStockItems.map((i) => `${i.id}:${i.stockQty}`),
      ]
        .sort()
        .join('|'),
    [pendingHolds, lowStockItems]
  );
  const hasUnreadAlerts = totalAlertCount > 0 && alertsSignature !== seenAlertsSig;

  const esewaModalBooking: Booking | null = useMemo(() => {
    if (!esewaAptId) return null;
    const apt = appointments.find((a) => a.id === esewaAptId);
    if (!apt) return null;
    return {
      id: apt.id,
      referenceCode: apt.referenceCode,
      serviceId: apt.serviceId,
      serviceName: apt.serviceName,
      categoryLabel: apt.categoryLabel,
      specialistId: apt.assignedStaffId,
      specialistName: apt.assignedStaffName,
      branchId: STUDIO_BRANCH.id,
      branchName: STUDIO_BRANCH.area,
      dateISO: apt.dateISO,
      timeSlot: apt.timeSlot,
      durationMin: apt.durationMin,
      totalNpr: apt.totalNpr,
      advancePercent: apt.advancePercent,
      advanceAmountNpr: apt.advanceRequiredNpr,
      balanceDueNpr: apt.balanceDueNpr,
      status: apt.status === 'checked_in' ? 'confirmed' : apt.status,
      esewaRef: apt.esewaRef,
      paidAt: apt.paidAt,
      customerName: apt.customerName,
      customerPhone: apt.customerPhone,
      createdAt: apt.createdAt,
      holdExpiresAt: apt.holdExpiresAt,
    };
  }, [appointments, esewaAptId]);

  const viewingInvoice = useMemo(
    () => invoices.find((i) => i.id === viewingInvoiceId) || null,
    [invoices, viewingInvoiceId]
  );

  const handleCreateBooking = (payload: {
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
    bookingChannel?: BookingChannel;
    commissionNpr?: number;
  }) => {
    const {advance, balance} = calcAdvance(payload.service.priceNpr, payload.advancePercent);
    const id = `apt-${Date.now()}`;
    const refCode = generateBookingRef();
    const isWalkIn = payload.source === 'walk_in';
    const computedCommission =
      !isWalkIn ? payload.commissionNpr ?? Math.round(payload.service.priceNpr * 0.05) : 0;

    const newApt: Appointment = {
      id,
      referenceCode: refCode,
      source: payload.source,
      serviceId: payload.service.id,
      serviceName: payload.service.name,
      category: payload.service.category,
      categoryLabel: payload.service.categoryLabel,
      assignedStaffId: payload.assignedStaff.id,
      assignedStaffName: payload.assignedStaff.name,
      assignmentReason: payload.assignmentReason,
      overriddenBy: payload.overridden ? role : undefined,
      dateISO: payload.dateISO,
      timeSlot: payload.timeSlot,
      durationMin: payload.service.durationMin,
      totalNpr: payload.service.priceNpr,
      advancePercent: payload.advancePercent,
      advanceRequiredNpr: isWalkIn ? 0 : advance,
      advancePaidNpr: 0,
      balanceDueNpr: isWalkIn ? payload.service.priceNpr : balance,
      status: isWalkIn ? 'checked_in' : 'awaiting_advance',
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      createdAt: new Date().toISOString(),
      holdExpiresAt: isWalkIn
        ? undefined
        : new Date(Date.now() + STUDIO_PROFILE.holdMinutes * 60 * 1000).toISOString(),
      bookingChannel: payload.bookingChannel,
      commissionNpr: computedCommission || undefined,
    };

    setAppointments((prev) => [newApt, ...prev]);

    // Sync non-anonymous booked guests into CRM automatically (deduplicated by phone)
    const normPhone = normalizePhoneDigits(payload.customerPhone);
    if (normPhone && normPhone !== '9800000000') {
      setClients((prev) => {
        if (prev.some((c) => normalizePhoneDigits(c.phone) === normPhone)) return prev;
        return [
          {
            id: `cli-${Date.now()}`,
            name: payload.customerName,
            phone: payload.customerPhone,
            tags: ['New'],
            preferredChannel: 'whatsapp',
            createdAt: todayISO(),
          },
          ...prev,
        ];
      });
    }

    appendAudit(
      payload.overridden ? 'ASSIGN_OVERRIDE' : 'AUTO_ASSIGN',
      refCode,
      payload.overridden
        ? `${permission.label} overrode auto-assign to ${payload.assignedStaff.name}.`
        : `Auto-assigned ${payload.assignedStaff.name} (${payload.assignmentReason}).`
    );

    setPrefillClient(undefined);
    if (isWalkIn) {
      setActiveTab('today');
      showToast(`Walk-in checked in · Auto-assigned ${payload.assignedStaff.name}`);
    } else {
      setEsewaAptId(id);
    }
  };

  const handleChangeAdvancePercent = (aptId: string, pct: AdvancePercent) => {
    setAppointments((prev) =>
      prev.map((a) => {
        if (a.id !== aptId) return a;
        const {advance, balance} = calcAdvance(a.totalNpr, pct);
        return {...a, advancePercent: pct, advanceRequiredNpr: advance, balanceDueNpr: balance};
      })
    );
  };

  const handleConfirmEsewaAdvance = (aptId: string, esewaRef: string, pct: AdvancePercent) => {
    const target = appointments.find((a) => a.id === aptId);
    if (!target) return;
    const {advance, balance} = calcAdvance(target.totalNpr, pct);

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === aptId
          ? {
              ...a,
              advancePercent: pct,
              advanceRequiredNpr: advance,
              advancePaidNpr: advance,
              balanceDueNpr: balance,
              status: 'confirmed',
              esewaRef,
              paidAt: new Date().toISOString(),
              holdExpiresAt: undefined,
            }
          : a
      )
    );

    setLedger((prev) => [
      {
        id: `led-${Date.now()}`,
        dateISO: todayISO(),
        timestamp: new Date().toISOString(),
        type: 'income',
        category: 'eSewa Advance Deposit',
        description: `${pct}% advance for ${target.serviceName} (${target.referenceCode})`,
        amountNpr: advance,
        paymentMethod: 'eSewa',
        refCode: esewaRef,
      },
      ...prev,
    ]);

    appendAudit(
      'ADVANCE_VERIFIED',
      target.referenceCode,
      `Verified ${pct}% eSewa QR advance ${formatNpr(advance)} (Ref ${esewaRef}).`
    );

    setEsewaAptId(null);
    setActiveTab('today');
    showToast(`Advance verified (${esewaRef}) · Slot locked`);
    triggerTrustPrompt({
      context: 'booking_confirmed',
      sourceLabel: 'Booking confirmed',
      headline: 'Slot locked — how smooth was that?',
      subtitle: `Your eSewa advance (${esewaRef}) is verified for ${target.serviceName}.`,
      defaultName: target.customerName,
    });
  };

  const handleReassignAppointment = (
    appointmentId: string,
    newStaffId: string,
    newTimeSlot?: string
  ) => {
    const apt = appointments.find((a) => a.id === appointmentId);
    const targetStaff = STAFF.find((s) => s.id === newStaffId);
    if (!apt || !targetStaff) return;
    const finalSlot = newTimeSlot || apt.timeSlot;
    if (apt.assignedStaffId === newStaffId && apt.timeSlot === finalSlot) return;

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              assignedStaffId: targetStaff.id,
              assignedStaffName: targetStaff.name,
              timeSlot: finalSlot,
              assignmentReason: `Reassigned to ${targetStaff.name.split(' ')[0]} (${finalSlot})`,
              overriddenBy: role,
            }
          : a
      )
    );

    appendAudit(
      'ASSIGN_OVERRIDE',
      apt.referenceCode,
      `Moved ${apt.customerName} from ${apt.assignedStaffName} (${apt.timeSlot}) to ${targetStaff.name} (${finalSlot}).`
    );
    showToast(
      `Moved ${apt.customerName} → ${targetStaff.name.split(' ')[0]} at ${finalSlot}`
    );
  };

  const handleCompleteSale = (payload: {
    appointment?: Appointment;
    customerName: string;
    customerPhone: string;
    buyerPan: string;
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
    retailCart: {inventoryId: string; qty: number}[];
  }) => {
    const invNum = formatInvoiceNumber(STUDIO_PROFILE.fiscalYear, nextInvoiceSeq);
    const invId = `inv-doc-${Date.now()}`;

    const newInvoice: IRDInvoice = {
      id: invId,
      invoiceNumber: invNum,
      fiscalYear: STUDIO_PROFILE.fiscalYear,
      issuedAt: new Date().toISOString(),
      appointmentId: payload.appointment?.id,
      bookingRef: payload.appointment?.referenceCode,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone || undefined,
      buyerPan: payload.buyerPan || undefined,
      sellerPan: STUDIO_PROFILE.pan,
      staffId: payload.appointment?.assignedStaffId || STAFF[0].id,
      staffName: payload.appointment?.assignedStaffName || STAFF[0].name,
      lines: payload.lines,
      grossSubtotalNpr: payload.grossSubtotalNpr,
      discountMode: payload.discountMode,
      discountInput: payload.discountInput,
      discountNpr: payload.discountNpr,
      taxableAmountNpr: payload.taxableAmountNpr,
      vatAmountNpr: payload.vatAmountNpr,
      grandTotalNpr: payload.grandTotalNpr,
      advanceDeductedNpr: payload.advanceDeductedNpr,
      netPaidAtCheckoutNpr: payload.netPaidAtCheckoutNpr,
      paymentMethod: payload.paymentMethod,
      issuedByRole: role,
      printCount: 1,
      status: 'active',
    };

    const deductions: {inventoryId: string; qty: number; reason: string}[] = [];
    if (payload.appointment) {
      const srv = SERVICES.find((s) => s.id === payload.appointment!.serviceId);
      if (srv) {
        for (const r of srv.recipe) {
          deductions.push({
            inventoryId: r.inventoryId,
            qty: r.qty,
            reason: `Auto-deduct: ${srv.name}`,
          });
        }
      }
    }
    for (const rc of payload.retailCart) {
      deductions.push({
        inventoryId: rc.inventoryId,
        qty: rc.qty,
        reason: 'Retail sale at checkout',
      });
    }

    if (deductions.length > 0) {
      const newLogs: StockLog[] = [];
      setInventory((prev) =>
        prev.map((item) => {
          const matching = deductions.filter((d) => d.inventoryId === item.id);
          if (matching.length === 0) return item;
          const totalDrop = matching.reduce((s, m) => s + m.qty, 0);
          newLogs.push({
            id: `stk-${Date.now()}-${item.id}`,
            inventoryId: item.id,
            itemName: item.name,
            kind: item.kind,
            delta: -totalDrop,
            unit: item.unit,
            reason: matching[0].reason,
            refCode: invNum,
            timestamp: new Date().toISOString(),
          });
          return {...item, stockQty: Math.max(0, item.stockQty - totalDrop)};
        })
      );
      setStockLogs((prev) => [...newLogs, ...prev]);
      appendAudit('STOCK_DEDUCTED', invNum, `Auto-deducted ${deductions.length} stock items.`);
    }

    setInvoices((prev) => [newInvoice, ...prev]);
    setNextInvoiceSeq((s) => s + 1);

    if (payload.appointment) {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === payload.appointment!.id ? {...a, status: 'completed', invoiceId: invId} : a
        )
      );
    }

    setLedger((prev) => [
      {
        id: `led-${Date.now()}`,
        dateISO: todayISO(),
        timestamp: new Date().toISOString(),
        type: 'income',
        category: payload.appointment ? 'Service + Retail Sale' : 'Retail Sale',
        description: `IRD Invoice ${invNum} (${payload.customerName})`,
        amountNpr: payload.netPaidAtCheckoutNpr,
        paymentMethod: payload.paymentMethod,
        refCode: invNum,
      },
      ...prev,
    ]);

    if (payload.discountNpr > 0) {
      appendAudit(
        'DISCOUNT_APPLIED',
        invNum,
        `${permission.label} applied ${
          payload.discountMode === 'percent'
            ? `${payload.discountInput}%`
            : formatNpr(payload.discountInput)
        } (${formatNpr(payload.discountNpr)}) discount.`
      );
    }

    appendAudit(
      'INVOICE_ISSUED',
      invNum,
      `Issued IRD VAT invoice ${formatNpr(payload.grandTotalNpr)}.`
    );

    lastIssuedInvoiceIdRef.current = invId;
    setCheckoutAptId(undefined);
    setViewingInvoiceId(invId);
    showToast(`IRD Invoice ${invNum} issued & stock updated`);
  };

  const handlePrintInvoice = (invoiceId: string) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv) return;
    setInvoices((prev) =>
      prev.map((i) => (i.id === invoiceId ? {...i, printCount: i.printCount + 1} : i))
    );
    appendAudit('INVOICE_REPRINTED', inv.invoiceNumber, `Printed Copy #${inv.printCount + 1}.`);
  };

  const handleVoidInvoice = (invoiceId: string) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv) return;
    setInvoices((prev) =>
      prev.map((i) => (i.id === invoiceId ? {...i, status: 'voided'} : i))
    );
    appendAudit('INVOICE_VOIDED', inv.invoiceNumber, `Owner voided invoice ${inv.invoiceNumber}.`);
    setViewingInvoiceId(null);
    showToast(`Invoice ${inv.invoiceNumber} voided`);
  };

  const handleRestock = (itemId: string, qty: number, totalCostNpr: number) => {
    const item = inventory.find((i) => i.id === itemId);
    if (!item) return;
    setInventory((prev) =>
      prev.map((i) => (i.id === itemId ? {...i, stockQty: i.stockQty + qty} : i))
    );
    setStockLogs((prev) => [
      {
        id: `stk-${Date.now()}`,
        inventoryId: item.id,
        itemName: item.name,
        kind: item.kind,
        delta: qty,
        unit: item.unit,
        reason: `Restock purchase (${formatNpr(totalCostNpr)})`,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
    setLedger((prev) => [
      {
        id: `led-${Date.now()}`,
        dateISO: todayISO(),
        timestamp: new Date().toISOString(),
        type: 'expense',
        category: 'Stock Restock',
        description: `Restocked ${qty} ${item.unit} ${item.name}`,
        amountNpr: totalCostNpr,
        paymentMethod: 'Cash',
      },
      ...prev,
    ]);
    appendAudit('STOCK_RESTOCKED', item.sku, `Restocked +${qty} ${item.unit} ${item.name}.`);
    showToast(`Restocked ${item.name} (+${qty} ${item.unit})`);
  };

  const handleAddInventoryItem = (item: Omit<InventoryItem, 'id'>) => {
    setInventory((prev) => [{...item, id: `inv-${Date.now()}`}, ...prev]);
    showToast(`Added SKU: ${item.name}`);
  };

  const handlePlaceSupplyOrder = (
    order: Omit<SupplyOrder, 'id' | 'orderCode' | 'createdAt' | 'status'>
  ) => {
    const orderCode = `SUP-2083-${Math.floor(420 + Math.random() * 570)}`;
    const newOrder: SupplyOrder = {
      ...order,
      id: `sup-${Date.now()}`,
      orderCode,
      createdAt: new Date().toISOString(),
      status: 'placed',
    };
    setSupplyOrders((prev) => [newOrder, ...prev]);
    appendAudit(
      'SUPPLY_ORDER_PLACED',
      orderCode,
      `Placed supply order with ${order.distributorName} (${formatNpr(order.totalChargedNpr)} total · ${formatNpr(order.poliNetMarginNpr)} Poli net margin).`
    );
    showToast(`Express order ${orderCode} placed — rider assigned at ${order.distributorName}`);
  };

  const handleAdvanceSupplyOrder = (orderId: string) => {
    const order = supplyOrders.find((o) => o.id === orderId);
    if (!order || order.status === 'delivered') return;

    const nextMap: Record<SupplyOrderStatus, SupplyOrderStatus> = {
      placed: 'packed',
      packed: 'out_for_delivery',
      out_for_delivery: 'delivered',
      delivered: 'delivered',
    };
    const nextStatus = nextMap[order.status];
    const nowIso = new Date().toISOString();
    const etaLabel =
      nextStatus === 'packed'
        ? 'Packed · Ready for pickup'
        : nextStatus === 'out_for_delivery'
          ? 'ETA ~35 min'
          : 'Delivered on time';

    setSupplyOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: nextStatus,
              etaLabel,
              deliveredAt: nextStatus === 'delivered' ? nowIso : o.deliveredAt,
            }
          : o
      )
    );

    if (nextStatus === 'delivered') {
      const qtyByItem = new Map<string, number>();
      order.lines.forEach((line) => {
        qtyByItem.set(line.inventoryId, (qtyByItem.get(line.inventoryId) || 0) + line.qty);
      });

      setInventory((prev) =>
        prev.map((item) => {
          const addedQty = qtyByItem.get(item.id);
          return addedQty ? {...item, stockQty: item.stockQty + addedQty} : item;
        })
      );

      const newLogs: StockLog[] = order.lines.map((line, idx) => {
        const matched = inventory.find((i) => i.id === line.inventoryId);
        return {
          id: `stk-sup-${Date.now()}-${idx}`,
          inventoryId: line.inventoryId,
          itemName: line.itemName,
          kind: matched?.kind || 'consumable',
          delta: line.qty,
          unit: line.unit,
          reason: `Poli Supply Delivered (${order.distributorName})`,
          refCode: order.orderCode,
          timestamp: nowIso,
        };
      });
      setStockLogs((prev) => [...newLogs, ...prev]);

      setLedger((prev) => [
        {
          id: `led-sup-${Date.now()}`,
          dateISO: todayISO(),
          timestamp: nowIso,
          type: 'expense',
          category: 'Supply Restock + Delivery',
          description: `${order.orderCode} (${order.lines.length} SKUs incl. ${formatNpr(order.deliveryFeeNpr)} delivery)`,
          amountNpr: order.totalChargedNpr,
          paymentMethod: order.paymentMethod,
          refCode: order.orderCode,
        },
        ...prev,
      ]);

      appendAudit(
        'SUPPLY_ORDER_DELIVERED',
        order.orderCode,
        `Delivered ${order.lines.length} SKUs from ${order.distributorName}; inventory stocked and expense posted.`
      );
      showToast(`Delivered ${order.orderCode} — stock updated & expense posted`);
    } else {
      showToast(`Order ${order.orderCode} marked ${nextStatus.replace(/_/g, ' ')}`);
    }
  };

  const handlePlaceCardPrintOrder = (
    order: Omit<CardPrintOrder, 'id' | 'orderCode' | 'createdAt' | 'status'>
  ) => {
    const orderCode = `PRT-2083-${Math.floor(220 + Math.random() * 760)}`;
    const newOrder: CardPrintOrder = {
      ...order,
      id: `prt-${Date.now()}`,
      orderCode,
      createdAt: new Date().toISOString(),
      status: 'placed',
    };
    setCardPrintOrders((prev) => [newOrder, ...prev]);
    appendAudit(
      'CARD_PRINT_ORDERED',
      orderCode,
      `Ordered ${order.totalQty} ${order.materialName} cards from ${order.printerPartner} (${formatNpr(order.totalChargedNpr)}).`
    );
    showToast(`Print order ${orderCode} sent to ${order.printerPartner}`);
  };

  const handleAdvanceCardPrintOrder = (orderId: string) => {
    const order = cardPrintOrders.find((o) => o.id === orderId);
    if (!order || order.status === 'delivered') return;

    const nextMap: Record<CardPrintOrderStatus, CardPrintOrderStatus> = {
      placed: 'printing',
      printing: 'out_for_delivery',
      out_for_delivery: 'delivered',
      delivered: 'delivered',
    };
    const nextStatus = nextMap[order.status];
    const nowIso = new Date().toISOString();
    const etaLabel =
      nextStatus === 'printing'
        ? 'In print queue'
        : nextStatus === 'out_for_delivery'
          ? 'ETA ~40 min'
          : 'Delivered on time';

    setCardPrintOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: nextStatus,
              etaLabel,
              deliveredAt: nextStatus === 'delivered' ? nowIso : o.deliveredAt,
            }
          : o
      )
    );

    if (nextStatus === 'delivered') {
      setLedger((prev) => [
        {
          id: `led-prt-${Date.now()}`,
          dateISO: todayISO(),
          timestamp: nowIso,
          type: 'expense',
          category: 'Card Printing + Delivery',
          description: `${order.orderCode} (${order.totalQty} ${order.materialName} cards)`,
          amountNpr: order.totalChargedNpr,
          paymentMethod: order.paymentMethod,
          refCode: order.orderCode,
        },
        ...prev,
      ]);
      appendAudit(
        'CARD_PRINT_DELIVERED',
        order.orderCode,
        `Delivered ${order.totalQty} ${order.materialName} cards from ${order.printerPartner}; expense posted.`
      );
      showToast(`Delivered ${order.orderCode} — expense posted to accounts`);
    } else {
      showToast(`Print order ${order.orderCode} marked ${nextStatus.replace(/_/g, ' ')}`);
    }
  };

  const handleSaveTeamMember = (member: TeamMemberRecord, isNew: boolean) => {
    setTeamMembers((prev) =>
      isNew ? [...prev, member] : prev.map((m) => (m.id === member.id ? member : m))
    );
    const fullName = `${member.firstName} ${member.lastName}`.trim();
    const channelLabel = member.inviteChannel
      ? member.inviteChannel === 'both'
        ? 'WhatsApp + SMS'
        : member.inviteChannel === 'whatsapp'
          ? 'WhatsApp'
          : 'SMS'
      : 'no invite';
    appendAudit(
      isNew ? 'TEAM_MEMBER_ADDED' : 'TEAM_INVITE_SENT',
      member.inviteCode || member.id.toUpperCase(),
      `${isNew ? 'Added' : 'Updated'} ${fullName} (${member.role}) · Invite: ${channelLabel}${
        member.emailAlsoSent && member.email ? ` + Email (${member.email})` : ''
      }.`
    );
    showToast(
      member.sendInviteEnabled
        ? `Invite ready for ${fullName} via ${channelLabel}${
            member.emailAlsoSent && member.email ? ' + Email' : ''
          }`
        : `Saved ${fullName}'s profile`
    );
  };

  const handleSendTeamInvite = (payload: {
    memberId: string;
    role: TeamRoleId;
    phone: string;
    whatsappPhone?: string;
    email?: string;
    inviteChannel: InviteChannelMode;
    emailAlsoSent: boolean;
  }) => {
    const target = teamMembers.find((m) => m.id === payload.memberId);
    if (!target) return;
    const inviteCode =
      target.inviteCode ||
      `POLI-${target.firstName.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase() || 'TEAM'}-${Math.floor(100 + Math.random() * 899)}`;

    setTeamMembers((prev) =>
      prev.map((m) =>
        m.id === payload.memberId
          ? {
              ...m,
              role: payload.role,
              phone: payload.phone,
              whatsappPhone: payload.whatsappPhone,
              email: payload.email,
              inviteChannel: payload.inviteChannel,
              emailAlsoSent: payload.emailAlsoSent,
              sendInviteEnabled: true,
              accessStatus: 'pending',
              invitedAt: todayISO(),
              inviteCode,
            }
          : m
      )
    );

    const channelLabel =
      payload.inviteChannel === 'both'
        ? 'WhatsApp + SMS'
        : payload.inviteChannel === 'whatsapp'
          ? 'WhatsApp'
          : 'SMS';
    appendAudit(
      'TEAM_INVITE_SENT',
      inviteCode,
      `Invited ${target.firstName} ${target.lastName} via ${channelLabel}${
        payload.emailAlsoSent && payload.email ? ` + Email (${payload.email})` : ''
      }.`
    );
    showToast(
      `Invite queued via ${channelLabel}${
        payload.emailAlsoSent && payload.email ? ' + Email' : ''
      } for ${target.firstName}`
    );
  };

  const handleAddTimeOff = (entry: Omit<TeamTimeOff, 'id'>) => {
    setTeamTimeOffs((prev) => [{...entry, id: `to-${Date.now()}`}, ...prev]);
    showToast(`Time off saved for ${entry.memberName}`);
  };

  const handleUpdateSettings = (patch: Partial<StudioSettings>, label: string) => {
    setStudioSettings((prev) => ({...prev, ...patch}));
    appendAudit('SETTINGS_UPDATED', 'SETTINGS', `Updated ${label}.`);
    showToast(`Saved ${label}`);
  };

  const handleSaveConsentForm = (form: ConsentFormTemplate) => {
    setConsentForms((prev) => {
      const exists = prev.some((f) => f.id === form.id);
      return exists ? prev.map((f) => (f.id === form.id ? form : f)) : [form, ...prev];
    });
    appendAudit('SETTINGS_UPDATED', form.id.toUpperCase(), `Saved consent form "${form.title}".`);
  };

  const handleSaveConsentAndCheckIn = (record: ClientConsentRecord) => {
    setConsentRecords((prev) => [record, ...prev]);
    if (record.appointmentId) {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === record.appointmentId ? {...a, status: 'checked_in'} : a
        )
      );
    }
    appendAudit(
      'CONSENT_SIGNED',
      record.id.toUpperCase(),
      `Consent signed by ${record.firstName} ${record.lastName} (visit #${record.visitCount})${
        record.newChangesNote ? ` · Update: ${record.newChangesNote}` : ''
      }.`
    );
    showToast(
      `Checked in ${record.firstName} — consent saved for future visits`
    );
  };

  const handleUpdateReportRule = (id: ReportCadenceId, patch: Partial<AutoReportRule>) => {
    setAutoReportRules((prev) => prev.map((r) => (r.id === id ? {...r, ...patch} : r)));
  };

  const handleSendReportNow = (rule: AutoReportRule, summary: string) => {
    const channels = [
      rule.channels.whatsapp && 'WhatsApp',
      rule.channels.sms && 'SMS',
      rule.channels.email && 'Email',
    ].filter(Boolean) as string[];
    const nowIso = new Date().toISOString();
    setAutoReportRules((prev) =>
      prev.map((r) => (r.id === rule.id ? {...r, lastSentAt: nowIso} : r))
    );
    setReportLogs((prev) => [
      {
        id: `rlog-${Date.now()}`,
        cadence: rule.id,
        cadenceLabel: rule.label,
        sentAt: nowIso,
        recipients: rule.recipients,
        channels,
        summary,
      },
      ...prev,
    ]);
    appendAudit(
      'REPORT_DIGEST_SENT',
      rule.id.toUpperCase(),
      `Sent ${rule.label} report via ${channels.join(' + ')} to ${rule.recipients}.`
    );
    showToast(`${rule.label} report dispatched via ${channels.join(' + ')}`);
  };

  const handleEnrollStudent = (payload: {
    name: string;
    phone: string;
    courseName: string;
    batchLabel: string;
    tuitionTotalNpr: number;
    initialPaidNpr: number;
    paymentMethod: PaymentMethod;
    membershipWithGoodies: boolean;
  }) => {
    const status =
      payload.initialPaidNpr >= payload.tuitionTotalNpr
        ? 'paid'
        : payload.initialPaidNpr > 0
          ? 'partial'
          : 'pending';
    const student: AcademyStudent = {
      id: `stu-${Date.now()}`,
      name: payload.name,
      phone: payload.phone,
      courseName: payload.courseName,
      batchLabel: payload.batchLabel,
      enrolledAt: todayISO(),
      tuitionTotalNpr: payload.tuitionTotalNpr,
      tuitionPaidNpr: payload.initialPaidNpr,
      tuitionStatus: status,
      membershipWithGoodies: payload.membershipWithGoodies,
      goodiesItems: payload.membershipWithGoodies ? [...DEFAULT_GOODIES_KIT] : [],
      goodiesStatus: payload.membershipWithGoodies ? 'pending' : 'not_opted',
      certificateStatus: 'in_progress',
      progressPct: 10,
    };
    setAcademyStudents((prev) => [student, ...prev]);
    if (payload.initialPaidNpr > 0) {
      setLedger((prev) => [
        {
          id: `led-aca-${Date.now()}`,
          dateISO: todayISO(),
          timestamp: new Date().toISOString(),
          type: 'income',
          category: 'Academy Tuition',
          description: `${payload.name} · ${payload.courseName}`,
          amountNpr: payload.initialPaidNpr,
          paymentMethod: payload.paymentMethod,
          refCode: student.id.toUpperCase(),
        },
        ...prev,
      ]);
    }
    appendAudit(
      'ACADEMY_PAYMENT_RECORDED',
      student.id.toUpperCase(),
      `Enrolled ${payload.name} in ${payload.courseName} (${status} · ${formatNpr(payload.initialPaidNpr)}/${formatNpr(payload.tuitionTotalNpr)}).`
    );
    showToast(`Enrolled ${payload.name} in ${payload.courseName}`);
  };

  const handleRecordAcademyPayment = (
    studentId: string,
    amountNpr: number,
    method: PaymentMethod
  ) => {
    const target = academyStudents.find((s) => s.id === studentId);
    if (!target) return;
    const nextPaid = Math.min(target.tuitionTotalNpr, target.tuitionPaidNpr + amountNpr);
    const nextStatus =
      nextPaid >= target.tuitionTotalNpr ? 'paid' : nextPaid > 0 ? 'partial' : 'pending';
    setAcademyStudents((prev) =>
      prev.map((s) =>
        s.id === studentId ? {...s, tuitionPaidNpr: nextPaid, tuitionStatus: nextStatus} : s
      )
    );
    setLedger((prev) => [
      {
        id: `led-aca-${Date.now()}`,
        dateISO: todayISO(),
        timestamp: new Date().toISOString(),
        type: 'income',
        category: 'Academy Tuition',
        description: `${target.name} · Tuition (${nextStatus})`,
        amountNpr,
        paymentMethod: method,
        refCode: target.id.toUpperCase(),
      },
      ...prev,
    ]);
    appendAudit(
      'ACADEMY_PAYMENT_RECORDED',
      target.id.toUpperCase(),
      `Recorded ${formatNpr(amountNpr)} tuition for ${target.name} (${nextStatus}).`
    );
    showToast(`Recorded ${formatNpr(amountNpr)} for ${target.name}`);
  };

  const handleAdvanceGoodies = (studentId: string) => {
    const target = academyStudents.find((s) => s.id === studentId);
    if (!target) return;
    const nextMap: Record<GoodiesStatus, GoodiesStatus> = {
      not_opted: 'not_opted',
      pending: 'packed',
      packed: 'delivered',
      delivered: 'delivered',
    };
    const next = nextMap[target.goodiesStatus];
    setAcademyStudents((prev) =>
      prev.map((s) => (s.id === studentId ? {...s, goodiesStatus: next} : s))
    );
    appendAudit(
      'ACADEMY_GOODIES_UPDATED',
      target.id.toUpperCase(),
      `${target.name}'s artist goodies kit marked ${next}.`
    );
    showToast(`${target.name}'s goodies kit marked ${next}`);
  };

  const handleIssueCertificate = (studentId: string) => {
    const target = academyStudents.find((s) => s.id === studentId);
    if (!target) return;
    const code =
      target.certificateCode ||
      `POLI-CERT-2083-${Math.floor(200 + Math.random() * 799)}`;
    setAcademyStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? {
              ...s,
              certificateStatus: 'issued',
              certificateCode: code,
              issuedAt: todayISO(),
              progressPct: 100,
            }
          : s
      )
    );
    appendAudit(
      'ACADEMY_CERT_ISSUED',
      code,
      `Issued verified certificate ${code} to ${target.name}.`
    );
    showToast(`Certificate ${code} issued to ${target.name}`);
    triggerTrustPrompt({
      context: 'certificate_issued',
      sourceLabel: 'Academy certificate',
      headline: 'Another artist certified!',
      subtitle: `How easy was it to issue ${target.name}'s verified certificate?`,
    });
  };

  const handleSubmitLoanApplication = (app: LoanApplication) => {
    setLoanApplications((prev) => [app, ...prev]);
    appendAudit(
      'LOAN_APPLICATION_SUBMITTED',
      app.refCode,
      `Initiated ${app.partnerBank} loan application (${app.multiplier}× rev) for ${formatNpr(app.requestedAmountNpr)} over ${app.tenureMonths} mo.`
    );
    showToast(`Loan application ${app.refCode} sent to ${app.partnerBank}`);
    triggerTrustPrompt({
      context: 'loan_submitted',
      sourceLabel: 'Studio Capital',
      headline: 'Funding request submitted',
      subtitle: `How clear did our ${app.partnerBank} terms and estimator feel?`,
    });
  };

  const handleSubmitInsurancePolicyRequest = (req: InsurancePolicyRequest) => {
    setInsurancePolicies((prev) => [req, ...prev]);
    appendAudit(
      'INSURANCE_QUOTE_SUBMITTED',
      req.refCode,
      `Saved ${req.selectedBundles.length}-cover insurance quote for ${formatNpr(req.totalSumInsuredNpr)} sum insured.`
    );
    showToast(`Insurance quote ${req.refCode} saved`);
    triggerTrustPrompt({
      context: 'insurance_saved',
      sourceLabel: 'Studio Protection',
      headline: 'Your studio quote is ready',
      subtitle: 'How helpful was the coverage builder for your beauty studio?',
    });
  };

  const handleToggleHabitTask = (key: keyof HabitLoopState['dailyTasks']) => {
    setHabitState((prev) => {
      const nextTasks = {...prev.dailyTasks, [key]: !prev.dailyTasks[key]};
      const allDone =
        nextTasks.holdsReviewed &&
        nextTasks.consentAndStockChecked &&
        nextTasks.digestReviewed;
      const today = todayISO();
      const bumpStreak = allDone && prev.lastCompletedDate !== today;
      if (bumpStreak) {
        showToast(`Streak +1! ${prev.streakDays + 1}-day studio habit unlocked`);
        triggerTrustPrompt({
          context: 'daily_ritual_done',
          sourceLabel: `${prev.streakDays + 1}-day streak`,
          headline: 'Daily studio ritual complete!',
          subtitle: 'Enjoying Poli for your morning salon check-in?',
        });
      }
      return {
        ...prev,
        dailyTasks: nextTasks,
        streakDays: bumpStreak ? prev.streakDays + 1 : prev.streakDays,
        lastCompletedDate: bumpStreak ? today : prev.lastCompletedDate,
        lastRewardTitle: bumpStreak
          ? 'VIP WhatsApp growth template unlocked'
          : prev.lastRewardTitle,
      };
    });
  };

  const handleShareHostReferral = () => {
    setHabitState((prev) => ({...prev, hostInvitesSent: prev.hostInvitesSent + 1}));
    appendAudit('REFERRAL_SHARED', 'HOST-REF', 'Shared B2B studio referral link.');
  };

  const handleShareUserReferral = () => {
    setHabitState((prev) => ({...prev, userInvitesSent: prev.userInvitesSent + 1}));
  };

  const handleAddExpense = (payload: {
    category: string;
    description: string;
    amountNpr: number;
    paymentMethod: string;
  }) => {
    setLedger((prev) => [
      {
        id: `led-${Date.now()}`,
        dateISO: todayISO(),
        timestamp: new Date().toISOString(),
        type: 'expense',
        category: payload.category,
        description: payload.description,
        amountNpr: payload.amountNpr,
        paymentMethod: payload.paymentMethod,
      },
      ...prev,
    ]);
    appendAudit('EXPENSE_LOGGED', payload.category, `Logged ${formatNpr(payload.amountNpr)}.`);
    showToast(`Expense logged (${formatNpr(payload.amountNpr)})`);
  };

  // CRM handlers (Pronto phone-uniqueness + duplicate-guarded notifications)
  const handleAddClient = (
    payload: Omit<ClientRecord, 'id' | 'createdAt'>
  ): {ok: boolean; error?: string} => {
    const norm = normalizePhoneDigits(payload.phone);
    if (norm && clients.some((c) => normalizePhoneDigits(c.phone) === norm)) {
      return {ok: false, error: 'A client with this phone number already exists.'};
    }
    setClients((prev) => [
      {
        ...payload,
        id: `cli-${Date.now()}`,
        createdAt: todayISO(),
      },
      ...prev,
    ]);
    showToast(`Added client: ${payload.name}`);
    return {ok: true};
  };

  const handleUpdateClient = (clientId: string, patch: Partial<ClientRecord>) => {
    setClients((prev) => prev.map((c) => (c.id === clientId ? {...c, ...patch} : c)));
    showToast('Client profile updated');
  };

  const handleImportClients = (rows: Omit<ClientRecord, 'id' | 'createdAt'>[]): number => {
    const existing = new Set(clients.map((c) => normalizePhoneDigits(c.phone)));
    const added: ClientRecord[] = [];
    rows.forEach((row, idx) => {
      const norm = normalizePhoneDigits(row.phone);
      if (!norm || existing.has(norm)) return;
      existing.add(norm);
      added.push({
        ...row,
        id: `cli-imp-${Date.now()}-${idx}`,
        createdAt: todayISO(),
      });
    });
    if (added.length > 0) {
      setClients((prev) => [...added, ...prev]);
      showToast(`Imported ${added.length} clients into CRM`);
    }
    return added.length;
  };

  const handleSendNotification = (entry: {
    refId: string;
    clientName: string;
    type: NotificationType;
    channel: NotificationChannel;
    message: string;
  }): {ok: boolean; duplicate?: boolean} => {
    const exists = notificationLogs.some(
      (n) => n.refId === entry.refId && n.type === entry.type && n.channel === entry.channel
    );
    if (exists) {
      showToast(`Already sent via ${entry.channel} — skipped duplicate`);
      return {ok: false, duplicate: true};
    }
    setNotificationLogs((prev) => [
      {
        id: `ntf-${Date.now()}`,
        ...entry,
        sentAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    showToast(`Reminder logged for ${entry.clientName} via ${entry.channel}`);
    return {ok: true};
  };

  // Membership management handlers (Silver · Gold · Platinum)
  const handleEnrollMember = (payload: {
    clientId?: string;
    clientName: string;
    clientPhone: string;
    tierId: MembershipTierId;
    billingCycle: BillingCycle;
    paymentMethod: PaymentMethod;
  }) => {
    const tier = membershipTiers.find((t) => t.id === payload.tierId) || membershipTiers[1];
    const prefix = payload.tierId === 'platinum' ? 'PLT' : payload.tierId === 'gold' ? 'GLD' : 'SLV';
    const cardNumber = `POLI-${prefix}-${Math.floor(1000 + Math.random() * 8999)}`;
    const days = payload.billingCycle === 'annual' ? 365 : 30;
    const charged = payload.billingCycle === 'annual' ? tier.annualPriceNpr : tier.monthlyPriceNpr;
    const renewsAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const nextMember: ClientMembership = {
      id: `mem-${Date.now()}`,
      cardNumber,
      clientId: payload.clientId,
      clientName: payload.clientName,
      clientPhone: payload.clientPhone,
      tierId: payload.tierId,
      billingCycle: payload.billingCycle,
      status: 'active',
      startedAt: todayISO(),
      renewsAt,
      creditsTotal: tier.monthlyCredits,
      creditsRemaining: tier.monthlyCredits,
      monthlyPriceNpr: tier.monthlyPriceNpr,
      visitsUsed: 0,
      totalSavedNpr: 0,
      paymentMethod: payload.paymentMethod,
    };

    setMemberships((prev) => [nextMember, ...prev]);
    setLedger((prev) => [
      {
        id: `led-mem-${Date.now()}`,
        dateISO: todayISO(),
        timestamp: new Date().toISOString(),
        type: 'income',
        category: 'Membership Enrollment',
        description: `${tier.name} pass (${payload.billingCycle}) — ${payload.clientName} (${cardNumber})`,
        amountNpr: charged,
        paymentMethod: payload.paymentMethod,
        refCode: cardNumber,
      },
      ...prev,
    ]);
    appendAudit(
      'MEMBERSHIP_ENROLLED',
      cardNumber,
      `Enrolled ${payload.clientName} in ${tier.name} (${payload.billingCycle}) for ${formatNpr(charged)}.`
    );
    showToast(`${tier.name} pass issued (${cardNumber}) for ${payload.clientName}`);
  };

  const handleRedeemCredit = (membershipId: string) => {
    const target = memberships.find((m) => m.id === membershipId);
    if (!target || target.creditsRemaining <= 0) return;
    const tier = membershipTiers.find((t) => t.id === target.tierId);
    const estSaving = Math.round(((tier?.discountPercent || 10) / 100) * 2400);

    setMemberships((prev) =>
      prev.map((m) =>
        m.id === membershipId
          ? {
              ...m,
              creditsRemaining: Math.max(0, m.creditsRemaining - 1),
              visitsUsed: m.visitsUsed + 1,
              totalSavedNpr: m.totalSavedNpr + estSaving,
              lastRedeemedAt: todayISO(),
            }
          : m
      )
    );
    appendAudit(
      'MEMBERSHIP_REDEEMED',
      target.cardNumber,
      `Redeemed 1 ritual credit for ${target.clientName}.`
    );
    showToast(`Redeemed 1 credit for ${target.clientName}`);
  };

  const handleUpdateMembership = (
    membershipId: string,
    patch: Partial<ClientMembership>,
    auditDetail: string
  ) => {
    const target = memberships.find((m) => m.id === membershipId);
    if (!target) return;
    setMemberships((prev) =>
      prev.map((m) => (m.id === membershipId ? {...m, ...patch} : m))
    );
    appendAudit('MEMBERSHIP_UPDATED', target.cardNumber, auditDetail);
    showToast(auditDetail);
  };

  const handleUpdateTier = (updated: MembershipTierConfig) => {
    setMembershipTiers((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    appendAudit(
      'MEMBERSHIP_UPDATED',
      updated.id.toUpperCase(),
      `Updated ${updated.name} tier (${formatNpr(updated.monthlyPriceNpr)}/mo, ${updated.discountPercent}% off, ${updated.monthlyCredits} credits).`
    );
    showToast(`Saved ${updated.name} tier settings`);
  };

  const handleActivatePlan = (payload: {
    planId: PlanId;
    billingCycle: BillingCycle;
    paymentMethod: 'eSewa QR' | 'Fonepay QR' | 'Card';
    paymentRef: string;
    amountPaidNpr: number;
  }) => {
    const now = new Date();
    const periodDays = payload.billingCycle === 'annual' ? 365 : 30;
    const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);
    const chosenPlan =
      SUBSCRIPTION_PLANS.find((p) => p.id === payload.planId) || SUBSCRIPTION_PLANS[1];

    setSubscription((prev) => ({
      ...prev,
      status: 'active',
      planId: payload.planId,
      billingCycle: payload.billingCycle,
      activatedAt: now.toISOString(),
      currentPeriodEnd: periodEnd.toISOString(),
      paymentMethod: payload.paymentMethod,
      paymentRef: payload.paymentRef,
      amountPaidNpr: payload.amountPaidNpr,
    }));

    setLedger((prev) => [
      {
        id: `led-sub-${Date.now()}`,
        dateISO: todayISO(),
        timestamp: now.toISOString(),
        type: 'expense',
        category: 'Software Subscription',
        description: `Poli ${chosenPlan.name} (${payload.billingCycle})`,
        amountNpr: payload.amountPaidNpr,
        paymentMethod: payload.paymentMethod,
        refCode: payload.paymentRef,
      },
      ...prev,
    ]);

    appendAudit(
      'SUBSCRIPTION_STARTED',
      payload.paymentRef,
      `Activated ${chosenPlan.name} (${payload.billingCycle}) for ${formatNpr(payload.amountPaidNpr)} via ${payload.paymentMethod}.`
    );

    setShowBillingModal(false);
    showToast(`Poli ${chosenPlan.name} activated — thank you!`);
  };

  const handleSimulateExpire = () => {
    setSubscription((prev) => ({
      ...prev,
      status: 'expired',
      trialEndsAt: new Date(Date.now() - 60 * 1000).toISOString(),
    }));
    setShowBillingModal(false);
  };

  // Airbnb-style User Mode: Customer Marketplace for both In-Salon & At-Home Service bookings
  if (appMode === 'user') {
    return (
      <>
        <MarketplaceView
          services={SERVICES}
          appointments={appointments}
          studioName={STUDIO_PROFILE.name}
          studioBranch={STUDIO_PROFILE.branchName}
          studioSlug={studioSlug}
          onSwitchToHost={() => {
            setAppMode('host');
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
          onGoLanding={() => {
            setAppMode('host');
            setSession({loggedIn: false});
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
          onCreateBooking={(payload) => {
            const service = SERVICES.find((s) => s.id === payload.serviceId) || SERVICES[0];
            const assignment = autoAssignStaff(
              service.category,
              payload.dateISO,
              payload.timeSlot,
              STAFF,
              appointments
            );
            const travelFee = payload.serviceMode === 'home' ? payload.homeTravelFeeNpr || 250 : 0;
            const totalNpr = service.priceNpr + travelFee;
            const {advance} = calcAdvance(totalNpr, STUDIO_PROFILE.defaultAdvancePercent);
            const newId = `apt-mkt-${Date.now()}`;
            const refCode = `POL-${Math.floor(1000 + Math.random() * 8999)}`;
            const newApt: Appointment = {
              id: newId,
              referenceCode: refCode,
              source: 'online',
              serviceId: service.id,
              serviceName:
                payload.serviceMode === 'home' ? `${service.name} (Home)` : service.name,
              category: service.category,
              categoryLabel: service.categoryLabel,
              assignedStaffId: assignment.staff.id,
              assignedStaffName: assignment.staff.name,
              assignmentReason: assignment.reason,
              dateISO: payload.dateISO,
              timeSlot: payload.timeSlot,
              durationMin: service.durationMin,
              totalNpr,
              advancePercent: STUDIO_PROFILE.defaultAdvancePercent,
              advanceRequiredNpr: advance,
              advancePaidNpr: 0,
              balanceDueNpr: totalNpr,
              status: 'awaiting_advance',
              customerName: payload.customerName,
              customerPhone: payload.customerPhone,
              createdAt: new Date().toISOString(),
              holdExpiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
              bookingChannel: 'direct',
              commissionNpr: Math.round(totalNpr * 0.05),
              serviceMode: payload.serviceMode,
              homeAddress: payload.homeAddress,
              homeArea: payload.homeArea,
              homeTravelFeeNpr: travelFee,
            };
            setAppointments((prev) => [newApt, ...prev]);
            setEsewaAptId(newId);
            showToast(
              payload.serviceMode === 'home'
                ? `Home service requested (${refCode}) — complete eSewa QR advance`
                : `Salon booking created (${refCode}) — complete eSewa QR advance`
            );
          }}
          onNotify={showToast}
          userInvitesSent={habitState.userInvitesSent}
          onShareUserReferral={handleShareUserReferral}
        />

        {esewaModalBooking && (
          <EsewaQRModal
            booking={esewaModalBooking}
            branch={STUDIO_BRANCH}
            onClose={() => setEsewaAptId(null)}
            onChangeAdvancePercent={handleChangeAdvancePercent}
            onConfirmPaid={handleConfirmEsewaAdvance}
            onSavePending={() => {
              setEsewaAptId(null);
              showToast('Booking saved as hold — complete eSewa advance to confirm.');
            }}
          />
        )}

        {toastMsg && (
          <div
            role="status"
            className="animate-fade-soft fixed left-4 right-4 top-20 z-50 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-[#230418] px-4 py-3 text-xs font-medium text-white shadow-xl lg:left-auto lg:right-6"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#86DF6C]" />
            <span>{toastMsg}</span>
          </div>
        )}
        {trustPrompt && (
          <TrustPromptModal
            event={trustPrompt}
            studioName={STUDIO_PROFILE.name}
            onClose={() => setTrustPrompt(null)}
            onShareReferral={() => {
              handleShareUserReferral();
              showToast('Referral link shared — thank you!');
            }}
            onNotify={showToast}
          />
        )}

        <OfflineIndicator />
      </>
    );
  }

  // Gate dashboard & studio tools behind Landing Page until free trial start or owner sign-in
  if (!session.loggedIn) {
    return (
      <>
        <LandingView
          onOpenUserMode={() => {
            setAppMode('user');
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
          onEnterWorkspace={(options) => {
            if (options?.role) setRole(options.role);
            if (options?.startTrial && subscription.status !== 'active') {
              setSubscription(
                makeTrialSubscription(
                  options.planId || 'growth',
                  options.billingCycle || 'monthly'
                )
              );
              appendAudit(
                'SUBSCRIPTION_STARTED',
                'TRIAL-7D',
                `Started autonomous 7-day free trial (${options.planId || 'growth'} plan).`
              );
            }
            setSession({loggedIn: true, userName: options?.userName});
            setAppMode('host');
            setActiveTab('today');
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  const navItems: {
    id: AppTab;
    label: string;
    mobileLabel: string;
    icon: ColorIconName;
  }[] = [
    {id: 'today', label: 'Dashboard', mobileLabel: 'Home', icon: 'home'},
    {id: 'book', label: 'Calendar', mobileLabel: 'Calendar', icon: 'calendar'},
    {id: 'clients', label: 'Clients', mobileLabel: 'Clients', icon: 'clients'},
    {id: 'team', label: 'Team', mobileLabel: 'Team', icon: 'team'},
    {id: 'academy', label: 'Academy', mobileLabel: 'Academy', icon: 'academy'},
    {id: 'memberships', label: 'Memberships', mobileLabel: 'Members', icon: 'membership'},
    {id: 'pos', label: 'Sales', mobileLabel: 'POS', icon: 'pos'},
    {id: 'inventory', label: 'Inventory', mobileLabel: 'Stock', icon: 'inventory'},
    {id: 'marketing', label: 'Marketing', mobileLabel: 'Link', icon: 'megaphone'},
    {id: 'loans', label: 'Loans', mobileLabel: 'Loans', icon: 'loans'},
    {id: 'insurance', label: 'Insurance', mobileLabel: 'Insure', icon: 'insurance'},
    {id: 'accounts', label: 'Reports', mobileLabel: 'Reports', icon: 'reports'},
    {id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: 'settings'},
  ];

  // Mobile 5-tab bar: Home, Calendar, Memberships, Stock, Reports
  const mobileNavItems = navItems.filter(
    (item) =>
      item.id !== 'pos' &&
      item.id !== 'marketing' &&
      item.id !== 'loans' &&
      item.id !== 'insurance' &&
      item.id !== 'clients' &&
      item.id !== 'team' &&
      item.id !== 'academy' &&
      item.id !== 'settings'
  );

  const sidebarVisible = sidebarPinned || sidebarHovered;
  const isFullscreenCalendar = activeTab === 'book';

  return (
    <div className={`min-h-screen bg-[#FDF9FB] text-[#1D0814] ${isFullscreenCalendar ? 'md:h-[100dvh] md:overflow-hidden' : ''}`}>
      {/* Desktop Hover Edge Sensor + Subtle Peek Handle when sidebar is auto-hidden */}
      {!sidebarVisible && (
        <div
          onMouseEnter={scheduleSidebarOpen}
          onFocus={scheduleSidebarOpen}
          tabIndex={0}
          role="button"
          aria-label="Show navigation menu"
          title="Hover to show menu"
          className="fixed inset-y-0 left-0 z-40 hidden w-4 cursor-pointer items-center lg:flex group focus:outline-none"
        >
          <span className="h-20 w-1.5 rounded-r-full bg-[#B91358]/55 transition-all duration-150 group-hover:h-28 group-hover:w-2 group-hover:bg-[#B91358]" />
        </div>
      )}

      {/* Berry-to-Deep-Plum Gradient Sidebar (auto-hide on desktop mouse leave, overlay on hover) */}
      <aside
        onMouseEnter={scheduleSidebarOpen}
        onMouseLeave={scheduleSidebarClose}
        className={`fixed inset-y-0 left-0 z-50 hidden w-[236px] flex-col overflow-y-auto px-4 py-5 text-white transition-transform duration-200 ease-out lg:flex ${
          sidebarVisible
            ? 'translate-x-0 shadow-[0_20px_50px_-15px_rgba(74,2,34,0.55)]'
            : '-translate-x-full pointer-events-none'
        }`}
        style={{
          background:
            'linear-gradient(180deg, #B91358 0%, #86093E 48%, #4A0222 100%)',
        }}
      >
        {/* Pin / Auto-hide toggle button */}
        <button
          type="button"
          onClick={() => {
            setSidebarPinned((prev) => {
              const next = !prev;
              if (!next) setSidebarHovered(true);
              return next;
            });
          }}
          title={sidebarPinned ? 'Switch to auto-hide on hover' : 'Pin sidebar open'}
          aria-label={sidebarPinned ? 'Unpin sidebar' : 'Pin sidebar'}
          className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
        >
          {sidebarPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
        </button>

        {/* Centered Poli Brand Lockup */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('today');
            if (!sidebarPinned) setSidebarHovered(false);
          }}
          className="flex flex-col items-center py-2 text-center cursor-pointer"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 p-1.5 backdrop-blur-sm">
            <img
              src="/poli-icon.png"
              alt="Poli"
              className="h-full w-full object-contain"
            />
          </div>
          <span className="mt-2 font-display text-2xl font-extrabold leading-none tracking-[-0.04em] text-white">
            poli
          </span>
          <span className="mt-1 text-[11px] font-medium text-white/75">
            Make your mark.
          </span>
        </button>

        {/* Nav Links with glossy active berry pill and consistent colorful icons */}
        <nav className="mt-5 flex-1 space-y-0.5" aria-label="Studio sidebar navigation">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (!sidebarPinned) setSidebarHovered(false);
                  window.scrollTo({top: 0, behavior: 'smooth'});
                }}
                className={`flex min-h-[40px] w-full items-center justify-between rounded-full px-3.5 text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'text-white shadow-[0_8px_20px_-6px_rgba(240,66,132,0.65)]'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
                style={
                  active
                    ? {background: 'linear-gradient(90deg, #F04884 0%, #C71B62 100%)'}
                    : undefined
                }
              >
                <span className="flex items-center gap-3">
                  <ColorIcon name={item.icon} size={22} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'inventory' && lowStockItems.length > 0 && (
                  <span className="font-mono text-[11px] font-bold text-[#FFD1E3] tabular-nums">
                    {lowStockItems.length}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setSession({loggedIn: false});
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-full px-3.5 text-sm font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <ColorIcon name="globe" size={22} />
            <span>Landing page</span>
          </button>
        </nav>

        {/* Bottom Autonomous 7-Day Trial / Plan Card */}
        <button
          type="button"
          onClick={() => setShowBillingModal(true)}
          className="relative mb-4 overflow-hidden rounded-2xl border border-white/15 bg-[#700634] p-4 text-left transition-transform hover:scale-[1.01] cursor-pointer"
        >
          <img
            src={DARK_PETAL_BG}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-80"
          />
          <div className="relative z-10">
            <ColorIcon
              name={subscription.status === 'active' ? 'shield' : 'crown'}
              size={24}
            />
            <p className="mt-2 font-display text-xs font-bold leading-snug text-white">
              {subscription.status === 'active'
                ? `${activePlan.name} plan active`
                : `${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} left in free trial`}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#FFD0E3]">
              <span>
                {subscription.status === 'active' ? 'Manage billing' : 'Upgrade or test expiry'}
              </span>
              <ArrowRight className="h-3 w-3" />
            </p>
          </div>
        </button>

        {/* Bottom Profile & Role Switcher */}
        <div className="relative border-t border-white/15 pt-3">
          <button
            type="button"
            onClick={() => setShowRoleMenu((v) => !v)}
            className="flex w-full items-center justify-between gap-2.5 rounded-xl p-1.5 text-left transition-colors hover:bg-white/10 cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E31A6D] font-display text-xs font-bold text-white">
                {userInitial}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">{activeUserName}</p>
                <p className="truncate text-[11px] text-white/70">{permission.label}</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-white/60" />
          </button>

          {showRoleMenu && (
            <div className="absolute bottom-14 left-0 right-0 z-50 rounded-2xl border border-[#F0E4EC] bg-white p-2 text-[#230418] shadow-xl">
              <p className="px-2.5 py-1 text-[10px] font-semibold text-[#7A5C6E]">
                Switch active role
              </p>
              {(['owner', 'manager', 'receptionist'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRole(r);
                    setSession({loggedIn: true});
                    setShowRoleMenu(false);
                    showToast(
                      `Role: ${ROLE_PERMISSIONS[r].label} (max ${ROLE_PERMISSIONS[r].maxDiscountPercent}% discount)`
                    );
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                    role === r ? 'bg-[#FFF0F6] text-[#A80D47]' : 'hover:bg-[#FAF6F8]'
                  }`}
                >
                  <span>{ROLE_DISPLAY_NAMES[r]}</span>
                  <span className="text-[10px] text-[#7A5C6E]">{ROLE_PERMISSIONS[r].label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setShowRoleMenu(false);
                  setSession({loggedIn: false});
                  window.scrollTo({top: 0, behavior: 'smooth'});
                }}
                className="mt-1 flex w-full items-center gap-2 border-t border-[#F0E4EC] px-2.5 pt-2 pb-1 text-xs font-semibold text-[#6C5363] hover:text-[#A80D47] cursor-pointer"
              >
                <ColorIcon name="logout" size={16} />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Canvas */}
      <div
        className={`transition-[padding-left] duration-200 ease-out ${
          sidebarPinned ? 'lg:pl-[236px]' : 'lg:pl-0'
        }`}
      >
        {/* Top Utility Bar (hidden on desktop in fullscreen Calendar mode for maximum grid space) */}
        <header
          className={`sticky top-0 z-20 flex h-16 items-center justify-between gap-3 px-4 backdrop-blur-md bg-[#FDF9FB]/80 sm:px-6 lg:bg-transparent lg:px-8 lg:pt-2 ${
            isFullscreenCalendar ? 'lg:hidden' : ''
          }`}
        >
          {/* Mobile brand */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="flex items-center gap-2 lg:hidden cursor-pointer shrink-0"
          >
            <img src="/poli-icon.png" alt="Poli" className="h-8 w-8 object-contain" />
            <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-[#360725]">
              poli
            </span>
          </button>

          {/* Desktop studio link + Share + compact search (calm, uncluttered like reference) */}
          <div className="hidden flex-1 items-center gap-4 lg:flex">
            <div className="flex items-center gap-2 rounded-full border border-[#EFE2EA] bg-white px-3.5 py-1.5 shadow-[0_4px_14px_-10px_rgba(92,6,43,0.12)]">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              <button
                type="button"
                onClick={() => setActiveTab('marketing')}
                className="text-xs font-semibold text-[#1E0815] hover:text-[#B81054] cursor-pointer"
              >
                {STUDIO_PROFILE.branchName}
              </button>
              <span className="text-[#DCCDD6]">·</span>
              <button
                type="button"
                onClick={() => setActiveTab('marketing')}
                className="text-xs text-[#7A5C6E] hover:text-[#B81054] cursor-pointer"
              >
                poli.link/{studioSlug}
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    navigator.clipboard?.writeText(`https://poli.link/${studioSlug}`);
                  } catch {
                    // ignore clipboard fallback
                  }
                  showToast('Booking link copied — share on Instagram, Google, or TikTok');
                }}
                className="ml-1 rounded-full border border-[#F0C8DA] bg-[#FFF4F8] px-2.5 py-0.5 text-[11px] font-bold text-[#A80D47] hover:bg-[#FFE6F0] cursor-pointer"
              >
                Share
              </button>
            </div>

            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E7483]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab !== 'today') setActiveTab('today');
                }}
                placeholder="Search clients, appointments..."
                className="min-h-[38px] w-full rounded-full border border-[#EFE2EA] bg-white/90 pl-9 pr-3.5 text-xs text-[#230418] placeholder:text-[#8E7483] focus:border-[#DF1669] focus:outline-none"
              />
            </div>
          </div>

          {/* Top-right Airbnb-style Host/User mode switch + minimal controls */}
          <div className="relative flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAppMode('user');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E7D6E0] bg-white px-3 text-[11px] font-bold text-[#230418] transition-colors hover:border-[#A80D47] hover:text-[#A80D47] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#A80D47]" />
              <span className="hidden sm:inline">User mode</span>
              <span className="sm:hidden">User</span>
            </button>

            <PWAInstallButton variant="compact" />

            {subscription.status === 'trialing' && (
              <button
                type="button"
                onClick={() => setShowBillingModal(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F3D2DF] bg-[#FFF5F9] px-3 text-[11px] font-semibold text-[#8F0A40] hover:bg-[#FFE9F2] cursor-pointer whitespace-nowrap"
              >
                <ColorIcon name="crown" size={15} />
                <span className="hidden sm:inline">{trialDaysLeft}d trial</span>
                <span className="sm:hidden">{trialDaysLeft}d</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Studio settings"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EFE2EA] bg-white/90 shadow-sm hover:bg-white cursor-pointer lg:hidden"
            >
              <ColorIcon name="settings" size={18} />
            </button>

            <div ref={alertsContainerRef} className="relative flex items-center">
              <button
                type="button"
                onClick={() => {
                  setShowAlerts((prev) => {
                    const next = !prev;
                    if (next) {
                      setSeenAlertsSig(alertsSignature);
                    }
                    return next;
                  });
                }}
                aria-label="Studio notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#EFE2EA] bg-white/90 shadow-sm hover:bg-white cursor-pointer"
              >
                <ColorIcon name="bell" size={19} />
                {hasUnreadAlerts && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#E11D62] ring-2 ring-white" />
                )}
              </button>

              {showAlerts && (
                <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-[#EFE2EA] bg-white p-3 shadow-xl">
                  <div className="flex items-center justify-between px-2 pb-2">
                    <p className="text-xs font-bold text-[#1E0815]">
                      Alerts ({totalAlertCount})
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSeenAlertsSig(alertsSignature);
                        setShowAlerts(false);
                        showToast('All alerts marked as read');
                      }}
                      className="text-[11px] font-semibold text-[#A80D47] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {pendingHolds.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          setSeenAlertsSig(alertsSignature);
                          setShowAlerts(false);
                          setEsewaAptId(h.id);
                        }}
                        className="flex w-full items-start gap-2 rounded-xl bg-[#FFF3F8] p-2.5 text-left text-xs cursor-pointer"
                      >
                        <ColorIcon name="clock" size={16} className="mt-0.5" />
                        <span>
                          <strong>{h.customerName}</strong> awaiting {h.advancePercent}% eSewa QR
                        </span>
                      </button>
                    ))}
                    {lowStockItems.map((i) => (
                      <button
                        key={i.id}
                        type="button"
                        onClick={() => {
                          setSeenAlertsSig(alertsSignature);
                          setShowAlerts(false);
                          setActiveTab('inventory');
                        }}
                        className="flex w-full items-start gap-2 rounded-xl bg-[#FFFBF2] p-2.5 text-left text-xs cursor-pointer"
                      >
                        <ColorIcon name="alert" size={16} className="mt-0.5" />
                        <span>
                          Low stock: <strong>{i.name}</strong> ({i.stockQty} {i.unit})
                        </span>
                      </button>
                    ))}
                    {totalAlertCount === 0 && (
                      <p className="px-2 py-3 text-xs text-[#7A5C6E]">All caught up.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                const order: UserRole[] = ['owner', 'manager', 'receptionist'];
                const next = order[(order.indexOf(role) + 1) % order.length];
                setRole(next);
                showToast(
                  `Switched to ${ROLE_PERMISSIONS[next].label} (max ${ROLE_PERMISSIONS[next].maxDiscountPercent}% discount)`
                );
              }}
              title={`${activeUserName} · Click to switch role permissions`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EFE2EA] bg-[#F5EDF2] font-display text-xs font-bold text-[#360725] cursor-pointer"
            >
              {userInitial}
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main
          className={
            isFullscreenCalendar
              ? 'w-full px-2 pb-20 pt-2 sm:px-3 md:pb-20 lg:h-[100dvh] lg:overflow-hidden lg:pl-4 lg:pr-2 lg:py-2'
              : 'mx-auto max-w-6xl px-4 pb-24 pt-2 sm:px-6 lg:px-8 lg:pb-12 lg:pt-4'
          }
        >
          {activeTab === 'today' && (
            <DashboardView
              ownerName={activeUserName}
              permission={permission}
              appointments={appointments}
              inventory={inventory}
              invoices={invoices}
              ledger={ledger}
              searchQuery={searchQuery}
              onQuickBook={() => setActiveTab('book')}
              onStartCheckout={(aptId) => {
                setCheckoutAptId(aptId);
                setActiveTab('pos');
              }}
              onOpenEsewaModal={(aptId) => setEsewaAptId(aptId)}
              onOpenAppointments={() => setActiveTab('book')}
              onOpenInventory={() => setActiveTab('inventory')}
              onOpenReports={() => setActiveTab('accounts')}
              onOpenConsentCheckin={(aptId) => setConsentCheckinAptId(aptId)}
              signedAppointmentIds={consentRecords
                .map((r) => r.appointmentId)
                .filter((id): id is string => Boolean(id))}
              studioName={studioSettings.businessName}
              studioSlug={studioSlug}
              habit={habitState}
              onToggleHabitTask={handleToggleHabitTask}
              onShareHostReferral={handleShareHostReferral}
              onNotify={showToast}
            />
          )}

          {activeTab === 'book' && (
            <CalendarStudioView
              studio={STUDIO_PROFILE}
              services={SERVICES}
              staff={STAFF}
              clients={clients}
              appointments={appointments}
              inventory={inventory}
              permission={permission}
              initialClient={prefillClient}
              onCreateBooking={handleCreateBooking}
              onCompleteSale={handleCompleteSale}
              onOpenEsewaModal={(aptId) => setEsewaAptId(aptId)}
              onViewInvoice={(invId) => setViewingInvoiceId(invId)}
              onReassignAppointment={handleReassignAppointment}
              onOpenPOS={() => setActiveTab('pos')}
            />
          )}

          {activeTab === 'clients' && (
            <CRMView
              clients={clients}
              appointments={appointments}
              invoices={invoices}
              notificationLogs={notificationLogs}
              onAddClient={handleAddClient}
              onUpdateClient={handleUpdateClient}
              onImportClients={handleImportClients}
              onSendNotification={handleSendNotification}
              onBookForClient={(client) => {
                setPrefillClient({name: client.name, phone: client.phone});
                setActiveTab('book');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
            />
          )}

          {activeTab === 'team' && (
            <TeamView
              studioName={STUDIO_PROFILE.name}
              services={SERVICES}
              members={teamMembers}
              timeOffs={teamTimeOffs}
              onSaveMember={handleSaveTeamMember}
              onSendInvite={handleSendTeamInvite}
              onAddTimeOff={handleAddTimeOff}
              onNotify={showToast}
            />
          )}

          {activeTab === 'academy' && (
            <AcademyView
              studioName={studioSettings.businessName}
              students={academyStudents}
              onEnrollStudent={handleEnrollStudent}
              onRecordPayment={handleRecordAcademyPayment}
              onAdvanceGoodies={handleAdvanceGoodies}
              onIssueCertificate={handleIssueCertificate}
            />
          )}

          {activeTab === 'memberships' && (
            <MembershipsView
              studioName={STUDIO_PROFILE.name}
              studioAddress={STUDIO_PROFILE.address}
              tiers={membershipTiers}
              memberships={memberships}
              clients={clients}
              cardPrintOrders={cardPrintOrders}
              onEnrollMember={handleEnrollMember}
              onRedeemCredit={handleRedeemCredit}
              onUpdateMembership={handleUpdateMembership}
              onUpdateTier={handleUpdateTier}
              onPlaceCardPrintOrder={handlePlaceCardPrintOrder}
              onAdvanceCardPrintOrder={handleAdvanceCardPrintOrder}
              onNotify={showToast}
            />
          )}

          {activeTab === 'pos' && (
            <POSCheckoutView
              studio={STUDIO_PROFILE}
              permission={permission}
              appointments={appointments}
              services={SERVICES}
              inventory={inventory}
              initialAppointmentId={checkoutAptId}
              nextInvoiceSeq={nextInvoiceSeq}
              onCompleteSale={handleCompleteSale}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              inventory={inventory}
              services={SERVICES}
              stockLogs={stockLogs}
              supplyOrders={supplyOrders}
              invoices={invoices}
              appointments={appointments}
              clients={clients}
              studio={STUDIO_PROFILE}
              onRestock={handleRestock}
              onPlaceSupplyOrder={handlePlaceSupplyOrder}
              onAdvanceSupplyOrder={handleAdvanceSupplyOrder}
              onAddItem={handleAddInventoryItem}
              onNotify={showToast}
            />
          )}

          {activeTab === 'marketing' && (
            <MarketingView
              studio={STUDIO_PROFILE}
              services={SERVICES}
              staff={STAFF}
              appointments={appointments}
              studioSlug={studioSlug}
              onChangeSlug={setStudioSlug}
              onCreateOnlineBooking={(payload) => {
                handleCreateBooking({
                  service: payload.service,
                  assignedStaff: payload.assignedStaff,
                  assignmentReason: payload.assignmentReason,
                  overridden: false,
                  dateISO: payload.dateISO,
                  timeSlot: payload.timeSlot,
                  advancePercent: payload.advancePercent,
                  source: 'online',
                  customerName: payload.customerName,
                  customerPhone: payload.customerPhone,
                  bookingChannel: payload.bookingChannel,
                  commissionNpr: payload.commissionNpr,
                });
              }}
              onNotify={showToast}
            />
          )}

          {activeTab === 'loans' && (
            <LoansView
              studioName={studioSettings.businessName}
              defaultApplicantName={activeUserName}
              defaultPhone={studioSettings.phone}
              defaultPan={studioSettings.pan}
              activeInvoicesCount={invoices.filter((i) => i.status === 'active').length}
              invoicesRevenueNpr={invoices
                .filter((i) => i.status === 'active')
                .reduce((s, i) => s + i.grandTotalNpr, 0)}
              vatCollectedNpr={invoices
                .filter((i) => i.status === 'active')
                .reduce((s, i) => s + i.vatAmountNpr, 0)}
              membershipsMrrNpr={memberships
                .filter((m) => m.status === 'active' || m.status === 'expiring_soon')
                .reduce((s, m) => s + m.monthlyPriceNpr, 0)}
              activeMembersCount={
                memberships.filter(
                  (m) => m.status === 'active' || m.status === 'expiring_soon'
                ).length
              }
              academyCollectedNpr={academyStudents.reduce(
                (s, st) => s + st.tuitionPaidNpr,
                0
              )}
              completedAppointmentsCount={
                appointments.filter((a) => a.status === 'completed').length
              }
              applications={loanApplications}
              onSubmitApplication={handleSubmitLoanApplication}
              onNotify={showToast}
            />
          )}

          {activeTab === 'insurance' && (
            <InsuranceView
              studioName={studioSettings.businessName}
              defaultApplicantName={activeUserName}
              defaultPhone={studioSettings.phone}
              defaultPan={studioSettings.pan}
              inventoryAssetValueNpr={inventory.reduce(
                (s, item) => s + item.stockQty * item.unitCostNpr,
                0
              )}
              signedConsentsCount={consentRecords.length}
              teamCount={teamMembers.length}
              academyStudentsCount={academyStudents.length}
              latestLoanAmountNpr={loanApplications[0]?.requestedAmountNpr ?? 0}
              monthlyBookingsCount={appointments.length}
              policyRequests={insurancePolicies}
              onSubmitPolicyRequest={handleSubmitInsurancePolicyRequest}
              onNotify={showToast}
            />
          )}

          {activeTab === 'accounts' && (
            <AccountsView
              invoices={invoices}
              ledger={ledger}
              staff={STAFF}
              appointments={appointments}
              auditLogs={auditLogs}
              inventory={inventory}
              supplyOrders={supplyOrders}
              onAddExpense={handleAddExpense}
              onViewInvoice={(invId) => setViewingInvoiceId(invId)}
              studioName={studioSettings.businessName}
              autoReportRules={autoReportRules}
              reportLogs={reportLogs}
              digestMetrics={{
                revenueNpr: invoices
                  .filter((i) => i.status === 'active')
                  .reduce((s, i) => s + i.grandTotalNpr, 0),
                appointmentsCount: appointments.length,
                completedCount: appointments.filter((a) => a.status === 'completed').length,
                vatNpr: invoices
                  .filter((i) => i.status === 'active')
                  .reduce((s, i) => s + i.vatAmountNpr, 0),
                lowStockCount: lowStockItems.length,
                membersMrrNpr: memberships
                  .filter((m) => m.status === 'active' || m.status === 'expiring_soon')
                  .reduce((s, m) => s + m.monthlyPriceNpr, 0),
                academyCollectedNpr: academyStudents.reduce((s, st) => s + st.tuitionPaidNpr, 0),
                academyPendingNpr: academyStudents.reduce(
                  (s, st) => s + Math.max(0, st.tuitionTotalNpr - st.tuitionPaidNpr),
                  0
                ),
              }}
              onUpdateReportRule={handleUpdateReportRule}
              onSendReportNow={handleSendReportNow}
              onNotify={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={studioSettings}
              services={SERVICES}
              forms={consentForms}
              consentRecords={consentRecords}
              onUpdateSettings={handleUpdateSettings}
              onSaveForm={handleSaveConsentForm}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed 5-Tab Bottom Bar with consistent colorful icons */}
      <nav
        aria-label="Mobile studio navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#EFE2EA] bg-white/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {mobileNavItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({top: 0, behavior: 'smooth'});
                }}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 cursor-pointer transition-opacity ${
                  active ? 'text-[#A80D47] opacity-100' : 'text-[#6E5563] opacity-75 hover:opacity-100'
                }`}
              >
                <ColorIcon name={item.icon} size={22} />
                <span className="text-[10px] font-semibold tracking-tight">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Autonomous 7-Day Free Trial / Blocking Paywall / Subscription Checkout */}
      {(isPaywallLocked || showBillingModal) && (
        <SubscriptionModal
          subscription={subscription}
          blocking={isPaywallLocked}
          onClose={() => setShowBillingModal(false)}
          onActivatePlan={handleActivatePlan}
          onSimulateExpire={handleSimulateExpire}
          onSignOut={() => {
            setShowBillingModal(false);
            setSession({loggedIn: false});
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
        />
      )}

      {/* eSewa QR 10–20% Advance Modal */}
      {esewaModalBooking && (
        <EsewaQRModal
          booking={esewaModalBooking}
          branch={STUDIO_BRANCH}
          onClose={() => setEsewaAptId(null)}
          onChangeAdvancePercent={handleChangeAdvancePercent}
          onConfirmPaid={handleConfirmEsewaAdvance}
          onSavePending={() => {
            setEsewaAptId(null);
            setActiveTab('today');
            showToast('Saved as unconfirmed hold — pay 10–20% eSewa advance to confirm.');
          }}
        />
      )}

      {/* Printable IRD Nepal Tax Invoice Modal */}
      {viewingInvoice && (
        <IRDInvoiceModal
          invoice={viewingInvoice}
          studio={STUDIO_PROFILE}
          permission={permission}
          onClose={() => {
            const closedId = viewingInvoiceId;
            setViewingInvoiceId(null);
            if (closedId && closedId === lastIssuedInvoiceIdRef.current) {
              lastIssuedInvoiceIdRef.current = null;
              triggerTrustPrompt({
                context: 'sale_completed',
                sourceLabel: 'Checkout complete',
                headline: 'Bill issued in seconds!',
                subtitle: 'How was your checkout & IRD invoice flow today?',
              }, 450);
            }
          }}
          onPrint={handlePrintInvoice}
          onVoid={handleVoidInvoice}
        />
      )}

      {/* Automatic Usage-Timed NPS Survey Dialog */}
      {npsPrompt && session.loggedIn && !isPaywallLocked && (
        <NPSSurveyPromptModal
          milestone={npsPrompt.milestone}
          usageDays={npsPrompt.usageDays}
          studioName={STUDIO_PROFILE.name}
          defaultName={activeUserName}
          isPreview={npsPrompt.isPreview}
          onClose={() => setNpsPrompt(null)}
          onSubmitted={(entry) => {
            showToast(
              entry.score <= 6
                ? `Trust recovery alert logged (${entry.score}/10) — check Marketing → Trust & NPS`
                : `Thank you! ${entry.score}/10 NPS check-in saved`
            );
          }}
        />
      )}

      {/* Event-Triggered Trust Engine Prompt Dialog */}
      {trustPrompt && !npsPrompt && session.loggedIn && !isPaywallLocked && (
        <TrustPromptModal
          event={trustPrompt}
          studioName={STUDIO_PROFILE.name}
          onClose={() => setTrustPrompt(null)}
          onShareReferral={() => {
            handleShareHostReferral();
            setActiveTab('marketing');
            showToast('Referral link ready in Marketing — share with a fellow studio!');
          }}
          onNotify={showToast}
        />
      )}

      {/* Check-In Customer Consent Intake Modal (pre-fills repeat guests!) */}
      {(() => {
        if (!consentCheckinAptId) return null;
        const apt = appointments.find((a) => a.id === consentCheckinAptId);
        if (!apt) return null;
        const normPhone = apt.customerPhone.replace(/[^\d]/g, '');
        const previousConsent =
          consentRecords.find(
            (r) =>
              (normPhone && r.customerKey === normPhone) ||
              `${r.firstName} ${r.lastName}`.trim().toLowerCase() ===
                apt.customerName.trim().toLowerCase()
          ) || null;
        const activeForm =
          consentForms.find((f) => f.status === 'active') ||
          consentForms[0] ||
          INITIAL_CONSENT_FORMS[0];
        return (
          <ConsentIntakeModal
            open={true}
            mode="checkin"
            studioName={studioSettings.businessName}
            form={activeForm}
            appointmentId={apt.id}
            serviceName={apt.serviceName}
            customerName={apt.customerName}
            customerPhone={apt.customerPhone}
            previousConsent={previousConsent}
            onClose={() => setConsentCheckinAptId(null)}
            onSaveConsent={handleSaveConsentAndCheckIn}
          />
        );
      })()}

      {/* Toast */}
      {toastMsg && (
        <div
          role="status"
          className="animate-fade-soft fixed left-4 right-4 top-16 z-50 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-[#230418] px-4 py-3 text-xs font-medium text-white shadow-xl lg:top-6 lg:left-auto lg:right-6"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#86DF6C]" />
          <span>{toastMsg}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
