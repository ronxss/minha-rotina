/* GET → entidades do Home Assistant (luzes, tomadas, cenas…) para escolher no cadastro do aparelho. */
import { guard, json } from '@/lib/http';
import { haEntidades, haOn } from '@/lib/homeassistant';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const g = guard(request); if (g) return g;
  if (!haOn()) return json({ entidades: [], aviso: 'cadastre HA_URL e HA_TOKEN na Vercel' });
  try { return json({ entidades: await haEntidades() }); } catch (e: any) { return json({ error: String(e?.message || e) }, e?.status || 500); }
}
