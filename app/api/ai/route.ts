/* Assistente: proxy para a API da Anthropic com tool calling.
   Body: { messages, tools?, max_tokens?, stream? }
   - As ferramentas (registrar_sono, gerenciar_dieta_agua, marcar_compra, gerenciar_tarefa,
     gerenciar_treino, lancar_financas_e_vendas…) são declaradas pelo app e executadas no aparelho, com as
     mesmas regras dos botões; aqui só passam para o modelo.
   - stream:true devolve o texto em pedaços (cardápio da semana e sugestões de compras extras).
   - Sem crédito ou sem chave da Anthropic, usa o Google Gemini (camada grátis) se GEMINI_API_KEY existir.
     AI_PROVIDER=gemini usa sempre o Gemini.
   - Modo servidor (sem o app aberto: Atalhos do iPhone, MacroDroid, Alexa): { "mensagem": "cheguei no Santa Mônica" },
     texto puro, ou GET ?q=…; com &formato=texto responde só a frase para o TTS. Primeiro tenta os comandos do app
     (sem IA); senão, a IA usa as ferramentas do app e do servidor (lib/jarvis-server.js). Responde
     { resposta, origem, acoes?, dnd? } — dnd aparece quando o modo foco foi ligado (o atalho ativa o Não Perturbe). */
import Anthropic from '@anthropic-ai/sdk';
import { guard, json, readBody } from '@/lib/http';
import { geminiCreate, geminiKey, geminiText } from '@/lib/gemini';
import { jarvis } from '@/lib/jarvis-server';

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

/* Modo servidor (Atalhos, MacroDroid, Alexa): texto cru → resposta pronta para falar.
   Aceita JSON { mensagem | texto, lat?, lng?, formato? }, texto puro no corpo (text/plain) ou GET ?q=… / ?mensagem=….
   formato=texto devolve só a frase (para "Falar texto" do celular ou TTS da Alexa). */
async function lerServidor(request: Request) {
  const u = new URL(request.url), q = Object.fromEntries(u.searchParams);
  if (request.method === 'GET') return { ...q, mensagem: q.mensagem || q.q || q.texto || '' };
  const ct = request.headers.get('content-type') || '', raw = await request.text().catch(() => '');
  let b: any = {};
  if (/json/.test(ct) || /^\s*[{[]/.test(raw)) { try { b = JSON.parse(raw); } catch { b = {}; } }
  else if (/form-urlencoded/.test(ct)) b = Object.fromEntries(new URLSearchParams(raw));
  else if (raw.trim()) b = { mensagem: raw.trim() };
  return { ...q, ...b };
}
async function modoServidor(b: any) {
  const geo = isFinite(parseFloat(b.lat)) && isFinite(parseFloat(b.lng ?? b.lon)) ? { lat: parseFloat(b.lat), lng: parseFloat(b.lng ?? b.lon) } : null;
  const r: any = await jarvis({ texto: b.mensagem || b.texto || '', messages: Array.isArray(b.messages) ? b.messages : null, geo, origem: String(b.origem || 'atalho') });
  if (b.formato === 'texto') return new Response(r.resposta, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...(r.dnd ? { 'X-Jarvis-DND': String(r.dnd.minutos) } : {}) } });
  return json(r);
}

export async function GET(request: Request) {
  const g = guard(request); if (g) return g;
  try { const b = await lerServidor(request); if (!b.mensagem) return json({ error: 'use ?q=liga a luz da sala' }, 400); return await modoServidor(b); }
  catch (e: any) { return json({ error: String(e?.message || e) }, e?.status || 500); }
}

export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  const temGemini = !!geminiKey(), ak = String(process.env.ANTHROPIC_API_KEY || '').trim();
  if (!ak && !temGemini) return json({ error: 'Nenhuma IA configurada: cadastre GEMINI_API_KEY (grátis) ou ANTHROPIC_API_KEY' }, 500);
  const ct = request.headers.get('content-type') || '';
  const b: any = /json/.test(ct) || !ct ? await readBody(request) : await lerServidor(request);
  if (typeof b.mensagem === 'string' || typeof b.texto === 'string' || b.servidor === true || new URL(request.url).searchParams.has('q')) {
    try {
      if (!b.mensagem && !b.texto) b.mensagem = new URL(request.url).searchParams.get('q') || '';
      if (!b.mensagem && !b.texto && !(Array.isArray(b.messages) && b.messages.length)) return json({ error: 'envie { mensagem }' }, 400);
      return await modoServidor(b);
    } catch (e: any) { return json({ error: String(e?.message || e) }, e?.status || 500); }
  }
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
