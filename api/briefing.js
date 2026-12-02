/* GET /api/briefing                      → resumo matinal (JSON)
   GET /api/briefing?format=text          → só o texto (útil para o Atalhos "Falar texto")
   GET /api/briefing?trigger_alexa=true   → também manda a Alexa falar via Voice Monkey */
import { requireAuth } from '../lib/auth.js';
import { buildBriefing } from '../lib/briefing.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!requireAuth(req, res)) return;
  try {
    const alexa = String(req.query.trigger_alexa || '') === 'true';
    const periodo = ['manha', 'tarde', 'noite'].includes(req.query.periodo) ? req.query.periodo : null;
    const out = await buildBriefing({ alexa, periodo });
    if (req.query.format === 'text') { res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.status(200).send(out.text); }
    return res.status(200).json(out);
  } catch (e) {
    console.error('briefing falhou:', e);
    return res.status(e.status || 500).json({ error: String(e.message || e) });
  }
}
