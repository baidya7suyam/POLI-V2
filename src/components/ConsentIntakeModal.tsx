import React, {useEffect, useRef, useState} from 'react';
import {ChevronLeft, Lock, RotateCcw, X} from 'lucide-react';
import {ClientConsentRecord, ConsentFormTemplate} from '../types';

interface ConsentIntakeModalProps {
  open: boolean;
  mode: 'preview' | 'checkin';
  studioName: string;
  form: ConsentFormTemplate;
  appointmentId?: string;
  serviceName?: string;
  customerName?: string;
  customerPhone?: string;
  previousConsent?: ClientConsentRecord | null;
  onClose: () => void;
  onSaveConsent?: (record: ClientConsentRecord) => void;
}

export const ConsentIntakeModal: React.FC<ConsentIntakeModalProps> = ({
  open,
  mode,
  studioName,
  form,
  appointmentId,
  serviceName = 'Classic Manicure with Gel Polish',
  customerName = 'Guest',
  customerPhone = '',
  previousConsent = null,
  onClose,
  onSaveConsent,
}) => {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [phone, setPhone] = useState('');

  const [allergies, setAllergies] = useState('');
  const [pregnancy, setPregnancy] = useState(false);
  const [medicalConditions, setMedicalConditions] = useState('');
  const [medication, setMedication] = useState('');
  const [newChangesNote, setNewChangesNote] = useState('');

  const [confirmAccurateInfo, setConfirmAccurateInfo] = useState(false);
  const [confirmLiability, setConfirmLiability] = useState(false);
  const [confirmTreatmentAgreement, setConfirmTreatmentAgreement] = useState(false);
  const [confirmDataStorage, setConfirmDataStorage] = useState(false);
  const [mediaConsentAllowed, setMediaConsentAllowed] = useState(true);
  const [hasSigned, setHasSigned] = useState(false);
  const [err, setErr] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  // Hydrate fields whenever opened (auto-fills saved answers for repeat guests!)
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setErr('');
    setHasSigned(false);

    if (previousConsent) {
      setFirstName(previousConsent.firstName);
      setLastName(previousConsent.lastName);
      setDateOfBirth(previousConsent.dateOfBirth);
      setPhone(previousConsent.phone || customerPhone);
      setAllergies(previousConsent.allergies);
      setPregnancy(previousConsent.pregnancy);
      setMedicalConditions(previousConsent.medicalConditions);
      setMedication(previousConsent.medication);
      setNewChangesNote('');
      setConfirmAccurateInfo(true);
      setConfirmLiability(true);
      setConfirmTreatmentAgreement(true);
      setConfirmDataStorage(true);
      setMediaConsentAllowed(previousConsent.mediaConsentAllowed);
    } else {
      const parts = customerName.trim().split(/\s+/);
      setFirstName(parts[0] || '');
      setLastName(parts.slice(1).join(' '));
      setDateOfBirth('');
      setPhone(customerPhone);
      setAllergies('');
      setPregnancy(false);
      setMedicalConditions('');
      setMedication('');
      setNewChangesNote('');
      setConfirmAccurateInfo(false);
      setConfirmLiability(false);
      setConfirmTreatmentAgreement(false);
      setConfirmDataStorage(false);
      setMediaConsentAllowed(true);
    }
  }, [open, previousConsent, customerName, customerPhone]);

  // Configure signature canvas DPR when entering signature step
  useEffect(() => {
    if (!open || step !== 3 || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1D0814';
    }
  }, [open, step]);

  if (!open) return null;

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {x: e.clientX - rect.left, y: e.clientY - rect.top};
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const p = getPoint(e);
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const p = getPoint(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setHasSigned(true);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSigned(false);
  };

  const handleComplete = () => {
    if (
      !confirmAccurateInfo ||
      !confirmLiability ||
      !confirmTreatmentAgreement ||
      !confirmDataStorage
    ) {
      setErr('Please confirm all consent boxes before continuing.');
      return;
    }
    if (mode === 'checkin' && !hasSigned && !previousConsent) {
      setErr('Please ask the customer to sign in the box below.');
      return;
    }

    const sigUrl =
      hasSigned && canvasRef.current
        ? canvasRef.current.toDataURL('image/png')
        : previousConsent?.signatureDataUrl || '';

    if (mode === 'checkin' && onSaveConsent) {
      const normalized = phone.replace(/[^\d]/g, '') || `${firstName}-${lastName}`.toLowerCase();
      onSaveConsent({
        id: `con-${Date.now()}`,
        formId: form.id,
        formTitle: form.title,
        appointmentId,
        customerKey: normalized,
        firstName: firstName.trim() || 'Guest',
        lastName: lastName.trim(),
        dateOfBirth,
        phone: phone.trim(),
        allergies: allergies.trim() || 'None',
        pregnancy,
        medicalConditions: medicalConditions.trim() || 'None',
        medication: medication.trim() || 'None',
        newChangesNote: newChangesNote.trim(),
        confirmAccurateInfo,
        confirmLiability,
        confirmTreatmentAgreement,
        confirmDataStorage,
        mediaConsentAllowed,
        signatureDataUrl: sigUrl,
        signedAt: new Date().toISOString(),
        visitCount: (previousConsent?.visitCount || 0) + 1,
        serviceName,
      });
    }
    onClose();
  };

  const progressPct = step === 0 ? 15 : step === 1 ? 40 : step === 2 ? 70 : 100;
  const formattedLastDate = previousConsent
    ? new Date(previousConsent.signedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';
  const todayLabel = new Date().toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#15050D]/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'preview' ? 'Consent form preview' : 'Customer check-in consent'}
    >
      <div className="animate-modal-pop flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-[28px] bg-white shadow-2xl">
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between border-b border-[#F2E9EE] px-5 py-3.5">
          <span className="text-xs font-semibold text-[#5A4250]">
            {mode === 'preview' ? 'Preview' : 'Check-in consent'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
            aria-label="Close consent form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1 w-full bg-[#F3E9EF]">
          <div
            className="h-full bg-[#A80D47] transition-all duration-300"
            style={{width: `${progressPct}%`}}
          />
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-7">
          {step === 0 && (
            <div className="mx-auto max-w-sm space-y-5 text-center">
              <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[#15050D]">
                Hi {firstName || customerName}
              </h2>
              <p className="text-sm leading-relaxed text-[#5A4250]">
                A few quick questions before your appointment on {todayLabel} for{' '}
                <strong className="font-semibold text-[#15050D]">{serviceName}</strong>. Your
                answers help us keep your treatment safe.
              </p>

              {previousConsent && (
                <div className="rounded-2xl border border-[#CBE2C1] bg-[#F4FBF1] p-4 text-left text-xs text-[#1E4620]">
                  <p className="font-bold">Returning guest — consent already on file</p>
                  <p className="mt-1 leading-relaxed opacity-90">
                    Last signed {formattedLastDate} (visit #{previousConsent.visitCount}). Your
                    previous details are pre-filled so you only need to update anything new.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-center gap-2 rounded-xl border border-[#EFE2EA] bg-[#FCF9FB] px-4 py-3 text-xs text-[#5A4250]">
                <Lock className="h-3.5 w-3.5 text-[#A80D47]" />
                <span>Your answers are strictly confidential.</span>
              </div>

              <button
                type="button"
                onClick={() => setStep(previousConsent ? 2 : 1)}
                className="min-h-[46px] w-full rounded-xl bg-[#A80D47] text-sm font-semibold text-white hover:bg-[#890939] cursor-pointer"
              >
                {previousConsent ? 'Review & update saved info' : 'Get started'}
              </button>

              {previousConsent && (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-[#A80D47] hover:underline cursor-pointer"
                >
                  Edit client contact details
                </button>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setStep(0)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#A80D47] hover:underline cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>

              <h2 className="font-display text-xl font-extrabold tracking-[-0.025em] text-[#15050D]">
                Client information
              </h2>

              <div className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold text-[#5A4250]">
                    <span className="text-[#A80D47]">*</span> First name
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 text-sm text-[#15050D] focus:border-[#A80D47] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#5A4250]">Last name</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 text-sm text-[#15050D] focus:border-[#A80D47] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#5A4250]">Date of birth</label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 text-sm text-[#15050D] focus:border-[#A80D47] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#5A4250]">
                    <span className="text-[#A80D47]">*</span> Phone number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 font-mono text-sm text-[#15050D] tabular-nums focus:border-[#A80D47] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!firstName.trim()) {
                    setErr('Enter customer first name.');
                    return;
                  }
                  setErr('');
                  setStep(2);
                }}
                className="mt-2 min-h-[46px] w-full rounded-xl bg-[#A80D47] text-sm font-semibold text-white hover:bg-[#890939] cursor-pointer"
              >
                Continue
              </button>
              {err && <p className="text-xs font-semibold text-[#B5134D]">{err}</p>}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#A80D47] hover:underline cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>

              <div>
                <h2 className="font-display text-xl font-extrabold tracking-[-0.025em] text-[#15050D]">
                  Health information
                </h2>
                {previousConsent && (
                  <p className="mt-1 text-xs text-[#6E5563]">
                    Pre-filled from your last visit. Update only what has changed.
                  </p>
                )}
              </div>

              <div className="space-y-3.5">
                {previousConsent && (
                  <div>
                    <label className="text-xs font-semibold text-[#A80D47]">
                      Any new changes since {formattedLastDate}?
                    </label>
                    <input
                      type="text"
                      value={newChangesNote}
                      onChange={(e) => setNewChangesNote(e.target.value)}
                      placeholder="e.g. Started retinol cream, new allergy, or leave blank"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#F0C6D7] bg-[#FFF8FB] px-3.5 text-sm text-[#15050D] focus:border-[#A80D47] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-[#5A4250]">Allergies</label>
                  <input
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="None known"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 text-sm focus:border-[#A80D47] focus:bg-white focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#EFE2EA] px-4 py-3">
                  <span className="text-xs font-semibold text-[#15050D]">
                    Currently pregnant or breastfeeding
                  </span>
                  <input
                    type="checkbox"
                    checked={pregnancy}
                    onChange={(e) => setPregnancy(e.target.checked)}
                    className="h-4 w-4 accent-[#A80D47]"
                  />
                </label>

                <div>
                  <label className="text-xs font-semibold text-[#5A4250]">
                    Medical conditions
                  </label>
                  <input
                    type="text"
                    value={medicalConditions}
                    onChange={(e) => setMedicalConditions(e.target.value)}
                    placeholder="None"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 text-sm focus:border-[#A80D47] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#5A4250]">
                    Current medication
                  </label>
                  <input
                    type="text"
                    value={medication}
                    onChange={(e) => setMedication(e.target.value)}
                    placeholder="None"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-[#F8F9FD] px-3.5 text-sm focus:border-[#A80D47] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setErr('');
                  setStep(3);
                }}
                className="mt-2 min-h-[46px] w-full rounded-xl bg-[#A80D47] text-sm font-semibold text-white hover:bg-[#890939] cursor-pointer"
              >
                Continue
              </button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#A80D47] hover:underline cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>

              <h2 className="font-display text-xl font-extrabold tracking-[-0.025em] text-[#15050D]">
                {form.title}
              </h2>

              <div className="space-y-2.5">
                {[
                  {
                    checked: confirmAccurateInfo,
                    set: setConfirmAccurateInfo,
                    text: "I confirm I've shared all relevant allergies, sensitivities, and medical information.",
                  },
                  {
                    checked: confirmLiability,
                    set: setConfirmLiability,
                    text: "I take responsibility for any reactions caused by information I didn't share.",
                  },
                  {
                    checked: confirmTreatmentAgreement,
                    set: setConfirmTreatmentAgreement,
                    text: 'I understand the information provided and agree to proceed.',
                  },
                  {
                    checked: confirmDataStorage,
                    set: setConfirmDataStorage,
                    text: 'I consent to my health information being stored for safe treatment and future appointments. I can withdraw consent at any time.',
                  },
                ].map((item, idx) => (
                  <label
                    key={idx}
                    className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#EFE2EA] p-3.5"
                  >
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.set(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#A80D47]"
                    />
                    <span className="text-xs leading-relaxed text-[#2D1422]">{item.text}</span>
                  </label>
                ))}

                {form.mediaConsentFields.length > 0 && (
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-3.5">
                    <input
                      type="checkbox"
                      checked={mediaConsentAllowed}
                      onChange={(e) => setMediaConsentAllowed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#A80D47]"
                    />
                    <span className="text-xs leading-relaxed text-[#5A4250]">
                      Optional: Allow before/after photos for studio portfolio &amp; social media.
                    </span>
                  </label>
                )}
              </div>

              {/* Signature Pad */}
              <div className="pt-1">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#15050D]">
                    {previousConsent ? 'Re-sign to confirm updates' : 'Sign here'}
                  </span>
                  <button
                    type="button"
                    onClick={clearSignature}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#A80D47] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Clear</span>
                  </button>
                </div>
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="h-28 w-full touch-none rounded-2xl border border-dashed border-[#D3BCC8] bg-[#FCF9FB] cursor-crosshair"
                />
              </div>

              {err && <p className="text-xs font-semibold text-[#B5134D]">{err}</p>}

              <button
                type="button"
                onClick={handleComplete}
                className="min-h-[46px] w-full rounded-xl bg-[#A80D47] text-sm font-semibold text-white hover:bg-[#890939] cursor-pointer"
              >
                {mode === 'preview' ? 'Done preview' : 'Save consent & check in'}
              </button>
            </div>
          )}
        </div>

        {/* Clean Footer */}
        <div className="border-t border-[#F2E9EE] px-6 py-3 text-center text-[11px] text-[#8E7483]">
          {studioName} · Privacy Policy · Terms of Use
        </div>
      </div>
    </div>
  );
};
