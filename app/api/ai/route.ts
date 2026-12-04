/* Assistente: proxy para a API da Anthropic com tool calling.
   Body: { messages, tools?, max_tokens?, stream? }
   - As ferramentas (registrar_sono, gerenciar_dieta_agua, marcar_compra, gerenciar_tarefa,
     gerenciar_treino, lancar_financas_e_vendas…) são declaradas pelo app e executadas no aparelho, com as
     mesmas regras dos botões; aqui só passam para o modelo.
   - stream:true devolve o texto em pedaços (cardápio da semana e sugestões de compras extras).
   - Sem crédito ou sem chave da Anthropic, usa o Google Gemini (camada grátis) se GEMINI_API_KEY existir.
     AI_PROVIDER=gemini usa sempre o Gemini.
   - Modo servidor (sem o app aberto: Atalhos do iPhone, MacroDroid, Alexa): { "mensagem": "liga a luz da sala" }
     ou { messages, servidor: true }. O próprio servidor executa as ferramentas controlar_dispositivo_casa
     (aparelhos e cenas do Supabase via Voice Monkey / Home Assistant / Tuya) e listar_dispositivos_casa,
     e responde { resposta, acoes }. */
import Anthropic from '@anthropic-ai/sdk';
import { guard, json, readBody } from '@/lib/http';
import { geminiCreate, geminiKey, geminiText } from '@/lib/gemini';
import { listDevices, listScenes, findDevice, findScene, acionar, runScene } from '@/lib/casa';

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

/* ferramentas que o servidor executa sozinho (modo servidor) */
const SERVER_TOOLS = [
  {
    name: 'controlar_dispositivo_casa',
    description: 'Liga, desliga ou alterna um aparelho da casa inteligente (lâmpada, tomada, interruptor, ventilador, TV) ou executa uma cena (ex.: "descanso"). Use o nome falado pela pessoa; o servidor encontra o aparelho cadastrado.',
    input_schema: { type: 'object', properties: {
      dispositivo: { type: 'string', description: 'nome do aparelho, ex.: "luz da sala", "ventilador"' },
      acao: { type: 'string', enum: ['ligar', 'desligar', 'alternar'] },
      cena: { type: 'string', description: 'nome da cena, ex.: "descanso" (no lugar de dispositivo)' },
    } },
  },
  { name: 'listar_dispositivos_casa', description: 'Lista os aparelhos (com estado) e as cenas cadastradas.', input_schema: { type: 'object', properties: {} } },
];

async function execServidor(name: string, a: any) {
  if (name === 'listar_dispositivos_casa') {
    const [d, c] = await Promise.all([listDevices(), listScenes().catch(() => [])]);
    return { dispositivos: d.map((x: any) => ({ nome: x.nome, comodo: x.comodo, tipo: x.tipo, estado: x.estado || 'desconhecido' })), cenas: c.map((x: any) => x.nome) };
  }
  if (name !== 'controlar_dispositivo_casa') return { erro: `ferramenta ${name} não existe no servidor` };
  if (a.cena) {
    const c = findScene(await listScenes(), String(a.cena));
    return c ? runScene(c) : { erro: `cena "${a.cena}" não encontrada` };
  }
  const dev = findDevice(await listDevices(), String(a.dispositivo || ''));
  if (!dev) return { erro: `aparelho "${a.dispositivo || ''}" não encontrado` };
  return acionar(dev, ['ligar', 'desligar', 'alternar'].includes(a.acao) ? a.acao : 'alternar');
}

async function criar(params: any, ak: string, temGemini: boolean) {
  if (temGemini && (!ak || process.env.AI_PROVIDER === 'gemini' || Date.now() < anthropicOffAte)) return geminiCreate(params);
  client = client || new Anthropic({ apiKey: ak });
  try { return await client.messages.create(params); }
  catch (e) { if (temGemini && semAnthropic(e)) { anthropicOffAte = Date.now() + 10 * 60e3; return geminiCreate(params); } throw e; }
}

/* laço de ferramentas no servidor: até 4 rodadas */
async function modoServidor(b: any, ak: string, temGemini: boolean) {
  const messages = Array.isArray(b.messages) && b.messages.length ? [...b.messages] : [{ role: 'user', content: String(b.mensagem || b.texto || '').slice(0, 2000) }];
  const params: any = { model: MODEL, max_tokens: 700, system: SYSTEM + ' Você é o Jarvis: para pedidos sobre a casa, use as ferramentas e confirme em uma frase curta, natural para ser falada.', messages, tools: SERVER_TOOLS };
  const acoes: any[] = [];
  for (let i = 0; i < 4; i++) {
    const r: any = await criar(params, ak, temGemini);
    const usos = (r.content || []).filter((c: any) => c.type === 'tool_use');
    if (!usos.length) return { resposta: (r.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n').trim(), acoes };
    const resultados = [];
    for (const u of usos) {
      let out: any; try { out = await execServidor(u.name, u.input || {}); } catch (e: any) { out = { erro: String(e?.message || e) }; }
      acoes.push({ ferramenta: u.name, entrada: u.input, resultado: out });
      resultados.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out), is_error: !!out?.erro });
    }
    messages.push({ role: 'assistant', content: r.content }, { role: 'user', content: resultados });
  }
  return { resposta: acoes.map(a => a.resultado?.msg || a.resultado?.erro).filter(Boolean).join(' '), acoes };
}

export async function POST(request: Request) {
  const g = guard(request); if (g) return g;
  const temGemini = !!geminiKey(), ak = String(process.env.ANTHROPIC_API_KEY || '').trim();
  if (!ak && !temGemini) return json({ error: 'Nenhuma IA configurada: cadastre GEMINI_API_KEY (grátis) ou ANTHROPIC_API_KEY' }, 500);
  const b = await readBody(request);
  if (typeof b.mensagem === 'string' || typeof b.texto === 'string' || b.servidor === true) {
    if (!b.mensagem && !b.texto && !(Array.isArray(b.messages) && b.messages.length)) return json({ error: 'envie { mensagem }' }, 400);
    try { return json(await modoServidor(b, ak, temGemini)); }
    catch (e: any) { const [st, m] = e instanceof Anthropic.APIError ? errInfo(e) : [e.status || 500, String(e.message || e)]; return json({ error: m }, st); }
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
