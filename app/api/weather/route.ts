/* GET /api/weather → clima de Uberlândia-MG (Open-Meteo): temperatura atual, máxima/mínima,
   descrição e chance de chuva hora a hora nas próximas 8 horas. Sem chave (dados públicos). */
import { getWeather } from '@/lib/city';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const w: any = await getWeather();
    return Response.json({ cidade: 'Uberlândia', ...w }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=900' } });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 502 });
  }
}
