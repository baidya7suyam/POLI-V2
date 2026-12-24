import React, {useState} from 'react';
import {
  ChevronDown,
  Eye,
  FileText,
  Pencil,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import {
  AdvancePercent,
  ClientConsentRecord,
  ConsentFormKind,
  ConsentFormTemplate,
  ServiceItem,
  StudioSettings,
} from '../types';
import {ConsentIntakeModal} from './ConsentIntakeModal';
import {SmsGatewaySettingsPanel} from './SmsGatewaySettingsPanel';

type SettingsSection = 'business' | 'bookings' | 'payments' | 'sales' | 'forms' | 'sms';

interface SettingsViewProps {
  settings: StudioSettings;
  services: ServiceItem[];
  forms: ConsentFormTemplate[];
  consentRecords: ClientConsentRecord[];
  onUpdateSettings: (patch: Partial<StudioSettings>, label: string) => void;
  onSaveForm: (form: ConsentFormTemplate) => void;
  onNotify: (msg: string) => void;
}

const TEMPLATE_PRESETS: {
  kind: ConsentFormKind;
  title: string;
  desc: string;
  healthFields: string[];
  treatmentFields: string[];
  mediaFields: string[];
  generalFields: string[];
}[] = [
  {
    kind: 'blank',
    title: 'Start from blank',
    desc: 'Build a custom intake form for your studio.',
    healthFields: ['Allergies'],
    treatmentFields: [],
    mediaFields: [],
    generalFields: ['Signature'],
  },
  {
    kind: 'media',
    title: 'Media consent',
    desc: 'Before & after photos for Instagram or portfolio.',
    healthFields: [],
    treatmentFields: [],
    mediaFields: ['Photo permission', 'Video & reels permission', 'Signature'],
    generalFields: ['Accurate info', 'Signature'],
  },
  {
    kind: 'treatment',
    title: 'Treatment consent',
    desc: 'Patch tests, skin history, and aftercare confirmation.',
    healthFields: ['Allergies', 'Pregnancy', 'Medical conditions', 'Medication'],
    treatmentFields: ['Patch test status', 'Aftercare acknowledged', 'Contraindications'],
    mediaFields: [],
    generalFields: ['Liability acknowledgment', 'Treatment agreement', 'Signature'],
  },
  {
    kind: 'general',
    title: 'General consent',
    desc: 'Complete check-in intake & liability waiver for all guests.',
    healthFields: ['Allergies', 'Pregnancy', 'Medical conditions', 'Medication'],
    treatmentFields: ['Patch test status', 'Aftercare acknowledged'],
    mediaFields: ['Portfolio photos (optional)'],
    generalFields: [
      'Accurate info',
      'Liability acknowledgment',
      'Treatment agreement',
      'Health record storage',
      'Signature',
    ],
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  services,
  forms,
  consentRecords,
  onUpdateSettings,
  onSaveForm,
  onNotify,
}) => {
  const [section, setSection] = useState<SettingsSection>('business');
  const [activeEditor, setActiveEditor] = useState<string | null>(null);
  const [draft, setDraft] = useState<StudioSettings>(settings);

  // Forms flow state
  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);
  const [pendingKind, setPendingKind] = useState<ConsentFormKind | null>(null);
  const [appliesServiceIds, setAppliesServiceIds] = useState<string[]>(() =>
    services.map((s) => s.id)
  );
  const [editingFormId, setEditingFormId] = useState<string | null>(null);
  const [previewForm, setPreviewForm] = useState<ConsentFormTemplate | null>(null);
  const [expandedCat, setExpandedCat] = useState<Record<string, boolean>>({});

  const openEditor = (key: string) => {
    setDraft(settings);
    setActiveEditor(key);
  };

  const commitEditor = (label: string, patch: Partial<StudioSettings>) => {
    onUpdateSettings(patch, label);
    setActiveEditor(null);
  };

  const startFormFromTemplate = (kind: ConsentFormKind) => {
    setPendingKind(kind);
    setAppliesServiceIds(services.map((s) => s.id));
    setTemplateDrawerOpen(false);
  };

  const saveNewForm = () => {
    if (!pendingKind) return;
    const preset = TEMPLATE_PRESETS.find((t) => t.kind === pendingKind) || TEMPLATE_PRESETS[3];
    const created: ConsentFormTemplate = {
      id: `form-${Date.now()}`,
      title: preset.kind === 'blank' ? 'Custom consent form' : preset.title,
      kind: preset.kind,
      status: 'active',
      appliesToServiceIds: appliesServiceIds,
      clientInfoFields: ['First name', 'Last name', 'Date of birth', 'Phone number'],
      healthInfoFields: preset.healthFields,
      treatmentConsentFields: preset.treatmentFields,
      mediaConsentFields: preset.mediaFields,
      generalConsentFields: preset.generalFields,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    onSaveForm(created);
    setPendingKind(null);
    setEditingFormId(created.id);
    onNotify(`${created.title} created & active at check-in`);
  };

  const editingForm = forms.find((f) => f.id === editingFormId) || null;

  const servicesByCat = services.reduce<Record<string, {label: string; items: ServiceItem[]}>>(
    (acc, svc) => {
      if (!acc[svc.category]) {
        acc[svc.category] = {label: svc.categoryLabel, items: []};
      }
      acc[svc.category].items.push(svc);
      return acc;
    },
    {}
  );

  const navItems: {id: SettingsSection; label: string}[] = [
    {id: 'business', label: 'Business'},
    {id: 'bookings', label: 'Bookings'},
    {id: 'payments', label: 'Payments'},
    {id: 'sales', label: 'Sales'},
    {id: 'forms', label: 'Forms'},
    {id: 'sms', label: 'SMS Gateway'},
  ];

  const renderRow = (title: string, desc: string, editorKey: string) => (
    <button
      key={editorKey}
      type="button"
      onClick={() => openEditor(editorKey)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[#EFE2EA] bg-white px-5 py-4 text-left transition-colors hover:border-[#D9BDCE] cursor-pointer"
    >
      <div className="min-w-0">
        <p className="font-display text-sm font-bold text-[#15050D]">{title}</p>
        <p className="mt-0.5 truncate text-xs text-[#6E5563]">{desc}</p>
      </div>
      <Pencil className="h-4 w-4 shrink-0 text-[#A80D47]" />
    </button>
  );

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.035em] text-[#15050D] sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[#6E5563]">
            Configure business rules, payments, receipts, and check-in consent forms.
          </p>
        </div>

        {section === 'forms' && !editingForm && (
          <button
            type="button"
            onClick={() => setTemplateDrawerOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#A80D47] px-5 text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        )}

        {section === 'forms' && editingForm && (
          <button
            type="button"
            onClick={() => setPreviewForm(editingForm)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#A80D47] px-5 text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
          >
            <Eye className="h-4 w-4" />
            <span>Preview</span>
          </button>
        )}
      </div>

      {/* Main White Card Container mirroring screenshots */}
      <div className="grid grid-cols-1 gap-6 rounded-3xl border border-[#EFE2EA] bg-white p-5 sm:p-6 lg:grid-cols-12">
        {/* Inner Left Rail */}
        <aside className="flex gap-1 overflow-x-auto border-b border-[#F2E9EE] pb-3 lg:col-span-3 lg:flex-col lg:border-b-0 lg:border-r lg:pb-0 lg:pr-4">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setEditingFormId(null);
                }}
                className={`relative flex min-h-[40px] shrink-0 items-center px-3.5 text-left text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-[#A80D47]' : 'text-[#5A4250] hover:text-[#15050D]'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-[#A80D47] lg:bottom-2 lg:left-auto lg:right-[-17px] lg:top-2 lg:h-auto lg:w-[2.5px]" />
                )}
              </button>
            );
          })}
        </aside>

        {/* Right Section Content */}
        <div className="space-y-3 lg:col-span-9 lg:pl-2">
          {section === 'business' && (
            <>
              {renderRow(
                'Business Details',
                `${settings.businessName} · ${settings.address}, ${settings.city}`,
                'business_details'
              )}
              {renderRow('Opening Hours', settings.openingHoursLabel, 'opening_hours')}
              {renderRow(
                'Branding',
                `Primary color ${settings.brandColor} · ${settings.branchName}`,
                'branding'
              )}
              {renderRow(
                'Online Profiles',
                `${settings.instagramUrl || 'Add Instagram'} · ${settings.websiteUrl || 'Add website'}`,
                'online_profiles'
              )}
              {renderRow(
                'Preferences',
                `Language: ${settings.language} · Region: Nepal (NPR)`,
                'preferences'
              )}
            </>
          )}

          {section === 'bookings' && (
            <>
              {renderRow(
                'Booking policy',
                `${settings.depositPercent}% advance deposit · ${settings.holdMinutes}-min hold`,
                'booking_policy'
              )}
              {renderRow(
                'Time restrictions',
                `Book at least ${settings.minAdvanceHours} hrs ahead · up to ${settings.maxAdvanceMonths} months`,
                'time_restrictions'
              )}
              {renderRow(
                'Time slots',
                `Every ${settings.slotIntervalMin} minutes on calendar & online booking`,
                'time_slots'
              )}
              {renderRow(
                'Ratings',
                settings.showTeamRatings
                  ? 'Team ratings shown on online booking'
                  : 'Team ratings hidden',
                'ratings'
              )}
              {renderRow(
                'Custom fields',
                settings.customBookingField || 'Ask clients for extra notes online',
                'custom_fields'
              )}
              {renderRow(
                'Online booking fees',
                settings.bookingFeePercent > 0
                  ? `Clients cover ${settings.bookingFeePercent}% booking fee`
                  : 'No extra booking fee charged to clients',
                'booking_fees'
              )}
              {renderRow('Policy page', settings.policySummary, 'policy_page')}
              {renderRow(
                'Appointment handling',
                settings.allowPastEdit
                  ? 'Past appointments editable by owner/manager'
                  : 'Past appointments locked after completion',
                'appointment_handling'
              )}
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] px-5 py-4">
                <div>
                  <p className="font-display text-sm font-bold text-[#15050D]">
                    Require consent form at check-in
                  </p>
                  <p className="mt-0.5 text-xs text-[#6E5563]">
                    Receptionists capture consent once and repeat guests only update new changes.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.requireConsentAtCheckin}
                  onChange={(e) =>
                    onUpdateSettings(
                      {requireConsentAtCheckin: e.target.checked},
                      'Check-in consent rule'
                    )
                  }
                  className="h-5 w-5 accent-[#A80D47]"
                />
              </label>
            </>
          )}

          {section === 'payments' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#15050D]">
                  Payment providers
                </h2>
                <p className="mt-0.5 text-xs text-[#6E5563]">
                  Accept payments from your clients, in-store and online.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col justify-between rounded-2xl border border-[#EFE2EA] p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#60BB46] font-display text-lg font-extrabold text-white">
                      e
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-[#15050D]">eSewa</p>
                      <p className="mt-0.5 text-xs text-[#6E5563]">
                        Mobile wallet, QR codes and app payments
                      </p>
                      {settings.esewaEnabled && (
                        <p className="mt-1 font-mono text-[11px] font-medium text-[#15803D] tabular-nums">
                          Connected · {settings.esewaId}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditor('esewa')}
                    className="mt-5 min-h-[40px] w-full rounded-xl border border-[#A80D47] text-xs font-semibold text-[#A80D47] transition-colors hover:bg-[#FDF5F8] cursor-pointer"
                  >
                    {settings.esewaEnabled ? 'Manage' : 'Set Up'}
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-[#EFE2EA] p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#15050D] font-display text-xs font-extrabold text-white">
                      QR
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-[#15050D]">Fonepay QR</p>
                      <p className="mt-0.5 text-xs text-[#6E5563]">
                        Interbank instant QR settlement across Nepal
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings(
                        {fonepayEnabled: !settings.fonepayEnabled},
                        'Fonepay QR status'
                      )
                    }
                    className="mt-5 min-h-[40px] w-full rounded-xl border border-[#E2D2DC] text-xs font-semibold text-[#15050D] hover:border-[#A80D47] cursor-pointer"
                  >
                    {settings.fonepayEnabled ? 'Active · Disable' : 'Enable Fonepay'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === 'sales' && (
            <>
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#EFE2EA] bg-white px-5 py-4">
                <div>
                  <p className="font-display text-sm font-bold text-[#15050D]">Gift cards</p>
                  <p className="mt-0.5 text-xs text-[#6E5563]">
                    {settings.giftCardsEnabled
                      ? 'Clients can buy and redeem digital gift cards.'
                      : "Clients can't buy gift cards yet."}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.giftCardsEnabled}
                  onChange={(e) =>
                    onUpdateSettings({giftCardsEnabled: e.target.checked}, 'Gift cards')
                  }
                  className="h-5 w-5 accent-[#A80D47]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#EFE2EA] bg-white px-5 py-4">
                <div>
                  <p className="font-display text-sm font-bold text-[#15050D]">Tips</p>
                  <p className="mt-0.5 text-xs text-[#6E5563]">
                    {settings.tipsEnabled
                      ? 'Clients can add tips at POS checkout.'
                      : "Clients can't add tips yet."}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.tipsEnabled}
                  onChange={(e) => onUpdateSettings({tipsEnabled: e.target.checked}, 'Tips')}
                  className="h-5 w-5 accent-[#A80D47]"
                />
              </label>

              {renderRow(
                'Receipt printer',
                `Print dialog · ${settings.receiptWidthMm} mm thermal paper`,
                'receipt_printer'
              )}
            </>
          )}

          {section === 'forms' && !editingForm && (
            <div className="space-y-6">
              {forms.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2D2DC] py-14 text-center">
                  <FileText className="h-10 w-10 text-[#C4AEB9]" />
                  <p className="mt-3 font-display text-base font-bold text-[#15050D]">
                    Add your first form
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#6E5563]">
                    Collect intake details, health information, and treatment consent at check-in.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTemplateDrawerOpen(true)}
                    className="mt-4 min-h-[42px] rounded-xl bg-[#A80D47] px-5 text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
                  >
                    Create form
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {forms.map((form) => (
                    <div
                      key={form.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EFE2EA] bg-white px-5 py-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2">
                          <p className="font-display text-sm font-bold text-[#15050D]">
                            {form.title}
                          </p>
                          <span className="text-xs text-[#9C8693]" aria-hidden="true">·</span>
                          <span
                            className={`text-xs font-semibold ${
                              form.status === 'active' ? 'text-[#15803D]' : 'text-[#B45309]'
                            }`}
                          >
                            {form.status === 'active' ? 'Active' : 'Draft'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#6E5563]">
                          Applies to:{' '}
                          {form.appliesToServiceIds.length === services.length
                            ? 'all services'
                            : `${form.appliesToServiceIds.length} services`}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewForm(form)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#E5D5DF] px-3.5 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingFormId(form.id)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#15050D] px-3.5 text-xs font-semibold text-white hover:bg-[#A80D47] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Saved Customer Consent History (repeat guests!) */}
              <div className="pt-2">
                <h2 className="font-display text-sm font-bold text-[#15050D]">
                  Saved customer consents ({consentRecords.length})
                </h2>
                <p className="mt-0.5 text-xs text-[#6E5563]">
                  Returning guests load these automatically at check-in so they only update new
                  changes.
                </p>

                <div className="mt-3 divide-y divide-[#F4ECF0] rounded-2xl border border-[#EFE2EA]">
                  {consentRecords.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#6E5563]">
                      No signed consents recorded yet.
                    </p>
                  ) : (
                    consentRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5"
                      >
                        <div>
                          <p className="font-display text-xs font-bold text-[#15050D]">
                            {rec.firstName} {rec.lastName}
                            <span className="ml-2 font-mono font-normal text-[#7A5C6E] tabular-nums">
                              {rec.phone}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#6E5563]">
                            Allergies: {rec.allergies || 'None'} · Visit #{rec.visitCount} · Signed{' '}
                            {new Date(rec.signedAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-[#15803D]">
                          Saved for next visit
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Individual Consent Form Content Editor */}
          {section === 'forms' && editingForm && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setEditingFormId(null)}
                className="text-xs font-semibold text-[#A80D47] hover:underline cursor-pointer"
              >
                &lt; Back to Forms
              </button>

              <div className="rounded-2xl border border-[#EFE2EA] px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-bold text-[#15050D]">
                      {editingForm.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6E5563]">
                      Applies to:{' '}
                      {editingForm.appliesToServiceIds.length === services.length
                        ? 'all services'
                        : `${editingForm.appliesToServiceIds.length} services`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveForm({
                        ...editingForm,
                        status: editingForm.status === 'active' ? 'draft' : 'active',
                      })
                    }
                    className="rounded-full border border-[#E2D2DC] px-3 py-1 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] cursor-pointer"
                  >
                    {editingForm.status === 'active' ? 'Active' : 'Draft · Activate'}
                  </button>
                </div>
              </div>

              <h3 className="font-display text-xs font-bold text-[#15050D]">Form content</h3>

              <div className="divide-y divide-[#F4ECF0] rounded-2xl border border-[#EFE2EA]">
                {[
                  {label: 'Client information', fields: editingForm.clientInfoFields},
                  {label: 'Health information', fields: editingForm.healthInfoFields},
                  {label: 'Treatment consent', fields: editingForm.treatmentConsentFields},
                  {label: 'Media consent', fields: editingForm.mediaConsentFields},
                  {label: 'General consent', fields: editingForm.generalConsentFields},
                ].map((block) => (
                  <div key={block.label} className="px-5 py-4">
                    <p className="text-xs font-bold text-[#15050D]">{block.label}</p>
                    <p className="mt-1 text-xs text-[#6E5563]">
                      {block.fields.length > 0 ? block.fields.join(' · ') : 'No fields selected'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'sms' && (
            <SmsGatewaySettingsPanel onNotify={onNotify} />
          )}
        </div>
      </div>

      {/* Right Slide-Over Settings Editor */}
      {activeEditor && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#15050D]/55"
          onClick={() => setActiveEditor(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-drawer-in flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F2E9EE] px-6 py-4">
              <h3 className="font-display text-base font-bold text-[#15050D]">
                {activeEditor === 'receipt_printer' && 'Receipt printer'}
                {activeEditor === 'esewa' && 'eSewa payment setup'}
                {activeEditor === 'business_details' && 'Business Details'}
                {activeEditor === 'opening_hours' && 'Opening Hours'}
                {activeEditor === 'branding' && 'Branding'}
                {activeEditor === 'online_profiles' && 'Online Profiles'}
                {activeEditor === 'preferences' && 'Preferences'}
                {activeEditor === 'booking_policy' && 'Booking policy'}
                {activeEditor === 'time_restrictions' && 'Time restrictions'}
                {activeEditor === 'time_slots' && 'Time slots'}
                {activeEditor === 'ratings' && 'Ratings'}
                {activeEditor === 'custom_fields' && 'Custom fields'}
                {activeEditor === 'booking_fees' && 'Online booking fees'}
                {activeEditor === 'policy_page' && 'Policy page'}
                {activeEditor === 'appointment_handling' && 'Appointment handling'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveEditor(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
                aria-label="Close panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {activeEditor === 'receipt_printer' && (
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-[#5A4250]">
                    Receipts print on any thermal printer connected to this device.
                  </p>
                  <p className="text-xs font-bold text-[#15050D]">Choose paper width</p>
                  {([80, 58] as const).map((w) => (
                    <label
                      key={w}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${
                        draft.receiptWidthMm === w ? 'border-[#A80D47]' : 'border-[#EFE2EA]'
                      }`}
                    >
                      <input
                        type="radio"
                        checked={draft.receiptWidthMm === w}
                        onChange={() => setDraft({...draft, receiptWidthMm: w})}
                        className="mt-0.5 h-4 w-4 accent-[#A80D47]"
                      />
                      <div>
                        <p className="text-xs font-bold text-[#15050D]">{w} mm</p>
                        <p className="text-[11px] text-[#6E5563]">
                          {w === 80
                            ? 'Standard, most countertop printers'
                            : 'Narrow, compact and mobile printers'}
                        </p>
                      </div>
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => onNotify(`Test receipt sent (${draft.receiptWidthMm} mm)`)}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#A80D47] text-xs font-semibold text-[#A80D47] hover:bg-[#FDF5F8] cursor-pointer"
                  >
                    <Printer className="h-4 w-4" />
                    <span>Print test receipt</span>
                  </button>
                </div>
              )}

              {activeEditor === 'esewa' && (
                <div className="space-y-3.5">
                  <div>
                    <label className="text-xs font-semibold text-[#5A4250]">eSewa merchant ID</label>
                    <input
                      type="text"
                      value={draft.esewaId}
                      onChange={(e) => setDraft({...draft, esewaId: e.target.value})}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#5A4250]">Merchant display name</label>
                    <input
                      type="text"
                      value={draft.esewaMerchantName}
                      onChange={(e) => setDraft({...draft, esewaMerchantName: e.target.value})}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                    />
                  </div>
                </div>
              )}

              {activeEditor === 'business_details' && (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={draft.businessName}
                    onChange={(e) => setDraft({...draft, businessName: e.target.value})}
                    placeholder="Business name"
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                  />
                  <input
                    type="text"
                    value={draft.address}
                    onChange={(e) => setDraft({...draft, address: e.target.value})}
                    placeholder="Street address"
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                  />
                  <input
                    type="text"
                    value={draft.phone}
                    onChange={(e) => setDraft({...draft, phone: e.target.value})}
                    placeholder="Phone"
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 font-mono text-sm"
                  />
                  <input
                    type="text"
                    value={draft.pan}
                    onChange={(e) => setDraft({...draft, pan: e.target.value})}
                    placeholder="PAN / VAT number"
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 font-mono text-sm"
                  />
                </div>
              )}

              {activeEditor === 'opening_hours' && (
                <input
                  type="text"
                  value={draft.openingHoursLabel}
                  onChange={(e) => setDraft({...draft, openingHoursLabel: e.target.value})}
                  className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                />
              )}

              {activeEditor === 'branding' && (
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-[#5A4250]">Brand color</label>
                  <input
                    type="color"
                    value={draft.brandColor}
                    onChange={(e) => setDraft({...draft, brandColor: e.target.value})}
                    className="h-12 w-full rounded-xl border border-[#E2D6DE] p-1"
                  />
                </div>
              )}

              {activeEditor === 'online_profiles' && (
                <div className="space-y-3">
                  <input
                    type="url"
                    value={draft.instagramUrl}
                    onChange={(e) => setDraft({...draft, instagramUrl: e.target.value})}
                    placeholder="Instagram URL"
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                  />
                  <input
                    type="url"
                    value={draft.websiteUrl}
                    onChange={(e) => setDraft({...draft, websiteUrl: e.target.value})}
                    placeholder="Website URL"
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                  />
                </div>
              )}

              {activeEditor === 'preferences' && (
                <select
                  value={draft.language}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      language: e.target.value as StudioSettings['language'],
                    })
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-sm"
                >
                  <option value="English">English</option>
                  <option value="Nepali">Nepali</option>
                  <option value="English + Nepali">English + Nepali</option>
                </select>
              )}

              {activeEditor === 'booking_policy' && (
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-[#5A4250]">Advance deposit %</label>
                  <select
                    value={draft.depositPercent}
                    onChange={(e) =>
                      setDraft({...draft, depositPercent: Number(e.target.value) as AdvancePercent})
                    }
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-sm"
                  >
                    <option value={10}>10%</option>
                    <option value={15}>15%</option>
                    <option value={20}>20%</option>
                  </select>
                  <label className="text-xs font-semibold text-[#5A4250]">Hold minutes</label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={draft.holdMinutes}
                    onChange={(e) =>
                      setDraft({...draft, holdMinutes: Number(e.target.value) || 15})
                    }
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                  />
                </div>
              )}

              {activeEditor === 'time_restrictions' && (
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-[#5A4250]">Min hours in advance</label>
                  <input
                    type="number"
                    min={0}
                    value={draft.minAdvanceHours}
                    onChange={(e) =>
                      setDraft({...draft, minAdvanceHours: Number(e.target.value) || 0})
                    }
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                  />
                  <label className="text-xs font-semibold text-[#5A4250]">Max months ahead</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={draft.maxAdvanceMonths}
                    onChange={(e) =>
                      setDraft({...draft, maxAdvanceMonths: Number(e.target.value) || 6})
                    }
                    className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                  />
                </div>
              )}

              {activeEditor === 'time_slots' && (
                <select
                  value={draft.slotIntervalMin}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      slotIntervalMin: Number(e.target.value) as 15 | 30 | 45 | 60,
                    })
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-sm"
                >
                  <option value={15}>Every 15 minutes</option>
                  <option value={30}>Every 30 minutes</option>
                  <option value={45}>Every 45 minutes</option>
                  <option value={60}>Every 60 minutes</option>
                </select>
              )}

              {activeEditor === 'ratings' && (
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#EFE2EA] p-4">
                  <span className="text-xs font-semibold text-[#15050D]">
                    Show team ratings online
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.showTeamRatings}
                    onChange={(e) => setDraft({...draft, showTeamRatings: e.target.checked})}
                    className="h-4 w-4 accent-[#A80D47]"
                  />
                </label>
              )}

              {activeEditor === 'custom_fields' && (
                <input
                  type="text"
                  value={draft.customBookingField}
                  onChange={(e) => setDraft({...draft, customBookingField: e.target.value})}
                  placeholder="Extra booking question"
                  className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                />
              )}

              {activeEditor === 'booking_fees' && (
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={draft.bookingFeePercent}
                  onChange={(e) =>
                    setDraft({...draft, bookingFeePercent: Number(e.target.value) || 0})
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
                />
              )}

              {activeEditor === 'policy_page' && (
                <textarea
                  rows={4}
                  value={draft.policySummary}
                  onChange={(e) => setDraft({...draft, policySummary: e.target.value})}
                  className="w-full rounded-xl border border-[#E2D6DE] p-3 text-sm"
                />
              )}

              {activeEditor === 'appointment_handling' && (
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#EFE2EA] p-4">
                  <span className="text-xs font-semibold text-[#15050D]">
                    Allow editing past appointments
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.allowPastEdit}
                    onChange={(e) => setDraft({...draft, allowPastEdit: e.target.checked})}
                    className="h-4 w-4 accent-[#A80D47]"
                  />
                </label>
              )}
            </div>

            <div className="border-t border-[#F2E9EE] px-6 py-4">
              <button
                type="button"
                onClick={() => commitEditor(activeEditor.replace(/_/g, ' '), draft)}
                className="min-h-[46px] w-full rounded-xl bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
              >
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Choose Consent Form Template Drawer */}
      {templateDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#15050D]/55"
          onClick={() => setTemplateDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-drawer-in flex h-full w-full max-w-md flex-col bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-4">
              <h3 className="font-display text-base font-bold text-[#15050D]">Choose template</h3>
              <button
                type="button"
                onClick={() => setTemplateDrawerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              {TEMPLATE_PRESETS.map((tpl) => (
                <button
                  key={tpl.kind}
                  type="button"
                  onClick={() => startFormFromTemplate(tpl.kind)}
                  className="flex w-full items-start gap-3 rounded-2xl border border-[#EFE2EA] p-4 text-left hover:border-[#A80D47] cursor-pointer"
                >
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#A80D47]" />
                  <div>
                    <p className="font-display text-sm font-bold text-[#15050D]">{tpl.title}</p>
                    <p className="mt-0.5 text-xs text-[#6E5563]">{tpl.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Applies-To Service Selector Drawer */}
      {pendingKind && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#15050D]/55"
          onClick={() => setPendingKind(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-drawer-in flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F2E9EE] px-6 py-4">
              <h3 className="font-display text-base font-bold text-[#15050D]">Applies to</h3>
              <button
                type="button"
                onClick={() => setPendingKind(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
              <label className="flex cursor-pointer items-center gap-3 px-2">
                <input
                  type="checkbox"
                  checked={appliesServiceIds.length === services.length}
                  onChange={() =>
                    setAppliesServiceIds(
                      appliesServiceIds.length === services.length ? [] : services.map((s) => s.id)
                    )
                  }
                  className="h-4 w-4 accent-[#A80D47]"
                />
                <span className="text-xs font-bold text-[#15050D]">Select all</span>
              </label>

              {Object.entries(servicesByCat).map(([catKey, cat]) => {
                const openCat = expandedCat[catKey] ?? true;
                const allOn = cat.items.every((i) => appliesServiceIds.includes(i.id));
                return (
                  <div key={catKey} className="overflow-hidden rounded-2xl border border-[#EFE2EA]">
                    <div className="flex items-center justify-between px-4 py-3">
                      <label className="flex cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          checked={allOn}
                          onChange={() => {
                            const ids = cat.items.map((i) => i.id);
                            setAppliesServiceIds((prev) =>
                              allOn
                                ? prev.filter((id) => !ids.includes(id))
                                : Array.from(new Set([...prev, ...ids]))
                            );
                          }}
                          className="h-4 w-4 accent-[#A80D47]"
                        />
                        <span className="text-xs font-bold text-[#15050D]">
                          {cat.label} ({cat.items.length})
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setExpandedCat((p) => ({...p, [catKey]: !openCat}))}
                        className="p-1 text-[#6E5563] cursor-pointer"
                      >
                        <ChevronDown
                          className={`h-4 w-4 transition-transform ${openCat ? 'rotate-180' : ''}`}
                        />
                      </button>
                    </div>
                    {openCat && (
                      <div className="divide-y divide-[#F5EEF2] border-t border-[#F5EEF2]">
                        {cat.items.map((svc) => (
                          <label
                            key={svc.id}
                            className="flex cursor-pointer items-center gap-3 px-4 py-2.5"
                          >
                            <input
                              type="checkbox"
                              checked={appliesServiceIds.includes(svc.id)}
                              onChange={() =>
                                setAppliesServiceIds((prev) =>
                                  prev.includes(svc.id)
                                    ? prev.filter((id) => id !== svc.id)
                                    : [...prev, svc.id]
                                )
                              }
                              className="h-4 w-4 accent-[#A80D47]"
                            />
                            <span className="text-xs text-[#15050D]">{svc.name}</span>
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
                onClick={saveNewForm}
                className="min-h-[46px] w-full rounded-xl bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Live Preview Modal */}
      {previewForm && (
        <ConsentIntakeModal
          open={Boolean(previewForm)}
          mode="preview"
          studioName={settings.businessName}
          form={previewForm}
          customerName="Suyam Vaidya"
          customerPhone="9826070071"
          onClose={() => setPreviewForm(null)}
        />
      )}
    </div>
  );
};
