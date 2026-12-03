/* GET|POST /api/push/tick?key=APP_SECRET_KEY — chamado a cada minuto pelo agendador (pg_cron do Supabase).
   Roda o motor de lembretes do app com o estado da nuvem e envia por Web Push o que estiver na hora:
   aviso antecipado de tarefas e refeições, tarefas, academia, marmitas (esquentar/descongelar), água,
   gastos e contas. Cada lembrete sai uma vez só (registro próprio, separado do aparelho). */
import { guard, json } from '@/lib/http';
import { loadState } from '@/lib/store';
import { runReminders } from '@/lib/engine';
import { loadPush, savePush, sendAll, vapid } from '@/lib/push';
import { proativo } from '@/lib/proativo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(request: Request) {
  const denied = guard(request); if (denied) return denied;
  try {
    const d: any = await loadPush();
    if (!d.subs.length) return json({ ok: true, aparelhos: 0, enviados: 0 });
    vapid(new URL(request.url).origin);
    const row: any = await loadState();
    if (!row.data || !row.data.S) return json({ ok: true, aparelhos: d.subs.length, enviados: 0, aviso: 'sem dados na nuvem ainda' });
    const r: any = await runReminders(row.data, d.sent);
    d.sent = r.fired;
    // Jarvis proativo: chuva forte nas próximas 2 h e estoque crítico de marmitas
    const p: any = await proativo({ pro: d.pro, estoque: r.estoque, tarefas: r.tarefas });
    d.pro = p.pro;
    const enviar = [...r.enviar, ...p.msgs];
    const out = enviar.length ? await sendAll(d, enviar) : { enviados: 0, falhas: [] };
    await savePush(d);
    return json({ ok: true, aparelhos: d.subs.length, lembretes: enviar.map((x: any) => x.title), ...out });
  } catch (e: any) {
    console.error('push tick falhou:', e);
    return json({ error: String(e?.message || e) }, e?.status || 500);
  }
}
export const GET = handle;
export const POST = handle;
