/* Memória de longo prazo do Jarvis — "RAG pessoal".
   - jarvis_memoria: preferências, aversões ("não gosta de brócolis cozido"), metas, restrições, fatos, reflexões.
   - jarvis_log: o histórico das conversas (pergunta → resposta), para lembrar o que já foi dito.
   Cada texto ganha um vetor (embedding do Gemini, grátis) e a busca é por significado (pgvector, função
   jarvis_buscar); sem vetor ou sem a extensão, cai para a busca por palavras em português (tsvector) e trecho literal. */
import { cfg } from './store.js';
import { geminiEmbed } from './gemini.js';

const T = 'jarvis_memoria', TL = 'jarvis_log';
const TIPOS = ['preferencia', 'meta', 'fato', 'restricao', 'venda', 'reflexao'];
const err = (m, s = 502) => Object.assign(new Error(m), { status: s });
const vet = v => (v ? '[' + v.join(',') + ']' : null);

async function rest(path, opts = {}) {
  const { url, headers } = cfg();
  const r = await fetch(`${url}/rest/v1/${path}`, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
  if (!r.ok) throw err(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}

async function porSignificado(termo, lim, fontes = ['memoria']) {
  const v = await geminiEmbed(termo, 'RETRIEVAL_QUERY').catch(() => null);
  if (!v) return null;
  const rows = await rest('rpc/jarvis_buscar', { method: 'POST', body: JSON.stringify({ consulta: vet(v), limite: lim * 2 }) }).catch(() => null);
  if (!Array.isArray(rows)) return null;
  return rows.filter(r => fontes.includes(r.fonte) && r.similaridade >= 0.55).slice(0, lim);
}

export async function listar(q = '', limite = 20, { conversas = false } = {}) {
  const lim = Math.min(Math.max(+limite || 20, 1), 100), sel = 'select=id,texto,tipo,criado_em&order=criado_em.desc&limit=' + lim;
  const termo = String(q || '').replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim();
  if (!termo) return rest(`${T}?${sel}`);
  const sem = await porSignificado(termo, lim, conversas ? ['memoria', 'conversa'] : ['memoria']);
  if (sem && sem.length) return sem.map(r => ({ id: r.id, texto: r.texto, tipo: r.tipo, criado_em: r.criado_em, fonte: r.fonte, similaridade: Math.round(r.similaridade * 100) / 100 }));
  // busca em português (radicais: "vendas" acha "vendi"); sem resultado, tenta trecho literal
  const fts = await rest(`${T}?${sel}&busca=wfts(portuguese).${encodeURIComponent(termo)}`).catch(() => []);
  if (fts && fts.length) return fts;
  const palavras = termo.split(/\s+/).filter(w => w.length > 2).slice(0, 5);
  if (!palavras.length) return [];
  return rest(`${T}?${sel}&or=(${palavras.map(w => `texto.ilike.*${encodeURIComponent(w)}*`).join(',')})`);
}

export async function salvar(texto, tipo = 'fato') {
  const t = String(texto || '').trim().slice(0, 500);
  if (t.length < 3) throw err('diga o que devo lembrar', 400);
  const row = { texto: t, tipo: TIPOS.includes(tipo) ? tipo : 'fato' };
  const v = await geminiEmbed(`${row.tipo}: ${t}`).catch(() => null);
  const ins = body => rest(T, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) });
  // sem a coluna embedding (supabase.sql antigo), grava sem o vetor
  const out = v ? await ins({ ...row, embedding: vet(v) }).catch(() => ins(row)) : await ins(row);
  return { id: out[0].id, texto: out[0].texto, tipo: out[0].tipo, criado_em: out[0].criado_em };
}

/** Log das conversas (pergunta e resposta), com vetor para "o que eu falei sobre X?". Nunca falha para quem chama. */
export async function registrarLog(pergunta, resposta, origem = 'app') {
  const p = String(pergunta || '').trim().slice(0, 1000); if (p.length < 2) return null;
  const r = String(resposta || '').trim().slice(0, 1500);
  const v = await geminiEmbed(`${p}\n${r}`).catch(() => null);
  const row = { pergunta: p, resposta: r, origem: String(origem).slice(0, 20) };
  try { await rest(TL, { method: 'POST', body: JSON.stringify(v ? { ...row, embedding: vet(v) } : row) }); }
  catch { try { await rest(TL, { method: 'POST', body: JSON.stringify(row) }); } catch { /* tabela ainda não criada */ } }
  return true;
}

export const apagar = id => rest(`${T}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
