import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { test } from 'node:test';
import {
  fetchSmsGateStatus,
  mapSmsGateState,
  sendViaSmsGate,
  SmsGateError,
} from '../src/server/sms/client.ts';
import {
  analyzeSmsText,
  decryptSecret,
  encryptSecret,
  maskUsername,
  normalizeNepaliPhone,
  validateSmsGateBaseUrl,
  verifySmsGateSignature,
} from '../src/server/sms/utils.ts';

test('normalizeNepaliPhone accepts valid 98/97 formats and rejects invalid numbers', () => {
  assert.equal(normalizeNepaliPhone('9841234567'), '+9779841234567');
  assert.equal(normalizeNepaliPhone('9741234567'), '+9779741234567');
  assert.equal(normalizeNepaliPhone('984-123-4567'), '+9779841234567');
  assert.equal(normalizeNepaliPhone('9779801234567'), '+9779801234567');
  assert.equal(normalizeNepaliPhone('+977 980 123 4567'), '+9779801234567');

  assert.equal(normalizeNepaliPhone('9612345678'), null);
  assert.equal(normalizeNepaliPhone('984123456'), null);
  assert.equal(normalizeNepaliPhone('014234567'), null);
  assert.equal(normalizeNepaliPhone('+919876543210'), null);
  assert.equal(normalizeNepaliPhone('not-a-number'), null);
});

test('analyzeSmsText counts plain English (160/153) and Nepali Unicode (70/67) accurately', () => {
  const shortEn = analyzeSmsText('a'.repeat(160));
  assert.equal(shortEn.encoding, 'gsm7');
  assert.equal(shortEn.parts, 1);
  assert.equal(shortEn.remainingInPart, 0);

  const twoPartEn = analyzeSmsText('a'.repeat(161));
  assert.equal(twoPartEn.encoding, 'gsm7');
  assert.equal(twoPartEn.parts, 2);

  // Extended GSM-7 character takes 2 septets
  const extEn = analyzeSmsText('€'.repeat(80));
  assert.equal(extEn.encoding, 'gsm7');
  assert.equal(extEn.unitCount, 160);
  assert.equal(extEn.parts, 1);

  const shortNp = analyzeSmsText('न'.repeat(70));
  assert.equal(shortNp.encoding, 'unicode');
  assert.equal(shortNp.parts, 1);

  const twoPartNp = analyzeSmsText('न'.repeat(71));
  assert.equal(twoPartNp.encoding, 'unicode');
  assert.equal(twoPartNp.parts, 2);
});

test('AES-256-GCM encryption round-trips and rejects tampered ciphertext', () => {
  const key = crypto.randomBytes(32).toString('hex');
  const encrypted = encryptSecret('super-secret-password', key);
  assert.notEqual(encrypted, 'super-secret-password');
  assert.equal(decryptSecret(encrypted, key), 'super-secret-password');

  const tampered = encrypted.slice(0, -2) + (encrypted.endsWith('AA') ? 'BB' : 'AA');
  assert.throws(() => decryptSecret(tampered, key));
  assert.throws(() => decryptSecret(encrypted, crypto.randomBytes(32).toString('hex')));
});

test('verifySmsGateSignature checks HMAC-SHA256(rawBody + timestamp)', () => {
  const signingKey = 'webhook-secret-key';
  const rawBody = JSON.stringify({ event: 'sms:delivered', payload: { messageId: 'msg-1' } });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const goodSig = crypto
    .createHmac('sha256', signingKey)
    .update(rawBody + timestamp, 'utf8')
    .digest('hex');

  assert.equal(verifySmsGateSignature(rawBody, timestamp, goodSig, signingKey), true);
  assert.equal(verifySmsGateSignature(rawBody, timestamp, goodSig, 'wrong-key'), false);
  assert.equal(verifySmsGateSignature(rawBody, '0000', goodSig, signingKey), false);
  assert.equal(verifySmsGateSignature(rawBody + ' ', timestamp, goodSig, signingKey), false);
});

test('validateSmsGateBaseUrl enforces HTTPS and blocks private/loopback URLs', () => {
  assert.equal(
    validateSmsGateBaseUrl('https://api.sms-gate.app/3rdparty/v1/'),
    'https://api.sms-gate.app/3rdparty/v1',
  );
  assert.throws(() => validateSmsGateBaseUrl('http://api.sms-gate.app/3rdparty/v1'));
  assert.throws(() => validateSmsGateBaseUrl('https://127.0.0.1/3rdparty/v1'));
  assert.throws(() => validateSmsGateBaseUrl('https://169.254.169.254/latest/meta-data'));
  assert.throws(() => validateSmsGateBaseUrl('https://192.168.1.5/api'));
  assert.equal(
    validateSmsGateBaseUrl('http://127.0.0.1:4567/3rdparty/v1', { allowPrivateForTest: true }),
    'http://127.0.0.1:4567/3rdparty/v1',
  );
  assert.equal(maskUsername('studio_admin'), 'st******n');
});

test('mapSmsGateState maps all SMSGate lifecycle statuses safely', () => {
  assert.equal(mapSmsGateState('Pending'), 'pending');
  assert.equal(mapSmsGateState('Processed'), 'processed');
  assert.equal(mapSmsGateState('Sent'), 'sent');
  assert.equal(mapSmsGateState('Delivered'), 'delivered');
  assert.equal(mapSmsGateState('Failed'), 'failed');
  assert.equal(mapSmsGateState('Cancelled'), 'failed');
});

test('Mocked SMSGate API: JWT auth, send payload, status polling, and retry classification', async () => {
  const seenRequests: Array<{ method?: string; url?: string; auth?: string; body: string; idem?: string }> = [];
  let mode: 'ok' | '503' | '401' | 'no-jwt' = 'ok';

  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      seenRequests.push({
        method: req.method,
        url: req.url,
        auth: req.headers.authorization,
        body,
        idem: typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined,
      });

      if (req.url === '/3rdparty/v1/auth/token') {
        if (mode === 'no-jwt') {
          res.writeHead(404);
          res.end();
          return;
        }
        if (mode === '401') {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Unauthorized' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            access_token: 'mock-jwt-access',
            refresh_token: 'mock-jwt-refresh',
            expires_at: new Date(Date.now() + 3600_000).toISOString(),
          }),
        );
        return;
      }

      if (req.url === '/3rdparty/v1/messages' && req.method === 'POST') {
        if (mode === '503') {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Unavailable' }));
          return;
        }
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'mock-msg-42', state: 'Pending' }));
        return;
      }

      if (req.url === '/3rdparty/v1/messages/mock-msg-42' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            id: 'mock-msg-42',
            state: 'Delivered',
            recipients: [{ state: 'Delivered' }],
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end();
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}/3rdparty/v1`;

  try {
    let savedToken = '';
    const ctx = {
      baseUrl,
      username: 'demo',
      password: 'secret',
      onTokenUpdate: async (t: { accessToken: string }) => {
        savedToken = t.accessToken;
      },
    };

    // 1. Happy path via JWT + exact payload shape
    const sent = await sendViaSmsGate(ctx, {
      phone: '+9779841234567',
      text: 'Namaste Poli!',
      idempotencyKey: 'idem-key-1',
    });
    assert.equal(sent.providerMessageId, 'mock-msg-42');
    assert.equal(sent.status, 'pending');
    assert.equal(savedToken, 'mock-jwt-access');

    const msgReq = seenRequests.find((r) => r.url === '/3rdparty/v1/messages');
    assert.ok(msgReq);
    assert.equal(msgReq.auth, 'Bearer mock-jwt-access');
    assert.equal(msgReq.idem, 'idem-key-1');
    assert.deepEqual(JSON.parse(msgReq.body), {
      textMessage: { text: 'Namaste Poli!' },
      phoneNumbers: ['+9779841234567'],
      withDeliveryReport: true,
    });

    // 2. Delivery status polling reuses cached JWT
    const st = await fetchSmsGateStatus(ctx, 'mock-msg-42');
    assert.equal(st.status, 'delivered');

    // 3. 503 is classified retryable
    mode = '503';
    await assert.rejects(
      () => sendViaSmsGate(ctx, { phone: '+9779841234567', text: 'retry test' }),
      (err: unknown) => err instanceof SmsGateError && err.retryable === true && err.statusCode === 503,
    );

    // 4. 401 is NOT retryable
    mode = '401';
    await assert.rejects(
      () =>
        sendViaSmsGate(
          { baseUrl, username: 'bad', password: 'bad' },
          { phone: '+9779841234567', text: 'auth fail' },
        ),
      (err: unknown) => err instanceof SmsGateError && err.retryable === false && err.statusCode === 401,
    );

    // 5. Fallback to Basic Auth when /auth/token returns 404
    mode = 'no-jwt';
    const fallbackSent = await sendViaSmsGate(
      { baseUrl, username: 'selfhost', password: 'pw' },
      { phone: '+9779841234567', text: 'basic fallback' },
    );
    assert.equal(fallbackSent.providerMessageId, 'mock-msg-42');
    const lastReq = seenRequests[seenRequests.length - 1];
    assert.equal(lastReq.auth, `Basic ${Buffer.from('selfhost:pw').toString('base64')}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
