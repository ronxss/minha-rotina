/* Memória de longo prazo do Jarvis (tabela jarvis_memoria): preferências, metas, restrições e fatos que
   o usuário pede para lembrar. Busca por texto em português (tsvector) — o "RAG pessoal": os trechos
   relevantes vão para a IA como contexto, junto com os números calculados do próprio app. */
import { cfg } from './store.js';

const T = 'jarvis_memoria';
const TIPOS = ['preferencia', 'meta', 'fato', 'restricao', 'venda'];
const err = (m, s = 502) => Object.assign(new Error(m), { status: s });

async function rest(path, opts = {}) {
  const { url, headers } = cfg();
  const r = await fetch(`${url}/rest/v1/${path}`, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
  if (!r.ok) throw err(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}

export async function listar(q = '', limite = 20) {
  const lim = Math.min(Math.max(+limite || 20, 1), 100), sel = 'select=id,texto,tipo,criado_em&order=criado_em.desc&limit=' + lim;
  const termo = String(q || '').replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim();
  if (!termo) return rest(`${T}?${sel}`);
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
  return (await rest(T, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) }))[0];
}

export const apagar = id => rest(`${T}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
