/* POST /api/push/subscribe   { subscription, device }  → inscreve este aparelho
   DELETE /api/push/subscribe { endpoint }              → cancela */
import { guard, json, readBody } from '@/lib/http';
import { loadPush, savePush } from '@/lib/push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const denied = guard(request); if (denied) return denied;
  try {
    const b: any = await readBody(request);
    const sub = b.subscription;
    if (!sub || typeof sub.endpoint !== 'string' || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) return json({ error: 'inscrição inválida' }, 400);
    const d: any = await loadPush();
    d.subs = d.subs.filter((s: any) => s.subscription.endpoint !== sub.endpoint);
    d.subs.push({ subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, device: String(b.device || '').slice(0, 120), at: new Date().toISOString() });
    d.subs = d.subs.slice(-10);
    await savePush(d);
    return json({ ok: true, aparelhos: d.subs.length });
  } catch (e: any) { return json({ error: String(e?.message || e) }, e?.status || 500); }
}

export async function DELETE(request: Request) {
  const denied = guard(request); if (denied) return denied;
  try {
    const b: any = await readBody(request);
    const d: any = await loadPush();
    d.subs = d.subs.filter((s: any) => s.subscription.endpoint !== b.endpoint);
    await savePush(d);
    return json({ ok: true, aparelhos: d.subs.length });
  } catch (e: any) { return json({ error: String(e?.message || e) }, e?.status || 500); }
}
