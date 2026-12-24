import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createQuotaRequest,
  getOrCreateCustomer,
  getQuotaRequestsForCustomer,
  getRecentMessagesForCustomer,
  incrementCustomerMessagesUsed,
  logWhatsappMessage,
} from './src/db/whatsapp.ts';
import {
  connectBaileys,
  disconnectBaileys,
  getBaileysSnapshot,
  isBaileysConnected,
  sendBaileysText,
} from './src/server/whatsapp/baileysManager.ts';
import {
  addSmsOptOut,
  disconnectSmsGateway,
  getSmsGatewayPublicStatus,
  handleSmsGateWebhook,
  listSmsMessages,
  listSmsOptOuts,
  pollPendingSmsStatuses,
  processSmsQueueTick,
  removeSmsOptOut,
  saveSmsGatewaySettings,
  sendSms,
} from './src/server/sms/service.ts';
import { isMockMode } from './src/server/mockConfig.ts';
import { isTransientConnectionError } from './src/db/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] || 3000);
const HOST = '0.0.0.0';

function getEvolutionConfig(): { baseUrl: string; apiKey: string } | null {
  const rawUrl = (process.env['EVOLUTION_API_URL'] || '').trim();
  const apiKey = (process.env['EVOLUTION_API_KEY'] || '').trim();
  if (!rawUrl || !apiKey) {
    return null;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return {
      baseUrl: `${parsed.origin}${cleanPath}`,
      apiKey,
    };
  } catch {
    return null;
  }
}

function normalizePhoneNumber(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/[\s\-()+]/g, '');
  if (!/^\d{7,15}$/.test(digits)) {
    return null;
  }
  return digits;
}

async function resolveCustomer(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const displayName = typeof req.user!.name === 'string' ? req.user!.name : '';
  return getOrCreateCustomer(uid, email, displayName);
}

async function startServer() {
  const app = express();

  // SMSGate webhook MUST read raw request body before JSON parsing for HMAC verification
  app.post(
    '/api/sms/webhook',
    express.raw({ type: 'application/json', limit: '64kb' }),
    async (req: Request, res: Response) => {
      try {
        const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
        const signature = String(req.headers['x-signature'] || '');
        const timestamp = String(req.headers['x-timestamp'] || '');

        if (!rawBody.length || !signature || !timestamp) {
          res.status(401).json({ error: 'Missing webhook signature headers.' });
          return;
        }

        const result = await handleSmsGateWebhook({ rawBody, timestamp, signature });
        if (!result.matched) {
          res.status(401).json({ error: 'Invalid webhook signature.' });
          return;
        }
        res.status(200).json({ ok: true, updated: result.updated });
      } catch (error) {
        console.error('Failed to process SMSGate webhook:', error);
        res.status(500).json({ error: 'Webhook processing failed.' });
      }
    },
  );

  app.use(express.json({ limit: '64kb' }));

  // --- WhatsApp Quota, Baileys & Evolution API v2 Routes ---

  app.get('/api/whatsapp/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const [requests, recentMessages] = await Promise.all([
        getQuotaRequestsForCustomer(customer.id),
        getRecentMessagesForCustomer(customer.id),
      ]);
      const mockMode = isMockMode();
      const evolutionConfigured = !mockMode && Boolean(getEvolutionConfig());
      const baileys = getBaileysSnapshot(customer.id);

      res.json({
        configured: mockMode || evolutionConfigured || baileys.status === 'connected',
        mock_mode: mockMode,
        evolution_configured: evolutionConfigured,
        provider: evolutionConfigured ? 'evolution' : 'baileys',
        baileys,
        customer: {
          id: customer.id,
          email: customer.email,
          display_name: customer.displayName,
          instance_name: customer.instanceName,
          plan: customer.plan,
          messages_used: customer.messagesUsed,
          message_limit: customer.messageLimit,
        },
        quota_requests: requests.map((r) => ({
          id: r.id,
          customer_id: r.customerId,
          requested_amount: r.requestedAmount,
          reason: r.reason,
          status: r.status,
          created_at: r.createdAt,
        })),
        recent_messages: recentMessages.map((m) => ({
          id: m.id,
          recipient: m.recipient,
          body: m.body,
          provider_status: m.providerStatus,
          created_at: m.createdAt,
        })),
      });
    } catch (error: unknown) {
      console.error('Failed to load WhatsApp status:', error);
      res.status(500).json({ error: 'Unable to load WhatsApp messaging status right now.' });
    }
  });

  async function fetchEvolutionState(
    evolution: { baseUrl: string; apiKey: string },
    instanceName: string,
  ) {
    try {
      const res = await fetch(
        `${evolution.baseUrl}/instance/connectionState/${encodeURIComponent(instanceName)}`,
        {
          method: 'GET',
          headers: { apikey: evolution.apiKey },
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (res.status === 404) {
        return {
          status: 'disconnected' as const,
          qr: null,
          pairingCode: null,
          connectedNumber: null,
          lastError: null,
          updatedAt: new Date().toISOString(),
        };
      }
      if (!res.ok) {
        return {
          status: 'disconnected' as const,
          qr: null,
          pairingCode: null,
          connectedNumber: null,
          lastError: `Evolution API returned HTTP ${res.status}.`,
          updatedAt: new Date().toISOString(),
        };
      }
      const data = (await res.json()) as {
        instance?: { state?: string; owner?: string };
        state?: string;
      };
      const rawState = (data.instance?.state || data.state || '').toLowerCase();
      const mapped =
        rawState === 'open'
          ? ('connected' as const)
          : rawState === 'connecting'
            ? ('connecting' as const)
            : ('disconnected' as const);
      return {
        status: mapped,
        qr: null,
        pairingCode: null,
        connectedNumber: data.instance?.owner?.split('@')[0] || null,
        lastError: null,
        updatedAt: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'disconnected' as const,
        qr: null,
        pairingCode: null,
        connectedNumber: null,
        lastError: 'Unable to reach Evolution API server.',
        updatedAt: new Date().toISOString(),
      };
    }
  }

  app.get('/api/whatsapp/baileys/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const evolution = !isMockMode() ? getEvolutionConfig() : null;
      if (evolution) {
        const snapshot = await fetchEvolutionState(evolution, customer.instanceName);
        res.json({ baileys: snapshot });
        return;
      }
      res.json({ baileys: getBaileysSnapshot(customer.id) });
    } catch (error) {
      console.error('Failed to read WhatsApp status:', error);
      res.status(500).json({ error: 'Unable to read WhatsApp connection status.' });
    }
  });

  app.post('/api/whatsapp/baileys/connect', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const pairingPhone =
        typeof req.body?.pairingPhone === 'string' && req.body.pairingPhone.trim()
          ? req.body.pairingPhone.trim()
          : undefined;
      const evolution = !isMockMode() ? getEvolutionConfig() : null;

      if (evolution) {
        // 1. Create instance if not yet created (Evolution returns 403 when already exists)
        const createRes = await fetch(`${evolution.baseUrl}/instance/create`, {
          method: 'POST',
          headers: {
            apikey: evolution.apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            instanceName: customer.instanceName,
            integration: 'WHATSAPP-BAILEYS',
            qrcode: true,
            ...(pairingPhone ? { number: pairingPhone.replace(/\D/g, '') } : {}),
          }),
          signal: AbortSignal.timeout(15_000),
        });

        let qrCode: string | null = null;
        let pairingCode: string | null = null;

        if (createRes.ok) {
          const created = (await createRes.json()) as {
            qrcode?: { code?: string; pairingCode?: string };
            code?: string;
            pairingCode?: string;
          };
          qrCode = created.qrcode?.code || created.code || null;
          pairingCode = created.qrcode?.pairingCode || created.pairingCode || null;
        }

        // 2. If no QR returned yet (or instance already existed), fetch /instance/connect/{instance}
        if (!qrCode && !pairingCode) {
          const connectUrl = `${evolution.baseUrl}/instance/connect/${encodeURIComponent(customer.instanceName)}${
            pairingPhone ? `?number=${encodeURIComponent(pairingPhone.replace(/\D/g, ''))}` : ''
          }`;
          const connectRes = await fetch(connectUrl, {
            method: 'GET',
            headers: { apikey: evolution.apiKey },
            signal: AbortSignal.timeout(15_000),
          });
          if (!connectRes.ok) {
            res.status(502).json({
              error: `Evolution API connect returned HTTP ${connectRes.status}.`,
            });
            return;
          }
          const connData = (await connectRes.json()) as {
            code?: string;
            pairingCode?: string;
          };
          qrCode = connData.code || null;
          pairingCode = connData.pairingCode || null;
        }

        res.json({
          baileys: {
            status: qrCode || pairingCode ? 'qr_ready' : 'connecting',
            qr: qrCode,
            pairingCode,
            connectedNumber: null,
            lastError: null,
            updatedAt: new Date().toISOString(),
          },
        });
        return;
      }

      const snapshot = await connectBaileys(customer.id, { pairingPhone });
      res.json({ baileys: snapshot });
    } catch (error) {
      console.error('Failed to connect WhatsApp session:', error);
      res.status(500).json({ error: 'Unable to start WhatsApp session.' });
    }
  });

  app.post('/api/whatsapp/baileys/disconnect', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const evolution = !isMockMode() ? getEvolutionConfig() : null;
      if (evolution) {
        await fetch(
          `${evolution.baseUrl}/instance/logout/${encodeURIComponent(customer.instanceName)}`,
          {
            method: 'DELETE',
            headers: { apikey: evolution.apiKey },
            signal: AbortSignal.timeout(10_000),
          },
        ).catch(() => {});
        res.json({
          baileys: {
            status: 'disconnected',
            qr: null,
            pairingCode: null,
            connectedNumber: null,
            lastError: null,
            updatedAt: new Date().toISOString(),
          },
        });
        return;
      }
      const snapshot = await disconnectBaileys(customer.id);
      res.json({ baileys: snapshot });
    } catch (error) {
      console.error('Failed to disconnect WhatsApp session:', error);
      res.status(500).json({ error: 'Unable to disconnect WhatsApp session.' });
    }
  });

  // Send via Evolution API v2 (when configured) OR connected Baileys WhatsApp Web socket
  app.post('/api/whatsapp/send', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const number = normalizePhoneNumber(req.body?.number);
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';

      if (!number) {
        res.status(400).json({
          error: 'INVALID_NUMBER',
          message: 'Enter a valid WhatsApp number with country code (7 to 15 digits).',
        });
        return;
      }

      if (!rawText || rawText.length > 4096) {
        res.status(400).json({
          error: 'INVALID_TEXT',
          message: 'Message text is required and must be 4,096 characters or fewer.',
        });
        return;
      }

      const customer = await resolveCustomer(req);

      if (customer.messagesUsed >= customer.messageLimit) {
        res.status(402).json({
          error: 'FREE_LIMIT_REACHED',
          limit: customer.messageLimit,
          used: customer.messagesUsed,
        });
        return;
      }

      const mockMode = isMockMode();
      const evolution = mockMode ? null : getEvolutionConfig();
      let sendStatus = 0;

      if (mockMode) {
        // Simulated send in mock mode — no outbound HTTP or WhatsApp socket calls
        sendStatus = 201;
      } else if (evolution) {
        const targetUrl = `${evolution.baseUrl}/message/sendText/${encodeURIComponent(customer.instanceName)}`;
        let upstreamRes: globalThis.Response;
        try {
          upstreamRes = await fetch(targetUrl, {
            method: 'POST',
            headers: {
              apikey: evolution.apiKey,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              number,
              text: rawText,
            }),
            signal: AbortSignal.timeout(15000),
          });
        } catch (fetchError) {
          console.error('Evolution API request failed:', fetchError);
          res.status(502).json({
            error: 'WHATSAPP_GATEWAY_UNREACHABLE',
            message: 'Could not reach the WhatsApp server. Your message quota was not charged.',
          });
          return;
        }

        if (upstreamRes.status !== 200 && upstreamRes.status !== 201) {
          console.error(`Evolution API returned non-success status: ${upstreamRes.status}`);
          res.status(502).json({
            error: 'WHATSAPP_SEND_FAILED',
            status: upstreamRes.status,
            message: `WhatsApp server rejected the message (HTTP ${upstreamRes.status}). Your message quota was not charged.`,
          });
          return;
        }
        sendStatus = upstreamRes.status;
      } else if (isBaileysConnected(customer.id)) {
        try {
          const result = await sendBaileysText(customer.id, number, rawText);
          sendStatus = result.status;
        } catch (baileysError) {
          console.error('Baileys send error:', baileysError);
          res.status(502).json({
            error: 'BAILEYS_SEND_FAILED',
            message: 'WhatsApp Web socket could not deliver the message. Your quota was not charged.',
          });
          return;
        }
      } else {
        res.status(503).json({
          error: 'WHATSAPP_NOT_CONNECTED',
          message:
            'Connect your WhatsApp Web session via QR code below (no API key required) to send messages.',
        });
        return;
      }

      const updatedCustomer = await incrementCustomerMessagesUsed(customer.id);
      const savedMessage = await logWhatsappMessage(
        customer.id,
        number,
        rawText,
        sendStatus,
      );

      res.status(200).json({
        ok: true,
        status: sendStatus,
        plan: updatedCustomer.plan,
        used: updatedCustomer.messagesUsed,
        limit: updatedCustomer.messageLimit,
        message: {
          id: savedMessage.id,
          recipient: savedMessage.recipient,
          body: savedMessage.body,
          provider_status: savedMessage.providerStatus,
          created_at: savedMessage.createdAt,
        },
      });
    } catch (error: unknown) {
      console.error('Failed to send WhatsApp message:', error);
      res.status(500).json({ error: 'Unable to send WhatsApp message right now.' });
    }
  });

  app.post('/api/whatsapp/request-quota', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rawAmount = req.body?.requested_amount;
      const requestedAmount = typeof rawAmount === 'number' ? rawAmount : Number(rawAmount);
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

      if (
        !Number.isInteger(requestedAmount) ||
        requestedAmount < 10 ||
        requestedAmount > 100000
      ) {
        res.status(400).json({
          error: 'INVALID_AMOUNT',
          message: 'Requested amount must be a whole number between 10 and 100,000.',
        });
        return;
      }

      if (!reason || reason.length > 500) {
        res.status(400).json({
          error: 'INVALID_REASON',
          message: 'Please provide a brief reason (up to 500 characters).',
        });
        return;
      }

      const customer = await resolveCustomer(req);
      const created = await createQuotaRequest(customer.id, requestedAmount, reason);

      res.status(201).json({
        ok: true,
        request: {
          id: created.id,
          customer_id: created.customerId,
          requested_amount: created.requestedAmount,
          reason: created.reason,
          status: created.status,
          created_at: created.createdAt,
        },
      });
    } catch (error: unknown) {
      console.error('Failed to submit quota request:', error);
      res.status(500).json({ error: 'Unable to submit quota request right now.' });
    }
  });

  app.get('/api/whatsapp/quota-requests', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const rows = await getQuotaRequestsForCustomer(customer.id);

      res.json({
        quota_requests: rows.map((r) => ({
          id: r.id,
          customer_id: r.customerId,
          requested_amount: r.requestedAmount,
          reason: r.reason,
          status: r.status,
          created_at: r.createdAt,
        })),
      });
    } catch (error: unknown) {
      console.error('Failed to fetch quota requests:', error);
      res.status(500).json({ error: 'Unable to load quota requests right now.' });
    }
  });

  // --- SMSGate (Own Android Phone & SIM) Routes ---

  app.get('/api/sms/settings', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const status = await getSmsGatewayPublicStatus(customer.id);
      res.json({ settings: status });
    } catch (error) {
      console.error('Failed to load SMS settings:', error);
      res.status(500).json({ error: 'Unable to load SMS Gateway settings.' });
    }
  });

  app.put('/api/sms/settings', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const status = await saveSmsGatewaySettings(customer.id, {
        username: typeof req.body?.username === 'string' ? req.body.username : undefined,
        password: typeof req.body?.password === 'string' ? req.body.password : undefined,
        baseUrl: typeof req.body?.baseUrl === 'string' ? req.body.baseUrl : undefined,
        dailyLimit:
          req.body?.dailyLimit !== undefined ? Number(req.body.dailyLimit) : undefined,
        webhookSigningKey:
          typeof req.body?.webhookSigningKey === 'string'
            ? req.body.webhookSigningKey
            : undefined,
      });
      res.json({ ok: true, settings: status });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to save SMS settings.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/sms/disconnect', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const status = await disconnectSmsGateway(customer.id);
      res.json({ ok: true, settings: status });
    } catch (error) {
      console.error('Failed to disconnect SMS gateway:', error);
      res.status(500).json({ error: 'Unable to disconnect SMS Gateway.' });
    }
  });

  app.post('/api/sms/send', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const result = await sendSms({
        customerId: customer.id,
        to: typeof req.body?.to === 'string' ? req.body.to : '',
        text: typeof req.body?.text === 'string' ? req.body.text : '',
        idempotencyKey:
          typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined,
      });
      res.status(result.duplicate ? 200 : 202).json({
        ok: true,
        duplicate: result.duplicate,
        analysis: result.analysis,
        message: result.message,
      });
    } catch (error) {
      const status =
        typeof (error as { status?: number })?.status === 'number'
          ? (error as { status: number }).status
          : 500;
      const msg = error instanceof Error ? error.message : 'Unable to queue SMS.';
      const code = (error as { code?: string })?.code;
      res.status(status).json({ error: msg, code });
    }
  });

  app.post('/api/sms/test', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const text =
        typeof req.body?.text === 'string' && req.body.text.trim()
          ? req.body.text.trim()
          : 'Test SMS from Poli Studio via your connected SMSGate phone.';
      const result = await sendSms({
        customerId: customer.id,
        to: typeof req.body?.to === 'string' ? req.body.to : '',
        text,
      });
      res.status(202).json({
        ok: true,
        analysis: result.analysis,
        message: result.message,
      });
    } catch (error) {
      const status =
        typeof (error as { status?: number })?.status === 'number'
          ? (error as { status: number }).status
          : 500;
      const msg = error instanceof Error ? error.message : 'Unable to send test SMS.';
      res.status(status).json({ error: msg });
    }
  });

  app.get('/api/sms/messages', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const rows = await listSmsMessages(customer.id, 60);
      res.json({ messages: rows });
    } catch (error) {
      console.error('Failed to list SMS messages:', error);
      res.status(500).json({ error: 'Unable to load SMS log.' });
    }
  });

  app.get('/api/sms/opt-outs', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const rows = await listSmsOptOuts(customer.id);
      res.json({ optOuts: rows });
    } catch (error) {
      console.error('Failed to load SMS opt-outs:', error);
      res.status(500).json({ error: 'Unable to load opt-out list.' });
    }
  });

  app.post('/api/sms/opt-outs', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const row = await addSmsOptOut(
        customer.id,
        typeof req.body?.phone === 'string' ? req.body.phone : '',
        typeof req.body?.reason === 'string' ? req.body.reason : '',
      );
      res.status(201).json({ ok: true, optOut: row });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to add opt-out.';
      res.status(400).json({ error: msg });
    }
  });

  app.delete('/api/sms/opt-outs/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customer = await resolveCustomer(req);
      const id = Number(req.params['id']);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid opt-out ID.' });
        return;
      }
      await removeSmsOptOut(customer.id, id);
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to remove SMS opt-out:', error);
      res.status(500).json({ error: 'Unable to remove opt-out.' });
    }
  });

  // Reject unknown API routes with JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Background SMS queue & status poller (lazy — only hits DB on interval ticks)
  setInterval(() => {
    void processSmsQueueTick().catch((err) => {
      if (isTransientConnectionError(err)) return;
      console.error('SMS queue tick failed:', err);
    });
  }, 15_000);

  setInterval(() => {
    void pollPendingSmsStatuses().catch((err) => {
      if (isTransientConnectionError(err)) return;
      console.error('SMS status poll failed:', err);
    });
  }, isMockMode() ? 10_000 : 45_000);

  // Mount Vite middleware in development, static dist in production
  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Poli server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
