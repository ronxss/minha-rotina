/* Casa inteligente: aparelhos na tabela smart_devices do Supabase.
   Cada aparelho liga/desliga por um gatilho de rotina do Voice Monkey v3 (que roda uma rotina da Alexa,
   por exemplo "ligar a tomada do ventilador") ou por um link (webhook: Home Assistant, IFTTT, Tuya…). */
import { cfg } from './store.js';

const T = 'smart_devices';
const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const err = (msg, status) => Object.assign(new Error(msg), { status });

async function rest(path, opts = {}) {
  const { url, headers } = cfg();
  const r = await fetch(`${url}/rest/v1/${path}`, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
  if (!r.ok) throw err(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`, 502);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

export const listDevices = () => rest(`${T}?select=*&order=comodo.asc,nome.asc`);

export async function upsertDevice(d) {
  const nome = String(d.nome || '').trim().slice(0, 60);
  if (!nome) throw err('informe o nome do aparelho', 400);
  const row = {
    id: String(d.id || '').trim() || plain(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 6),
    nome, comodo: String(d.comodo || '').trim().slice(0, 40), tipo: ['luz', 'tomada', 'aparelho', 'outro'].includes(d.tipo) ? d.tipo : 'outro',
    ligar_trigger: String(d.ligar_trigger || '').trim().slice(0, 120) || null, desligar_trigger: String(d.desligar_trigger || '').trim().slice(0, 120) || null,
    ligar_url: /^https?:\/\//.test(d.ligar_url || '') ? String(d.ligar_url).trim() : null, desligar_url: /^https?:\/\//.test(d.desligar_url || '') ? String(d.desligar_url).trim() : null,
    atualizado_em: new Date().toISOString()
  };
  if (!row.ligar_trigger && !row.ligar_url && !row.desligar_trigger && !row.desligar_url) throw err('informe pelo menos um gatilho do Voice Monkey ou um link para ligar/desligar', 400);
  const out = await rest(`${T}?on_conflict=id`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) });
  return out[0];
}

export const deleteDevice = id => rest(`${T}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });

/** Acha o aparelho pelo id ou pelo nome falado ("luz da sala", "ventilador do quarto"). */
export function findDevice(list, q) {
  const t = plain(q).replace(/^(o|a|os|as)\s+/, '');
  if (!t) return null;
  const byId = list.find(d => d.id === q); if (byId) return byId;
  const full = d => plain(`${d.nome} ${d.comodo || ''}`), comp = d => plain(`${d.nome} da ${d.comodo || ''}`);
  return list.find(d => plain(d.nome) === t) || list.find(d => comp(d) === t || full(d) === t)
    || list.find(d => t.includes(plain(d.nome)) && (!d.comodo || t.includes(plain(d.comodo))))
    || list.find(d => t.includes(plain(d.nome))) || list.find(d => plain(d.nome).includes(t))
    || list.find(d => { const w = t.split(/\s+/).filter(x => x.length > 2 && !['da', 'do', 'de', 'na', 'no'].includes(x)); return w.length && w.every(x => full(d).includes(x)); }) || null;
}

/** Liga, desliga ou alterna o aparelho e grava o novo estado. */
export async function acionar(dev, acao) {
  const ligar = acao === 'ligar' || (acao === 'alternar' && dev.estado !== 'ligado');
  const trig = ligar ? dev.ligar_trigger : dev.desligar_trigger, link = ligar ? dev.ligar_url : dev.desligar_url;
  if (trig) {
    const token = String(process.env.VOICE_MONKEY_TOKEN || '').trim();
    if (!token) throw err('VOICE_MONKEY_TOKEN não configurado', 500);
    const r = await fetch(`https://api-v3.voicemonkey.io/trigger?${new URLSearchParams({ token, device: trig })}`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw err(`Voice Monkey ${r.status}: ${(await r.text()).slice(0, 150)}`, 502);
  } else if (link) {
    const r = await fetch(link, { method: 'GET', signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw err(`o link respondeu ${r.status}`, 502);
  } else throw err(`${dev.nome} não tem como ${ligar ? 'ligar' : 'desligar'} configurado`, 400);
  const estado = ligar ? 'ligado' : 'desligado';
  await rest(`${T}?id=eq.${encodeURIComponent(dev.id)}`, { method: 'PATCH', body: JSON.stringify({ estado, atualizado_em: new Date().toISOString() }) });
  const nome = dev.comodo && !plain(dev.nome).includes(plain(dev.comodo)) ? `${dev.nome} (${dev.comodo})` : dev.nome;
  return { ok: true, id: dev.id, estado, msg: `${nome}: ${estado}.` };
}

/** Lista os dispositivos do Voice Monkey (para escolher os gatilhos no cadastro). */
export async function monkeyDevices() {
  const token = String(process.env.VOICE_MONKEY_TOKEN || '').trim();
  if (!token) throw err('VOICE_MONKEY_TOKEN não configurado', 500);
  const r = await fetch(`https://api-v3.voicemonkey.io/devices?${new URLSearchParams({ token })}`, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw err(`Voice Monkey ${r.status}`, 502);
  const j = await r.json();
  const arr = Array.isArray(j) ? j : Array.isArray(j.devices) ? j.devices : Array.isArray(j.data) ? j.data : [];
  return arr.map(d => ({ id: String(d.id || d.device_id || d.deviceId || ''), nome: String(d.name || d.nome || d.label || d.id || ''), tipo: String(d.type || d.kind || '') })).filter(d => d.id);
}
