export type MappedSmsStatus = 'pending' | 'processed' | 'sent' | 'delivered' | 'failed';

export interface SmsGateAuthContext {
  baseUrl: string;
  username: string;
  password: string;
  jwtAccessToken?: string | null;
  jwtRefreshToken?: string | null;
  jwtExpiresAt?: Date | null;
  onTokenUpdate?: (tokens: {
    accessToken: string;
    refreshToken: string | null;
    expiresAt: Date;
  }) => Promise<void> | void;
}

export interface SendSmsResult {
  providerMessageId: string;
  status: MappedSmsStatus;
  rawState: string;
}

export interface SmsStatusResult {
  status: MappedSmsStatus;
  rawState: string;
  error?: string;
}

export class SmsGateError extends Error {
  public readonly retryable: boolean;
  public readonly statusCode?: number;

  constructor(message: string, retryable: boolean, statusCode?: number) {
    super(message);
    this.name = 'SmsGateError';
    this.retryable = retryable;
    this.statusCode = statusCode;
  }
}

export function mapSmsGateState(rawState: unknown): MappedSmsStatus {
  const s = typeof rawState === 'string' ? rawState.trim().toLowerCase() : '';
  switch (s) {
    case 'delivered':
      return 'delivered';
    case 'sent':
      return 'sent';
    case 'processed':
      return 'processed';
    case 'failed':
    case 'cancelled':
    case 'canceling':
    case 'cancelling':
      return 'failed';
    case 'pending':
    default:
      return 'pending';
  }
}

function basicAuthHeader(username: string, password: string): string {
  const encoded = Buffer.from(`${username}:${password}`, 'utf8').toString('base64');
  return `Basic ${encoded}`;
}

async function getAuthHeader(ctx: SmsGateAuthContext): Promise<{ header: string; usedJwt: boolean }> {
  // Reuse cached JWT if valid for at least 60 more seconds
  if (
    ctx.jwtAccessToken &&
    ctx.jwtExpiresAt &&
    ctx.jwtExpiresAt.getTime() > Date.now() + 60_000
  ) {
    return { header: `Bearer ${ctx.jwtAccessToken}`, usedJwt: true };
  }

  // Try refreshing existing refresh token first
  if (ctx.jwtRefreshToken) {
    try {
      const refreshRes = await fetch(`${ctx.baseUrl}/auth/token/refresh`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ctx.jwtRefreshToken}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (refreshRes.ok) {
        const body = (await refreshRes.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_at?: string;
        };
        if (body.access_token) {
          const expiresAt = body.expires_at
            ? new Date(body.expires_at)
            : new Date(Date.now() + 55 * 60_000);
          ctx.jwtAccessToken = body.access_token;
          ctx.jwtRefreshToken = body.refresh_token ?? ctx.jwtRefreshToken;
          ctx.jwtExpiresAt = expiresAt;
          if (ctx.onTokenUpdate) {
            await ctx.onTokenUpdate({
              accessToken: body.access_token,
              refreshToken: ctx.jwtRefreshToken ?? null,
              expiresAt,
            });
          }
          return { header: `Bearer ${body.access_token}`, usedJwt: true };
        }
      }
    } catch {
      // Fall through to minting a fresh token
    }
  }

  // Mint JWT token pair using HTTP Basic Auth per docs.sms-gate.app
  try {
    const tokenRes = await fetch(`${ctx.baseUrl}/auth/token`, {
      method: 'POST',
      headers: {
        Authorization: basicAuthHeader(ctx.username, ctx.password),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ttl: 3600,
        scopes: ['messages:send', 'messages:read'],
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (tokenRes.ok) {
      const body = (await tokenRes.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_at?: string;
      };
      if (body.access_token) {
        const expiresAt = body.expires_at
          ? new Date(body.expires_at)
          : new Date(Date.now() + 55 * 60_000);
        ctx.jwtAccessToken = body.access_token;
        ctx.jwtRefreshToken = body.refresh_token ?? null;
        ctx.jwtExpiresAt = expiresAt;
        if (ctx.onTokenUpdate) {
          await ctx.onTokenUpdate({
            accessToken: body.access_token,
            refreshToken: body.refresh_token ?? null,
            expiresAt,
          });
        }
        return { header: `Bearer ${body.access_token}`, usedJwt: true };
      }
    }

    // Invalid credentials on auth endpoint: do NOT retry blindly
    if (tokenRes.status === 401 || tokenRes.status === 403) {
      throw new SmsGateError('Invalid SMSGate username or password.', false, tokenRes.status);
    }

    // Self-hosted servers without /auth/token return 404/405 -> fall back to Basic Auth
    if (tokenRes.status === 404 || tokenRes.status === 405) {
      return { header: basicAuthHeader(ctx.username, ctx.password), usedJwt: false };
    }
  } catch (err) {
    if (err instanceof SmsGateError) throw err;
    // Network issue on token mint: allow Basic fallback check only if server expects Basic, else throw retryable
    throw new SmsGateError('Unable to reach SMSGate authentication endpoint.', true);
  }

  return { header: basicAuthHeader(ctx.username, ctx.password), usedJwt: false };
}

export async function sendViaSmsGate(
  ctx: SmsGateAuthContext,
  payload: {
    phone: string;
    text: string;
    idempotencyKey?: string;
  },
): Promise<SendSmsResult> {
  const { header } = await getAuthHeader(ctx);

  const headers: Record<string, string> = {
    Authorization: header,
    'Content-Type': 'application/json',
  };
  if (payload.idempotencyKey) {
    headers['Idempotency-Key'] = payload.idempotencyKey;
  }

  let res: Response;
  try {
    res = await fetch(`${ctx.baseUrl}/messages`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        textMessage: { text: payload.text },
        phoneNumbers: [payload.phone],
        withDeliveryReport: true,
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new SmsGateError('Network timeout connecting to SMSGate.', true);
  }

  if (res.status === 401 || res.status === 403) {
    throw new SmsGateError('SMSGate authentication failed. Check your credentials.', false, res.status);
  }
  if (res.status === 429 || res.status >= 500) {
    throw new SmsGateError(`SMSGate temporary error (HTTP ${res.status}).`, true, res.status);
  }
  if (!res.ok) {
    throw new SmsGateError(`SMSGate rejected the message (HTTP ${res.status}).`, false, res.status);
  }

  const data = (await res.json()) as { id?: string; state?: string };
  if (!data.id) {
    throw new SmsGateError('SMSGate did not return a message ID.', false, res.status);
  }

  const rawState = typeof data.state === 'string' ? data.state : 'Pending';
  return {
    providerMessageId: String(data.id),
    status: mapSmsGateState(rawState),
    rawState,
  };
}

export async function fetchSmsGateStatus(
  ctx: SmsGateAuthContext,
  providerMessageId: string,
): Promise<SmsStatusResult> {
  const { header } = await getAuthHeader(ctx);

  let res: Response;
  try {
    res = await fetch(
      `${ctx.baseUrl}/messages/${encodeURIComponent(providerMessageId)}`,
      {
        method: 'GET',
        headers: {
          Authorization: header,
        },
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    throw new SmsGateError('Network error checking SMS delivery status.', true);
  }

  if (!res.ok) {
    const retryable = res.status === 429 || res.status >= 500;
    throw new SmsGateError(`Status check returned HTTP ${res.status}.`, retryable, res.status);
  }

  const data = (await res.json()) as {
    state?: string;
    recipients?: Array<{ state?: string; error?: string }>;
  };

  const firstRecipient = Array.isArray(data.recipients) ? data.recipients[0] : undefined;
  const rawState = firstRecipient?.state || data.state || 'Pending';
  return {
    status: mapSmsGateState(rawState),
    rawState,
    error: firstRecipient?.error,
  };
}
