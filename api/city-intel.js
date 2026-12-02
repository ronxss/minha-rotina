import { getCityIntel } from '../lib/city.js';

export default async function handler(req, res) {
  try {
    const data = await getCityIntel();
    // cache na borda da Vercel: poupa a cota da TomTom (5 consultas por atualização)
    res.setHeader('Cache-Control', req.query.fresh ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=900');
    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
