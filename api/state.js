import { requireAuth, readBody } from '../lib/auth.js';
import { loadState, saveState, mergeSleep } from '../lib/store.js';

/* GET  → { data: { S, st, ponto }, updated_at }
   POST { data: { S, st, ponto }, base_at } → salva.
   Se a nuvem mudou depois de base_at (Alexa, Sleep Cycle, outro aparelho), responde 409 com a versão atual
   e o app junta as duas versões antes de enviar de novo. */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!requireAuth(req, res)) return;
  try {
    if (req.method === 'GET') return res.status(200).json(await loadState());
    if (req.method !== 'POST') return res.status(405).json({ error: 'use GET ou POST' });

    const body = readBody(req);
    const inc = body.data && typeof body.data === 'object' ? body.data : body; // aceita também { S, st } (versão anterior)
    if (!inc || (typeof inc.S !== 'object' && typeof inc.st !== 'object')) return res.status(400).json({ error: 'envie { data: { S, st, ponto } }' });
    if (inc.S && !Array.isArray(inc.S.tasks)) return res.status(400).json({ error: 'S inválido' });

    const row = await loadState();
    const cur = row.data || {};
    const baseAt = body.base_at || null;
    if (baseAt && row.updated_at && baseAt !== row.updated_at && cur.S) {
      return res.status(409).json({ error: 'conflito', data: cur, updated_at: row.updated_at });
    }
    const next = {
      ...cur,
      S: inc.S ? (baseAt ? inc.S : mergeSleep(cur.S, inc.S)) : cur.S || null,
      st: inc.st || cur.st || null,
      ponto: inc.ponto || cur.ponto || null
    };
    const saved = await saveState(next);
    return res.status(200).json({ data: saved.data, updated_at: saved.updated_at });
  } catch (e) {
    return res.status(e.status || 500).json({ error: String(e.message || e) });
  }
}
