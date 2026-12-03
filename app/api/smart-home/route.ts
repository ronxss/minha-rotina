/* Casa inteligente unificada (Voice Monkey/Alexa, Home Assistant, Tuya/Smart Life, links).
   GET  ?key=… → { dispositivos, cenas, provedores }
   POST { dispositivo, acao: ligar|desligar|alternar } → aciona um aparelho pelo nome ou id
   POST { cena: "descanso" } → executa uma cena (vários aparelhos + tema do app)
   Também aceita os mesmos campos na URL (GET com ?dispositivo=…&acao=… ou ?cena=…), para atalhos e rotinas. */
import { guard, json, query, readBody } from '@/lib/http';
import { listDevices, listScenes, findDevice, findScene, acionar, runScene, provedores } from '@/lib/casa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function executar(a: any) {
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
    if (q.cena || q.dispositivo || q.id) return await executar(q);
    const [dispositivos, cenas] = await Promise.all([listDevices(), listScenes().catch(() => [])]);
    return json({ dispositivos, cenas, provedores: provedores() });
  } catch (e: any) { return json({ ok: false, error: String(e?.message || e) }, e?.status || 500); }
}

export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  try { return await executar({ ...query(request), ...(await readBody(request)) }); }
  catch (e: any) { return json({ ok: false, error: String(e?.message || e) }, e?.status || 500); }
}
