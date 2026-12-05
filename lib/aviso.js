/* Avisos para a TV (Fire TV Stick) e outras telas: "Bem-vindo de volta, quer ouvir o briefing?", fechamento semanal.
   O texto fica em app_state (id "<estado>:aviso"), só o servidor lê; o canal de tempo real leva apenas o id,
   e a TV busca o texto por /api/aviso (com a chave). */
import { loadState, saveState, STATE_ID } from './store.js';
import { broadcast } from './realtime.js';

const ID = STATE_ID + ':aviso';

export async function salvarAviso({ titulo, texto, acao = null, segundos = 90 }) {
  const a = { id: Date.now().toString(36), titulo: String(titulo || '').slice(0, 80), texto: String(texto || '').slice(0, 1500), acao, segundos, em: new Date().toISOString() };
  await saveState(a, ID);
  await broadcast('aviso', { id: a.id });
  return a;
}

export async function ultimoAviso() {
  const r = await loadState(ID);
  return r.data && r.data.id ? r.data : null;
}
