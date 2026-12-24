import { and, eq } from 'drizzle-orm';
import makeWASocket, {
  BufferJSON,
  DisconnectReason,
  initAuthCreds,
  type AuthenticationCreds,
  type SignalDataTypeMap,
  type WASocket,
} from 'baileys';
import { db } from '../../db/index.ts';
import { baileysAuthState } from '../../db/schema.ts';
import { isMockMode } from '../mockConfig.ts';

export type BaileysConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'qr_ready'
  | 'connected';

export interface BaileysSessionSnapshot {
  status: BaileysConnectionStatus;
  qr: string | null;
  pairingCode: string | null;
  connectedNumber: string | null;
  lastError: string | null;
  updatedAt: string;
}

interface SessionEntry {
  socket: WASocket | null;
  status: BaileysConnectionStatus;
  qr: string | null;
  pairingCode: string | null;
  connectedNumber: string | null;
  lastError: string | null;
  updatedAt: number;
  restarting: boolean;
  mockTimer?: ReturnType<typeof setTimeout> | null;
}

const sessions = new Map<number, SessionEntry>();

function getOrInitEntry(customerId: number): SessionEntry {
  let entry = sessions.get(customerId);
  if (!entry) {
    entry = {
      socket: null,
      status: 'disconnected',
      qr: null,
      pairingCode: null,
      connectedNumber: null,
      lastError: null,
      updatedAt: Date.now(),
      restarting: false,
      mockTimer: null,
    };
    sessions.set(customerId, entry);
  }
  return entry;
}

const silentLogger = {
  level: 'silent',
  trace: () => {},
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: (msg: unknown) => {
    console.error('[Baileys]', msg);
  },
  fatal: (msg: unknown) => {
    console.error('[Baileys fatal]', msg);
  },
  child: () => silentLogger,
} as unknown as Parameters<typeof makeWASocket>[0]['logger'];

async function readAuthRow(customerId: number, keyId: string): Promise<string | null> {
  const [row] = await db
    .select({ dataJson: baileysAuthState.dataJson })
    .from(baileysAuthState)
    .where(
      and(
        eq(baileysAuthState.customerId, customerId),
        eq(baileysAuthState.keyId, keyId),
      ),
    )
    .limit(1);
  return row ? row.dataJson : null;
}

async function writeAuthRow(customerId: number, keyId: string, data: unknown): Promise<void> {
  const serialized = JSON.stringify(data, BufferJSON.replacer);
  await db
    .insert(baileysAuthState)
    .values({
      customerId,
      keyId,
      dataJson: serialized,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [baileysAuthState.customerId, baileysAuthState.keyId],
      set: {
        dataJson: serialized,
        updatedAt: new Date(),
      },
    });
}

async function deleteAuthRow(customerId: number, keyId: string): Promise<void> {
  await db
    .delete(baileysAuthState)
    .where(
      and(
        eq(baileysAuthState.customerId, customerId),
        eq(baileysAuthState.keyId, keyId),
      ),
    );
}

async function clearCustomerAuthState(customerId: number): Promise<void> {
  await db.delete(baileysAuthState).where(eq(baileysAuthState.customerId, customerId));
}

async function usePostgresAuthState(customerId: number) {
  const rawCreds = await readAuthRow(customerId, 'creds');
  const creds: AuthenticationCreds = rawCreds
    ? (JSON.parse(rawCreds, BufferJSON.reviver) as AuthenticationCreds)
    : initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(
          type: T,
          ids: string[],
        ): Promise<{ [id: string]: SignalDataTypeMap[T] }> => {
          const result: { [id: string]: SignalDataTypeMap[T] } = {};
          await Promise.all(
            ids.map(async (id) => {
              const raw = await readAuthRow(customerId, `${type}:${id}`);
              if (raw) {
                result[id] = JSON.parse(raw, BufferJSON.reviver) as SignalDataTypeMap[T];
              }
            }),
          );
          return result;
        },
        set: async (data: {
          [K in keyof SignalDataTypeMap]?: { [id: string]: SignalDataTypeMap[K] | null | undefined };
        }): Promise<void> => {
          const ops: Promise<void>[] = [];
          for (const category of Object.keys(data) as Array<keyof SignalDataTypeMap>) {
            const bucket = data[category];
            if (!bucket) continue;
            for (const id of Object.keys(bucket)) {
              const value = bucket[id];
              const keyId = `${category}:${id}`;
              if (value === null || value === undefined) {
                ops.push(deleteAuthRow(customerId, keyId));
              } else {
                ops.push(writeAuthRow(customerId, keyId, value));
              }
            }
          }
          await Promise.all(ops);
        },
      },
    },
    saveCreds: async () => {
      await writeAuthRow(customerId, 'creds', creds);
    },
  };
}

export function getBaileysSnapshot(customerId: number): BaileysSessionSnapshot {
  const entry = getOrInitEntry(customerId);
  return {
    status: entry.status,
    qr: entry.qr,
    pairingCode: entry.pairingCode,
    connectedNumber: entry.connectedNumber,
    lastError: entry.lastError,
    updatedAt: new Date(entry.updatedAt).toISOString(),
  };
}

function extractStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const maybeBoom = error as { output?: { statusCode?: number }; statusCode?: number };
  return maybeBoom.output?.statusCode ?? maybeBoom.statusCode;
}

export async function connectBaileys(
  customerId: number,
  options: { pairingPhone?: string } = {},
): Promise<BaileysSessionSnapshot> {
  const entry = getOrInitEntry(customerId);

  if (entry.mockTimer) {
    clearTimeout(entry.mockTimer);
    entry.mockTimer = null;
  }

  // Simulated WhatsApp Web QR/pairing flow when MOCK_MODE is on (no real WhatsApp network calls)
  if (isMockMode()) {
    const cleanPhone = options.pairingPhone?.replace(/\D/g, '') || '';
    const useCode = Boolean(options.pairingPhone);
    if (useCode && !/^\d{7,15}$/.test(cleanPhone)) {
      entry.status = 'disconnected';
      entry.lastError = 'Pairing phone must contain 7 to 15 digits including country code.';
      entry.updatedAt = Date.now();
      return getBaileysSnapshot(customerId);
    }

    entry.status = 'qr_ready';
    entry.qr = useCode ? null : `poli-mock-whatsapp://pair?studio=${customerId}&ts=${Date.now()}`;
    entry.pairingCode = useCode ? '4829-1750' : null;
    entry.lastError = null;
    entry.updatedAt = Date.now();

    // Auto-complete simulated scan after 4 seconds so the user sees the live QR -> Connected flow
    entry.mockTimer = setTimeout(() => {
      entry.status = 'connected';
      entry.qr = null;
      entry.pairingCode = null;
      entry.connectedNumber = cleanPhone || '9779801234567';
      entry.lastError = null;
      entry.updatedAt = Date.now();
      entry.mockTimer = null;
    }, 4000);

    return getBaileysSnapshot(customerId);
  }

  if (entry.socket && entry.status === 'connected') {
    return getBaileysSnapshot(customerId);
  }

  // Close previous stale socket before creating a new one
  if (entry.socket) {
    try {
      entry.socket.end(undefined);
    } catch {
      // ignore close errors
    }
    entry.socket = null;
  }

  entry.status = 'connecting';
  entry.qr = null;
  entry.pairingCode = null;
  entry.lastError = null;
  entry.updatedAt = Date.now();

  const { state, saveCreds } = await usePostgresAuthState(customerId);

  const socket = makeWASocket({
    auth: state,
    logger: silentLogger,
    browser: ['Poli Studio', 'Chrome', '1.0.0'],
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  entry.socket = socket;

  socket.ev.on('creds.update', () => {
    void saveCreds().catch((err) => {
      console.error('Failed to persist Baileys credentials:', err);
    });
  });

  socket.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !options.pairingPhone) {
      entry.status = 'qr_ready';
      entry.qr = qr;
      entry.lastError = null;
      entry.updatedAt = Date.now();
    }

    if (connection === 'open') {
      const rawId = socket.user?.id || '';
      const phonePart = rawId.split(':')[0]?.split('@')[0] || null;
      entry.status = 'connected';
      entry.qr = null;
      entry.pairingCode = null;
      entry.connectedNumber = phonePart;
      entry.lastError = null;
      entry.restarting = false;
      entry.updatedAt = Date.now();
    }

    if (connection === 'close') {
      const code = extractStatusCode(lastDisconnect?.error);
      entry.socket = null;
      entry.qr = null;
      entry.pairingCode = null;
      entry.updatedAt = Date.now();

      if (code === DisconnectReason.loggedOut) {
        entry.status = 'disconnected';
        entry.connectedNumber = null;
        entry.lastError = 'WhatsApp session was logged out. Connect again to scan a new QR.';
        void clearCustomerAuthState(customerId).catch((err) => {
          console.error('Failed to clear logged-out Baileys session:', err);
        });
        return;
      }

      if (code === DisconnectReason.restartRequired && !entry.restarting) {
        entry.restarting = true;
        entry.status = 'connecting';
        void connectBaileys(customerId).catch((err) => {
          entry.restarting = false;
          entry.status = 'disconnected';
          entry.lastError =
            err instanceof Error ? err.message : 'Could not reconnect WhatsApp session.';
          entry.updatedAt = Date.now();
        });
        return;
      }

      entry.status = 'disconnected';
      entry.connectedNumber = null;
      entry.lastError =
        code !== undefined
          ? `Connection closed (code ${code}). Tap Connect to retry.`
          : 'Connection closed. Tap Connect to retry.';
    }
  });

  if (options.pairingPhone && !socket.authState.creds.registered) {
    const digitsOnly = options.pairingPhone.replace(/\D/g, '');
    if (!/^\d{7,15}$/.test(digitsOnly)) {
      entry.lastError = 'Pairing phone must contain 7 to 15 digits including country code.';
      entry.status = 'disconnected';
      try {
        socket.end(undefined);
      } catch {
        // ignore
      }
      entry.socket = null;
      return getBaileysSnapshot(customerId);
    }
    try {
      // Wait briefly so the Noise handshake starts before requesting pairing code
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const code = await socket.requestPairingCode(digitsOnly);
      entry.pairingCode = code;
      entry.status = 'qr_ready';
      entry.updatedAt = Date.now();
    } catch (err) {
      entry.lastError =
        err instanceof Error ? err.message : 'Could not generate pairing code.';
      entry.updatedAt = Date.now();
    }
  }

  return getBaileysSnapshot(customerId);
}

export async function disconnectBaileys(customerId: number): Promise<BaileysSessionSnapshot> {
  const entry = getOrInitEntry(customerId);
  if (entry.mockTimer) {
    clearTimeout(entry.mockTimer);
    entry.mockTimer = null;
  }
  if (entry.socket) {
    try {
      await entry.socket.logout();
    } catch {
      try {
        entry.socket.end(undefined);
      } catch {
        // ignore
      }
    }
    entry.socket = null;
  }
  entry.status = 'disconnected';
  entry.qr = null;
  entry.pairingCode = null;
  entry.connectedNumber = null;
  entry.lastError = null;
  entry.restarting = false;
  entry.updatedAt = Date.now();

  if (!isMockMode()) {
    await clearCustomerAuthState(customerId);
  }
  return getBaileysSnapshot(customerId);
}

export function isBaileysConnected(customerId: number): boolean {
  const entry = sessions.get(customerId);
  if (!entry || entry.status !== 'connected') return false;
  return isMockMode() ? true : Boolean(entry.socket);
}

export async function sendBaileysText(
  customerId: number,
  normalizedDigits: string,
  text: string,
): Promise<{ ok: true; status: number; messageId: string | null }> {
  const entry = sessions.get(customerId);
  if (!entry || entry.status !== 'connected') {
    throw new Error('BAILEYS_NOT_CONNECTED');
  }
  if (isMockMode()) {
    return {
      ok: true,
      status: 201,
      messageId: `mock_wa_${Date.now()}`,
    };
  }
  if (!entry.socket) {
    throw new Error('BAILEYS_NOT_CONNECTED');
  }
  const jid = `${normalizedDigits}@s.whatsapp.net`;
  const sent = await entry.socket.sendMessage(jid, { text });
  return {
    ok: true,
    status: 201,
    messageId: sent?.key?.id ?? null,
  };
}
