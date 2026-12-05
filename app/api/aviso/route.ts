/* Avisos para a TV: GET → último aviso { id, titulo, texto, acao, em } · POST { titulo, texto } → cria e avisa as telas. */
import { guard, json, readBody } from '@/lib/http';
import { salvarAviso, ultimoAviso } from '@/lib/aviso';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) { const g = guard(request); if (g) return g; try { return json({ aviso: await ultimoAviso() }); } catch (e: any) { return json({ error: String(e?.message || e) }, e?.status || 500); } }
export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  try { const b = await readBody(request); if (!b.texto) return json({ error: 'informe texto' }, 400); return json({ ok: true, aviso: await salvarAviso({ titulo: b.titulo || 'Jarvis', texto: b.texto, acao: b.acao || null }) }); }
  catch (e: any) { return json({ error: String(e?.message || e) }, e?.status || 500); }
}
