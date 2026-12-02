/* Utilitários dos Route Handlers: chave de acesso, JSON e leitura do corpo. */
import { timingSafeEqual } from 'node:crypto';

/** Chave do app: APP_SECRET_KEY (ou APP_TOKEN, nome usado antes). */
export const appSecret = () => String(process.env.APP_SECRET_KEY || process.env.APP_TOKEN || '').trim();

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

export const query = request => Object.fromEntries(new URL(request.url).searchParams);

/** Aceita `?key=`, `?token=`, `Authorization: Bearer` ou `x-app-token`. Também o CRON_SECRET dos Cron Jobs da Vercel. */
export function authorized(request) {
  const q = new URL(request.url).searchParams;
  const h = request.headers.get('authorization') || '';
  const got = (h.startsWith('Bearer ') ? h.slice(7) : '') || request.headers.get('x-app-token') || q.get('key') || q.get('token') || '';
  if (!got) return false;
  const want = appSecret();
  if (want && same(got.trim(), want)) return true;
  if (process.env.CRON_SECRET && same(got.trim(), process.env.CRON_SECRET)) return true;
  return false;
}

export function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

/** Devolve uma resposta de erro se a chave faltar ou estiver errada; senão, null. */
export function guard(request) {
  if (!appSecret()) return json({ error: 'APP_SECRET_KEY não configurada na Vercel' }, 500);
  if (!authorized(request)) return json({ error: 'chave de acesso inválida' }, 401);
  return null;
}

export async function readBody(request) {
  if (request.method === 'GET' || request.method === 'HEAD') return {};
  const t = await request.text().catch(() => '');
  if (!t) return {};
  try { return JSON.parse(t); } catch {}
  try { return Object.fromEntries(new URLSearchParams(t)); } catch { return {}; }
}
