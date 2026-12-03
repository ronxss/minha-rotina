/* Assistente: proxy para a API da Anthropic com tool calling.
   Body: { messages, tools?, max_tokens?, stream? }
   - As ferramentas (registrar_sono, gerenciar_dieta_agua, marcar_compra, gerenciar_tarefa,
     gerenciar_treino, lancar_financas_e_vendas…) são declaradas pelo app e executadas no aparelho, com as
     mesmas regras dos botões; aqui só passam para o modelo.
   - stream:true devolve o texto em pedaços (cardápio da semana e sugestões de compras extras).
   - Sem crédito ou sem chave da Anthropic, usa o Google Gemini (camada grátis) se GEMINI_API_KEY existir.
     AI_PROVIDER=gemini usa sempre o Gemini. */
import Anthropic from '@anthropic-ai/sdk';
import { guard, json, readBody } from '@/lib/http';
import { geminiCreate, geminiKey, geminiText } from '@/lib/gemini';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';
const SYSTEM = 'Você é o assistente do app pessoal "Minha Rotina" de uma pessoa em Uberlândia-MG que vende internet da Claro na rua. Responda sempre em português do Brasil e siga o formato pedido na mensagem.';
let client: any = null;
let anthropicOffAte = 0; // depois de "sem crédito"/chave inválida, vai direto ao Gemini por 10 min

/* erro que não se resolve tentando de novo na Anthropic: sem crédito, chave inválida, sem permissão */
const semAnthropic = (e: any) => e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError ||
  (e instanceof Anthropic.BadRequestError && /credit balance|billing|purchase credits/i.test(String(e.message)));

async function viaGemini(b: any, params: any) {
  try {
    const r = await geminiCreate(params);
    if (!b.stream) return json(r);
    return new Response(geminiText(r), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-AI-Provider': 'gemini' } });
  } catch (e: any) { return json({ error: e.code || e.message }, e.status || 502); }
}

function errInfo(e: any): [number, string] {
  if (e instanceof Anthropic.RateLimitError) return [429, 'rate_limited'];
  if (e instanceof Anthropic.AuthenticationError) return [500, 'ANTHROPIC_API_KEY inválida'];
  if (e instanceof Anthropic.APIUserAbortError) return [499, 'cancelled'];
  if (e instanceof Anthropic.APIError) return [502, `Anthropic ${e.status ?? ''}: ${e.message}`];
  return [500, String((e && e.message) || e)];
}

export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  const temGemini = !!geminiKey(), ak = String(process.env.ANTHROPIC_API_KEY || '').trim();
  if (!ak && !temGemini) return json({ error: 'Nenhuma IA configurada: cadastre GEMINI_API_KEY (grátis) ou ANTHROPIC_API_KEY' }, 500);
  const b = await readBody(request);
  if (!Array.isArray(b.messages) || !b.messages.length) return json({ error: 'messages obrigatório' }, 400);
  if (JSON.stringify(b).length > 400_000) return json({ error: 'pedido grande demais' }, 413);
  const params: any = { model: MODEL, max_tokens: Math.min(Math.max(+b.max_tokens || 1024, 64), 8000), system: SYSTEM, messages: b.messages };
  if (Array.isArray(b.tools) && b.tools.length) params.tools = b.tools.slice(0, 40).map(t => ({ name: String(t.name), description: String(t.description || ''), input_schema: t.input_schema || { type: 'object' } }));

  if (temGemini && (!ak || process.env.AI_PROVIDER === 'gemini' || Date.now() < anthropicOffAte)) return viaGemini(b, params);
  const cai = (e: any) => { if (temGemini && semAnthropic(e)) { anthropicOffAte = Date.now() + 10 * 60e3; return viaGemini(b, params); } const [s, m] = errInfo(e); return json({ error: m }, s); };

  client = client || new Anthropic({ apiKey: ak });
  if (!b.stream) {
    try { return json(await client.messages.create(params)); }
    catch (e) { return cai(e); }
  }
  const stream = client.messages.stream(params);
  const enc = new TextEncoder();
  // espera o primeiro pedaço para poder devolver um erro com o status certo
  let first;
  const it = (async function* () { for await (const ev of stream) if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') yield ev.delta.text; })();
  try { first = await it.next(); } catch (e) { return cai(e); }
  request.signal.addEventListener('abort', () => stream.abort());
  const body = new ReadableStream({
    async start(ctrl) {
      try {
        if (!first.done) ctrl.enqueue(enc.encode(first.value));
        for (;;) { const x = await it.next(); if (x.done) break; ctrl.enqueue(enc.encode(x.value)); }
      } catch (e) { ctrl.enqueue(enc.encode(`\u0000ERRO:${errInfo(e)[1]}`)); }
      ctrl.close();
    },
    cancel() { stream.abort(); }
  });
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
