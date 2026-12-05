/* Casa inteligente unificada (Voice Monkey/Alexa, Home Assistant, Tuya/Smart Life, links).
   GET  ?key=… → { dispositivos, cenas, provedores }
   POST { dispositivo, acao: ligar|desligar|alternar } → aciona um aparelho pelo nome ou id
   POST { cena: "descanso" } → executa uma cena (vários aparelhos + tema do app)
   POST ?webhook=1 { entity_id, state } | { devId, status } | { dispositivo, estado } → só registra o estado
     informado pelo Home Assistant / Tuya (alguém ligou no interruptor) e atualiza as telas em tempo real.
   POST { modo: "ausente" | "retorno" } (ou GET ?modo=…) → automação contextual: ausente desliga as tomadas de alto
     consumo e arma os sensores; retorno desarma, acende a luz da entrada e pergunta na TV se quer o briefing.
     Ideal para a cerca virtual (geofence) do MacroDroid/Atalhos ao sair ou chegar em casa.
   Também aceita os mesmos campos na URL (GET com ?dispositivo=…&acao=… ou ?cena=…), para atalhos e rotinas. */
import { guard, json, query, readBody } from '@/lib/http';
import { listDevices, listScenes, findDevice, findScene, acionar, runScene, provedores, lerWebhook, reportarEstado, modoCasa } from '@/lib/casa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function executar(a: any) {
  if (a.modo) return json(await modoCasa(String(a.modo)));
  if (a.cena) {
    const cenas = await listScenes();
    const c = findScene(cenas, String(a.cena));
    if (!c) return json({ ok: false, error: `não encontrei a cena "${a.cena}". Cenas: ${cenas.map((x: any) => x.nome).join(', ') || 'nenhuma cadastrada'}` }, 404);
    return json(await runScene(c));
  }
  const list = await listDevices();
  const dev = findDevice(list, a.id || a.dispositivo || '');
  if (!dev) return json({ ok: false, error: `não encontrei "${a.dispositivo || a.id || ''}"` }, 404);
  return json(await acionar(dev, ['ligar', 'desligar', 'alternar'].includes(a.acao) ? a.acao : 'alternar'));
}

export async function GET(request: Request) {
  const g = guard(request); if (g) return g;
  try {
    const q = query(request);
    if (q.cena || q.dispositivo || q.id || q.modo) return await executar(q);
    const [dispositivos, cenas] = await Promise.all([listDevices(), listScenes().catch(() => [])]);
    return json({ dispositivos, cenas, provedores: provedores() });
  } catch (e: any) { return json({ ok: false, error: String(e?.message || e) }, e?.status || 500); }
}

export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  try {
    const q = query(request), b = await readBody(request);
    // webhook de estado: explícito (?webhook=1) ou reconhecido pelo formato, quando não há ação a executar
    if (q.webhook || (!b.acao && !b.cena && !b.modo && lerWebhook(b))) return json(await reportarEstado(b));
    return await executar({ ...q, ...b });
  }
  catch (e: any) { return json({ ok: false, error: String(e?.message || e) }, e?.status || 500); }
}
