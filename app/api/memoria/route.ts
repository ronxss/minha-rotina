/* Memória do Jarvis (RAG pessoal).
   GET ?q=termo&limite=20[&conversas=1] → { memorias } (busca por significado, com queda para busca por palavras)
   POST { texto, tipo } → salva · POST { log: { pergunta, resposta, origem } } → registra a conversa no log vetorial
   DELETE ?id= */
import { guard, json, query, readBody } from '@/lib/http';
import { listar, salvar, apagar, registrarLog } from '@/lib/memoria';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const fail = (e: any) => json({ error: String(e?.message || e) }, e?.status || 500);

export async function GET(request: Request) { const g = guard(request); if (g) return g; const q = query(request); try { return json({ memorias: await listar(q.q, +q.limite || 20, { conversas: q.conversas === '1' }) }); } catch (e) { return fail(e); } }
export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  try {
    const b = await readBody(request);
    if (b.log && typeof b.log === 'object') { await registrarLog(b.log.pergunta, b.log.resposta, b.log.origem || 'app'); return json({ ok: true }); }
    return json({ ok: true, memoria: await salvar(b.texto, b.tipo) });
  } catch (e) { return fail(e); }
}
export async function DELETE(request: Request) { const g = guard(request); if (g) return g; try { const id = query(request).id; if (!id) return json({ error: 'informe ?id=' }, 400); await apagar(id); return json({ ok: true }); } catch (e) { return fail(e); } }
