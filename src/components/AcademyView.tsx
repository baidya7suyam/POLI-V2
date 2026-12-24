import React, {useEffect, useMemo, useState} from 'react';
import QRCode from 'qrcode';
import {
  Award,
  Check,
  Gift,
  Plus,
  Printer,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import {
  AcademyStudent,
  GoodiesStatus,
  PaymentMethod,
} from '../types';
import {DEFAULT_GOODIES_KIT, formatNpr} from '../data/studioData';

interface AcademyViewProps {
  studioName: string;
  students: AcademyStudent[];
  onEnrollStudent: (payload: {
    name: string;
    phone: string;
    courseName: string;
    batchLabel: string;
    tuitionTotalNpr: number;
    initialPaidNpr: number;
    paymentMethod: PaymentMethod;
    membershipWithGoodies: boolean;
  }) => void;
  onRecordPayment: (studentId: string, amountNpr: number, method: PaymentMethod) => void;
  onAdvanceGoodies: (studentId: string) => void;
  onIssueCertificate: (studentId: string) => void;
}

const GOODIES_LABEL: Record<GoodiesStatus, {text: string; color: string}> = {
  not_opted: {text: 'No kit opted', color: 'text-[#8E7483]'},
  pending: {text: 'Goodies pending', color: 'text-[#B45309]'},
  packed: {text: 'Kit packed', color: 'text-[#1D4ED8]'},
  delivered: {text: 'Kit delivered', color: 'text-[#15803D]'},
};

const TUITION_META = {
  paid: {text: 'Paid in full', color: 'text-[#15803D]', bar: '#16A34A'},
  partial: {text: 'Partially paid', color: 'text-[#B45309]', bar: '#D97706'},
  pending: {text: 'Pending', color: 'text-[#B5134D]', bar: '#E11D62'},
};

export const AcademyView: React.FC<AcademyViewProps> = ({
  studioName,
  students,
  onEnrollStudent,
  onRecordPayment,
  onAdvanceGoodies,
  onIssueCertificate,
}) => {
  const [filter, setFilter] = useState<
    'all' | 'pending' | 'partial' | 'paid' | 'goodies' | 'certs'
  >('all');
  const [search, setSearch] = useState('');

  // Enroll modal
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [stuName, setStuName] = useState('');
  const [stuPhone, setStuPhone] = useState('');
  const [stuCourse, setStuCourse] = useState('Gel Nail Art Mastery');
  const [stuBatch, setStuBatch] = useState('Batch 15 · Morning');
  const [stuTotal, setStuTotal] = useState('35000');
  const [stuInitialPaid, setStuInitialPaid] = useState('15000');
  const [stuMethod, setStuMethod] = useState<PaymentMethod>('eSewa');
  const [stuGoodies, setStuGoodies] = useState(true);
  const [enrollErr, setEnrollErr] = useState('');

  // Record payment modal
  const [payStudentId, setPayStudentId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('eSewa');

  // Certificate preview modal
  const [certStudentId, setCertStudentId] = useState<string | null>(null);
  const [certQrUrl, setCertQrUrl] = useState('');

  const payStudent = students.find((s) => s.id === payStudentId) || null;
  const certStudent = students.find((s) => s.id === certStudentId) || null;

  useEffect(() => {
    if (!certStudent) {
      setCertQrUrl('');
      return;
    }
    let alive = true;
    const code = certStudent.certificateCode || `POLI-CERT-${certStudent.id.toUpperCase()}`;
    QRCode.toDataURL(`https://poli.app/verify/${code}`, {width: 160, margin: 1})
      .then((url) => {
        if (alive) setCertQrUrl(url);
      })
      .catch(() => {
        if (alive) setCertQrUrl('');
      });
    return () => {
      alive = false;
    };
  }, [certStudent]);

  const stats = useMemo(() => {
    const totalCollected = students.reduce((s, st) => s + st.tuitionPaidNpr, 0);
    const totalPending = students.reduce(
      (s, st) => s + Math.max(0, st.tuitionTotalNpr - st.tuitionPaidNpr),
      0
    );
    const certReadyOrIssued = students.filter(
      (st) => st.certificateStatus === 'ready' || st.certificateStatus === 'issued'
    ).length;
    const goodiesDue = students.filter(
      (st) => st.membershipWithGoodies && st.goodiesStatus !== 'delivered'
    ).length;
    return {totalCollected, totalPending, certReadyOrIssued, goodiesDue};
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((st) => {
      if (filter === 'pending' && st.tuitionStatus !== 'pending') return false;
      if (filter === 'partial' && st.tuitionStatus !== 'partial') return false;
      if (filter === 'paid' && st.tuitionStatus !== 'paid') return false;
      if (filter === 'goodies' && (!st.membershipWithGoodies || st.goodiesStatus === 'delivered')) {
        return false;
      }
      if (
        filter === 'certs' &&
        st.certificateStatus !== 'ready' &&
        st.certificateStatus !== 'issued'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.phone.includes(q) ||
        st.courseName.toLowerCase().includes(q) ||
        (st.certificateCode || '').toLowerCase().includes(q)
      );
    });
  }, [students, filter, search]);

  const handleEnrollSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(stuTotal) || 0;
    const paid = Math.min(total, Math.max(0, Number(stuInitialPaid) || 0));
    if (!stuName.trim() || stuPhone.trim().length < 7 || total <= 0) {
      setEnrollErr('Enter student name, valid phone number, and tuition fee.');
      return;
    }
    onEnrollStudent({
      name: stuName.trim(),
      phone: stuPhone.trim(),
      courseName: stuCourse.trim(),
      batchLabel: stuBatch.trim(),
      tuitionTotalNpr: total,
      initialPaidNpr: paid,
      paymentMethod: stuMethod,
      membershipWithGoodies: stuGoodies,
    });
    setStuName('');
    setStuPhone('');
    setEnrollErr('');
    setEnrollOpen(false);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payStudent) return;
    const amt = Number(payAmount) || 0;
    if (amt <= 0) return;
    onRecordPayment(payStudent.id, amt, payMethod);
    setPayStudentId(null);
    setPayAmount('');
  };

  return (
    <div className="space-y-7 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.035em] text-[#15050D] sm:text-3xl">
            Academy
          </h1>
          <p className="mt-1 text-sm text-[#6E5563]">
            Track tuition fees, artist goodies kits, and verified graduation certificates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEnrollOpen(true)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#A80D47] px-5 text-xs font-semibold text-white hover:bg-[#890939] whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Enroll student</span>
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <p className="text-xs font-medium text-[#6E5563]">Tuition collected</p>
          <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em] text-[#15050D] tabular-nums sm:text-3xl">
            {formatNpr(stats.totalCollected)}
          </p>
          <p className="mt-1 text-xs text-[#15803D]">{students.length} enrolled students</p>
        </div>
        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <p className="text-xs font-medium text-[#6E5563]">Pending balance</p>
          <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em] text-[#B5134D] tabular-nums sm:text-3xl">
            {formatNpr(stats.totalPending)}
          </p>
          <p className="mt-1 text-xs text-[#6E5563]">Pending &amp; partial fees</p>
        </div>
        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <p className="text-xs font-medium text-[#6E5563]">Goodies kits due</p>
          <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em] text-[#15050D] tabular-nums sm:text-3xl">
            {stats.goodiesDue}
          </p>
          <p className="mt-1 text-xs text-[#B45309]">Membership kit queue</p>
        </div>
        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <p className="text-xs font-medium text-[#6E5563]">Certificates</p>
          <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em] text-[#15050D] tabular-nums sm:text-3xl">
            {stats.certReadyOrIssued}
          </p>
          <p className="mt-1 text-xs text-[#6E5563]">Ready or issued</p>
        </div>
      </div>

      {/* Student Roster */}
      <section className="rounded-3xl border border-[#EFE2EA] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#F2E9EE] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F7F1F4] p-1">
            {(
              [
                {id: 'all', label: 'All'},
                {id: 'pending', label: 'Pending'},
                {id: 'partial', label: 'Partial'},
                {id: 'paid', label: 'Paid'},
                {id: 'goodies', label: 'Goodies due'},
                {id: 'certs', label: 'Certificates'},
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  filter === t.id
                    ? 'bg-white text-[#15050D] shadow-sm'
                    : 'text-[#6E5563] hover:text-[#15050D]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E7483]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, course, cert ID"
              className="min-h-[38px] w-full rounded-xl border border-[#EADCE4] bg-[#FCF9FB] pl-9 pr-3 text-xs focus:border-[#A80D47] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="divide-y divide-[#F4ECF0]">
          {filtered.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#6E5563]">No students match this filter.</p>
          ) : (
            filtered.map((st) => {
              const tMeta = TUITION_META[st.tuitionStatus];
              const gMeta = GOODIES_LABEL[st.goodiesStatus];
              const balance = Math.max(0, st.tuitionTotalNpr - st.tuitionPaidNpr);
              const feePct =
                st.tuitionTotalNpr > 0
                  ? Math.min(100, Math.round((st.tuitionPaidNpr / st.tuitionTotalNpr) * 100))
                  : 0;

              return (
                <div
                  key={st.id}
                  className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p className="font-display text-sm font-bold text-[#15050D]">{st.name}</p>
                      <span className="text-xs text-[#9C8693]" aria-hidden="true">·</span>
                      <span className="text-xs font-medium text-[#5A4250]">{st.courseName}</span>
                      <span className="text-xs text-[#9C8693]" aria-hidden="true">·</span>
                      <span className={`text-xs font-semibold ${tMeta.color}`}>{tMeta.text}</span>
                    </div>
                    <p className="text-[11px] text-[#7A5C6E] tabular-nums">
                      {st.batchLabel} · {st.phone} ·{' '}
                      <span className={`font-semibold ${gMeta.color}`}>{gMeta.text}</span>
                      {st.certificateCode ? ` · ${st.certificateCode}` : ''}
                    </p>

                    {/* Tuition Fee Progress */}
                    <div className="flex max-w-xs items-center gap-3 pt-1">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EFE5EB]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{width: `${feePct}%`, backgroundColor: tMeta.bar}}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-[#15050D] tabular-nums whitespace-nowrap">
                        {formatNpr(st.tuitionPaidNpr)} / {formatNpr(st.tuitionTotalNpr)}
                      </span>
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {balance > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayStudentId(st.id);
                          setPayAmount(String(balance));
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#A80D47] px-3.5 text-xs font-semibold text-white hover:bg-[#890939] whitespace-nowrap cursor-pointer"
                      >
                        <Wallet className="h-3.5 w-3.5" />
                        <span>Record payment</span>
                      </button>
                    )}

                    {st.membershipWithGoodies && st.goodiesStatus !== 'delivered' && (
                      <button
                        type="button"
                        onClick={() => onAdvanceGoodies(st.id)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-3.5 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] whitespace-nowrap cursor-pointer"
                      >
                        <Gift className="h-3.5 w-3.5 text-[#A80D47]" />
                        <span>
                          {st.goodiesStatus === 'pending' ? 'Pack goodies' : 'Mark delivered'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (st.certificateStatus !== 'issued') {
                          onIssueCertificate(st.id);
                        }
                        setCertStudentId(st.id);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-3.5 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] whitespace-nowrap cursor-pointer"
                    >
                      <Award className="h-3.5 w-3.5 text-[#7C3AED]" />
                      <span>
                        {st.certificateStatus === 'issued' ? 'View certificate' : 'Issue certificate'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Enroll Student Modal */}
      {enrollOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 p-0 sm:items-center sm:p-4"
          onClick={() => setEnrollOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleEnrollSubmit}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#15050D]">Enroll student</h3>
              <button
                type="button"
                onClick={() => setEnrollOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={stuName}
                onChange={(e) => setStuName(e.target.value)}
                placeholder="Student name"
                className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
              />
              <input
                type="tel"
                value={stuPhone}
                onChange={(e) => setStuPhone(e.target.value)}
                placeholder="Phone (98XXXXXXXX)"
                className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 font-mono text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={stuCourse}
                onChange={(e) => setStuCourse(e.target.value)}
                placeholder="Course name"
                className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
              />
              <input
                type="text"
                value={stuBatch}
                onChange={(e) => setStuBatch(e.target.value)}
                placeholder="Batch label"
                className="min-h-[42px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-[#5A4250]">Total NPR</label>
                <input
                  type="number"
                  min={0}
                  value={stuTotal}
                  onChange={(e) => setStuTotal(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E2D6DE] px-2.5 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#5A4250]">Paid now</label>
                <input
                  type="number"
                  min={0}
                  value={stuInitialPaid}
                  onChange={(e) => setStuInitialPaid(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E2D6DE] px-2.5 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#5A4250]">Method</label>
                <select
                  value={stuMethod}
                  onChange={(e) => setStuMethod(e.target.value as PaymentMethod)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E2D6DE] bg-white px-2 text-xs"
                >
                  <option value="eSewa">eSewa</option>
                  <option value="Fonepay QR">Fonepay QR</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                </select>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#EFE2EA] bg-[#FCF9FB] p-4">
              <input
                type="checkbox"
                checked={stuGoodies}
                onChange={(e) => setStuGoodies(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#A80D47]"
              />
              <div>
                <p className="text-xs font-bold text-[#15050D]">
                  Include membership with artist goodies kit
                </p>
                <p className="mt-1 text-[11px] text-[#6E5563]">
                  {DEFAULT_GOODIES_KIT.join(' · ')}
                </p>
              </div>
            </label>

            {enrollErr && <p className="text-xs font-semibold text-[#B5134D]">{enrollErr}</p>}

            <button
              type="submit"
              className="min-h-[46px] w-full rounded-full bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
            >
              Enroll student
            </button>
          </form>
        </div>
      )}

      {/* Record Tuition Payment Modal */}
      {payStudent && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#15050D]/55 p-0 sm:items-center sm:p-4"
          onClick={() => setPayStudentId(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handlePaymentSubmit}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-sm space-y-4 rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#15050D]">
                Record tuition payment
              </h3>
              <button
                type="button"
                onClick={() => setPayStudentId(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#6E5563]">
              {payStudent.name} · Remaining balance:{' '}
              <strong className="text-[#15050D] tabular-nums">
                {formatNpr(Math.max(0, payStudent.tuitionTotalNpr - payStudent.tuitionPaidNpr))}
              </strong>
            </p>
            <input
              type="number"
              min={1}
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder="Amount NPR"
              className="min-h-[44px] w-full rounded-xl border border-[#E2D6DE] px-3 text-sm tabular-nums"
            />
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              className="min-h-[44px] w-full rounded-xl border border-[#E2D6DE] bg-white px-3 text-sm"
            >
              <option value="eSewa">eSewa</option>
              <option value="Fonepay QR">Fonepay QR</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
            </select>
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-full bg-[#A80D47] text-xs font-semibold text-white hover:bg-[#890939] cursor-pointer"
            >
              Save payment &amp; post to ledger
            </button>
          </form>
        </div>
      )}

      {/* Printable Certificate Preview Modal */}
      {certStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#15050D]/60 p-4"
          onClick={() => setCertStudentId(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop w-full max-w-xl rounded-[28px] bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#15050D]">
                Verified Academy Certificate
              </h3>
              <button
                type="button"
                onClick={() => setCertStudentId(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E5563] hover:bg-[#F5EEF2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border-2 border-[#D4AF6A] bg-[#FFFCF5] p-8 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A742B]">
                {studioName} Academy
              </p>
              <h4 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#15050D]">
                Certificate of Mastery
              </h4>
              <p className="mt-4 text-xs text-[#6E5563]">This certifies that</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#A80D47]">
                {certStudent.name}
              </p>
              <p className="mt-2 text-xs text-[#5A4250]">
                has successfully completed <strong>{certStudent.courseName}</strong> ({certStudent.batchLabel}).
              </p>

              <div className="mt-6 flex items-center justify-between border-t border-[#EBDDB8] pt-5 text-left">
                <div>
                  <p className="font-mono text-[11px] font-semibold text-[#15050D]">
                    {certStudent.certificateCode || 'POLI-CERT-ISSUED'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7A5C6E]">
                    Tuition: {TUITION_META[certStudent.tuitionStatus].text}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#15803D]">
                    <Check className="h-3 w-3" />
                    <span>Verified on Poli</span>
                  </p>
                </div>
                {certQrUrl && (
                  <img
                    src={certQrUrl}
                    alt="Certificate verification QR"
                    className="h-16 w-16 rounded-lg border border-[#EBDDB8] bg-white p-1"
                  />
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#15050D] text-xs font-semibold text-white hover:bg-[#A80D47] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print certificate</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
