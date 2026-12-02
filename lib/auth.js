import { timingSafeEqual } from 'node:crypto';

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Aceita a chave em `Authorization: Bearer <APP_TOKEN>`, `x-app-token`, `?token=` ou `?key=`.
 *  Também aceita o CRON_SECRET que a Vercel envia nos Cron Jobs (opcional). */
export function authorized(req) {
  const want = process.env.APP_TOKEN;
  const h = String(req.headers.authorization || '');
  const got = (h.startsWith('Bearer ') ? h.slice(7) : '') || req.headers['x-app-token'] || (req.query && (req.query.token || req.query.key)) || '';
  if (!got) return false;
  if (want && same(got, want)) return true;
  if (process.env.CRON_SECRET && same(got, process.env.CRON_SECRET)) return true;
  return false;
}

export function requireAuth(req, res) {
  if (!process.env.APP_TOKEN) { res.status(500).json({ error: 'APP_TOKEN não configurado na Vercel' }); return false; }
  if (!authorized(req)) { res.status(401).json({ error: 'chave de acesso inválida' }); return false; }
  return true;
}

export function readBody(req) {
  const b = req.body;
  if (b == null || b === '') return {};
  if (typeof b === 'string') { try { return JSON.parse(b); } catch { return {}; } }
  if (Buffer.isBuffer(b)) { try { return JSON.parse(b.toString('utf8')); } catch { return {}; } }
  return b;
}
