/**
 * Mock mode defaults to ON unless explicitly disabled with MOCK_MODE=false (or 0 / off).
 * When enabled, no outbound calls are made to Evolution API, WhatsApp Web (Baileys), or SMSGate.
 */
export function isMockMode(): boolean {
  const raw = (process.env['MOCK_MODE'] ?? '').trim().toLowerCase();
  return raw !== 'false' && raw !== '0' && raw !== 'off';
}
