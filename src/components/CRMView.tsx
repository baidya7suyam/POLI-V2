import React, {useMemo, useState} from 'react';
import {
  Cake,
  CalendarPlus,
  Download,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Send,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Appointment,
  ClientRecord,
  IRDInvoice,
  NotificationChannel,
  NotificationLogEntry,
  NotificationType,
} from '../types';
import {formatDateShort, formatNpr, formatTimeNow} from '../data/studioData';

interface CRMViewProps {
  clients: ClientRecord[];
  appointments: Appointment[];
  invoices: IRDInvoice[];
  notificationLogs: NotificationLogEntry[];
  onAddClient: (client: Omit<ClientRecord, 'id' | 'createdAt'>) => {ok: boolean; error?: string};
  onUpdateClient: (clientId: string, patch: Partial<ClientRecord>) => void;
  onImportClients: (rows: Omit<ClientRecord, 'id' | 'createdAt'>[]) => number;
  onSendNotification: (entry: {
    refId: string;
    clientName: string;
    type: NotificationType;
    channel: NotificationChannel;
    message: string;
  }) => {ok: boolean; duplicate?: boolean};
  onBookForClient: (client: ClientRecord) => void;
}

type Segment = 'all' | 'vip' | 'inactive' | 'birthday';

// Ported validation rules from SGrappelli/pronto new-client-form.tsx
function validatePhone(phone: string): string | null {
  if (!phone.trim()) return 'Phone number is required';
  if (!/^[\d\s+\-()]+$/.test(phone)) return 'Please enter a valid phone number (digits only)';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return 'Phone number must be 7–15 digits';
  return null;
}

function validateBirthday(birthday: string): string | null {
  if (!birthday) return null;
  const d = new Date(`${birthday}T00:00:00`);
  if (Number.isNaN(d.getTime()) || d.getFullYear() < 1900 || d > new Date()) {
    return 'Please enter a valid birthday date';
  }
  return null;
}

function normalizeDigits(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

function isBirthdaySoon(birthday?: string, withinDays = 14): boolean {
  if (!birthday) return false;
  const parts = birthday.split('-');
  if (parts.length !== 3) return false;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const bday = new Date(now.getFullYear(), Number(parts[1]) - 1, Number(parts[2]));
  if (bday < now) bday.setFullYear(now.getFullYear() + 1);
  const diffDays = Math.ceil((bday.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= withinDays;
}

function daysSince(iso?: string): number {
  if (!iso) return 999;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 999;
  return Math.max(0, Math.floor((Date.now() - t) / (1000 * 60 * 60 * 24)));
}

export const CRMView: React.FC<CRMViewProps> = ({
  clients,
  appointments,
  invoices,
  notificationLogs,
  onAddClient,
  onUpdateClient,
  onImportClients,
  onSendNotification,
  onBookForClient,
}) => {
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<Segment>('all');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showAutomationLog, setShowAutomationLog] = useState(false);

  // Add client form state
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    whatsappNumber: '',
    birthday: '',
    tags: '',
    notes: '',
    preferredChannel: 'whatsapp' as NotificationChannel,
  });
  const [formError, setFormError] = useState('');

  // CSV import preview state
  const [csvText, setCsvText] = useState('');
  const [csvFeedback, setCsvFeedback] = useState('');

  // Compute live stats from completed invoices & appointments (Pronto 008_client_stats_trigger logic)
  const clientStats = useMemo(() => {
    const map = new Map<
      string,
      {
        visits: number;
        spent: number;
        lastVisitAt?: string;
        lastService?: string;
        clientAppts: Appointment[];
        clientInvoices: IRDInvoice[];
      }
    >();

    for (const c of clients) {
      const cPhone = normalizeDigits(c.phone);
      const cName = c.name.trim().toLowerCase();

      const cInv = invoices
        .filter(
          (inv) =>
            inv.status === 'active' &&
            ((inv.customerPhone && normalizeDigits(inv.customerPhone) === cPhone) ||
              inv.customerName.trim().toLowerCase() === cName)
        )
        .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));

      const cAppt = appointments
        .filter(
          (a) =>
            a.status !== 'cancelled' &&
            (normalizeDigits(a.customerPhone) === cPhone ||
              a.customerName.trim().toLowerCase() === cName)
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const spent = cInv.reduce((s, inv) => s + inv.grandTotalNpr, 0);
      const lastVisitAt = cInv[0]?.issuedAt || cAppt.find((a) => a.status === 'completed')?.createdAt;
      const lastService = cInv[0]?.lines[0]?.name || cAppt[0]?.serviceName;

      map.set(c.id, {
        visits: cInv.length || cAppt.filter((a) => a.status === 'completed').length,
        spent,
        lastVisitAt,
        lastService,
        clientAppts: cAppt,
        clientInvoices: cInv,
      });
    }
    return map;
  }, [appointments, clients, invoices]);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const c of clients) {
      for (const t of c.tags) s.add(t);
    }
    return Array.from(s).sort();
  }, [clients]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (q) {
        const hit =
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (tagFilter && !c.tags.includes(tagFilter)) return false;

      const st = clientStats.get(c.id);
      if (segment === 'vip') {
        return c.tags.some((t) => t.toLowerCase() === 'vip') || (st?.spent ?? 0) >= 2500;
      }
      if (segment === 'inactive') {
        const refDate = st?.lastVisitAt || c.createdAt;
        return daysSince(refDate) >= 30 || c.tags.some((t) => t.toLowerCase() === 'inactive');
      }
      if (segment === 'birthday') {
        return isBirthdaySoon(c.birthday, 30);
      }
      return true;
    });
  }, [clientStats, clients, search, segment, tagFilter]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Client name is required.');
      return;
    }
    const pErr = validatePhone(form.phone);
    if (pErr) {
      setFormError(pErr);
      return;
    }
    const bErr = validateBirthday(form.birthday);
    if (bErr) {
      setFormError(bErr);
      return;
    }
    const tags = form.tags
      ? form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const res = onAddClient({
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || undefined,
      whatsappNumber: form.whatsappNumber.trim() || undefined,
      birthday: form.birthday || undefined,
      tags,
      notes: form.notes.trim() || undefined,
      preferredChannel: form.preferredChannel,
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not add client.');
      return;
    }
    setForm({
      name: '',
      phone: '',
      email: '',
      whatsappNumber: '',
      birthday: '',
      tags: '',
      notes: '',
      preferredChannel: 'whatsapp',
    });
    setFormError('');
    setShowAddModal(false);
  };

  const handleCsvImport = () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setCsvFeedback('Paste CSV rows or load the sample template first.');
      return;
    }
    const startIdx = /^name\s*,/i.test(lines[0]) ? 1 : 0;
    const parsed: Omit<ClientRecord, 'id' | 'createdAt'>[] = [];
    for (let i = startIdx; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const [name, phone, email, birthday, tagsRaw, notes] = cols;
      if (!name || !phone) continue;
      parsed.push({
        name,
        phone,
        email: email || undefined,
        birthday: birthday || undefined,
        tags: tagsRaw ? tagsRaw.split(';').map((t) => t.trim()).filter(Boolean) : [],
        notes: notes || undefined,
        preferredChannel: 'whatsapp',
      });
    }
    const added = onImportClients(parsed);
    setCsvFeedback(`Imported ${added} new clients (${parsed.length - added} duplicates skipped).`);
    if (added > 0) setCsvText('');
  };

  const handleExportCsv = () => {
    const headers = ['Name', 'Phone', 'Email', 'Birthday', 'Tags', 'Visits', 'TotalSpentNPR', 'Notes'];
    const rows = clients.map((c) => {
      const st = clientStats.get(c.id);
      return [
        `"${c.name.replace(/"/g, '""')}"`,
        c.phone,
        c.email || '',
        c.birthday || '',
        `"${c.tags.join('; ')}"`,
        String(st?.visits ?? 0),
        String(st?.spent ?? 0),
        `"${(c.notes || '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `poli-crm-clients.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const triggerMessage = (
    client: ClientRecord,
    type: NotificationType,
    channel: NotificationChannel
  ) => {
    const msgMap: Record<NotificationType, string> = {
      confirm: `Hi ${client.name}, your booking with Poli Studio is confirmed!`,
      reminder_24h: `Hi ${client.name}, friendly reminder for your Poli Studio visit tomorrow.`,
      reminder_1h: `Hi ${client.name}, your Poli Studio appointment starts in 1 hour.`,
      thankyou: `Thank you for visiting Poli Studio, ${client.name}! We hope you love your mark.`,
      reactivation: `We miss you at Poli Studio, ${client.name}! Book this week and enjoy 10% off your return visit.`,
      birthday: `Happy Birthday ${client.name}! Celebrate at Poli Studio with a complimentary cuticle treatment.`,
      low_stock: 'Low stock alert.',
    };
    const msg = msgMap[type];
    onSendNotification({
      refId: client.id,
      clientName: client.name,
      type,
      channel,
      message: msg,
    });
    if (channel === 'whatsapp' && (client.whatsappNumber || client.phone)) {
      const digits = (client.whatsappNumber || `977${client.phone}`).replace(/\D/g, '');
      const url = `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
      // Open via synthetic anchor inside safe user click (avoiding window.open alerts)
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
  };

  const summaryCounts = useMemo(() => {
    let vip = 0;
    let inactive = 0;
    let bdays = 0;
    for (const c of clients) {
      const st = clientStats.get(c.id);
      if (c.tags.some((t) => t.toLowerCase() === 'vip') || (st?.spent ?? 0) >= 2500) vip++;
      if (daysSince(st?.lastVisitAt || c.createdAt) >= 30 || c.tags.some((t) => t.toLowerCase() === 'inactive')) inactive++;
      if (isBirthdaySoon(c.birthday, 30)) bdays++;
    }
    return {all: clients.length, vip, inactive, birthday: bdays};
  }, [clientStats, clients]);

  return (
    <div className="animate-fade-soft space-y-5 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#1D0814]">
            Clients CRM
          </h1>
          <p className="mt-0.5 text-xs text-[#7A5C6E]">
            Live visit stats, notes, CSV import, and automated WhatsApp / Viber / Telegram reminders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAutomationLog((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#EFE2EA] bg-white px-3.5 text-xs font-semibold text-[#5E3A50] hover:bg-[#FFF5F9] cursor-pointer whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5 text-[#C21459]" />
            <span>Message log ({notificationLogs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#EFE2EA] bg-white px-3.5 text-xs font-semibold text-[#360725] hover:bg-[#FAF6F8] cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#EFE2EA] bg-white px-3.5 text-xs font-semibold text-[#360725] hover:bg-[#FAF6F8] cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#A80D47] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#890939] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add client</span>
          </button>
        </div>
      </div>

      {/* Segments + Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex overflow-x-auto pb-0.5">
          <div className="inline-flex rounded-full border border-[#EFE2EA] bg-white p-1">
            {(
              [
                {id: 'all', label: `All (${summaryCounts.all})`},
                {id: 'vip', label: `VIP (${summaryCounts.vip})`},
                {id: 'inactive', label: `Inactive 30d+ (${summaryCounts.inactive})`},
                {id: 'birthday', label: `Birthdays (${summaryCounts.birthday})`},
              ] as {id: Segment; label: string}[]
            ).map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSegment(seg.id)}
                className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  segment === seg.id ? 'bg-[#A80D47] text-white' : 'text-[#5E3A50] hover:text-[#230418]'
                }`}
              >
                {seg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7080]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email..."
            className="min-h-[40px] w-full rounded-full border border-[#EFE2EA] bg-white pl-9 pr-4 text-xs text-[#230418] focus:border-[#DF1669] focus:outline-none"
          />
        </div>
      </div>

      {/* Tag filter row */}
      {allTags.length > 0 && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-xs">
          <span className="text-[#7A5C6E] shrink-0">Tags:</span>
          {tagFilter && (
            <button
              type="button"
              onClick={() => setTagFilter('')}
              className="rounded-full bg-[#230418] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              Clear ×
            </button>
          )}
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setTagFilter(tagFilter === tag ? '' : tag)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tagFilter === tag
                  ? 'bg-[#A80D47] text-white'
                  : 'bg-[#F3EAF0] text-[#5E3A50] hover:bg-[#E7D8E2]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {/* Optional Notification Log Panel */}
      {showAutomationLog && (
        <section className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white">
          <div className="flex items-center justify-between border-b border-[#F4ECF1] px-5 py-3">
            <h2 className="font-display text-sm font-bold text-[#1E0815]">
              Automated reminder log (duplicate-guarded)
            </h2>
            <button
              type="button"
              onClick={() => setShowAutomationLog(false)}
              className="text-xs font-semibold text-[#C21459] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="max-h-56 divide-y divide-[#F5EDF2] overflow-y-auto">
            {notificationLogs.map((log) => (
              <div key={log.id} className="flex items-start justify-between gap-3 px-5 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#1E0815]">
                    {log.clientName}{' '}
                    <span className="font-normal text-[#7A5C6E]">
                      · {log.type} via {log.channel}
                    </span>
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#5E3A50]">{log.message}</p>
                </div>
                <span className="font-mono text-[11px] text-[#7A5C6E] shrink-0 tabular-nums">
                  {formatTimeNow(log.sentAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Client Directory Table (Pronto-structured columns) */}
      <div className="overflow-hidden rounded-3xl border border-[#EFE2EA] bg-white shadow-[0_8px_30px_-18px_rgba(116,16,66,0.12)]">
        {filteredClients.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-display text-base font-bold text-[#1E0815]">No matching clients</p>
            <p className="mt-1 text-xs text-[#7A5C6E]">
              Try clearing your search filter or add a new client record.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F2E9EF] bg-[#FCFAFB] text-[11px] font-semibold text-[#7A5C6E]">
                  <th className="px-5 py-3">Client</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="hidden px-4 py-3 md:table-cell">Tags</th>
                  <th className="hidden px-4 py-3 xl:table-cell">Last service</th>
                  <th className="hidden px-4 py-3 text-right lg:table-cell">Visits</th>
                  <th className="px-4 py-3 text-right">Spent</th>
                  <th className="hidden px-5 py-3 text-right md:table-cell">Last visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EDF2]">
                {filteredClients.map((client) => {
                  const st = clientStats.get(client.id);
                  const bdaySoon = isBirthdaySoon(client.birthday, 14);
                  return (
                    <tr
                      key={client.id}
                      onClick={() => setSelectedClientId(client.id)}
                      className="cursor-pointer transition-colors hover:bg-[#FFF7FA]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFE6F0] font-display text-xs font-bold text-[#A80D47]">
                            {client.name
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((n) => n[0])
                              .join('')
                              .toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 font-semibold text-[#1E0815]">
                              <span>{client.name}</span>
                              {bdaySoon && (
                                <Cake className="h-3.5 w-3.5 text-[#D91B60]" aria-label="Birthday soon" />
                              )}
                            </p>
                            <p className="truncate text-[11px] text-[#7A5C6E]">
                              Prefers {client.preferredChannel}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[#5E3A50]">
                        <p className="flex items-center gap-1 font-mono tabular-nums">
                          <Phone className="h-3 w-3 text-[#9C7F90]" />
                          <span>{client.phone}</span>
                        </p>
                        {client.email && (
                          <p className="mt-0.5 hidden items-center gap-1 text-[11px] text-[#7A5C6E] sm:flex">
                            <Mail className="h-3 w-3" />
                            <span>{client.email}</span>
                          </p>
                        )}
                      </td>
                      <td className="hidden px-4 py-3.5 text-[11px] text-[#5E3A50] md:table-cell">
                        {client.tags.length > 0 ? client.tags.join(' · ') : '—'}
                      </td>
                      <td className="hidden px-4 py-3.5 text-[#5E3A50] xl:table-cell">
                        {st?.lastService || '—'}
                      </td>
                      <td className="hidden px-4 py-3.5 text-right font-mono font-semibold text-[#230418] tabular-nums lg:table-cell">
                        {st?.visits ?? 0}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-[#1E0815] tabular-nums">
                        {formatNpr(st?.spent ?? 0)}
                      </td>
                      <td className="hidden px-5 py-3.5 text-right text-[#7A5C6E] tabular-nums md:table-cell">
                        {st?.lastVisitAt ? formatDateShort(st.lastVisitAt.slice(0, 10)) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Client Detail Drawer (Pronto client-detail-view.tsx style) */}
      {selectedClient && (
        <ClientDetailDrawer
          key={selectedClient.id}
          client={selectedClient}
          stats={clientStats.get(selectedClient.id)}
          notificationLogs={notificationLogs.filter((l) => l.refId === selectedClient.id)}
          onClose={() => setSelectedClientId(null)}
          onUpdate={(patch) => onUpdateClient(selectedClient.id, patch)}
          onSend={(type, channel) => triggerMessage(selectedClient, type, channel)}
          onBook={() => {
            setSelectedClientId(null);
            onBookForClient(selectedClient);
          }}
        />
      )}

      {/* Add Client Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#230418]/45 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setShowAddModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddSubmit}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up max-h-[92vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#1E0815]">
                <UserPlus className="h-4 w-4 text-[#C21459]" />
                <span>Add new client</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7A5C6E] hover:bg-[#F5EFF3] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({...f, name: e.target.value}))}
              placeholder="Full name *"
              className="min-h-[42px] w-full rounded-xl border border-[#E0D3DB] px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm((f) => ({...f, phone: e.target.value}))}
                placeholder="Phone (98XXXXXXXX) *"
                className="min-h-[42px] rounded-xl border border-[#E0D3DB] px-3 font-mono text-xs tabular-nums"
              />
              <input
                type="tel"
                value={form.whatsappNumber}
                onChange={(e) => setForm((f) => ({...f, whatsappNumber: e.target.value}))}
                placeholder="WhatsApp (optional)"
                className="min-h-[42px] rounded-xl border border-[#E0D3DB] px-3 font-mono text-xs tabular-nums"
              />
            </div>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({...f, email: e.target.value}))}
              placeholder="Email address"
              className="min-h-[42px] w-full rounded-xl border border-[#E0D3DB] px-3.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-medium text-[#7A5C6E]">Birthday</label>
                <input
                  type="date"
                  value={form.birthday}
                  onChange={(e) => setForm((f) => ({...f, birthday: e.target.value}))}
                  className="mt-0.5 min-h-[40px] w-full rounded-xl border border-[#E0D3DB] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[#7A5C6E]">Reminder channel</label>
                <select
                  value={form.preferredChannel}
                  onChange={(e) =>
                    setForm((f) => ({...f, preferredChannel: e.target.value as NotificationChannel}))
                  }
                  className="mt-0.5 min-h-[40px] w-full rounded-xl border border-[#E0D3DB] bg-white px-2.5 text-xs"
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="viber">Viber</option>
                  <option value="telegram">Telegram</option>
                  <option value="email">Email</option>
                </select>
              </div>
            </div>
            <input
              type="text"
              value={form.tags}
              onChange={(e) => setForm((f) => ({...f, tags: e.target.value}))}
              placeholder="Tags (comma-separated, e.g. VIP, Gel Nails)"
              className="min-h-[42px] w-full rounded-xl border border-[#E0D3DB] px-3.5 text-xs"
            />
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({...f, notes: e.target.value}))}
              placeholder="Salon notes (formula, shade preference, sensitivity)"
              className="w-full rounded-xl border border-[#E0D3DB] px-3.5 py-2.5 text-xs"
            />
            {formError && <p className="text-xs font-semibold text-[#B5134D]">{formError}</p>}
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-full bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
            >
              Save client profile
            </button>
          </form>
        </div>
      )}

      {/* CSV Import Modal */}
      {showImportModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#230418]/45 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setShowImportModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-lg space-y-3.5 rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#1E0815]">
                Import clients via CSV
              </h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7A5C6E] hover:bg-[#F5EFF3] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-[#6C5363]">
              Format: <code className="font-mono">name,phone,email,birthday,tags(;),notes</code>. Duplicate phone numbers are automatically skipped.
            </p>
            <button
              type="button"
              onClick={() =>
                setCsvText(
                  'name,phone,email,birthday,tags,notes\nBina Maharjan,9841554433,bina@example.com,1997-04-12,VIP;Lash Lift,Prefers natural curl\nPratiksha KC,9808112299,pratiksha@example.com,1995-10-03,New;Nails,French tip fan'
                )
              }
              className="text-xs font-semibold text-[#C21459] hover:underline cursor-pointer"
            >
              Load sample CSV rows
            </button>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Paste CSV rows here..."
              className="w-full rounded-xl border border-[#E0D3DB] p-3 font-mono text-[11px]"
            />
            {csvFeedback && <p className="text-xs font-semibold text-[#2E8538]">{csvFeedback}</p>}
            <button
              type="button"
              onClick={handleCsvImport}
              className="min-h-[44px] w-full rounded-full bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
            >
              Import &amp; deduplicate
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface ClientDetailDrawerProps {
  client: ClientRecord;
  stats?: {
    visits: number;
    spent: number;
    lastVisitAt?: string;
    lastService?: string;
    clientAppts: Appointment[];
    clientInvoices: IRDInvoice[];
  };
  notificationLogs: NotificationLogEntry[];
  onClose: () => void;
  onUpdate: (patch: Partial<ClientRecord>) => void;
  onSend: (type: NotificationType, channel: NotificationChannel) => void;
  onBook: () => void;
}

const ClientDetailDrawer: React.FC<ClientDetailDrawerProps> = ({
  client,
  stats,
  notificationLogs,
  onClose,
  onUpdate,
  onSend,
  onBook,
}) => {
  const [notes, setNotes] = useState(client.notes || '');
  const [saved, setSaved] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#230418]/40 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-drawer-in flex h-full w-full max-w-md flex-col overflow-hidden bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#F2E9EF] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1E0815]">{client.name}</h2>
            <p className="font-mono text-xs text-[#7A5C6E] tabular-nums">
              {client.phone} {client.email ? `· ${client.email}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7A5C6E] hover:bg-[#F5EFF3] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-xs">
          {/* Live KPI Stats */}
          <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-[#FDF5F9] p-3.5 text-center">
            <div>
              <p className="text-[11px] text-[#7A5C6E]">Visits</p>
              <p className="mt-0.5 font-display text-lg font-extrabold text-[#1E0815] tabular-nums">
                {stats?.visits ?? 0}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#7A5C6E]">Total spent</p>
              <p className="mt-0.5 font-mono text-sm font-extrabold text-[#A80D47] tabular-nums">
                {formatNpr(stats?.spent ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#7A5C6E]">Last visit</p>
              <p className="mt-0.5 text-xs font-semibold text-[#230418]">
                {stats?.lastVisitAt ? formatDateShort(stats.lastVisitAt.slice(0, 10)) : 'New'}
              </p>
            </div>
          </div>

          {/* Omnichannel Triggers (Pronto WhatsApp/Viber/Telegram/Email) */}
          <div className="space-y-2">
            <p className="font-display text-xs font-bold text-[#1E0815]">
              Send automated message ({client.preferredChannel})
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSend('reminder_24h', client.preferredChannel)}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#4C9B36] text-xs font-semibold text-white hover:bg-[#3A7A28] cursor-pointer"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>24h reminder</span>
              </button>
              <button
                type="button"
                onClick={() => onSend('thankyou', client.preferredChannel)}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#EFE2EA] text-xs font-semibold text-[#360725] hover:bg-[#FAF6F8] cursor-pointer"
              >
                <span>Post-visit thanks</span>
              </button>
              <button
                type="button"
                onClick={() => onSend('reactivation', client.preferredChannel)}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#EFE2EA] text-xs font-semibold text-[#360725] hover:bg-[#FAF6F8] cursor-pointer"
              >
                <span>30d reactivation</span>
              </button>
              <button
                type="button"
                onClick={() => onSend('birthday', client.preferredChannel)}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#EFE2EA] text-xs font-semibold text-[#C21459] hover:bg-[#FFF5F9] cursor-pointer"
              >
                <Cake className="h-3.5 w-3.5" />
                <span>Birthday greeting</span>
              </button>
            </div>
          </div>

          {/* Internal Salon Notes (keeps knowledge with Poli Studio, not individual staff) */}
          <div className="space-y-2">
            <label htmlFor="crm-notes" className="block font-display text-xs font-bold text-[#1E0815]">
              Shared studio notes (brand-owned)
            </label>
            <textarea
              id="crm-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Formula, shade preference, allergy, conversation notes..."
              className="w-full rounded-xl border border-[#E0D3DB] p-3 text-xs text-[#230418]"
            />
            <button
              type="button"
              onClick={() => {
                onUpdate({notes});
                setSaved(true);
                window.setTimeout(() => setSaved(false), 1800);
              }}
              className="min-h-[36px] rounded-full bg-[#230418] px-4 text-xs font-semibold text-white cursor-pointer"
            >
              {saved ? 'Notes saved' : 'Save notes'}
            </button>
          </div>

          {/* Recent IRD Invoices */}
          <div className="space-y-2">
            <p className="font-display text-xs font-bold text-[#1E0815]">Purchase history</p>
            {(stats?.clientInvoices.length ?? 0) === 0 ? (
              <p className="text-[11px] text-[#7A5C6E]">No completed invoices yet.</p>
            ) : (
              <div className="space-y-2">
                {stats?.clientInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-xl border border-[#F2E9EF] p-3"
                  >
                    <div>
                      <p className="font-semibold text-[#1E0815]">{inv.lines[0]?.name}</p>
                      <p className="font-mono text-[10px] text-[#7A5C6E]">{inv.invoiceNumber}</p>
                    </div>
                    <span className="font-mono font-bold tabular-nums">
                      {formatNpr(inv.grandTotalNpr)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dispatched Message Log for this client */}
          {notificationLogs.length > 0 && (
            <div className="space-y-2">
              <p className="font-display text-xs font-bold text-[#1E0815]">Sent reminders</p>
              <div className="space-y-1.5">
                {notificationLogs.map((l) => (
                  <p key={l.id} className="rounded-xl bg-[#FAF8FA] p-2.5 text-[11px] text-[#5E3A50]">
                    <strong className="text-[#1E0815]">{l.type}</strong> via {l.channel} ·{' '}
                    {formatTimeNow(l.sentAt)}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[#F2E9EF] p-4">
          <button
            type="button"
            onClick={onBook}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
          >
            <CalendarPlus className="h-4 w-4" />
            <span>Book appointment for {client.name.split(' ')[0]}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
