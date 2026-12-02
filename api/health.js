/* Diagnóstico: GET /api/health  → quais variáveis existem (sem mostrar valores)
                GET /api/health?token=APP_TOKEN → também testa a chave e o Supabase */
import { authorized } from '../lib/auth.js';
import { loadState } from '../lib/store.js';

const NAMES = ['APP_TOKEN', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'ANTHROPIC_API_KEY', 'TOMTOM_API_KEY', 'VOICE_MONKEY_TOKEN', 'VOICE_MONKEY_DEVICE_ID'];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const env = Object.fromEntries(NAMES.map(n => [n, !!process.env[n]]));
  const out = { node: process.version, env, chave: null, supabase: null };
  if (req.query.token || req.headers.authorization) {
    out.chave = authorized(req) ? 'ok' : 'não confere com APP_TOKEN';
    if (out.chave === 'ok') {
      try { const r = await loadState(); out.supabase = r.data && r.data.S ? 'ok (com dados)' : 'ok (tabela vazia)'; }
      catch (e) { out.supabase = String(e.message || e).slice(0, 300); }
    }
  }
  const faltando = NAMES.filter(n => !env[n]);
  out.resumo = faltando.length ? 'Faltam variáveis: ' + faltando.join(', ') + ' (cadastre e faça Redeploy).' : 'Todas as variáveis estão cadastradas.';
  return res.status(200).json(out);
}
