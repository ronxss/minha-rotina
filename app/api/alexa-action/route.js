/* Ações rápidas para rotinas da Alexa (URL Switch), Atalhos ou MacroDroid, com confirmação falada (Voice Monkey v3).
   GET|POST /api/alexa-action?key=APP_SECRET_KEY&action=...
     wake                                   → registra que acordou agora
     punch[&type=entrada|saida_almoco|volta_almoco|saida] → bate o ponto (padrão: o próximo)
     water[&amount=2 | &ml=500]             → registra água (padrão: 1 copo)
     briefing[&periodo=manha|tarde|noite]   → fala o resumo do momento
     meal[&meal=almoco] · sale[&plano=..&ponto=..] · gym[&crowd=vazia|ok|cheia]
     command&text=bebi 2 copos de água       → qualquer frase que o app entende
   &silent=1 registra sem a Alexa falar. */
import { guard, json, query, readBody } from '@/lib/http';
import { loadState, saveState } from '@/lib/store';
import { runAction } from '@/lib/engine';
import { buildBriefing } from '@/lib/briefing';
import { sendToAlexa } from '@/lib/alexa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(request) {
  const g = guard(request); if (g) return g;
  const args = { ...query(request), ...(await readBody(request)) };
  delete args.key; delete args.token;
  const action = String(args.action || '').toLowerCase();
  const silent = String(args.silent || '') === '1' || args.silent === true;
  try {
    if (!action) return json({ error: 'informe action: wake, punch, water, briefing, meal, sale, gym ou command' }, 400);
    if (action === 'briefing') {
      const periodo = ['manha', 'tarde', 'noite'].includes(args.periodo) ? args.periodo : null;
      const out = await buildBriefing({ alexa: !silent, periodo });
      return json({ ok: true, action, msg: out.text, periodo: out.periodo, alexa: out.alexa || null });
    }
    const row = await loadState();
    const data = row.data || {};
    if (!data.S) return json({ error: 'abra o app uma vez com a chave configurada para criar o estado na nuvem' }, 409);
    const r = await runAction(data, action, args);
    let updated_at = row.updated_at;
    if (r.ok) updated_at = (await saveState({ ...data, ...r.state })).updated_at;
    const alexa = silent ? null : await sendToAlexa(r.msg);
    return json({ ok: r.ok, action, msg: r.msg, alexa, updated_at, warnings: r.errors.length ? r.errors.slice(0, 3) : undefined }, r.ok ? 200 : 400);
  } catch (e) {
    console.error('alexa-action falhou:', e);
    return json({ error: String(e.message || e) }, e.status || 500);
  }
}
export const GET = handle;
export const POST = handle;
