/* Cenas da casa: GET → lista · POST { id?, nome, acoes: [{ dispositivo, acao }], tema?: dark|light } → salva · DELETE ?id= */
import { guard, json, query, readBody } from '@/lib/http';
import { listScenes, upsertScene, deleteScene } from '@/lib/casa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const fail = (e: any) => json({ error: String(e?.message || e) }, e?.status || 500);

export async function GET(request: Request) { const g = guard(request); if (g) return g; try { return json({ cenas: await listScenes() }); } catch (e) { return fail(e); } }
export async function POST(request: Request) { const g = guard(request); if (g) return g; try { return json({ ok: true, cena: await upsertScene(await readBody(request)) }); } catch (e) { return fail(e); } }
export async function DELETE(request: Request) {
  const g = guard(request); if (g) return g;
  try { const id = query(request).id; if (!id) return json({ error: 'informe ?id=' }, 400); await deleteScene(id); return json({ ok: true }); } catch (e) { return fail(e); }
}
