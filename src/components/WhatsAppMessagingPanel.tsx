import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  MessageCircle,
  QrCode,
  RefreshCw,
  Send,
  Smartphone,
  Unplug,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase';

interface CustomerQuota {
  id: number;
  email: string;
  display_name: string;
  instance_name: string;
  plan: string;
  messages_used: number;
  message_limit: number;
}

interface QuotaRequestItem {
  id: number;
  customer_id: number;
  requested_amount: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

interface SentMessageItem {
  id: number;
  recipient: string;
  body: string;
  provider_status: number | null;
  created_at: string;
}

interface BaileysState {
  status: 'disconnected' | 'connecting' | 'qr_ready' | 'connected';
  qr: string | null;
  pairingCode: string | null;
  connectedNumber: string | null;
  lastError: string | null;
  updatedAt: string;
}

interface WhatsAppMessagingPanelProps {
  studioName: string;
  onNotify: (msg: string) => void;
}

export const WhatsAppMessagingPanel: React.FC<WhatsAppMessagingPanelProps> = ({
  studioName,
  onNotify,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [loading, setLoading] = useState(false);
  const [mockMode, setMockMode] = useState(true);
  const [evolutionConfigured, setEvolutionConfigured] = useState(false);
  const [baileys, setBaileys] = useState<BaileysState>({
    status: 'disconnected',
    qr: null,
    pairingCode: null,
    connectedNumber: null,
    lastError: null,
    updatedAt: '',
  });
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [pairingPhone, setPairingPhone] = useState('');
  const [linkingBusy, setLinkingBusy] = useState(false);

  const [customer, setCustomer] = useState<CustomerQuota | null>(null);
  const [quotaRequests, setQuotaRequests] = useState<QuotaRequestItem[]>([]);
  const [recentMessages, setRecentMessages] = useState<SentMessageItem[]>([]);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [recipient, setRecipient] = useState('977');
  const [messageText, setMessageText] = useState(
    `Hi from ${studioName}! Your appointment reminder is ready.`,
  );
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [limitBanner, setLimitBanner] = useState<string | null>(null);

  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestedAmount, setRequestedAmount] = useState('500');
  const [requestReason, setRequestReason] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Render QR string received from Baileys socket via local qrcode package
  useEffect(() => {
    let active = true;
    if (!baileys.qr) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(baileys.qr, {
      width: 240,
      margin: 2,
      color: { dark: '#15050D', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [baileys.qr]);

  const loadStatus = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setStatusError(null);
    try {
      const res = await authFetch('/api/whatsapp/status');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load WhatsApp account status.');
      }
      setMockMode(Boolean(data.mock_mode));
      setEvolutionConfigured(Boolean(data.evolution_configured));
      if (data.baileys) {
        setBaileys(data.baileys as BaileysState);
      }
      setCustomer(data.customer);
      setQuotaRequests(Array.isArray(data.quota_requests) ? data.quota_requests : []);
      setRecentMessages(Array.isArray(data.recent_messages) ? data.recent_messages : []);
      if (data.customer && data.customer.messages_used >= data.customer.message_limit) {
        setLimitBanner(
          `Free limit reached (${data.customer.messages_used} / ${data.customer.message_limit} messages used).`,
        );
      } else {
        setLimitBanner(null);
      }
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : 'Unable to load WhatsApp status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && firebaseUser) {
      void loadStatus();
    } else if (authReady && !firebaseUser) {
      setCustomer(null);
      setQuotaRequests([]);
      setRecentMessages([]);
    }
  }, [authReady, firebaseUser, loadStatus]);

  // Poll WhatsApp status only while actively connecting / awaiting QR scan
  useEffect(() => {
    if (!firebaseUser) return;
    if (baileys.status !== 'connecting' && baileys.status !== 'qr_ready') return;

    const timer = setInterval(() => {
      void (async () => {
        try {
          const res = await authFetch('/api/whatsapp/baileys/status');
          if (!res.ok) return;
          const data = await res.json();
          if (data.baileys) {
            setBaileys(data.baileys as BaileysState);
            if (data.baileys.status === 'connected') {
              onNotify('WhatsApp Web linked successfully');
            }
          }
        } catch {
          // ignore transient poll error
        }
      })();
    }, 2500);

    return () => clearInterval(timer);
  }, [firebaseUser, baileys.status, onNotify]);

  const handleConnectBaileys = async (usePairingCode = false) => {
    setLinkingBusy(true);
    setStatusError(null);
    try {
      const payload =
        usePairingCode && pairingPhone.trim()
          ? { pairingPhone: pairingPhone.trim() }
          : {};
      const res = await authFetch('/api/whatsapp/baileys/connect', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not start WhatsApp Web session.');
      }
      if (data.baileys) {
        setBaileys(data.baileys as BaileysState);
      }
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : 'Unable to connect WhatsApp Web.');
    } finally {
      setLinkingBusy(false);
    }
  };

  const handleDisconnectBaileys = async () => {
    setLinkingBusy(true);
    try {
      const res = await authFetch('/api/whatsapp/baileys/disconnect', { method: 'POST' });
      const data = await res.json();
      if (data.baileys) setBaileys(data.baileys as BaileysState);
      onNotify('WhatsApp Web session disconnected');
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : 'Could not disconnect.');
    } finally {
      setLinkingBusy(false);
    }
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setStatusError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setStatusError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    if (customer.messages_used >= customer.message_limit) {
      setShowRequestModal(true);
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      const res = await authFetch('/api/whatsapp/send', {
        method: 'POST',
        body: JSON.stringify({
          number: recipient.trim(),
          text: messageText.trim(),
        }),
      });
      const data = await res.json();

      if (res.status === 402 || res.status === 403) {
        if (data?.error === 'FREE_LIMIT_REACHED') {
          setCustomer((prev) =>
            prev
              ? {
                  ...prev,
                  messages_used: Number(data.used ?? prev.messages_used),
                  message_limit: Number(data.limit ?? prev.message_limit),
                }
              : prev,
          );
          setLimitBanner(
            `Free limit reached (${data.used} / ${data.limit} messages used). Request more messages to continue sending.`,
          );
          setShowRequestModal(true);
          return;
        }
      }

      if (!res.ok) {
        setSendError(data?.message || data?.error || 'Message could not be sent.');
        return;
      }

      setCustomer((prev) =>
        prev
          ? {
              ...prev,
              messages_used: Number(data.used ?? prev.messages_used + 1),
              message_limit: Number(data.limit ?? prev.message_limit),
              plan: typeof data.plan === 'string' ? data.plan : prev.plan,
            }
          : prev,
      );

      if (data.message) {
        setRecentMessages((prev) => [data.message as SentMessageItem, ...prev.slice(0, 14)]);
      }

      setMessageText('');
      onNotify(`WhatsApp message sent (${data.used}/${data.limit} used)`);
      if (Number(data.used) >= Number(data.limit)) {
        setLimitBanner(
          `Free limit reached (${data.used} / ${data.limit} messages used).`,
        );
      }
    } catch (err: unknown) {
      setSendError(err instanceof Error ? err.message : 'Unable to send WhatsApp message.');
    } finally {
      setSending(false);
    }
  };

  const handleRequestQuota = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRequest(true);
    setRequestError(null);
    try {
      const amount = Number(requestedAmount);
      const res = await authFetch('/api/whatsapp/request-quota', {
        method: 'POST',
        body: JSON.stringify({
          requested_amount: amount,
          reason: requestReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRequestError(data?.message || data?.error || 'Could not submit your request.');
        return;
      }
      if (data.request) {
        setQuotaRequests((prev) => [data.request as QuotaRequestItem, ...prev]);
      }
      setShowRequestModal(false);
      setRequestReason('');
      onNotify('Additional message request submitted for review');
    } catch (err: unknown) {
      setRequestError(err instanceof Error ? err.message : 'Could not submit request.');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const used = customer?.messages_used ?? 0;
  const limit = customer?.message_limit ?? 100;
  const usagePercent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;
  const isLimitReached = customer ? used >= limit : false;
  const canSendNow = mockMode || evolutionConfigured || baileys.status === 'connected';

  if (!authReady) {
    return (
      <div className="rounded-2xl border border-[#EFE2EA] bg-white p-6 text-xs text-[#6E5563]">
        Checking your account session...
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="rounded-2xl border border-[#EFE2EA] bg-white p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#15050D]">
              <MessageCircle className="h-5 w-5 text-[#A80D47]" />
              <h2 className="font-display text-base font-bold">
                WhatsApp Messaging (Baileys QR)
              </h2>
            </div>
            <p className="max-w-lg text-xs leading-relaxed text-[#6E5563]">
              Sign in with Google to pair your WhatsApp directly by QR code (no Evolution API key needed) and manage your studio&apos;s message quota.
            </p>
            {statusError && (
              <p className="text-xs font-semibold text-[#B91C1C]">{statusError}</p>
            )}
          </div>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleSignIn()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#15050D] px-5 text-xs font-bold text-white hover:bg-[#A80D47] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* WhatsApp Connection Card (Evolution API v2 or Baileys / Mock QR) */}
      <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#A80D47]" />
                <h2 className="font-display text-base font-bold text-[#15050D]">
                  {evolutionConfigured
                    ? 'Evolution API v2 Connection'
                    : 'WhatsApp Web Socket (Baileys)'}
                </h2>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    baileys.status === 'connected'
                      ? 'bg-[#ECFDF5] text-[#059669]'
                      : baileys.status === 'qr_ready' || baileys.status === 'connecting'
                        ? 'bg-[#FFF7ED] text-[#C2410C]'
                        : 'bg-[#F1F5F9] text-[#475569]'
                  }`}
                >
                  {baileys.status === 'qr_ready' ? 'Scan QR' : baileys.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#6E5563]">
                {baileys.status === 'connected'
                  ? `Linked to +${baileys.connectedNumber ?? 'WhatsApp'}. Ready to send messages without an Evolution API key.`
                  : 'Link your own WhatsApp account by scanning a QR code or using an 8-digit pairing code. Auth state is saved securely in PostgreSQL.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {baileys.status === 'connected' ? (
                <button
                  type="button"
                  disabled={linkingBusy}
                  onClick={() => void handleDisconnectBaileys()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-3.5 text-xs font-semibold text-[#B91C1C] hover:border-[#B91C1C] cursor-pointer"
                >
                  <Unplug className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={linkingBusy}
                  onClick={() => void handleConnectBaileys(false)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#B81054] px-4 text-xs font-bold text-white hover:bg-[#9D0C47] disabled:opacity-50 cursor-pointer"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>
                    {linkingBusy || baileys.status === 'connecting'
                      ? 'Starting...'
                      : baileys.status === 'qr_ready'
                        ? 'Refresh QR'
                        : 'Connect with QR'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {baileys.status !== 'connected' && (
            <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-[#EFE2EA] bg-[#FCF9FB] p-4 sm:grid-cols-2">
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#EFE2EA] bg-white p-4 text-center">
                {qrDataUrl ? (
                  <>
                    <img
                      src={qrDataUrl}
                      alt="WhatsApp pairing QR code"
                      className="h-44 w-44 rounded-lg"
                    />
                    <p className="mt-2 text-[11px] font-semibold text-[#15050D]">
                      WhatsApp → Linked Devices → Link a Device
                    </p>
                  </>
                ) : baileys.pairingCode ? (
                  <div className="py-6">
                    <p className="text-[11px] font-semibold text-[#6E5563]">
                      Enter this 8-digit code in WhatsApp
                    </p>
                    <p className="mt-2 font-mono text-2xl font-extrabold tracking-[0.2em] text-[#A80D47]">
                      {baileys.pairingCode}
                    </p>
                  </div>
                ) : (
                  <div className="py-8 text-xs text-[#7A5C6E]">
                    {baileys.status === 'connecting'
                      ? 'Generating QR code from WhatsApp Web...'
                      : 'Click "Connect with QR" to generate a pairing code.'}
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between space-y-3">
                <div>
                  <p className="text-xs font-bold text-[#15050D]">
                    Alternative: 8-digit phone pairing code
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#6E5563]">
                    Enter digits only with country code (e.g. 9779801234567).
                  </p>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="tel"
                      value={pairingPhone}
                      onChange={(e) => setPairingPhone(e.target.value)}
                      placeholder="9779801234567"
                      className="min-h-[38px] flex-1 rounded-xl border border-[#E5D5DF] bg-white px-3 text-xs text-[#15050D] focus:border-[#A80D47] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={linkingBusy || !pairingPhone.trim()}
                      onClick={() => void handleConnectBaileys(true)}
                      className="min-h-[38px] rounded-xl border border-[#A80D47] bg-white px-3 text-xs font-bold text-[#A80D47] hover:bg-[#FFF4F8] disabled:opacity-45 whitespace-nowrap cursor-pointer"
                    >
                      Get code
                    </button>
                  </div>
                </div>

                <div className="flex items-start gap-2 rounded-lg bg-[#FFFBF2] p-2.5 text-[11px] text-[#7C4A03]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    Uses unofficial WhatsApp Web via Baileys (free, no API key). Sessions can disconnect on server restarts, and bulk messaging risks temporary WhatsApp limits.
                  </span>
                </div>
              </div>
            </div>
          )}

          {baileys.lastError && (
            <p className="mt-3 text-xs font-semibold text-[#B91C1C]">{baileys.lastError}</p>
          )}
        </div>

      {/* Account & Usage Quota Card */}
      <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <MessageCircle className="h-4 w-4 text-[#A80D47]" />
              <h2 className="font-display text-base font-bold text-[#15050D]">
                WhatsApp Messaging &amp; Quota
              </h2>
              {customer && (
                <span className="rounded-md bg-[#FDF4F7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#A80D47]">
                  {customer.plan} plan
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#6E5563]">
              Signed in as <strong className="text-[#15050D]">{firebaseUser.email}</strong>
              {customer ? ` · Instance: ${customer.instance_name}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={loading}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-3 text-xs font-semibold text-[#15050D] hover:border-[#A80D47] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void logOut()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#E5D5DF] bg-white px-3 text-xs font-semibold text-[#6E5563] hover:border-[#A80D47] hover:text-[#A80D47] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Usage Progress Bar */}
        <div className="mt-5 rounded-xl border border-[#EFE2EA] bg-[#FCF9FB] p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7A5C6E]">
                Message usage
              </p>
              <p className="mt-0.5 font-display text-lg font-extrabold text-[#15050D] tabular-nums">
                {used} <span className="text-sm font-medium text-[#7A5C6E]">/ {limit} messages</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRequestModal(true)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#A80D47] bg-white px-3.5 text-xs font-bold text-[#A80D47] hover:bg-[#FFF4F8] cursor-pointer"
            >
              <span>Request More Messages</span>
            </button>
          </div>

          <div
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EFE2EA]"
            role="progressbar"
            aria-valuenow={used}
            aria-valuemin={0}
            aria-valuemax={limit}
            aria-label="WhatsApp message quota usage"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isLimitReached
                  ? 'bg-[#B91C1C]'
                  : usagePercent >= 80
                    ? 'bg-[#D97706]'
                    : 'bg-[#A80D47]'
              }`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>

          <p className="mt-2 text-[11px] text-[#6E5563]">
            {isLimitReached
              ? 'You have reached your current message limit. Sending is paused until more messages are approved.'
              : `${Math.max(0, limit - used)} messages remaining on your ${customer?.plan ?? 'free'} plan. Quota only increments after a confirmed send.`}
          </p>
        </div>

        {statusError && (
          <p className="mt-3 text-xs font-semibold text-[#B91C1C]">{statusError}</p>
        )}

        {limitBanner && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F5C2C7] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B]">
            <span className="font-semibold">{limitBanner}</span>
            <button
              type="button"
              onClick={() => setShowRequestModal(true)}
              className="rounded-full bg-[#991B1B] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#7F1D1D] cursor-pointer"
            >
              Request More Messages
            </button>
          </div>
        )}
      </div>

      {/* Send Message Composer */}
      <form
        onSubmit={(e) => void handleSend(e)}
        className="rounded-2xl border border-[#EFE2EA] bg-white p-5 sm:p-6 space-y-4"
      >
        <div>
          <h3 className="font-display text-sm font-bold text-[#15050D]">
            Send a WhatsApp message
          </h3>
          <p className="mt-0.5 text-[11px] text-[#6E5563]">
            {mockMode
              ? 'Simulated mode active — no real WhatsApp network calls are made.'
              : evolutionConfigured
                ? 'Sending via Evolution API v2 server proxy.'
                : canSendNow
                  ? 'Sending via your linked WhatsApp Web (Baileys) session.'
                  : 'Link your WhatsApp Web QR code above to enable sending.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="wa-recipient"
              className="mb-1 block text-[11px] font-semibold text-[#4D3041]"
            >
              Recipient (with country code)
            </label>
            <input
              id="wa-recipient"
              type="tel"
              required
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="9779801234567"
              className="min-h-[40px] w-full rounded-xl border border-[#E5D5DF] bg-white px-3 text-xs text-[#15050D] focus:border-[#A80D47] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="wa-message"
              className="mb-1 block text-[11px] font-semibold text-[#4D3041]"
            >
              Message text
            </label>
            <textarea
              id="wa-message"
              rows={3}
              required
              maxLength={4096}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Write your appointment reminder, update, or confirmation..."
              className="w-full rounded-xl border border-[#E5D5DF] bg-white p-3 text-xs text-[#15050D] focus:border-[#A80D47] focus:outline-none"
            />
          </div>
        </div>

        {sendError && (
          <p className="text-xs font-semibold text-[#B91C1C]">{sendError}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-[#7A5C6E] tabular-nums">
            {messageText.length} / 4096 characters
          </span>
          <div className="flex items-center gap-2">
            {isLimitReached && (
              <button
                type="button"
                onClick={() => setShowRequestModal(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#A80D47] bg-white px-4 text-xs font-bold text-[#A80D47] hover:bg-[#FFF4F8] cursor-pointer"
              >
                <span>Request More Messages</span>
              </button>
            )}
            <button
              type="submit"
              disabled={sending || isLimitReached || !customer || !canSendNow}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#B81054] px-5 text-xs font-bold text-white hover:bg-[#9D0C47] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sending ? 'Sending...' : 'Send message'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Quota Requests & Recent Messages */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#15050D]">
            Quota requests ({quotaRequests.length})
          </h3>
          {quotaRequests.length === 0 ? (
            <p className="mt-3 text-xs text-[#7A5C6E]">
              No quota increase requests submitted yet.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#F4ECF0]">
              {quotaRequests.map((req) => (
                <div key={req.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#15050D] tabular-nums">
                      +{req.requested_amount.toLocaleString()} messages
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6E5563] break-words">
                      {req.reason}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold capitalize ${
                      req.status === 'approved'
                        ? 'bg-[#ECFDF5] text-[#059669]'
                        : req.status === 'rejected'
                          ? 'bg-[#FEF2F2] text-[#B91C1C]'
                          : 'bg-[#FFF7ED] text-[#C2410C]'
                    }`}
                  >
                    {req.status === 'approved' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#EFE2EA] bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#15050D]">
            Recent sent messages ({recentMessages.length})
          </h3>
          {recentMessages.length === 0 ? (
            <p className="mt-3 text-xs text-[#7A5C6E]">
              Confirmed WhatsApp messages will appear here.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#F4ECF0]">
              {recentMessages.map((msg) => (
                <div key={msg.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#15050D] tabular-nums">
                      +{msg.recipient}
                    </p>
                    <span className="text-[10px] text-[#8E7483] tabular-nums">
                      {new Date(msg.created_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-[#6E5563]">
                    {msg.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Request More Messages Modal */}
      {showRequestModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#15050D]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-quota-title"
        >
          <div className="animate-modal-pop w-full max-w-md rounded-3xl border border-[#EFE2EA] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="request-quota-title"
                  className="font-display text-lg font-bold text-[#15050D]"
                >
                  Request More Messages
                </h3>
                <p className="mt-1 text-xs text-[#6E5563]">
                  Currently using {used} of {limit} messages on the {customer?.plan ?? 'free'} plan.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowRequestModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE2EA] text-[#6E5563] hover:text-[#15050D] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleRequestQuota(e)} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="quota-amount"
                  className="mb-1 block text-xs font-semibold text-[#15050D]"
                >
                  Additional messages needed
                </label>
                <input
                  id="quota-amount"
                  type="number"
                  min={10}
                  max={100000}
                  step={10}
                  required
                  value={requestedAmount}
                  onChange={(e) => setRequestedAmount(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#E5D5DF] bg-white px-3 text-sm text-[#15050D] focus:border-[#A80D47] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="quota-reason"
                  className="mb-1 block text-xs font-semibold text-[#15050D]"
                >
                  Reason
                </label>
                <textarea
                  id="quota-reason"
                  rows={3}
                  maxLength={500}
                  required
                  value={requestReason}
                  onChange={(e) => setRequestReason(e.target.value)}
                  placeholder="e.g., Growing monthly appointment reminders and membership renewals"
                  className="w-full rounded-xl border border-[#E5D5DF] bg-white p-3 text-xs text-[#15050D] focus:border-[#A80D47] focus:outline-none"
                />
              </div>

              {requestError && (
                <p className="text-xs font-semibold text-[#B91C1C]">{requestError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="min-h-[40px] rounded-full border border-[#E5D5DF] px-4 text-xs font-semibold text-[#6E5563] hover:text-[#15050D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRequest}
                  className="min-h-[40px] rounded-full bg-[#B81054] px-5 text-xs font-bold text-white hover:bg-[#9D0C47] disabled:opacity-50 cursor-pointer"
                >
                  {submittingRequest ? 'Submitting...' : 'Submit request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
