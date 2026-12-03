/* Tempo real (Supabase Realtime, canal Broadcast).
   O servidor avisa "mudou" num canal privado quando o estado, a casa ou o tema mudam; o app, a TV e o
   computador escutam por WebSocket e buscam os dados na hora (pela API com a chave do app).
   O aviso não leva dados pessoais: só o tipo do evento. O nome do canal deriva da APP_SECRET_KEY,
   então só quem tem a chave do app consegue saber qual é. */
import { createHash } from 'node:crypto';
import { cfg } from './store.js';
import { appSecret } from './http.js';

export function canal() {
  const url = String(process.env.SUPABASE_URL || '').trim();
  return 'mr-' + createHash('sha256').update(appSecret() + '|' + url).digest('hex').slice(0, 32);
}

/** Envia um aviso a todas as telas abertas. Nunca derruba a requisição que chamou. */
export async function broadcast(event, payload = {}) {
  try {
    const { url, headers } = cfg();
    const r = await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST', headers, signal: AbortSignal.timeout(3000),
      body: JSON.stringify({ messages: [{ topic: canal(), event, payload: { ...payload, em: Date.now() } }] })
    });
    return r.ok;
  } catch { return false; }
}

/** Dados para o navegador conectar (chave pública/anon do Supabase; sem ela, o tempo real fica desligado). */
export function clientConfig() {
  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!url || !key) return { ativo: false, motivo: 'cadastre SUPABASE_ANON_KEY (chave pública) na Vercel para ativar o tempo real' };
  return { ativo: true, url, key, canal: canal() };
}
