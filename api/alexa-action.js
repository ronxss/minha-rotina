/* Ações rápidas para rotinas da Alexa (URL Switch, Atalhos, MacroDroid…), com confirmação falada pelo Voice Monkey v3.
   GET ou POST /api/alexa-action?key=APP_TOKEN&action=...
     action=wake                       → registra que acordou agora
     action=punch[&type=entrada|saida_almoco|volta_almoco|saida]  → bate o ponto (padrão: o próximo)
     action=water[&amount=2 | &ml=500] → registra água (padrão: 1 copo)
     action=meal[&meal=almoco]         → marca a refeição como feita (padrão: a próxima)
     action=sale[&plano=...&ponto=...] → registra uma venda Claro
     action=gym[&crowd=vazia|ok|cheia] → registra o treino de hoje
     action=command&text=...           → qualquer frase que o app entende ("bebi 2 copos de água")
     action=briefing[&periodo=manha|tarde|noite] → fala o resumo do momento
   &silent=1 não manda a Alexa falar (só registra). */
import { requireAuth, readBody } from '../lib/auth.js';
import { loadState, saveState } from '../lib/store.js';
import { runAction } from '../lib/engine.js';
import { buildBriefing } from '../lib/briefing.js';
import { sendToAlexa } from '../lib/alexa.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'use GET ou POST' });
  if (!requireAuth(req, res)) return;
  const args = { ...(req.query || {}), ...readBody(req) };
  delete args.key; delete args.token;
  const action = String(args.action || '').toLowerCase();
  const silent = String(args.silent || '') === '1' || args.silent === true;
  try {
    if (!action) return res.status(400).json({ error: 'informe action (wake, punch, water, meal, sale, gym, command, briefing)' });
    if (action === 'briefing') {
      const periodo = ['manha', 'tarde', 'noite'].includes(args.periodo) ? args.periodo : null;
      const out = await buildBriefing({ alexa: !silent, periodo });
      return res.status(200).json({ ok: true, action, msg: out.text, periodo: out.periodo, alexa: out.alexa || null });
    }
    const row = await loadState();
    const data = row.data || {};
    if (!data.S) return res.status(409).json({ error: 'abra o app uma vez com a chave configurada para criar o estado na nuvem' });
    const r = await runAction(data, action, args);
    let updated_at = row.updated_at;
    if (r.ok) updated_at = (await saveState({ ...data, ...r.state })).updated_at;
    const alexa = silent ? null : await sendToAlexa(r.msg);
    return res.status(r.ok ? 200 : 400).json({ ok: r.ok, action, msg: r.msg, alexa, updated_at, warnings: r.errors.length ? r.errors.slice(0, 3) : undefined });
  } catch (e) {
    console.error('alexa-action falhou:', e);
    return res.status(e.status || 500).json({ error: String(e.message || e) });
  }
}
