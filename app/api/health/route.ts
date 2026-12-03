/* Diagnóstico: GET /api/health → quais variáveis existem (sem mostrar valores).
   GET /api/health?key=APP_SECRET_KEY → também testa a chave, o Supabase e a Anthropic. */
import Anthropic from '@anthropic-ai/sdk';
import { authorized, json, query } from '@/lib/http';
import { loadState } from '@/lib/store';
import { geminiCreate } from '@/lib/gemini';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NAMES = ['APP_SECRET_KEY', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY', 'ANTHROPIC_API_KEY', 'TOMTOM_API_KEY', 'VOICE_MONKEY_TOKEN', 'VOICE_MONKEY_DEVICE_ID', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'GEMINI_API_KEY'];
const OPCIONAIS = ['TOMTOM_API_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'GEMINI_API_KEY', 'ANTHROPIC_API_KEY'];

export async function GET(request: Request) {
  const env: Record<string, any> = Object.fromEntries(NAMES.map(n => [n, !!process.env[n]]));
  if (!env.APP_SECRET_KEY && process.env.APP_TOKEN) env.APP_SECRET_KEY = 'usando APP_TOKEN';
  const out: any = { node: process.version, env, chave: null, supabase: null, anthropic: null };
  const q = query(request);
  if (q.key || q.token || request.headers.get('authorization')) {
    out.chave = authorized(request) ? 'ok' : 'não confere com APP_SECRET_KEY';
    if (out.chave === 'ok') {
      try { const r = await loadState(); out.supabase = r.data && r.data.S ? 'ok (com dados)' : 'ok (tabela vazia)'; }
      catch (e) { out.supabase = String(e.message || e).slice(0, 300); }
      const ak = String(process.env.ANTHROPIC_API_KEY || '').trim();
      if (!ak) out.anthropic = 'ANTHROPIC_API_KEY não cadastrada';
      else {
        try { await new Anthropic({ apiKey: ak }).models.retrieve(process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001'); out.anthropic = 'ok (chave válida)'; }
        catch (e) { out.anthropic = /credit balance|billing/i.test(String(e.message)) ? 'sem crédito (o app usa o Gemini, se GEMINI_API_KEY estiver cadastrada)' : (e instanceof Anthropic.AuthenticationError ? 'chave inválida: ' : 'erro: ') + String(e.message || e).slice(0, 200); }
      }
      if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) {
        try { const r = await geminiCreate({ messages: [{ role: 'user', content: 'Responda só: ok' }], max_tokens: 10 }); out.gemini = 'ok (' + r.model + ')'; }
        catch (e) { out.gemini = 'erro: ' + String(e.message || e).slice(0, 200); }
      } else out.gemini = 'GEMINI_API_KEY não cadastrada (opcional, grátis em aistudio.google.com)';
      const vm = String(process.env.VOICE_MONKEY_TOKEN || '').trim();
      if (vm) out.voice_monkey_token = `${vm.length} caracteres, termina em …${vm.slice(-4)}`;
    }
  }
  const supa = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY;
  const faltando = NAMES.filter(n => !env[n] && !OPCIONAIS.includes(n) && !(n.startsWith('SUPABASE_') && n !== 'SUPABASE_URL' && supa));
  if (!env.ANTHROPIC_API_KEY && !env.GEMINI_API_KEY) faltando.push('GEMINI_API_KEY ou ANTHROPIC_API_KEY');
  out.resumo = faltando.length ? 'Faltam variáveis: ' + faltando.join(', ') + ' (cadastre e faça Redeploy).' : 'Todas as variáveis necessárias estão cadastradas.';
  return json(out);
}
