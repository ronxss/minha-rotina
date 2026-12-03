/* Tuya / Smart Life (Tuya Cloud OpenAPI) — liga e desliga tomadas e lâmpadas sem passar pela Alexa.
   Crie um projeto em iot.tuya.com (Cloud › Development), vincule o app Smart Life (Devices › Link App Account)
   e cadastre na Vercel: TUYA_CLIENT_ID, TUYA_CLIENT_SECRET e TUYA_REGION (us = Américas, eu, in, cn).
   Assinatura HMAC-SHA256 conforme a documentação "Sign requests" da Tuya. */
import { createHash, createHmac } from 'node:crypto';

const HOSTS = { us: 'https://openapi.tuyaus.com', eu: 'https://openapi.tuyaeu.com', in: 'https://openapi.tuyain.com', cn: 'https://openapi.tuyacn.com', weu: 'https://openapi-weaz.tuyaeu.com', ueaz: 'https://openapi-ueaz.tuyaus.com' };
const env = k => String(process.env[k] || '').trim();
export const tuyaOn = () => !!(env('TUYA_CLIENT_ID') && env('TUYA_CLIENT_SECRET'));
const host = () => process.env.TUYA_BASE_URL || HOSTS[env('TUYA_REGION').toLowerCase()] || HOSTS.us;
const sha = s => createHash('sha256').update(s).digest('hex');
let tok = { v: '', ate: 0 };

/** Assinatura: HMAC-SHA256(client_id + access_token + t + nonce + stringToSign), em maiúsculas. */
export function assinar({ method, path, body = '', accessToken = '', t = String(Date.now()), nonce = '', id = env('TUYA_CLIENT_ID'), secret = env('TUYA_CLIENT_SECRET') }) {
  const [p, q] = path.split('?');
  const qs = q ? '?' + q.split('&').sort().join('&') : '';
  const stringToSign = [method.toUpperCase(), sha(body), '', p + qs].join('\n');
  const sign = createHmac('sha256', secret).update(id + accessToken + t + nonce + stringToSign).digest('hex').toUpperCase();
  return { client_id: id, sign, t, sign_method: 'HMAC-SHA256', nonce, ...(accessToken ? { access_token: accessToken } : {}) };
}

async function req(method, path, bodyObj, accessToken = '') {
  const body = bodyObj ? JSON.stringify(bodyObj) : '';
  const r = await fetch(host() + path, { method, headers: { 'Content-Type': 'application/json', ...assinar({ method, path, body, accessToken }) }, body: body || undefined, signal: AbortSignal.timeout(10000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw Object.assign(new Error(`Tuya: ${j.msg || 'HTTP ' + r.status}${j.code ? ' (' + j.code + ')' : ''}`), { status: 502 });
  return j.result;
}

async function token() {
  if (tok.v && Date.now() < tok.ate) return tok.v;
  const r = await req('GET', '/v1.0/token?grant_type=1');
  tok = { v: r.access_token, ate: Date.now() + Math.max(60, (r.expire_time || 3600) - 120) * 1000 };
  return tok.v;
}

/** Envia um comando (padrão: switch_1 = true/false) para o aparelho. */
export async function tuyaComando(deviceId, ligar, code = 'switch_1') {
  if (!tuyaOn()) throw Object.assign(new Error('TUYA_CLIENT_ID e TUYA_CLIENT_SECRET não configurados'), { status: 500 });
  const at = await token();
  return req('POST', `/v1.0/iot-03/devices/${encodeURIComponent(deviceId)}/commands`, { commands: [{ code: code || 'switch_1', value: !!ligar }] }, at);
}
