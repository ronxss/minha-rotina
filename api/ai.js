/* Proxy para a API da Anthropic. Substitui o window.claude.use('sample') do arquivo original.
   Body: { messages, tools?, max_tokens?, stream? }
   - stream:true  → devolve o texto em pedaços (text/plain), usado pelo cardápio e pelo assistente sem ferramentas
   - sem stream   → devolve a mensagem completa (JSON), usado no laço de ferramentas do assistente */
import Anthropic from '@anthropic-ai/sdk';
import { requireAuth, readBody } from '../lib/auth.js';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';
const SYSTEM = 'Você é o assistente do app pessoal "Minha Rotina" de uma pessoa em Uberlândia-MG. Responda sempre em português do Brasil e siga o formato pedido na mensagem.';
let client = null;

function errStatus(e) {
  if (e instanceof Anthropic.RateLimitError) return [429, 'rate_limited'];
  if (e instanceof Anthropic.AuthenticationError) return [500, 'ANTHROPIC_API_KEY inválida'];
  if (e instanceof Anthropic.APIUserAbortError) return [499, 'cancelled'];
  if (e instanceof Anthropic.APIError) return [502, `Anthropic ${e.status ?? ''}: ${e.message}`];
  return [500, String(e && e.message || e)];
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'use POST' });
  if (!requireAuth(req, res)) return;
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: 'ANTHROPIC_API_KEY não configurada' });

  const b = readBody(req);
  if (!Array.isArray(b.messages) || !b.messages.length) return res.status(400).json({ error: 'messages obrigatório' });
  if (JSON.stringify(b).length > 400_000) return res.status(413).json({ error: 'pedido grande demais' });
  const params = {
    model: MODEL,
    max_tokens: Math.min(Math.max(+b.max_tokens || 1024, 64), 8000),
    system: SYSTEM,
    messages: b.messages
  };
  if (Array.isArray(b.tools) && b.tools.length) params.tools = b.tools.slice(0, 10).map(t => ({ name: String(t.name), description: String(t.description || ''), input_schema: t.input_schema || { type: 'object' } }));

  client = client || new Anthropic();
  try {
    if (!b.stream) {
      const msg = await client.messages.create(params);
      return res.status(200).json(msg);
    }
    const stream = client.messages.stream(params);
    let started = false;
    req.on('close', () => { if (!res.writableEnded) stream.abort(); });
    stream.on('text', d => {
      if (!started) { started = true; res.status(200); res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('X-Accel-Buffering', 'no'); }
      res.write(d);
    });
    try {
      await stream.finalMessage();
    } catch (e) {
      const [code, msg] = errStatus(e);
      if (!started) return res.status(code).json({ error: msg });
      res.write(`\u0000ERRO:${msg}`);
    }
    if (!started) res.status(200).setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.end();
  } catch (e) {
    const [code, msg] = errStatus(e);
    if (res.headersSent) return res.end();
    return res.status(code).json({ error: msg });
  }
}
