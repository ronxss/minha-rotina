/* GET  → { data: { S, st }, updated_at }
   POST { data: { S, st }, base_at } → salva. Se a nuvem mudou depois de base_at (Alexa, Sleep Cycle,
   outro aparelho), responde 409 com a versão atual e o app junta as duas versões antes de enviar de novo. */
import { guard, json, readBody } from '@/lib/http';
import { loadState, saveState, mergeSleep } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const g = guard(request); if (g) return g;
  try { return json(await loadState()); } catch (e) { return json({ error: String(e.message || e) }, e.status || 500); }
}

export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  try {
    const body = await readBody(request);
    const inc = body.data && typeof body.data === 'object' ? body.data : body;
    if (!inc || (typeof inc.S !== 'object' && typeof inc.st !== 'object')) return json({ error: 'envie { data: { S, st } }' }, 400);
    if (inc.S && !Array.isArray(inc.S.tasks)) return json({ error: 'S inválido' }, 400);
    const row = await loadState();
    const cur = row.data || {};
    const baseAt = body.base_at || null;
    if (baseAt && row.updated_at && baseAt !== row.updated_at && cur.S) return json({ error: 'conflito', data: cur, updated_at: row.updated_at }, 409);
    const next = { ...cur, S: inc.S ? (baseAt ? inc.S : mergeSleep(cur.S, inc.S)) : cur.S || null, st: inc.st || cur.st || null };
    delete (next as any).ponto; // o registro de ponto foi retirado do app
    const saved = await saveState(next, undefined, { cliente: String(body.cliente || '').slice(0, 40) });
    return json({ data: saved.data, updated_at: saved.updated_at });
  } catch (e) { return json({ error: String(e.message || e) }, e.status || 500); }
}
