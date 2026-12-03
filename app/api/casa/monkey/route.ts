/* GET /api/casa/monkey → dispositivos do Voice Monkey (para escolher os gatilhos de rotina no cadastro). */
import { guard, json } from '@/lib/http';
import { monkeyDevices } from '@/lib/casa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const denied = guard(request); if (denied) return denied;
  try { return json({ dispositivos: await monkeyDevices() }); } catch (e: any) { return json({ error: String(e?.message || e) }, e?.status || 500); }
}
