/* Memória do Jarvis. GET ?q=termo&limite=20 → { memorias } · POST { texto, tipo } → salva · DELETE ?id= */
import { guard, json, query, readBody } from '@/lib/http';
import { listar, salvar, apagar } from '@/lib/memoria';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const fail = (e: any) => json({ error: String(e?.message || e) }, e?.status || 500);

export async function GET(request: Request) { const g = guard(request); if (g) return g; const q = query(request); try { return json({ memorias: await listar(q.q, +q.limite || 20) }); } catch (e) { return fail(e); } }
export async function POST(request: Request) { const g = guard(request); if (g) return g; try { const b = await readBody(request); return json({ ok: true, memoria: await salvar(b.texto, b.tipo) }); } catch (e) { return fail(e); } }
export async function DELETE(request: Request) { const g = guard(request); if (g) return g; try { const id = query(request).id; if (!id) return json({ error: 'informe ?id=' }, 400); await apagar(id); return json({ ok: true }); } catch (e) { return fail(e); } }
