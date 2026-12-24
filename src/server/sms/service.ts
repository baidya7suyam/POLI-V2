import crypto from 'node:crypto';
import { and, desc, eq, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  smsGateways,
  smsMessages,
  smsOptOuts,
  type SmsGatewayRow,
} from '../../db/schema.ts';
import {
  fetchSmsGateStatus,
  mapSmsGateState,
  sendViaSmsGate,
  SmsGateError,
  type SmsGateAuthContext,
} from './client.ts';
import {
  analyzeSmsText,
  decryptSecret,
  encryptSecret,
  maskUsername,
  normalizeNepaliPhone,
  validateSmsGateBaseUrl,
  verifySmsGateSignature,
} from './utils.ts';
import { isMockMode } from '../mockConfig.ts';

export const SMS_MIN_INTERVAL_MS = 65_000;
export const SMS_MAX_ATTEMPTS = 3;

export const DEFAULT_SMS_GATE_BASE_URL = (
  process.env['SMS_GATE_BASE_URL'] || 'https://api.sms-gate.app/3rdparty/v1'
).trim();

function startOfTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function buildAuthContext(gateway: SmsGatewayRow): SmsGateAuthContext {
  const username = decryptSecret(gateway.usernameEncrypted);
  const password = decryptSecret(gateway.passwordEncrypted);
  const jwtAccessToken = gateway.jwtAccessTokenEncrypted
    ? decryptSecret(gateway.jwtAccessTokenEncrypted)
    : null;
  const jwtRefreshToken = gateway.jwtRefreshTokenEncrypted
    ? decryptSecret(gateway.jwtRefreshTokenEncrypted)
    : null;

  return {
    baseUrl: gateway.baseUrl,
    username,
    password,
    jwtAccessToken,
    jwtRefreshToken,
    jwtExpiresAt: gateway.jwtExpiresAt,
    onTokenUpdate: async (tokens) => {
      await db
        .update(smsGateways)
        .set({
          jwtAccessTokenEncrypted: encryptSecret(tokens.accessToken),
          jwtRefreshTokenEncrypted: tokens.refreshToken
            ? encryptSecret(tokens.refreshToken)
            : null,
          jwtExpiresAt: tokens.expiresAt,
          updatedAt: new Date(),
        })
        .where(eq(smsGateways.id, gateway.id));
    },
  };
}

export async function getSmsGatewayPublicStatus(customerId: number) {
  const [gateway] = await db
    .select()
    .from(smsGateways)
    .where(eq(smsGateways.customerId, customerId))
    .limit(1);

  const [todayCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(smsMessages)
    .where(
      and(
        eq(smsMessages.customerId, customerId),
        gte(smsMessages.createdAt, startOfTodayUtc()),
        ne(smsMessages.status, 'failed'),
      ),
    );

  const [optOutCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(smsOptOuts)
    .where(eq(smsOptOuts.customerId, customerId));

  const appUrl = (process.env['APP_URL'] || '').trim().replace(/\/+$/, '');
  const hasPublicUrl = appUrl.startsWith('https://');

  const mock = isMockMode();
  return {
    connected: Boolean(gateway?.connected),
    usernameHint: gateway?.usernameHint || '',
    baseUrl: gateway?.baseUrl || DEFAULT_SMS_GATE_BASE_URL,
    dailyLimit: gateway?.dailyLimit ?? 100,
    hasWebhookKey: Boolean(gateway?.webhookSigningKeyEncrypted),
    usedToday: todayCountRow?.count ?? 0,
    optOutsCount: optOutCountRow?.count ?? 0,
    lastSentAt: gateway?.lastSentAt ? gateway.lastSentAt.toISOString() : null,
    encryptionConfigured: mock || Boolean((process.env['SMS_ENCRYPTION_KEY'] || '').trim()),
    mockMode: mock,
    hasPublicUrl,
    webhookUrl: hasPublicUrl ? `${appUrl}/api/sms/webhook` : null,
  };
}

export async function saveSmsGatewaySettings(
  customerId: number,
  input: {
    username?: string;
    password?: string;
    baseUrl?: string;
    dailyLimit?: number;
    webhookSigningKey?: string;
  },
) {
  const [existing] = await db
    .select()
    .from(smsGateways)
    .where(eq(smsGateways.customerId, customerId))
    .limit(1);

  const rawBaseUrl = input.baseUrl?.trim() || existing?.baseUrl || DEFAULT_SMS_GATE_BASE_URL;
  const validatedBaseUrl = validateSmsGateBaseUrl(rawBaseUrl);

  const dailyLimit =
    input.dailyLimit !== undefined
      ? Math.max(1, Math.min(2000, Math.floor(Number(input.dailyLimit))))
      : existing?.dailyLimit ?? 100;

  const username = input.username?.trim() || (isMockMode() && !existing ? 'demo_phone' : undefined);
  const password =
    input.password && input.password.length > 0
      ? input.password
      : isMockMode() && !existing
        ? 'mock-password'
        : undefined;

  if (!existing && (!username || !password)) {
    throw new Error('SMSGate username and password are required to connect.');
  }

  const usernameEncrypted = username
    ? encryptSecret(username)
    : existing!.usernameEncrypted;
  const passwordEncrypted =
    password && password.length > 0
      ? encryptSecret(password)
      : existing!.passwordEncrypted;
  const usernameHint = username ? maskUsername(username) : existing!.usernameHint;

  const webhookSigningKeyEncrypted =
    input.webhookSigningKey !== undefined && input.webhookSigningKey.trim().length > 0
      ? encryptSecret(input.webhookSigningKey.trim())
      : existing?.webhookSigningKeyEncrypted ?? null;

  const credentialsChanged = Boolean(username || (password && password.length > 0) || input.baseUrl);

  await db
    .insert(smsGateways)
    .values({
      customerId,
      baseUrl: validatedBaseUrl,
      usernameEncrypted,
      passwordEncrypted,
      usernameHint,
      webhookSigningKeyEncrypted,
      dailyLimit,
      connected: true,
      jwtAccessTokenEncrypted: null,
      jwtRefreshTokenEncrypted: null,
      jwtExpiresAt: null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: smsGateways.customerId,
      set: {
        baseUrl: validatedBaseUrl,
        usernameEncrypted,
        passwordEncrypted,
        usernameHint,
        webhookSigningKeyEncrypted,
        dailyLimit,
        connected: true,
        ...(credentialsChanged
          ? {
              jwtAccessTokenEncrypted: null,
              jwtRefreshTokenEncrypted: null,
              jwtExpiresAt: null,
            }
          : {}),
        updatedAt: new Date(),
      },
    });

  return getSmsGatewayPublicStatus(customerId);
}

export async function disconnectSmsGateway(customerId: number) {
  await db.delete(smsGateways).where(eq(smsGateways.customerId, customerId));
  return getSmsGatewayPublicStatus(customerId);
}

export async function isNumberOptedOut(customerId: number, canonicalPhone: string): Promise<boolean> {
  const [row] = await db
    .select({ id: smsOptOuts.id })
    .from(smsOptOuts)
    .where(
      and(
        eq(smsOptOuts.customerId, customerId),
        eq(smsOptOuts.phone, canonicalPhone),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function addSmsOptOut(customerId: number, rawPhone: string, reason = '') {
  const phone = normalizeNepaliPhone(rawPhone);
  if (!phone) {
    throw new Error('Enter a valid Nepali mobile number (98XXXXXXXX or 97XXXXXXXX).');
  }
  const [row] = await db
    .insert(smsOptOuts)
    .values({
      customerId,
      phone,
      reason: reason.trim().slice(0, 200),
    })
    .onConflictDoUpdate({
      target: [smsOptOuts.customerId, smsOptOuts.phone],
      set: { reason: reason.trim().slice(0, 200) },
    })
    .returning();
  return row;
}

export async function removeSmsOptOut(customerId: number, optOutId: number) {
  await db
    .delete(smsOptOuts)
    .where(and(eq(smsOptOuts.id, optOutId), eq(smsOptOuts.customerId, customerId)));
}

export async function listSmsOptOuts(customerId: number) {
  return db
    .select()
    .from(smsOptOuts)
    .where(eq(smsOptOuts.customerId, customerId))
    .orderBy(desc(smsOptOuts.createdAt));
}

export async function listSmsMessages(customerId: number, limit = 50) {
  return db
    .select({
      id: smsMessages.id,
      recipient: smsMessages.recipient,
      body: smsMessages.body,
      encoding: smsMessages.encoding,
      parts: smsMessages.parts,
      status: smsMessages.status,
      providerMessageId: smsMessages.providerMessageId,
      attempts: smsMessages.attempts,
      error: smsMessages.error,
      createdAt: smsMessages.createdAt,
      updatedAt: smsMessages.updatedAt,
    })
    .from(smsMessages)
    .where(eq(smsMessages.customerId, customerId))
    .orderBy(desc(smsMessages.createdAt))
    .limit(limit);
}

/**
 * Single server-side SMS sending entry point for the entire application.
 * Validates Nepali phone numbers, respects opt-outs, enforces daily limits,
 * calculates GSM-7/Unicode parts, and enqueues durably for the 65s-spaced worker.
 */
export async function sendSms(params: {
  customerId: number;
  to: string;
  text: string;
  idempotencyKey?: string;
}) {
  const recipient = normalizeNepaliPhone(params.to);
  if (!recipient) {
    throw Object.assign(
      new Error('Invalid Nepali mobile number. Use 98XXXXXXXX, 97XXXXXXXX, or +977 format.'),
      { code: 'INVALID_PHONE', status: 400 },
    );
  }

  const trimmedText = params.text.trim();
  if (!trimmedText) {
    throw Object.assign(new Error('SMS text cannot be empty.'), {
      code: 'EMPTY_TEXT',
      status: 400,
    });
  }
  if (trimmedText.length > 1000) {
    throw Object.assign(new Error('SMS text cannot exceed 1,000 characters.'), {
      code: 'TEXT_TOO_LONG',
      status: 400,
    });
  }

  const [gateway] = await db
    .select()
    .from(smsGateways)
    .where(eq(smsGateways.customerId, params.customerId))
    .limit(1);

  if (!gateway || !gateway.connected) {
    throw Object.assign(
      new Error('SMS Gateway is not connected. Add your SMSGate credentials in Settings.'),
      { code: 'SMS_NOT_CONNECTED', status: 400 },
    );
  }

  if (await isNumberOptedOut(params.customerId, recipient)) {
    throw Object.assign(
      new Error(`${recipient} has opted out of SMS messages.`),
      { code: 'RECIPIENT_OPTED_OUT', status: 403 },
    );
  }

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(smsMessages)
    .where(
      and(
        eq(smsMessages.customerId, params.customerId),
        gte(smsMessages.createdAt, startOfTodayUtc()),
        ne(smsMessages.status, 'failed'),
      ),
    );

  const usedToday = countRow?.count ?? 0;
  if (usedToday >= gateway.dailyLimit) {
    throw Object.assign(
      new Error(`Daily SMS limit reached (${usedToday}/${gateway.dailyLimit}).`),
      { code: 'DAILY_LIMIT_REACHED', status: 429 },
    );
  }

  const analysis = analyzeSmsText(trimmedText);
  const idempotencyKey =
    params.idempotencyKey?.trim() ||
    `sms_${params.customerId}_${crypto.randomUUID()}`;

  // Avoid duplicate sends if idempotency key already exists
  const [existingMsg] = await db
    .select()
    .from(smsMessages)
    .where(eq(smsMessages.idempotencyKey, idempotencyKey))
    .limit(1);

  if (existingMsg) {
    return {
      duplicate: true,
      message: existingMsg,
      analysis,
    };
  }

  // Schedule next attempt respecting 65s spacing per user's connected phone
  const earliestNext = gateway.lastSentAt
    ? Math.max(Date.now(), gateway.lastSentAt.getTime() + SMS_MIN_INTERVAL_MS)
    : Date.now();

  const [created] = await db
    .insert(smsMessages)
    .values({
      customerId: params.customerId,
      recipient,
      body: trimmedText,
      encoding: analysis.encoding,
      parts: analysis.parts,
      status: 'queued',
      idempotencyKey,
      attempts: 0,
      nextAttemptAt: new Date(earliestNext),
    })
    .returning();

  // Trigger non-blocking immediate dispatch attempt if spacing allows
  void processSmsQueueTick().catch((err) => {
    console.error('Background SMS queue tick error:', err);
  });

  return {
    duplicate: false,
    message: created,
    analysis,
  };
}

let queueRunning = false;

export async function processSmsQueueTick(): Promise<void> {
  if (queueRunning) return;
  queueRunning = true;
  try {
    const now = new Date();
    const due = await db
      .select()
      .from(smsMessages)
      .where(and(eq(smsMessages.status, 'queued'), lte(smsMessages.nextAttemptAt, now)))
      .orderBy(smsMessages.createdAt)
      .limit(10);

    for (const msg of due) {
      // Never re-send if a provider ID was already received
      if (msg.providerMessageId) continue;

      const [gateway] = await db
        .select()
        .from(smsGateways)
        .where(eq(smsGateways.customerId, msg.customerId))
        .limit(1);

      if (!gateway || !gateway.connected) {
        await db
          .update(smsMessages)
          .set({
            status: 'failed',
            error: 'SMS Gateway disconnected.',
            updatedAt: new Date(),
          })
          .where(eq(smsMessages.id, msg.id));
        continue;
      }

      // Enforce at most 1 SMS every 65 seconds per phone
      if (
        gateway.lastSentAt &&
        Date.now() - gateway.lastSentAt.getTime() < SMS_MIN_INTERVAL_MS
      ) {
        const nextAllowed = new Date(gateway.lastSentAt.getTime() + SMS_MIN_INTERVAL_MS);
        await db
          .update(smsMessages)
          .set({ nextAttemptAt: nextAllowed, updatedAt: new Date() })
          .where(eq(smsMessages.id, msg.id));
        continue;
      }

      // Re-check opt-out immediately before sending
      if (await isNumberOptedOut(msg.customerId, msg.recipient)) {
        await db
          .update(smsMessages)
          .set({
            status: 'failed',
            error: 'Recipient opted out before send.',
            updatedAt: new Date(),
          })
          .where(eq(smsMessages.id, msg.id));
        continue;
      }

      const attemptNum = msg.attempts + 1;
      try {
        let providerMessageId: string;
        let nextStatus: 'pending' | 'processed' | 'sent' | 'delivered' | 'failed';

        if (isMockMode()) {
          providerMessageId = `mock_sms_${crypto.randomUUID().slice(0, 8)}`;
          nextStatus = 'pending';
        } else {
          const authCtx = buildAuthContext(gateway);
          const result = await sendViaSmsGate(authCtx, {
            phone: msg.recipient,
            text: msg.body,
            idempotencyKey: msg.idempotencyKey,
          });
          providerMessageId = result.providerMessageId;
          nextStatus = result.status;
        }

        await db
          .update(smsGateways)
          .set({ lastSentAt: new Date(), updatedAt: new Date() })
          .where(eq(smsGateways.id, gateway.id));

        await db
          .update(smsMessages)
          .set({
            status: nextStatus,
            providerMessageId,
            attempts: attemptNum,
            error: null,
            updatedAt: new Date(),
          })
          .where(eq(smsMessages.id, msg.id));
      } catch (err) {
        const retryable = err instanceof SmsGateError ? err.retryable : false;
        const message =
          err instanceof Error ? err.message : 'Unexpected SMS gateway error.';

        if (retryable && attemptNum < SMS_MAX_ATTEMPTS) {
          const backoffMs = Math.min(5 * 60_000, attemptNum * 30_000);
          await db
            .update(smsMessages)
            .set({
              attempts: attemptNum,
              nextAttemptAt: new Date(Date.now() + backoffMs),
              error: `Attempt ${attemptNum}/${SMS_MAX_ATTEMPTS}: ${message}`,
              updatedAt: new Date(),
            })
            .where(eq(smsMessages.id, msg.id));
        } else {
          await db
            .update(smsMessages)
            .set({
              status: 'failed',
              attempts: attemptNum,
              error: message,
              updatedAt: new Date(),
            })
            .where(eq(smsMessages.id, msg.id));
        }
      }
    }
  } finally {
    queueRunning = false;
  }
}

export async function pollPendingSmsStatuses(): Promise<void> {
  const inflight = await db
    .select()
    .from(smsMessages)
    .where(inArray(smsMessages.status, ['pending', 'processed']))
    .limit(20);

  if (isMockMode()) {
    const nowMs = Date.now();
    for (const msg of inflight) {
      const ageMs = nowMs - msg.updatedAt.getTime();
      if (msg.status === 'pending' && ageMs >= 4_000) {
        await db
          .update(smsMessages)
          .set({ status: 'sent', updatedAt: new Date() })
          .where(eq(smsMessages.id, msg.id));
      } else if (msg.status === 'processed' && ageMs >= 4_000) {
        await db
          .update(smsMessages)
          .set({ status: 'delivered', updatedAt: new Date() })
          .where(eq(smsMessages.id, msg.id));
      }
    }
    // Also advance simulated 'sent' messages to 'delivered' after 6s
    const sentRows = await db
      .select()
      .from(smsMessages)
      .where(and(eq(smsMessages.status, 'sent')))
      .limit(20);
    for (const msg of sentRows) {
      if (msg.providerMessageId?.startsWith('mock_sms_') && nowMs - msg.updatedAt.getTime() >= 6_000) {
        await db
          .update(smsMessages)
          .set({ status: 'delivered', updatedAt: new Date() })
          .where(eq(smsMessages.id, msg.id));
      }
    }
    return;
  }

  for (const msg of inflight) {
    if (!msg.providerMessageId) continue;
    const [gateway] = await db
      .select()
      .from(smsGateways)
      .where(eq(smsGateways.customerId, msg.customerId))
      .limit(1);
    if (!gateway || !gateway.connected) continue;

    try {
      const authCtx = buildAuthContext(gateway);
      const statusRes = await fetchSmsGateStatus(authCtx, msg.providerMessageId);
      if (statusRes.status !== msg.status || statusRes.error) {
        await db
          .update(smsMessages)
          .set({
            status: statusRes.status,
            error: statusRes.error ?? msg.error,
            updatedAt: new Date(),
          })
          .where(eq(smsMessages.id, msg.id));
      }
    } catch {
      // Non-fatal polling error; leave state unchanged (never auto-retry Processed)
    }
  }
}

export async function handleSmsGateWebhook(params: {
  rawBody: Buffer;
  timestamp: string;
  signature: string;
}): Promise<{ matched: boolean; updated: boolean }> {
  const gateways = await db
    .select()
    .from(smsGateways)
    .where(eq(smsGateways.connected, true));

  let matchedGateway: SmsGatewayRow | null = null;
  for (const gw of gateways) {
    if (!gw.webhookSigningKeyEncrypted) continue;
    try {
      const signingKey = decryptSecret(gw.webhookSigningKeyEncrypted);
      if (
        verifySmsGateSignature(params.rawBody, params.timestamp, params.signature, signingKey)
      ) {
        matchedGateway = gw;
        break;
      }
    } catch {
      continue;
    }
  }

  if (!matchedGateway) {
    return { matched: false, updated: false };
  }

  let parsed: {
    event?: string;
    payload?: { messageId?: string; id?: string; state?: string; reason?: string };
  };
  try {
    parsed = JSON.parse(params.rawBody.toString('utf8'));
  } catch {
    return { matched: true, updated: false };
  }

  const providerMessageId = parsed.payload?.messageId || parsed.payload?.id;
  if (!providerMessageId) {
    return { matched: true, updated: false };
  }

  let nextStatus = parsed.payload?.state
    ? mapSmsGateState(parsed.payload.state)
    : undefined;

  if (!nextStatus && typeof parsed.event === 'string') {
    if (parsed.event.includes('delivered')) nextStatus = 'delivered';
    else if (parsed.event.includes('sent')) nextStatus = 'sent';
    else if (parsed.event.includes('failed')) nextStatus = 'failed';
  }

  if (!nextStatus) {
    return { matched: true, updated: false };
  }

  const [updated] = await db
    .update(smsMessages)
    .set({
      status: nextStatus,
      error: parsed.payload?.reason ?? null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(smsMessages.customerId, matchedGateway.customerId),
        eq(smsMessages.providerMessageId, String(providerMessageId)),
      ),
    )
    .returning({ id: smsMessages.id });

  return { matched: true, updated: Boolean(updated) };
}
