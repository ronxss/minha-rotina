/* Casa inteligente — cadastro de aparelhos (tabela smart_devices).
   GET → lista · POST { id?, nome, comodo, tipo, ligar_trigger, desligar_trigger, ligar_url, desligar_url } → salva · DELETE ?id= → apaga */
import { guard, json, query, readBody } from '@/lib/http';
import { listDevices, upsertDevice, deleteDevice } from '@/lib/casa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const fail = (e: any) => json({ error: String(e?.message || e) }, e?.status || 500);

export async function GET(request: Request) {
  const denied = guard(request); if (denied) return denied;
  try { return json({ dispositivos: await listDevices() }); } catch (e) { return fail(e); }
}
export async function POST(request: Request) {
  const denied = guard(request); if (denied) return denied;
  try { return json({ ok: true, dispositivo: await upsertDevice(await readBody(request)) }); } catch (e) { return fail(e); }
}
export async function DELETE(request: Request) {
  const denied = guard(request); if (denied) return denied;
  try { const id = query(request).id; if (!id) return json({ error: 'informe ?id=' }, 400); await deleteDevice(id); return json({ ok: true }); } catch (e) { return fail(e); }
}
