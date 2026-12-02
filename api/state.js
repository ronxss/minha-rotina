import { requireAuth, readBody } from '../lib/auth.js';
import { loadState, saveState, mergeSleep } from '../lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!requireAuth(req, res)) return;
  try {
    if (req.method === 'GET') return res.status(200).json(await loadState());
    if (req.method !== 'POST') return res.status(405).json({ error: 'use GET ou POST' });

    const body = readBody(req);
    if (!body || (typeof body.S !== 'object' && typeof body.st !== 'object')) return res.status(400).json({ error: 'envie { S, st }' });
    if (body.S && !Array.isArray(body.S.tasks)) return res.status(400).json({ error: 'S inválido' });

    const cur = (await loadState()).data || {};
    const next = {
      S: body.S ? mergeSleep(cur.S, body.S) : cur.S || null,
      st: body.st || cur.st || null
    };
    const row = await saveState(next);
    return res.status(200).json({ data: row.data, updated_at: row.updated_at });
  } catch (e) {
    return res.status(e.status || 500).json({ error: String(e.message || e) });
  }
}
