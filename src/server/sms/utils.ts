import crypto from 'node:crypto';
import net from 'node:net';
import { isMockMode } from '../mockConfig.ts';

// Standard GSM-7 basic character set (1 septet each)
const GSM7_BASIC = new Set([
  '@', '£', '$', '¥', 'è', 'é', 'ù', 'ì', 'ò', 'Ç', '\n', 'Ø', 'ø', '\r', 'Å', 'å',
  'Δ', '_', 'Φ', 'Γ', 'Λ', 'Ω', 'Π', 'Ψ', 'Σ', 'Θ', 'Ξ', ' ', '!', '"', '#', '¤',
  '%', '&', "'", '(', ')', '*', '+', ',', '-', '.', '/', '0', '1', '2', '3', '4',
  '5', '6', '7', '8', '9', ':', ';', '<', '=', '>', '?', '¡', 'A', 'B', 'C', 'D',
  'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T',
  'U', 'V', 'W', 'X', 'Y', 'Z', 'Ä', 'Ö', 'Ñ', 'Ü', '§', '¿', 'a', 'b', 'c', 'd',
  'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't',
  'u', 'v', 'w', 'x', 'y', 'z', 'ä', 'ö', 'ñ', 'ü', 'à',
]);

// Extended GSM-7 characters (2 septets each: ESC + char)
const GSM7_EXTENDED = new Set(['^', '{', '}', '\\', '[', '~', ']', '|', '€', '\f']);

export interface SmsAnalysis {
  encoding: 'gsm7' | 'unicode';
  charCount: number;
  unitCount: number; // septets for GSM-7, UTF-16 code units for Unicode
  parts: number;
  singlePartLimit: number;
  multiPartLimit: number;
  remainingInPart: number;
}

export function analyzeSmsText(text: string): SmsAnalysis {
  let isGsm7 = true;
  let septets = 0;

  for (const ch of text) {
    if (GSM7_BASIC.has(ch)) {
      septets += 1;
    } else if (GSM7_EXTENDED.has(ch)) {
      septets += 2;
    } else {
      isGsm7 = false;
      break;
    }
  }

  if (isGsm7) {
    const single = 160;
    const multi = 153;
    const parts = septets === 0 ? 1 : septets <= single ? 1 : Math.ceil(septets / multi);
    const maxForParts = parts === 1 ? single : parts * multi;
    return {
      encoding: 'gsm7',
      charCount: text.length,
      unitCount: septets,
      parts,
      singlePartLimit: single,
      multiPartLimit: multi,
      remainingInPart: maxForParts - septets,
    };
  }

  const single = 70;
  const multi = 67;
  const units = text.length; // JS string length is UTF-16 code units (UCS-2)
  const parts = units === 0 ? 1 : units <= single ? 1 : Math.ceil(units / multi);
  const maxForParts = parts === 1 ? single : parts * multi;
  return {
    encoding: 'unicode',
    charCount: text.length,
    unitCount: units,
    parts,
    singlePartLimit: single,
    multiPartLimit: multi,
    remainingInPart: maxForParts - units,
  };
}

/**
 * Accepts Nepali mobile numbers:
 * - 98XXXXXXXX or 97XXXXXXXX (10 digits)
 * - 97798XXXXXXXX or 97797XXXXXXXX (13 digits)
 * - +97798XXXXXXXX or +97797XXXXXXXX
 * Returns canonical E.164 format (+9779XXXXXXXXX) or null if invalid.
 */
export function normalizeNepaliPhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const cleaned = input.replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  let local10: string | null = null;
  if (/^\+977(9[78]\d{8})$/.test(cleaned)) {
    local10 = cleaned.slice(4);
  } else if (/^977(9[78]\d{8})$/.test(cleaned)) {
    local10 = cleaned.slice(3);
  } else if (/^(9[78]\d{8})$/.test(cleaned)) {
    local10 = cleaned;
  }

  if (!local10) return null;
  return `+977${local10}`;
}

export function maskUsername(username: string): string {
  const trimmed = username.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 2) return `${trimmed[0]}*`;
  return `${trimmed.slice(0, 2)}${'*'.repeat(Math.min(6, trimmed.length - 3))}${trimmed.slice(-1)}`;
}

let ephemeralMockKey: Buffer | null = null;

function resolveEncryptionKey(explicitKey?: string): Buffer {
  const raw = (explicitKey ?? process.env['SMS_ENCRYPTION_KEY'] ?? '').trim();
  if (!raw) {
    if (isMockMode()) {
      if (!ephemeralMockKey) {
        ephemeralMockKey = crypto.randomBytes(32);
      }
      return ephemeralMockKey;
    }
    throw new Error('SMS_ENCRYPTION_KEY is not configured on the server.');
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  try {
    const asBase64 = Buffer.from(raw, 'base64');
    if (asBase64.length === 32 && asBase64.toString('base64') === raw) {
      return asBase64;
    }
  } catch {
    // fall through to SHA-256 derivation
  }
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

export function encryptSecret(plaintext: string, explicitKey?: string): string {
  const key = resolveEncryptionKey(explicitKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
}

export function decryptSecret(payload: string, explicitKey?: string): string {
  const key = resolveEncryptionKey(explicitKey);
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Invalid encrypted secret format.');
  }
  const iv = Buffer.from(parts[1], 'base64');
  const tag = Buffer.from(parts[2], 'base64');
  const ciphertext = Buffer.from(parts[3], 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

/**
 * Verifies SMSGate webhook HMAC-SHA256 signature.
 * Per docs.sms-gate.app: HMAC-SHA256(rawBody + timestamp, signingKey) compared in constant time.
 */
export function verifySmsGateSignature(
  rawBody: string | Buffer,
  timestamp: string,
  signatureHex: string,
  signingKey: string,
): boolean {
  if (!timestamp || !signatureHex || !signingKey) return false;
  const normalizedSig = signatureHex.trim().replace(/^v1=/i, '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedSig)) return false;

  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;
  const expected = crypto
    .createHmac('sha256', signingKey)
    .update(bodyStr + timestamp, 'utf8')
    .digest('hex');

  const a = Buffer.from(normalizedSig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.local')) return true;

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const octets = lower.split('.').map(Number);
    const [a, b] = octets;
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  if (ipVersion === 6) {
    if (lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
      return true;
    }
  }
  return false;
}

export function validateSmsGateBaseUrl(
  rawUrl: string,
  options: { allowPrivateForTest?: boolean } = {},
): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('SMSGate base URL is required.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('SMSGate base URL must be a valid URL.');
  }
  if (parsed.protocol !== 'https:' && !(options.allowPrivateForTest && parsed.protocol === 'http:')) {
    throw new Error('SMSGate base URL must use HTTPS.');
  }
  if (!options.allowPrivateForTest && isPrivateOrLoopbackHost(parsed.hostname)) {
    throw new Error('Private or loopback SMSGate URLs are not allowed.');
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${cleanPath}`;
}
