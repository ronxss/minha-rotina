/* GET /api/push/key → chave pública VAPID, usada pelo navegador para se inscrever no Web Push. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const publicKey = String(process.env.VAPID_PUBLIC_KEY || '').trim();
  if (!publicKey) return Response.json({ error: 'VAPID_PUBLIC_KEY não configurada na Vercel' }, { status: 500 });
  return Response.json({ publicKey });
}
