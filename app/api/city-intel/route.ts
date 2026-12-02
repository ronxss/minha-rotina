/* Clima (Open-Meteo) + movimento (TomTom) em Uberlândia, com os 2 melhores pontos de venda da Claro agora. */
import { getCityIntel } from '@/lib/city';
import { query } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const data = await getCityIntel();
    // cache na borda da Vercel por 10 min: poupa a cota da TomTom (5 consultas por atualização)
    const cache = query(request).fresh ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=900';
    return Response.json(data, { headers: { 'Cache-Control': cache } });
  } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 500 }); }
}
