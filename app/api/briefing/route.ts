/* GET|POST /api/briefing                     → resumo do momento (manhã, tarde ou noite), JSON
   ?format=text                              → só o texto
   ?periodo=manha|tarde|noite|semana         → força o período (semana = fechamento semanal)
   ?trigger_alexa=true                       → a Alexa fala o resumo (Voice Monkey v3) */
import { guard, json, query, readBody } from '@/lib/http';
import { buildBriefing } from '@/lib/briefing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(request: Request) {
  const g = guard(request); if (g) return g;
  try {
    const q: any = { ...query(request), ...(await readBody(request)) };
    const alexa = String(q.trigger_alexa || '') === 'true' || q.trigger_alexa === true;
    const periodo = ['manha', 'tarde', 'noite', 'semana'].includes(q.periodo) ? q.periodo : null;
    const out = await buildBriefing({ alexa, periodo });
    if (q.format === 'text') return new Response(out.text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
    return json(out);
  } catch (e) {
    console.error('briefing falhou:', e);
    return json({ error: String(e.message || e) }, e.status || 500);
  }
}
export const GET = handle;
export const POST = handle;
