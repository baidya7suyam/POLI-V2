import React, {useMemo, useState} from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  GripVertical,
  Mail,
  MessageCircle,
  MessageSquare,
  MoreVertical,
  Plus,
  Send,
  X,
} from 'lucide-react';
import {
  DayKey,
  InviteChannelMode,
  ScheduleRepeatRule,
  ServiceItem,
  TeamMemberRecord,
  TeamRoleId,
  TeamTimeOff,
  WeeklySchedule,
} from '../types';
import {DEFAULT_WEEKLY_SCHEDULE, formatNpr} from '../data/studioData';

interface TeamViewProps {
  studioName: string;
  services: ServiceItem[];
  members: TeamMemberRecord[];
  timeOffs: TeamTimeOff[];
  onSaveMember: (member: TeamMemberRecord, isNew: boolean) => void;
  onSendInvite: (payload: {
    memberId: string;
    role: TeamRoleId;
    phone: string;
    whatsappPhone?: string;
    email?: string;
    inviteChannel: InviteChannelMode;
    emailAlsoSent: boolean;
  }) => void;
  onAddTimeOff: (entry: Omit<TeamTimeOff, 'id'>) => void;
  onNotify: (msg: string) => void;
}

const ROLE_OPTIONS: {id: TeamRoleId; label: string; description: string}[] = [
  {
    id: 'owner',
    label: 'Owner',
    description: 'Full access. Manages the salon, billing, team, and all financial reports.',
  },
  {
    id: 'manager',
    label: 'Manager',
    description: "Manages the team, services, customers, and finances. Can't close the salon account.",
  },
  {
    id: 'expert',
    label: 'Expert',
    description:
      "Manages only their own calendar and appointments. Doesn't see financials, the client list, or other team members' calendars.",
  },
  {
    id: 'receptionist',
    label: 'Receptionist',
    description: "Manages bookings and customer info. Can't edit services or the team. No financial reports.",
  },
];

const DAYS: {key: DayKey; label: string; short: string}[] = [
  {key: 'sun', label: 'Sunday', short: 'Sun'},
  {key: 'mon', label: 'Monday', short: 'Mon'},
  {key: 'tue', label: 'Tuesday', short: 'Tue'},
  {key: 'wed', label: 'Wednesday', short: 'Wed'},
  {key: 'thu', label: 'Thursday', short: 'Thu'},
  {key: 'fri', label: 'Friday', short: 'Fri'},
  {key: 'sat', label: 'Saturday', short: 'Sat'},
];

const REPEAT_OPTIONS: {id: ScheduleRepeatRule; label: string}[] = [
  {id: 'weekly', label: 'Repeats weekly'},
  {id: 'every_2_weeks', label: 'Repeats every 2 weeks'},
  {id: 'every_3_weeks', label: 'Repeats every 3 weeks'},
  {id: 'every_4_weeks', label: 'Repeats every 4 weeks'},
];

const AVATAR_PALETTES = [
  {bg: '#FCE0EB', text: '#9C0E43'},
  {bg: '#E7F2EC', text: '#266143'},
  {bg: '#EFE9F4', text: '#4F2A6B'},
  {bg: '#E8F0FA', text: '#264E86'},
  {bg: '#F9EFE4', text: '#7D4B1D'},
];

const CHANNEL_LABELS: Record<InviteChannelMode, string> = {
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  both: 'WhatsApp + SMS',
};

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

function cloneSchedule(schedule: WeeklySchedule): WeeklySchedule {
  return {
    sun: {...schedule.sun},
    mon: {...schedule.mon},
    tue: {...schedule.tue},
    wed: {...schedule.wed},
    thu: {...schedule.thu},
    fri: {...schedule.fri},
    sat: {...schedule.sat},
  };
}

function getWeekDates(anchor: Date): {date: Date; iso: string; dayKey: DayKey; label: string}[] {
  const d = new Date(anchor);
  d.setHours(12, 0, 0, 0);
  const sun = new Date(d);
  sun.setDate(d.getDate() - d.getDay());
  return DAYS.map((day, idx) => {
    const curr = new Date(sun);
    curr.setDate(sun.getDate() + idx);
    return {
      date: curr,
      iso: curr.toISOString().slice(0, 10),
      dayKey: day.key,
      label: `${day.short}, ${curr.getDate()} ${curr.toLocaleString('en-US', {month: 'short'})}`,
    };
  });
}

function buildInviteMessage(params: {
  firstName: string;
  studioName: string;
  roleLabel: string;
  inviteCode: string;
}): string {
  return `Hi ${params.firstName}, welcome to ${params.studioName} on Poli. Your role: ${params.roleLabel}. Join your schedule & calendar here: https://poli.app/join/${params.inviteCode}`;
}

export const TeamView: React.FC<TeamViewProps> = ({
  studioName,
  services,
  members,
  timeOffs,
  onSaveMember,
  onSendInvite,
  onAddTimeOff,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'members' | 'schedule'>('members');
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [weekAnchor, setWeekAnchor] = useState<Date>(() => new Date());

  // 4-step slide-over wizard state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerStep, setDrawerStep] = useState<1 | 2 | 3 | 4>(1);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

  // Step 1: Profile
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [performsServices, setPerformsServices] = useState(true);

  // Step 2: Services
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(() =>
    services.map((s) => s.id)
  );
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});

  // Step 3: Schedule
  const [scheduleMode, setScheduleMode] = useState<'opening' | 'copy' | 'custom'>('opening');
  const [copyFromId, setCopyFromId] = useState<string>('');
  const [repeatRule, setRepeatRule] = useState<ScheduleRepeatRule>('weekly');
  const [scheduleDraft, setScheduleDraft] = useState<WeeklySchedule>(() =>
    cloneSchedule(DEFAULT_WEEKLY_SCHEDULE)
  );

  // Step 4: Invite (WhatsApp / SMS / Both + optional Email)
  const [sendInviteEnabled, setSendInviteEnabled] = useState(true);
  const [inviteChannel, setInviteChannel] = useState<InviteChannelMode>('both');
  const [mobilePhone, setMobilePhone] = useState('');
  const [useSeparateWhatsapp, setUseSeparateWhatsapp] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [optionalEmail, setOptionalEmail] = useState('');
  const [selectedRole, setSelectedRole] = useState<TeamRoleId>('expert');
  const [formErr, setFormErr] = useState('');

  // Invite confirmation modal (for one-tap WhatsApp / SMS copy after sending)
  const [sentReceipt, setSentReceipt] = useState<{
    memberName: string;
    channel: InviteChannelMode;
    phone: string;
    whatsappPhone: string;
    email?: string;
    message: string;
    inviteUrl: string;
  } | null>(null);

  // Add Time Off modal
  const [timeOffOpen, setTimeOffOpen] = useState(false);
  const [toMemberId, setToMemberId] = useState(members[0]?.id || '');
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [toReason, setToReason] = useState('Personal leave');

  const servicesByCategory = useMemo(() => {
    const map = new Map<string, {label: string; items: ServiceItem[]}>();
    services.forEach((s) => {
      const existing = map.get(s.category);
      if (existing) {
        existing.items.push(s);
      } else {
        map.set(s.category, {label: s.categoryLabel, items: [s]});
      }
    });
    return Array.from(map.entries());
  }, [services]);

  const weekDates = useMemo(() => getWeekDates(weekAnchor), [weekAnchor]);
  const todayStr = new Date().toISOString().slice(0, 10);
  const weekRangeLabel = `${weekDates[0].date.getDate()} ${weekDates[0].date.toLocaleString('en-US', {
    month: 'short',
  })} – ${weekDates[6].date.getDate()} ${weekDates[6].date.toLocaleString('en-US', {
    month: 'short',
    year: 'numeric',
  })}`;

  const draftInviteCode = useMemo(() => {
    if (editingMemberId) {
      const existing = members.find((m) => m.id === editingMemberId);
      if (existing?.inviteCode) return existing.inviteCode;
    }
    return `POLI-${(firstName || 'TEAM').replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase() || 'TEAM'}-402`;
  }, [editingMemberId, firstName, members]);

  const previewInviteText = buildInviteMessage({
    firstName: firstName.trim() || 'there',
    studioName,
    roleLabel: ROLE_OPTIONS.find((r) => r.id === selectedRole)?.label || 'Team Member',
    inviteCode: draftInviteCode,
  });

  const openNewMemberWizard = () => {
    setAddMenuOpen(false);
    setEditingMemberId(null);
    setFirstName('');
    setLastName('');
    setJobTitle('');
    setPerformsServices(true);
    setSelectedServiceIds(services.map((s) => s.id));
    setScheduleMode('opening');
    setCopyFromId(members.find((m) => m.performsServices)?.id || members[0]?.id || '');
    setRepeatRule('weekly');
    setScheduleDraft(cloneSchedule(DEFAULT_WEEKLY_SCHEDULE));
    setSendInviteEnabled(true);
    setInviteChannel('both');
    setMobilePhone('');
    setUseSeparateWhatsapp(false);
    setWhatsappPhone('');
    setOptionalEmail('');
    setSelectedRole('expert');
    setFormErr('');
    setDrawerStep(1);
    setDrawerOpen(true);
  };

  const openInviteOnlyForMember = (member: TeamMemberRecord) => {
    setOpenRowMenuId(null);
    setEditingMemberId(member.id);
    setFirstName(member.firstName);
    setLastName(member.lastName);
    setJobTitle(member.jobTitle);
    setPerformsServices(member.performsServices);
    setSelectedServiceIds(member.serviceIds);
    setRepeatRule(member.scheduleRepeat);
    setScheduleDraft(cloneSchedule(member.schedule));
    setSendInviteEnabled(true);
    setInviteChannel(member.inviteChannel || 'both');
    setMobilePhone(member.phone || '');
    setUseSeparateWhatsapp(Boolean(member.whatsappPhone && member.whatsappPhone !== member.phone));
    setWhatsappPhone(member.whatsappPhone || '');
    setOptionalEmail(member.email || '');
    setSelectedRole(member.role);
    setFormErr('');
    setDrawerStep(4);
    setDrawerOpen(true);
  };

  const openScheduleForMember = (member: TeamMemberRecord) => {
    setOpenRowMenuId(null);
    setEditingMemberId(member.id);
    setFirstName(member.firstName);
    setLastName(member.lastName);
    setJobTitle(member.jobTitle);
    setPerformsServices(member.performsServices);
    setSelectedServiceIds(member.serviceIds);
    setScheduleMode('custom');
    setRepeatRule(member.scheduleRepeat);
    setScheduleDraft(cloneSchedule(member.schedule));
    setSendInviteEnabled(member.sendInviteEnabled);
    setInviteChannel(member.inviteChannel || 'both');
    setMobilePhone(member.phone || '');
    setOptionalEmail(member.email || '');
    setSelectedRole(member.role);
    setFormErr('');
    setDrawerStep(3);
    setDrawerOpen(true);
  };

  const toggleCategoryServices = (catItems: ServiceItem[]) => {
    const ids = catItems.map((i) => i.id);
    const allOn = ids.every((id) => selectedServiceIds.includes(id));
    setSelectedServiceIds((prev) =>
      allOn ? prev.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev, ...ids]))
    );
  };

  const toggleSingleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      setFormErr('First name is required.');
      return;
    }
    setFormErr('');
    setDrawerStep(performsServices ? 2 : 3);
  };

  const handleFinalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');

    const cleanPhone = mobilePhone.trim();
    const digits = normalizePhoneDigits(cleanPhone);
    const cleanEmail = optionalEmail.trim();
    const effectiveWa =
      inviteChannel === 'both' && useSeparateWhatsapp && whatsappPhone.trim()
        ? whatsappPhone.trim()
        : cleanPhone;

    if (sendInviteEnabled) {
      if (digits.length < 7) {
        setFormErr('Enter a valid mobile number to send via WhatsApp or SMS.');
        return;
      }
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setFormErr('That optional email address looks incomplete — fix or clear it.');
        return;
      }
    }

    const finalSchedule =
      scheduleMode === 'opening'
        ? cloneSchedule(DEFAULT_WEEKLY_SCHEDULE)
        : scheduleMode === 'copy'
          ? cloneSchedule(
              members.find((m) => m.id === copyFromId)?.schedule || DEFAULT_WEEKLY_SCHEDULE
            )
          : cloneSchedule(scheduleDraft);

    const existing = editingMemberId ? members.find((m) => m.id === editingMemberId) : undefined;
    const isInviteOnlyUpdate = Boolean(existing && drawerStep === 4);

    if (isInviteOnlyUpdate && existing && sendInviteEnabled) {
      onSendInvite({
        memberId: existing.id,
        role: selectedRole,
        phone: cleanPhone,
        whatsappPhone: effectiveWa,
        email: cleanEmail || undefined,
        inviteChannel,
        emailAlsoSent: Boolean(cleanEmail),
      });
    } else {
      const palette = AVATAR_PALETTES[members.length % AVATAR_PALETTES.length];
      const initials =
        `${firstName.trim()[0] || ''}${lastName.trim()[0] || firstName.trim()[1] || ''}`.toUpperCase() ||
        'TM';
      const newMember: TeamMemberRecord = {
        id: existing?.id || `tm-${Date.now()}`,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        jobTitle: jobTitle.trim() || 'Beauty Specialist',
        initials,
        avatarBg: existing?.avatarBg || palette.bg,
        avatarText: existing?.avatarText || palette.text,
        performsServices,
        serviceIds: performsServices ? selectedServiceIds : [],
        role: selectedRole,
        accessStatus: sendInviteEnabled ? 'pending' : existing?.accessStatus || 'no_access',
        phone: cleanPhone || existing?.phone || '',
        whatsappPhone:
          inviteChannel === 'whatsapp' || inviteChannel === 'both' ? effectiveWa : undefined,
        email: cleanEmail || undefined,
        inviteChannel: sendInviteEnabled ? inviteChannel : existing?.inviteChannel,
        emailAlsoSent: sendInviteEnabled ? Boolean(cleanEmail) : existing?.emailAlsoSent,
        sendInviteEnabled,
        invitedAt: sendInviteEnabled ? new Date().toISOString().slice(0, 10) : existing?.invitedAt,
        inviteCode: draftInviteCode,
        scheduleRepeat: repeatRule,
        schedule: finalSchedule,
      };
      onSaveMember(newMember, !existing);
    }

    setDrawerOpen(false);

    if (sendInviteEnabled) {
      const roleLabel = ROLE_OPTIONS.find((r) => r.id === selectedRole)?.label || 'Team Member';
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      setSentReceipt({
        memberName: fullName,
        channel: inviteChannel,
        phone: cleanPhone,
        whatsappPhone: effectiveWa,
        email: cleanEmail || undefined,
        message: buildInviteMessage({
          firstName: firstName.trim(),
          studioName,
          roleLabel,
          inviteCode: draftInviteCode,
        }),
        inviteUrl: `https://poli.app/join/${draftInviteCode}`,
      });
    }
  };

  const handleCopyText = (text: string, label: string) => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    onNotify(`${label} copied`);
  };

  const handleSubmitTimeOff = (e: React.FormEvent) => {
    e.preventDefault();
    const target = members.find((m) => m.id === toMemberId);
    if (!target) return;
    onAddTimeOff({
      memberId: target.id,
      memberName: `${target.firstName} ${target.lastName}`.trim(),
      dateISO: toDate,
      reason: toReason.trim() || 'Time off',
    });
    setTimeOffOpen(false);
  };

  const sendButtonLabel = !sendInviteEnabled
    ? 'Save profile'
    : inviteChannel === 'both'
      ? optionalEmail.trim()
        ? 'Send WhatsApp, SMS & Email'
        : 'Send via WhatsApp & SMS'
      : inviteChannel === 'whatsapp'
        ? optionalEmail.trim()
          ? 'Send WhatsApp & Email'
          : 'Send via WhatsApp'
        : optionalEmail.trim()
          ? 'Send SMS & Email'
          : 'Send via SMS';

  const statusMeta = (status: TeamMemberRecord['accessStatus']) => {
    if (status === 'active') return {label: 'Active', color: 'text-[#15803D]'};
    if (status === 'pending') return {label: 'Pending invite', color: 'text-[#B45309]'};
    return {label: 'No app access', color: 'text-[#6E5563]'};
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.035em] text-[#15050D] sm:text-3xl">
            Team
          </h1>
          <p className="mt-1 text-sm text-[#6E5563]">
            Onboard staff in seconds via WhatsApp, SMS, or optional email.
          </p>
        </div>

        {/* Add Dropdown Button (matches screenshots) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setAddMenuOpen((v) => !v)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#A80D47] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#890939] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {addMenuOpen && (
            <div className="absolute right-0 top-[52px] z-30 w-52 overflow-hidden rounded-2xl border border-[#EFE2EA] bg-white py-1.5 shadow-xl">
              <button
                type="button"
                onClick={openNewMemberWizard}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-[#15050D] hover:bg-[#FAF4F7] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#A80D47]" />
                <span>Add team member</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddMenuOpen(false);
                  setToMemberId(members[0]?.id || '');
                  setTimeOffOpen(true);
                }}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-[#15050D] hover:bg-[#FAF4F7] cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#6E5563]" />
                <span>Add time off</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sub-Tabs matching screenshot: Team Members | Schedule */}
      <div className="flex items-center gap-6 border-b border-[#EFE2EA]">
        <button
          type="button"
          onClick={() => setSubTab('members')}
          className={`relative pb-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'members' ? 'text-[#A80D47]' : 'text-[#6E5563] hover:text-[#15050D]'
          }`}
        >
          Team Members ({members.length})
          {subTab === 'members' && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#A80D47]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('schedule')}
          className={`relative pb-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'schedule' ? 'text-[#A80D47]' : 'text-[#6E5563] hover:text-[#15050D]'
          }`}
        >
          Schedule
          {subTab === 'schedule' && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#A80D47]" />
          )}
        </button>
      </div>

      {/* Team Members Roster */}
      {subTab === 'members' && (
        <div className="space-y-3">
          {members.map((m) => {
            const st = statusMeta(m.accessStatus);
            const fullName = `${m.firstName} ${m.lastName}`.trim();
            const channelSummary = m.inviteChannel
              ? `${CHANNEL_LABELS[m.inviteChannel]}${m.emailAlsoSent && m.email ? ' + Email' : ''}`
              : null;

            return (
              <div
                key={m.id}
                className="relative flex flex-col gap-4 rounded-2xl border border-[#EFE2EA] bg-white p-5 transition-colors hover:border-[#DEC9D6] md:flex-row md:items-center md:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <GripVertical className="hidden h-4 w-4 shrink-0 text-[#C6B3BE] sm:block" />
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold"
                    style={{backgroundColor: m.avatarBg, color: m.avatarText}}
                  >
                    {m.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p className="truncate font-display text-sm font-bold text-[#15050D]">
                        {fullName}
                      </p>
                      <span className="text-xs text-[#9C8693]" aria-hidden="true">·</span>
                      <span className="text-xs font-medium capitalize text-[#5A4250]">
                        {m.role}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#6E5563]">
                      {m.jobTitle}
                      {m.performsServices ? ` · ${m.serviceIds.length} services` : ' · Non-booking'}
                    </p>
                  </div>
                </div>

                {/* Middle: Phone + optional Email + Channel */}
                <div className="min-w-0 text-xs text-[#5A4250] md:text-left">
                  <p className="font-mono font-medium tabular-nums">
                    {m.phone ? `+977 ${m.phone}` : 'No mobile number'}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#7A5C6E]">
                    {m.email ? `${m.email}` : 'No email added (optional)'}
                    {channelSummary ? ` · ${channelSummary}` : ''}
                  </p>
                </div>

                {/* Right: Status & Actions */}
                <div className="flex items-center justify-between gap-3 md:justify-end">
                  <span className={`text-xs font-semibold whitespace-nowrap ${st.color}`}>
                    {st.label}
                  </span>

                  <button
                    type="button"
                    onClick={() => openInviteOnlyForMember(m)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-3.5 text-xs font-semibold text-[#15050D] transition-colors hover:border-[#A80D47] hover:text-[#A80D47] whitespace-nowrap cursor-pointer"
                  >
                    <Send className="h-3 w-3" />
                    <span>{m.accessStatus === 'pending' ? 'Resend invite' : 'Invite'}</span>
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenRowMenuId(openRowMenuId === m.id ? null : m.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
                      aria-label={`More actions for ${fullName}`}
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {openRowMenuId === m.id && (
                      <div className="absolute right-0 top-10 z-20 w-48 overflow-hidden rounded-2xl border border-[#EFE2EA] bg-white py-1.5 shadow-xl">
                        <button
                          type="button"
                          onClick={() => openInviteOnlyForMember(m)}
                          className="block w-full px-4 py-2 text-left text-xs font-medium text-[#15050D] hover:bg-[#FAF4F7] cursor-pointer"
                        >
                          Edit invite channels
                        </button>
                        <button
                          type="button"
                          onClick={() => openScheduleForMember(m)}
                          className="block w-full px-4 py-2 text-left text-xs font-medium text-[#15050D] hover:bg-[#FAF4F7] cursor-pointer"
                        >
                          Edit working hours
                        </button>
                        {m.inviteCode && (
                          <button
                            type="button"
                            onClick={() => {
                              handleCopyText(`https://poli.app/join/${m.inviteCode}`, 'Invite link');
                              setOpenRowMenuId(null);
                            }}
                            className="block w-full px-4 py-2 text-left text-xs font-medium text-[#15050D] hover:bg-[#FAF4F7] cursor-pointer"
                          >
                            Copy invite link
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Weekly Schedule Grid */}
      {subTab === 'schedule' && (
        <section className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2E9EE] px-5 py-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const prev = new Date(weekAnchor);
                  prev.setDate(prev.getDate() - 7);
                  setWeekAnchor(prev);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5D5DF] text-[#15050D] hover:border-[#A80D47] cursor-pointer"
                aria-label="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[170px] rounded-xl border border-[#E5D5DF] px-4 py-2 text-center text-xs font-semibold text-[#15050D] tabular-nums">
                {weekRangeLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = new Date(weekAnchor);
                  next.setDate(next.getDate() + 7);
                  setWeekAnchor(next);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5D5DF] text-[#15050D] hover:border-[#A80D47] cursor-pointer"
                aria-label="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setWeekAnchor(new Date())}
              className="min-h-[34px] rounded-full border border-[#E5D5DF] px-4 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] cursor-pointer"
            >
              Today
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <thead>
                <tr className="border-b border-[#EFE2EA] bg-[#FCF9FB]">
                  <th className="w-48 px-4 py-3 text-left text-xs font-semibold text-[#6E5563]">
                    Team member
                  </th>
                  {weekDates.map((wd) => {
                    const isToday = wd.iso === todayStr;
                    return (
                      <th
                        key={wd.iso}
                        className={`px-3 py-3 text-center text-xs font-semibold ${
                          isToday ? 'text-[#A80D47]' : 'text-[#5A4250]'
                        }`}
                      >
                        {isToday && (
                          <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#A80D47] align-middle" />
                        )}
                        {wd.label}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2E9EE]">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => openScheduleForMember(m)}
                        className="flex items-center gap-2.5 text-left hover:opacity-80 cursor-pointer"
                      >
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold"
                          style={{backgroundColor: m.avatarBg, color: m.avatarText}}
                        >
                          {m.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-bold text-[#15050D]">
                            {m.firstName} {m.lastName}
                          </p>
                          <p className="truncate text-[11px] text-[#6E5563]">{m.jobTitle}</p>
                        </div>
                      </button>
                    </td>
                    {weekDates.map((wd) => {
                      const shift = m.schedule[wd.dayKey];
                      const leave = timeOffs.find(
                        (t) => t.memberId === m.id && t.dateISO === wd.iso
                      );
                      return (
                        <td key={wd.iso} className="border-l border-[#F4ECF0] px-2 py-3 align-top">
                          {leave ? (
                            <div className="rounded-lg border-l-2 border-[#B45309] bg-[#FEF6E8] px-2 py-1.5 text-[11px] font-medium text-[#92400E]">
                              Time off
                              <span className="block truncate text-[10px] opacity-80">
                                {leave.reason}
                              </span>
                            </div>
                          ) : shift?.enabled ? (
                            <div className="rounded-lg border-l-2 border-[#0F766E] bg-[#EDF7F5] px-2 py-1.5 font-mono text-[11px] font-medium text-[#115E59] tabular-nums">
                              {shift.start} – {shift.end}
                            </div>
                          ) : (
                            <span className="block py-1.5 text-center text-[11px] text-[#B59FAD]">
                              Day off
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 4-Step Slide-Over Wizard Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#15050D]/55"
          onClick={() => setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Team onboarding drawer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-drawer-in flex h-full w-full max-w-[460px] flex-col bg-white shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#F2E9EE] px-6 py-4">
              <div className="flex items-center gap-2">
                {drawerStep > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDrawerStep((s) =>
                        s === 4 ? 3 : s === 3 ? (performsServices ? 2 : 1) : 1
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
                    aria-label="Back"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                )}
                <div>
                  <h2 className="font-display text-base font-bold text-[#15050D]">
                    {drawerStep === 1 && 'Add Expert'}
                    {drawerStep === 2 && 'Assign services'}
                    {drawerStep === 3 && 'Add Schedule'}
                    {drawerStep === 4 && (firstName.trim() || 'Invite team member')}
                  </h2>
                  <p className="text-[11px] text-[#7A5C6E]">Step {drawerStep} of 4</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Step 1: Add Expert */}
            {drawerStep === 1 && (
              <form onSubmit={handleStep1Next} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                  <p className="text-xs font-bold text-[#15050D]">About</p>
                  <div>
                    <label className="text-xs font-semibold text-[#5A4250]">
                      <span className="text-[#A80D47]">*</span> First name
                    </label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Maya"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 text-sm text-[#15050D] focus:border-[#A80D47] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#5A4250]">Last name</label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Magar"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 text-sm text-[#15050D] focus:border-[#A80D47] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#5A4250]">Job title</label>
                    <input
                      type="text"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="Therapist"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 text-sm text-[#15050D] focus:border-[#A80D47] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#EFE2EA] p-4">
                    <input
                      type="checkbox"
                      checked={performsServices}
                      onChange={(e) => setPerformsServices(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#A80D47]"
                    />
                    <div>
                      <p className="text-xs font-bold text-[#15050D]">Performs services</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#6E5563]">
                        When enabled, the team member appears in the calendar and can be assigned to
                        appointments.
                      </p>
                    </div>
                  </label>
                  {formErr && <p className="text-xs font-semibold text-[#B5134D]">{formErr}</p>}
                </div>

                <div className="border-t border-[#F2E9EE] px-6 py-4">
                  <button
                    type="submit"
                    className="min-h-[46px] w-full rounded-xl bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
                  >
                    Create profile
                  </button>
                </div>
              </form>
            )}

            {/* Step 2: Assign Services */}
            {drawerStep === 2 && (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#15050D]">Services</p>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedServiceIds(
                          selectedServiceIds.length === services.length
                            ? []
                            : services.map((s) => s.id)
                        )
                      }
                      className="text-xs font-semibold text-[#A80D47] hover:underline cursor-pointer"
                    >
                      {selectedServiceIds.length === services.length
                        ? 'Deselect all'
                        : 'Select all'}
                    </button>
                  </div>

                  {servicesByCategory.map(([catKey, cat]) => {
                    const allChecked = cat.items.every((i) => selectedServiceIds.includes(i.id));
                    const isExpanded = expandedCats[catKey] ?? true;
                    return (
                      <div key={catKey} className="overflow-hidden rounded-2xl border border-[#EFE2EA]">
                        <div className="flex items-center justify-between px-4 py-3">
                          <label className="flex cursor-pointer items-center gap-3">
                            <input
                              type="checkbox"
                              checked={allChecked}
                              onChange={() => toggleCategoryServices(cat.items)}
                              className="h-4 w-4 accent-[#A80D47]"
                            />
                            <span className="text-xs font-bold text-[#15050D]">
                              {cat.label} ({cat.items.length})
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCats((prev) => ({...prev, [catKey]: !isExpanded}))
                            }
                            className="p-1 text-[#6E5563] cursor-pointer"
                            aria-label={`Toggle ${cat.label}`}
                          >
                            <ChevronDown
                              className={`h-4 w-4 transition-transform ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="divide-y divide-[#F5EEF2] border-t border-[#F5EEF2]">
                            {cat.items.map((svc) => (
                              <label
                                key={svc.id}
                                className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <input
                                    type="checkbox"
                                    checked={selectedServiceIds.includes(svc.id)}
                                    onChange={() => toggleSingleService(svc.id)}
                                    className="h-4 w-4 accent-[#A80D47]"
                                  />
                                  <span className="truncate text-xs text-[#15050D]">{svc.name}</span>
                                </div>
                                <span className="shrink-0 font-mono text-[11px] font-medium text-[#6E5563] tabular-nums">
                                  {formatNpr(svc.priceNpr)}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-[#F2E9EE] px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setDrawerStep(3)}
                    className="min-h-[46px] w-full rounded-xl bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
                  >
                    Save &amp; continue
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Schedule */}
            {drawerStep === 3 && (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
                  {(
                    [
                      {
                        id: 'opening',
                        title: 'Same as opening hours',
                        sub: 'Works when the business is open',
                      },
                      {
                        id: 'copy',
                        title: 'Copy from team member',
                        sub: "Start from someone's hours",
                      },
                      {
                        id: 'custom',
                        title: 'Set custom hours',
                        sub: 'Weekly or rotating shifts',
                      },
                    ] as const
                  ).map((opt) => (
                    <div
                      key={opt.id}
                      className={`rounded-2xl border p-4 transition-colors ${
                        scheduleMode === opt.id ? 'border-[#A80D47]' : 'border-[#EFE2EA]'
                      }`}
                    >
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="radio"
                          name="schedMode"
                          checked={scheduleMode === opt.id}
                          onChange={() => setScheduleMode(opt.id)}
                          className="mt-0.5 h-4 w-4 accent-[#A80D47]"
                        />
                        <div>
                          <p className="text-xs font-bold text-[#15050D]">{opt.title}</p>
                          <p className="mt-0.5 text-[11px] text-[#6E5563]">{opt.sub}</p>
                        </div>
                      </label>

                      {opt.id === 'copy' && scheduleMode === 'copy' && (
                        <select
                          value={copyFromId}
                          onChange={(e) => setCopyFromId(e.target.value)}
                          className="mt-3 min-h-[40px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-xs"
                        >
                          {members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.firstName} {m.lastName}
                            </option>
                          ))}
                        </select>
                      )}

                      {opt.id === 'custom' && scheduleMode === 'custom' && (
                        <select
                          value={repeatRule}
                          onChange={(e) => setRepeatRule(e.target.value as ScheduleRepeatRule)}
                          className="mt-3 min-h-[40px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-xs"
                        >
                          {REPEAT_OPTIONS.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}

                  {scheduleMode === 'custom' && (
                    <div className="space-y-2.5 pt-2">
                      <p className="text-xs font-bold text-[#15050D]">Working hours</p>
                      {DAYS.map((day) => {
                        const shift = scheduleDraft[day.key];
                        return (
                          <div key={day.key} className="rounded-2xl border border-[#EFE2EA] p-3.5">
                            <div className="flex items-center justify-between">
                              <label className="flex cursor-pointer items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={shift.enabled}
                                  onChange={(e) =>
                                    setScheduleDraft((prev) => ({
                                      ...prev,
                                      [day.key]: {...prev[day.key], enabled: e.target.checked},
                                    }))
                                  }
                                  className="h-4 w-4 accent-[#A80D47]"
                                />
                                <span className="text-xs font-semibold text-[#15050D]">
                                  {day.label}
                                </span>
                              </label>
                              {!shift.enabled && (
                                <span className="text-[11px] font-medium text-[#8E7483]">
                                  Day off
                                </span>
                              )}
                            </div>

                            {shift.enabled && (
                              <div className="mt-2.5 flex items-center gap-2">
                                <input
                                  type="time"
                                  value={shift.start}
                                  onChange={(e) =>
                                    setScheduleDraft((prev) => ({
                                      ...prev,
                                      [day.key]: {...prev[day.key], start: e.target.value},
                                    }))
                                  }
                                  className="min-h-[38px] flex-1 rounded-xl border border-[#E2D6DE] px-2.5 font-mono text-xs tabular-nums"
                                />
                                <span className="text-xs text-[#6E5563]">to</span>
                                <input
                                  type="time"
                                  value={shift.end}
                                  onChange={(e) =>
                                    setScheduleDraft((prev) => ({
                                      ...prev,
                                      [day.key]: {...prev[day.key], end: e.target.value},
                                    }))
                                  }
                                  className="min-h-[38px] flex-1 rounded-xl border border-[#E2D6DE] px-2.5 font-mono text-xs tabular-nums"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="border-t border-[#F2E9EE] px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setDrawerStep(4)}
                    className="min-h-[46px] w-full rounded-xl bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: WhatsApp / SMS / Both + Optional Email Invite */}
            {drawerStep === 4 && (
              <form onSubmit={handleFinalSubmit} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#15050D]">
                        Send invite to join your team
                      </p>
                      <p className="text-[11px] text-[#6E5563]">
                        Onboard via WhatsApp, SMS, or both — email is optional.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={sendInviteEnabled}
                      onChange={(e) => setSendInviteEnabled(e.target.checked)}
                      className="h-5 w-5 accent-[#A80D47]"
                    />
                  </label>

                  {sendInviteEnabled && (
                    <div className="space-y-4">
                      {/* Channel Picker: WhatsApp | SMS | Both */}
                      <div>
                        <p className="text-xs font-semibold text-[#5A4250]">Invite via</p>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          {(
                            [
                              {id: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle},
                              {id: 'sms', label: 'SMS', Icon: MessageSquare},
                              {id: 'both', label: 'Both', Icon: Check},
                            ] as const
                          ).map(({id, label, Icon}) => {
                            const active = inviteChannel === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setInviteChannel(id)}
                                className={`flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? 'border-[#A80D47] bg-[#FDF5F8] text-[#A80D47]'
                                    : 'border-[#E6D7E0] bg-white text-[#5A4250] hover:border-[#C9AFC0]'
                                }`}
                              >
                                <Icon className="h-4 w-4" />
                                <span className="whitespace-nowrap">{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Mobile / WhatsApp Number (Primary) */}
                      <div>
                        <label className="text-xs font-semibold text-[#5A4250]">
                          <span className="text-[#A80D47]">*</span>{' '}
                          {inviteChannel === 'whatsapp'
                            ? 'WhatsApp number'
                            : inviteChannel === 'sms'
                              ? 'SMS mobile number'
                              : 'Mobile number (WhatsApp & SMS)'}
                        </label>
                        <div className="mt-1 flex items-center overflow-hidden rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] focus-within:border-[#A80D47] focus-within:bg-white">
                          <span className="border-r border-[#E2D6DE] px-3 py-2.5 font-mono text-xs font-semibold text-[#5A4250]">
                            +977
                          </span>
                          <input
                            type="tel"
                            value={mobilePhone}
                            onChange={(e) => setMobilePhone(e.target.value)}
                            placeholder="98XXXXXXXX"
                            className="min-h-[44px] w-full bg-transparent px-3 font-mono text-sm text-[#15050D] tabular-nums focus:outline-none"
                          />
                        </div>
                      </div>

                      {inviteChannel === 'both' && (
                        <div className="space-y-2">
                          <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#5A4250]">
                            <input
                              type="checkbox"
                              checked={useSeparateWhatsapp}
                              onChange={(e) => setUseSeparateWhatsapp(e.target.checked)}
                              className="h-3.5 w-3.5 accent-[#A80D47]"
                            />
                            <span>Use a different number for WhatsApp</span>
                          </label>
                          {useSeparateWhatsapp && (
                            <input
                              type="tel"
                              value={whatsappPhone}
                              onChange={(e) => setWhatsappPhone(e.target.value)}
                              placeholder="Separate WhatsApp number"
                              className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 font-mono text-xs tabular-nums focus:border-[#A80D47] focus:outline-none"
                            />
                          )}
                        </div>
                      )}

                      {/* Optional Email */}
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5A4250]">
                            <Mail className="h-3.5 w-3.5 text-[#7A5C6E]" />
                            <span>Email address</span>
                          </label>
                          <span className="text-[11px] font-medium text-[#7A5C6E]">Optional</span>
                        </div>
                        <input
                          type="email"
                          value={optionalEmail}
                          onChange={(e) => setOptionalEmail(e.target.value)}
                          placeholder="name@example.com (leave blank to skip)"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3.5 text-sm text-[#15050D] placeholder:text-[#9A8491] focus:border-[#A80D47] focus:outline-none"
                        />
                      </div>

                      {/* Message Preview */}
                      <div className="rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7A5C6E]">
                          Preview · {CHANNEL_LABELS[inviteChannel]}
                          {optionalEmail.trim() ? ' + Email' : ''}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#381C2B]">
                          {previewInviteText}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Role Picker (mirrors screenshots) */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#15050D]">Choose a role</p>
                    {ROLE_OPTIONS.map((role) => (
                      <label
                        key={role.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors ${
                          selectedRole === role.id ? 'border-[#A80D47] bg-[#FDF7FA]' : 'border-[#EFE2EA]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="teamRole"
                          checked={selectedRole === role.id}
                          onChange={() => setSelectedRole(role.id)}
                          className="mt-0.5 h-4 w-4 accent-[#A80D47]"
                        />
                        <div>
                          <p className="text-xs font-bold text-[#15050D]">{role.label}</p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#6E5563]">
                            {role.description}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>

                  {formErr && <p className="text-xs font-semibold text-[#B5134D]">{formErr}</p>}
                </div>

                <div className="border-t border-[#F2E9EE] px-6 py-4">
                  <button
                    type="submit"
                    className="min-h-[46px] w-full rounded-xl bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
                  >
                    {sendButtonLabel}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Invite Sent Receipt Modal (one-tap WhatsApp open & SMS copy) */}
      {sentReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 p-0 sm:items-center sm:p-4"
          onClick={() => setSentReceipt(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Invite sent"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-4 rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#15050D]">
                  Invite ready for {sentReceipt.memberName}
                </h3>
                <p className="mt-0.5 text-xs text-[#6E5563]">
                  Sent via {CHANNEL_LABELS[sentReceipt.channel]}
                  {sentReceipt.email ? ' + optional email' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSentReceipt(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-4 text-xs leading-relaxed text-[#2D1422]">
              {sentReceipt.message}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(sentReceipt.channel === 'whatsapp' || sentReceipt.channel === 'both') && (
                <a
                  href={`https://wa.me/977${normalizePhoneDigits(sentReceipt.whatsappPhone)}?text=${encodeURIComponent(sentReceipt.message)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#15803D] px-4 text-xs font-semibold text-white hover:bg-[#166534] whitespace-nowrap"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Open WhatsApp</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <button
                type="button"
                onClick={() => handleCopyText(sentReceipt.message, 'SMS invite text')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#E2D2DC] bg-white px-4 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] whitespace-nowrap cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy SMS text</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleCopyText(sentReceipt.inviteUrl, 'Invite link')}
              className="min-h-[40px] w-full rounded-full text-xs font-semibold text-[#A80D47] hover:bg-[#FDF5F8] cursor-pointer"
            >
              Copy join link
            </button>
          </div>
        </div>
      )}

      {/* Add Time Off Modal */}
      {timeOffOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 p-0 sm:items-center sm:p-4"
          onClick={() => setTimeOffOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Add time off"
        >
          <form
            onSubmit={handleSubmitTimeOff}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-sm space-y-4 rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#15050D]">Add time off</h3>
              <button
                type="button"
                onClick={() => setTimeOffOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5A4250]">Team member</label>
              <select
                value={toMemberId}
                onChange={(e) => setToMemberId(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-sm"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5A4250]">Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5A4250]">Reason</label>
              <input
                type="text"
                value={toReason}
                onChange={(e) => setToReason(e.target.value)}
                placeholder="Personal leave"
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-full bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
            >
              Save time off
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
