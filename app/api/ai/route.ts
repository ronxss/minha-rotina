/* Assistente: proxy para a API da Anthropic com tool calling.
   Body: { messages, tools?, max_tokens?, stream? }
   - As ferramentas (registrar_ponto, registrar_sono, gerenciar_dieta_agua, marcar_compra, gerenciar_tarefa,
     gerenciar_treino, lancar_financas_e_vendas…) são declaradas pelo app e executadas no aparelho, com as
     mesmas regras dos botões; aqui só passam para o modelo.
   - stream:true devolve o texto em pedaços (cardápio da semana e sugestões de compras extras). */
import Anthropic from '@anthropic-ai/sdk';
import { guard, json, readBody } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';
const SYSTEM = 'Você é o assistente do app pessoal "Minha Rotina" de uma pessoa em Uberlândia-MG que vende internet da Claro na rua. Responda sempre em português do Brasil e siga o formato pedido na mensagem.';
let client = null;

function errInfo(e: any): [number, string] {
  if (e instanceof Anthropic.RateLimitError) return [429, 'rate_limited'];
  if (e instanceof Anthropic.AuthenticationError) return [500, 'ANTHROPIC_API_KEY inválida'];
  if (e instanceof Anthropic.APIUserAbortError) return [499, 'cancelled'];
  if (e instanceof Anthropic.APIError) return [502, `Anthropic ${e.status ?? ''}: ${e.message}`];
  return [500, String((e && e.message) || e)];
}

export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'ANTHROPIC_API_KEY não configurada' }, 500);
  const b = await readBody(request);
  if (!Array.isArray(b.messages) || !b.messages.length) return json({ error: 'messages obrigatório' }, 400);
  if (JSON.stringify(b).length > 400_000) return json({ error: 'pedido grande demais' }, 413);
  const params: any = { model: MODEL, max_tokens: Math.min(Math.max(+b.max_tokens || 1024, 64), 8000), system: SYSTEM, messages: b.messages };
  if (Array.isArray(b.tools) && b.tools.length) params.tools = b.tools.slice(0, 40).map(t => ({ name: String(t.name), description: String(t.description || ''), input_schema: t.input_schema || { type: 'object' } }));

  client = client || new Anthropic({ apiKey: String(process.env.ANTHROPIC_API_KEY).trim() });
  if (!b.stream) {
    try { return json(await client.messages.create(params)); }
    catch (e) { const [s, m] = errInfo(e); return json({ error: m }, s); }
  }
  const stream = client.messages.stream(params);
  const enc = new TextEncoder();
  // espera o primeiro pedaço para poder devolver um erro com o status certo
  let first;
  const it = (async function* () { for await (const ev of stream) if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') yield ev.delta.text; })();
  try { first = await it.next(); } catch (e) { const [s, m] = errInfo(e); return json({ error: m }, s); }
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
