/* Uma chamada de IA (sem streaming) no formato da Anthropic, com queda automática para o Gemini grátis
   quando a Anthropic não tem chave, está sem crédito ou com a chave inválida (AI_PROVIDER=gemini usa sempre o Gemini). */
import Anthropic from '@anthropic-ai/sdk';
import { geminiCreate, geminiKey } from './gemini.js';

export const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';
let client = null, anthropicOffAte = 0;

export const semAnthropic = e => e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError ||
  (e instanceof Anthropic.BadRequestError && /credit balance|billing|purchase credits/i.test(String(e.message)));

export const iaDisponivel = () => !!(geminiKey() || String(process.env.ANTHROPIC_API_KEY || '').trim());

export async function criarMensagem(params) {
  const ak = String(process.env.ANTHROPIC_API_KEY || '').trim(), gem = !!geminiKey();
  if (!ak && !gem) throw Object.assign(new Error('Nenhuma IA configurada: cadastre GEMINI_API_KEY (grátis) ou ANTHROPIC_API_KEY'), { status: 500 });
  const p = { model: MODEL, ...params };
  if (gem && (!ak || process.env.AI_PROVIDER === 'gemini' || Date.now() < anthropicOffAte)) return geminiCreate(p);
  client = client || new Anthropic({ apiKey: ak });
  try { return await client.messages.create(p); }
  catch (e) {
    if (gem && semAnthropic(e)) { anthropicOffAte = Date.now() + 10 * 60e3; return geminiCreate(p); }
    if (e instanceof Anthropic.APIError) throw Object.assign(new Error(`Anthropic ${e.status ?? ''}: ${e.message}`), { status: e.status === 429 ? 429 : 502 });
    throw e;
  }
}
