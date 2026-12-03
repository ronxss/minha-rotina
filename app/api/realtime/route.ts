/* GET /api/realtime?key=… → { ativo, url, key (pública), canal } para o navegador escutar as mudanças ao vivo.
   POST { evento, ... } → reenvia um aviso (usado pelo app quando muda o tema ou uma cena). */
import { guard, json, readBody } from '@/lib/http';
import { broadcast, clientConfig } from '@/lib/realtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const g = guard(request); if (g) return g;
  return json(clientConfig(), 200, { 'Cache-Control': 'no-store' });
}

export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  const b = await readBody(request);
  const evento = String(b.evento || '');
  if (!['estado', 'casa', 'tema'].includes(evento)) return json({ error: 'evento inválido' }, 400);
  const payload: any = { cliente: String(b.cliente || '').slice(0, 40) };
  if (evento === 'tema') payload.tema = b.tema === 'light' ? 'light' : 'dark';
  return json({ ok: await broadcast(evento, payload) });
}
