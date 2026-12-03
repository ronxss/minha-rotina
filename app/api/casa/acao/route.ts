/* GET|POST /api/casa/acao?key=…&dispositivo=luz da sala&acao=ligar|desligar|alternar
   Acha o aparelho pelo nome (ou id) e aciona pelo Voice Monkey ou pelo link cadastrado. */
import { guard, json, query, readBody } from '@/lib/http';
import { listDevices, findDevice, acionar } from '@/lib/casa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(request: Request) {
  const denied = guard(request); if (denied) return denied;
  try {
    const a: any = { ...query(request), ...(await readBody(request)) };
    const acao = ['ligar', 'desligar', 'alternar'].includes(a.acao) ? a.acao : 'alternar';
    const list = await listDevices();
    const dev = findDevice(list, a.id || a.dispositivo || '');
    if (!dev) return json({ ok: false, error: `não encontrei "${a.dispositivo || a.id || ''}". Aparelhos: ${list.map((d: any) => d.nome + (d.comodo ? ' (' + d.comodo + ')' : '')).join(', ') || 'nenhum cadastrado'}` }, 404);
    return json(await acionar(dev, acao));
  } catch (e: any) { return json({ ok: false, error: String(e?.message || e) }, e?.status || 500); }
}
export const GET = handle;
export const POST = handle;
