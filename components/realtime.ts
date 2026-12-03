'use client';
/* Tempo real no navegador: escuta o canal Broadcast do Supabase (WebSocket) e chama o handler quando
   outra tela, a Alexa, o Sleep Cycle ou o servidor mudam algo. Sem SUPABASE_ANON_KEY, fica desligado
   (o app continua sincronizando ao abrir e a cada mudança, como antes). */
import { useEffect, useRef } from 'react';
import { createClient, type SupabaseClient, type RealtimeChannel } from '@supabase/supabase-js';

type Ev = { event: string; payload: any };
let shared: { sb: SupabaseClient; ch: RealtimeChannel; canal: string } | null = null;
let starting: Promise<typeof shared> | null = null;
const listeners = new Set<(e: Ev) => void>();

async function start(key: string) {
  if (shared) return shared;
  if (starting) return starting;
  starting = (async () => {
    const r = await fetch('/api/realtime', { headers: { Authorization: 'Bearer ' + key }, cache: 'no-store' });
    const c = await r.json().catch(() => ({}));
    if (!r.ok || !c.ativo) return null;
    const sb = createClient(c.url, c.key, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 5 } } });
    const ch = sb.channel(c.canal, { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: '*' }, (m: any) => listeners.forEach(f => f({ event: m.event, payload: m.payload || {} }))).subscribe();
    shared = { sb, ch, canal: c.canal };
    return shared;
  })().catch(() => null).finally(() => { starting = null; });
  return starting;
}

export const realtimeOn = () => !!shared;

/** Escuta os avisos ao vivo. key: a chave do app (APP_SECRET_KEY) salva no aparelho. */
export function useRealtime(key: string | null | undefined, handler: (e: Ev) => void) {
  const h = useRef(handler); h.current = handler;
  useEffect(() => {
    if (!key) return;
    const f = (e: Ev) => h.current(e);
    listeners.add(f); start(key);
    return () => { listeners.delete(f); };
  }, [key]);
}
