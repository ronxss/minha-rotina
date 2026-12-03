/* Acesso à tabela app_state do Supabase via REST (PostgREST), só pelo servidor. */
export const STATE_ID = 'ronaldo';

export function cfg() {
  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  // Preferência: chave secreta (service_role ou sb_secret_). Sem ela, usa a SUPABASE_ANON_KEY,
  // que só funciona se a tabela tiver a policy opcional do supabase.sql.
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) throw Object.assign(new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (ou SUPABASE_ANON_KEY) não configurados'), { status: 500 });
  // Chaves novas (sb_secret_...) vão só no cabeçalho apikey; chaves antigas (JWT service_role) também no Authorization.
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`;
  return { url, headers };
}

export async function loadState(id = STATE_ID) {
  const { url, headers } = cfg();
  const r = await fetch(`${url}/rest/v1/app_state?id=eq.${encodeURIComponent(id)}&select=data,updated_at`, { headers });
  if (!r.ok) throw Object.assign(new Error(`Supabase ${r.status}: ${await r.text()}`), { status: 502 });
  const rows = await r.json();
  return rows[0] || { data: null, updated_at: null };
}

export async function saveState(data, id = STATE_ID, meta = {}) {
  const { url, headers } = cfg();
  if (id === STATE_ID && data && 'ponto' in data) { data = { ...data }; delete data.ponto; } // ponto retirado do app
  const r = await fetch(`${url}/rest/v1/app_state?on_conflict=id`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ id, data, updated_at: new Date().toISOString() })
  });
  if (!r.ok) throw Object.assign(new Error(`Supabase ${r.status}: ${await r.text()}`), { status: 502 });
  const rows = await r.json();
  // tempo real: avisa as outras telas (app, TV, computador) que o estado mudou
  if (id === STATE_ID) { const { broadcast } = await import('./realtime.js'); await broadcast('estado', { cliente: meta.cliente || null }); }
  return rows[0];
}

/** Junta os registros de sono: o que veio do aparelho vale, mas uma noite recebida pelo
 *  webhook do Sleep Cycle não é apagada por um aparelho que ainda não a tinha. */
export function mergeSleep(serverS, incomingS) {
  if (!serverS || !incomingS || !serverS.sleep || !incomingS.sleep) return incomingS;
  const inc = Array.isArray(incomingS.sleep.log) ? incomingS.sleep.log : [];
  const srv = Array.isArray(serverS.sleep.log) ? serverS.sleep.log : [];
  const byDate = new Map(inc.map(l => [l.date, l]));
  for (const s of srv) {
    const i = byDate.get(s.date);
    if (!i) byDate.set(s.date, s);
    else if (s.src === 'sleepcycle' && i.src !== 'sleepcycle' && (i.src === 'auto' || !i.mins) && (s.mins || !i.mins)) byDate.set(s.date, s);
  }
  const log = [...byDate.values()].sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-800);
  return { ...incomingS, sleep: { ...incomingS.sleep, log, lastBed: incomingS.sleep.lastBed || serverS.sleep.lastBed } };
}
