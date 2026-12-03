/* POST /api/push/test → manda uma notificação de teste para todos os aparelhos inscritos. */
import { guard, json } from '@/lib/http';
import { loadPush, savePush, sendAll, vapid } from '@/lib/push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const denied = guard(request); if (denied) return denied;
  try {
    vapid(new URL(request.url).origin);
    const d: any = await loadPush();
    if (!d.subs.length) return json({ error: 'nenhum aparelho inscrito' }, 409);
    const n = d.subs.length;
    const r = await sendAll(d, [{ title: 'Minha Rotina', body: 'Teste: as notificações chegam mesmo com o app fechado.', go: 'hoje', tag: 'teste' }]);
    if (d.subs.length !== n) await savePush(d);
    return json({ ok: r.enviados > 0, ...r });
  } catch (e: any) { return json({ error: String(e?.message || e) }, e?.status || 500); }
}
