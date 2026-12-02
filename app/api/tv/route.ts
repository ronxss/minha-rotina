/* GET /api/tv?key=APP_SECRET_KEY → dados do painel de TV (/tv), calculados pelo motor de regras
   com o estado salvo no Supabase: próxima refeição, checklist de hoje, água, ponto e avisos. */
import { guard, json } from '@/lib/http';
import { loadState } from '@/lib/store';
import { withApp } from '@/lib/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  try {
    const row: any = await loadState();
    const data = row.data || {};
    if (!data.S) return json({ error: 'sem dados na nuvem ainda' }, 409);
    const r: any = await withApp({ S: data.S, st: data.st, ponto: data.ponto, city: null }, (w: any) => {
      const M = w.__manha, D = w.__dieta, P = w.__pontoApi;
      const meals = (D.meals() || []).filter((m: any) => !m.livre);
      const tasks = M.tasksToday();
      const sl = M.sleepToday();
      let nome = ''; try { nome = D.name(); } catch {}
      return {
        nome, saudacao: M.greet(),
        proxima: meals.find((m: any) => !m.feito) || null,
        checklist: [
          ...tasks.map((t: any) => ({ t: t.hora, titulo: t.titulo, feito: t.feita, tipo: 'tarefa' })),
          ...meals.map((m: any) => ({ t: m.t, titulo: m.h, feito: m.feito, tipo: 'refeicao' }))
        ].sort((a, b) => a.t.localeCompare(b.t)),
        agua: D.water(), sono: sl ? { mins: sl.mins, quality: sl.quality, wake: sl.wake } : null,
        recuperacao: M.recovery(), estoque: D.stock(), degelo: D.thaw(),
        ponto: P ? P.info() : null, streaks: M.streaks()
      };
    });
    return json({ ...r.result, updated_at: row.updated_at });
  } catch (e: any) {
    console.error('tv falhou:', e);
    return json({ error: String(e?.message || e) }, e?.status || 500);
  }
}
