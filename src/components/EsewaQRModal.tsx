import React, {useEffect, useMemo, useState} from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import {AdvancePercent, Booking, StudioBranch} from '../types';
import {calcAdvance, formatDateShort as formatDateReadable, formatNpr} from '../data/studioData';

interface EsewaQRModalProps {
  booking: Booking;
  branch: StudioBranch;
  onClose: () => void;
  onChangeAdvancePercent: (bookingId: string, pct: AdvancePercent) => void;
  onConfirmPaid: (bookingId: string, esewaRef: string, pct: AdvancePercent) => void;
  onSavePending: () => void;
}

const ADVANCE_OPTIONS: AdvancePercent[] = [10, 15, 20];

export const EsewaQRModal: React.FC<EsewaQRModalProps> = ({
  booking,
  branch,
  onClose,
  onChangeAdvancePercent,
  onConfirmPaid,
  onSavePending,
}) => {
  const [selectedPct, setSelectedPct] = useState<AdvancePercent>(booking.advancePercent);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [esewaRef, setEsewaRef] = useState<string>(booking.esewaRef || '');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'id' | 'amount' | 'ref' | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (!booking.holdExpiresAt) return 600;
    const diff = Math.floor((new Date(booking.holdExpiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, Math.min(900, diff > 0 ? diff : 600));
  });

  const {advance, balance} = useMemo(
    () => calcAdvance(booking.totalNpr, selectedPct),
    [booking.totalNpr, selectedPct]
  );

  // Scannable eSewa-formatted QR payload containing merchant ID, amount, and reference code
  const qrPayload = useMemo(() => {
    return JSON.stringify({
      eSewa_id: branch.esewaId,
      name: branch.esewaMerchantName,
      amount: advance,
      currency: 'NPR',
      product_code: booking.referenceCode,
      advance_percent: selectedPct,
      service: booking.serviceName,
    });
  }, [advance, booking.referenceCode, booking.serviceName, branch.esewaId, branch.esewaMerchantName, selectedPct]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 480,
      margin: 1,
      color: {
        dark: '#1C2E16',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const handleSelectPct = (pct: AdvancePercent) => {
    setSelectedPct(pct);
    onChangeAdvancePercent(booking.id, pct);
  };

  const handleCopy = async (text: string, field: 'id' | 'amount' | 'ref') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored in sandboxed clipboard environments
    }
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1600);
  };

  const handleDownloadQR = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `poli-esewa-${booking.referenceCode}.png`;
    link.click();
  };

  const handleFillSampleRef = () => {
    const num = Math.floor(1000000 + Math.random() * 8999999);
    setEsewaRef(`ESW-${num}`);
    setErrorMsg('');
  };

  const handleConfirmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = esewaRef.trim().toUpperCase();
    if (trimmed.length < 5) {
      setErrorMsg('Enter the eSewa transaction reference from your receipt to confirm.');
      return;
    }
    setErrorMsg('');
    setVerifying(true);
    window.setTimeout(() => {
      onConfirmPaid(booking.id, trimmed, selectedPct);
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#230418]/50 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="esewa-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-[#EFE6EC] px-5 pb-3.5 pt-3 sm:px-6 sm:pt-5">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E3D5DE] sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="esewa-modal-title" className="font-display text-lg font-bold text-[#230418]">
                Pay advance via eSewa QR
              </h2>
              <p className="mt-0.5 text-xs text-[#7A5C6E]">
                {booking.serviceName} · {formatDateReadable(booking.dateISO)} at {booking.timeSlot}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close payment sheet"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#7A5C6E] transition-colors hover:bg-[#F5EFF3] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {/* Hold notice */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF6F8] px-3.5 py-2.5 text-xs text-[#5E3A50]">
            <span className="flex items-center gap-2 font-medium">
              <Clock className="h-3.5 w-3.5 text-[#D91B60]" />
              Slot held awaiting 10–20% advance
            </span>
            <span className="font-mono text-xs font-semibold text-[#230418] tabular-nums">
              {secondsLeft > 0 ? `${mm}:${ss}` : 'Hold expired'}
            </span>
          </div>

          {/* 10% / 15% / 20% Deposit Selector */}
          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#360725]">Advance deposit</span>
              <span className="text-xs text-[#7A5C6E] tabular-nums">
                Total {formatNpr(booking.totalNpr)}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-[#F3ECF0] p-1">
              {ADVANCE_OPTIONS.map((pct) => {
                const {advance: amt} = calcAdvance(booking.totalNpr, pct);
                const active = selectedPct === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleSelectPct(pct)}
                    className={`min-h-[44px] rounded-lg px-2 py-1.5 text-center transition-all cursor-pointer ${
                      active
                        ? 'bg-white text-[#230418] shadow-sm'
                        : 'text-[#6A4A5E] hover:text-[#230418]'
                    }`}
                  >
                    <div className="font-display text-xs font-bold tabular-nums">{pct}%</div>
                    <div className="font-mono text-[11px] tabular-nums text-[#7A5C6E]">
                      {formatNpr(amt)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* eSewa QR Card */}
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#CBE4C2] bg-white">
            <div className="flex items-center justify-between bg-[#60BB46] px-4 py-2.5 text-white">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/20 font-display text-xs font-extrabold">
                  e
                </span>
                <span className="font-display text-sm font-bold tracking-tight">eSewa QR</span>
              </div>
              <span className="font-mono text-xs font-medium text-white/95 tabular-nums">
                Ref {booking.referenceCode}
              </span>
            </div>

            <div className="flex flex-col items-center px-4 py-4">
              <div className="relative flex h-48 w-48 items-center justify-center rounded-2xl border border-[#E5EFE1] bg-white p-2.5 shadow-sm">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`eSewa QR code to pay ${formatNpr(advance)} for booking ${booking.referenceCode}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="text-xs text-[#7A5C6E]">Generating QR…</div>
                )}
              </div>

              <div className="mt-3 text-center">
                <p className="font-display text-xl font-extrabold text-[#230418] tabular-nums">
                  {formatNpr(advance)}
                </p>
                <p className="mt-0.5 text-xs text-[#5E3A50]">
                  {branch.esewaMerchantName} · {selectedPct}% advance
                </p>
                <p className="mt-1 text-[11px] text-[#7A5C6E] tabular-nums">
                  Remaining {formatNpr(balance)} paid at studio after your visit
                </p>
              </div>

              {/* Action row */}
              <div className="mt-3.5 flex w-full flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(branch.esewaId, 'id')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DFE8DC] bg-[#F7FBF5] px-3 text-xs font-medium text-[#2F5E21] transition-colors hover:bg-[#EAF5E6] cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="font-mono tabular-nums">
                    {copiedField === 'id' ? 'Copied ID' : branch.esewaId}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(String(advance), 'amount')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DFE8DC] bg-[#F7FBF5] px-3 text-xs font-medium text-[#2F5E21] transition-colors hover:bg-[#EAF5E6] cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{copiedField === 'amount' ? 'Copied amount' : 'Copy amount'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQR}
                  disabled={!qrDataUrl}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E6DCE2] bg-white px-3 text-xs font-medium text-[#360725] transition-colors hover:bg-[#FAF8FA] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Save QR</span>
                </button>
              </div>
            </div>
          </div>

          {/* Transaction Ref verification */}
          <form onSubmit={handleConfirmSubmit} className="mt-4 space-y-3" id="esewa-confirm-form">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="esewa-ref-input"
                  className="text-xs font-semibold text-[#360725]"
                >
                  eSewa transaction code
                </label>
                <button
                  type="button"
                  onClick={handleFillSampleRef}
                  className="text-xs font-medium text-[#D91B60] hover:underline cursor-pointer"
                >
                  Fill sample ref
                </button>
              </div>
              <input
                id="esewa-ref-input"
                type="text"
                value={esewaRef}
                onChange={(e) => {
                  setEsewaRef(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="e.g. ESW-8492018"
                autoComplete="off"
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#DFD2DA] bg-white px-3.5 font-mono text-sm uppercase text-[#230418] placeholder:normal-case placeholder:text-[#9F8595] focus:border-[#4C9B36] focus:outline-none focus:ring-2 focus:ring-[#60BB46]/25"
              />
              {errorMsg && (
                <p className="mt-1.5 text-xs font-medium text-[#BE1452]">{errorMsg}</p>
              )}
              <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#7A5C6E]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4C9B36]" />
                <span>
                  Online bookings confirm only after 10–20% advance payment is verified via eSewa.
                </span>
              </p>
            </div>
          </form>
        </div>

        {/* Sticky Footer CTA */}
        <div className="shrink-0 border-t border-[#EFE6EC] bg-white px-5 pb-6 pt-3 sm:px-6 sm:pb-5">
          <button
            type="submit"
            form="esewa-confirm-form"
            disabled={verifying}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#4C9B36] text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#3A7A28] active:scale-[0.99] disabled:opacity-70 cursor-pointer"
          >
            {verifying ? (
              <span>Verifying eSewa payment…</span>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                <span>Verify {formatNpr(advance)} &amp; confirm booking</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onSavePending}
            className="mt-2 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-[#6A4A5E] transition-colors hover:bg-[#FAF6F8] cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Save as unconfirmed draft (pay later)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
