/* Google Gemini (camada gratuita do Google AI Studio) no mesmo formato de mensagens da Anthropic.
   Usado pelo /api/ai quando a Anthropic não está configurada, está sem crédito ou com a chave inválida
   (ou sempre, com AI_PROVIDER=gemini). Converte ferramentas (tool calling) nos dois sentidos.
   Variáveis: GEMINI_API_KEY (obrigatória) e GEMINI_MODEL (opcional). */
const BASE = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/models/';
const MODELS = () => [process.env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-flash-lite-latest'].filter(Boolean).map(s => String(s).trim());

export const geminiKey = () => String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();

/* o Gemini aceita um subconjunto do JSON Schema: tira o que ele recusa */
function schema(s) {
  if (!s || typeof s !== 'object') return s;
  if (Array.isArray(s)) return s.map(schema);
  const o = {};
  for (const [k, v] of Object.entries(s)) {
    if (['additionalProperties', '$schema', 'default', 'examples'].includes(k)) continue;
    o[k] = k === 'properties' ? Object.fromEntries(Object.entries(v || {}).map(([p, x]) => [p, schema(x)])) : schema(v);
  }
  if (o.type === 'object' && o.properties && !Object.keys(o.properties).length) delete o.properties;
  return o;
}

function toContents(messages) {
  const names = {};
  return messages.map(m => {
    const role = m.role === 'assistant' ? 'model' : 'user';
    if (typeof m.content === 'string') return { role, parts: [{ text: m.content }] };
    const parts = [];
    for (const b of m.content || []) {
      if (b.type === 'text' && b.text) parts.push({ text: b.text });
      else if (b.type === 'tool_use') { names[b.id] = b.name; parts.push({ functionCall: { name: b.name, args: b.input || {} } }); }
      else if (b.type === 'tool_result') {
        const c = typeof b.content === 'string' ? b.content : JSON.stringify(b.content);
        let r; try { r = JSON.parse(c); } catch { r = { resultado: c }; }
        if (!r || typeof r !== 'object' || Array.isArray(r)) r = { resultado: r };
        if (b.is_error) r = { erro: c };
        parts.push({ functionResponse: { name: names[b.tool_use_id] || 'ferramenta', response: r } });
      }
    }
    return { role, parts: parts.length ? parts : [{ text: '.' }] };
  });
}

/* params no formato da Anthropic → resposta no formato da Anthropic ({content, stop_reason}) */
export async function geminiCreate(params) {
  const key = geminiKey();
  if (!key) throw Object.assign(new Error('GEMINI_API_KEY não configurada'), { status: 500 });
  const body = {
    contents: toContents(params.messages),
    generationConfig: { maxOutputTokens: Math.min(params.max_tokens || 1024, 8192), temperature: 0.4 },
  };
  if (params.system) body.systemInstruction = { parts: [{ text: params.system }] };
  if (params.tools && params.tools.length) body.tools = [{ functionDeclarations: params.tools.map(t => ({ name: t.name, description: t.description, parameters: schema(t.input_schema) })) }];
  let last;
  for (const model of [...new Set(MODELS())]) {
    const r = await fetch(BASE + encodeURIComponent(model) + ':generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 404) { last = new Error(`modelo ${model} não encontrado`); continue; }
    if (!r.ok) throw Object.assign(new Error(`Gemini ${r.status}: ${(j.error && j.error.message) || 'erro'}`), { status: r.status === 429 ? 429 : 502, code: r.status === 429 ? 'rate_limited' : undefined });
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    const content = [];
    parts.forEach((p, i) => {
      if (p.text) content.push({ type: 'text', text: p.text });
      if (p.functionCall) content.push({ type: 'tool_use', id: 'gm_' + Date.now().toString(36) + i, name: p.functionCall.name, input: p.functionCall.args || {} });
    });
    return { id: 'gemini', type: 'message', role: 'assistant', model, content, stop_reason: content.some(c => c.type === 'tool_use') ? 'tool_use' : 'end_turn' };
  }
  throw Object.assign(last || new Error('nenhum modelo do Gemini disponível'), { status: 502 });
}

export const geminiText = r => (r.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n\n');

/* Embedding de texto (busca por significado na memória). 768 dimensões, cabe no pgvector com índice HNSW. */
export async function geminiEmbed(texto, tipo = 'RETRIEVAL_DOCUMENT') {
  const key = geminiKey(); if (!key) return null;
  const model = String(process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001').trim();
  const r = await fetch(BASE + encodeURIComponent(model) + ':embedContent', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ content: { parts: [{ text: String(texto).slice(0, 4000) }] }, taskType: tipo, outputDimensionality: 768 }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) return null;
  const j = await r.json().catch(() => ({}));
  const v = j.embedding && j.embedding.values;
  return Array.isArray(v) && v.length === 768 ? v : null;
}
