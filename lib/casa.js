/* Casa inteligente: aparelhos (smart_devices) e cenas (smart_scenes) no Supabase.
   Cada aparelho tem um provedor:
   - voicemonkey: gatilhos de rotina do Voice Monkey v3 (a Alexa liga/desliga o aparelho);
   - homeassistant: entidade do Home Assistant (light.sala, switch.tomada…), via REST API;
   - tuya: id do aparelho na Tuya Cloud / Smart Life (comando switch_1 ou outro código);
   - link: webhooks para ligar e desligar (IFTTT, Node-RED…).
   Cenas ("modo descanso") acionam vários aparelhos de uma vez e podem trocar o tema do app (escuro/claro). */
import { cfg } from './store.js';
import { broadcast } from './realtime.js';
import { haServico, haOn } from './homeassistant.js';
import { tuyaComando, tuyaOn } from './tuya.js';

const T = 'smart_devices', TC = 'smart_scenes';
const PROV = ['voicemonkey', 'homeassistant', 'tuya', 'link'];
/* papel do aparelho na automação contextual: entrada (acende no retorno), quarto (amanhecer), escritorio (luz de foco), sensor (arma ao sair) */
export const PAPEIS = ['entrada', 'quarto', 'escritorio', 'sensor'];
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
    provedor: PROV.includes(d.provedor) ? d.provedor : (d.ligar_trigger || d.desligar_trigger ? 'voicemonkey' : 'link'),
    ref: String(d.ref || '').trim().slice(0, 120) || null, comando: String(d.comando || '').trim().slice(0, 40) || null,
    papel: PAPEIS.includes(d.papel) ? d.papel : null, alto_consumo: !!d.alto_consumo,
    atualizado_em: new Date().toISOString()
  };
  if (row.provedor === 'homeassistant' && !/^[a-z_]+\.[a-z0-9_]+$/.test(row.ref || '')) throw err('informe a entidade do Home Assistant (ex.: light.sala)', 400);
  if (row.provedor === 'tuya' && !row.ref) throw err('informe o id do aparelho na Tuya', 400);
  if (['voicemonkey', 'link'].includes(row.provedor) && !row.ligar_trigger && !row.ligar_url && !row.desligar_trigger && !row.desligar_url) throw err('informe pelo menos um gatilho do Voice Monkey ou um link para ligar/desligar', 400);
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
export async function acionar(dev, acao, luz = null) {
  const ligar = acao === 'ligar' || (acao === 'alternar' && dev.estado !== 'ligado');
  const trig = ligar ? dev.ligar_trigger : dev.desligar_trigger, link = ligar ? dev.ligar_url : dev.desligar_url;
  if (dev.provedor === 'homeassistant') await haServico(dev.ref, ligar ? 'ligar' : 'desligar', luz);
  else if (dev.provedor === 'tuya') await tuyaComando(dev.ref, ligar, dev.comando || 'switch_1', luz);
  else if (trig) {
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
  await broadcast('casa', { id: dev.id, estado });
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

/* ---------- cenas ---------- */
export const provedores = () => ({ voicemonkey: !!String(process.env.VOICE_MONKEY_TOKEN || '').trim(), homeassistant: haOn(), tuya: tuyaOn() });
export const listScenes = () => rest(`${TC}?select=*&order=nome.asc`);
export async function upsertScene(c) {
  const nome = String(c.nome || '').trim().slice(0, 40);
  if (!nome) throw err('informe o nome da cena', 400);
  const acoes = (Array.isArray(c.acoes) ? c.acoes : []).filter(a => a && a.dispositivo && ['ligar', 'desligar'].includes(a.acao)).slice(0, 20)
    .map(a => {
      const x = { dispositivo: String(a.dispositivo), acao: a.acao };
      if (a.acao === 'ligar' && isFinite(+a.kelvin) && +a.kelvin > 0) x.kelvin = Math.max(2000, Math.min(6500, Math.round(+a.kelvin)));
      if (a.acao === 'ligar' && isFinite(+a.brilho) && +a.brilho > 0) x.brilho = Math.max(1, Math.min(100, Math.round(+a.brilho)));
      return x;
    });
  const tema = ['dark', 'light'].includes(c.tema) ? c.tema : null;
  if (!acoes.length && !tema) throw err('a cena precisa de pelo menos uma ação ou de um tema', 400);
  const row = { id: String(c.id || '').trim() || plain(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), nome, acoes, tema, atualizado_em: new Date().toISOString() };
  return (await rest(`${TC}?on_conflict=id`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) }))[0];
}
export const deleteScene = id => rest(`${TC}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });

/** "descanso", "modo descanso", "cena cinema" → cena cadastrada */
export function findScene(list, q) {
  const t = plain(q).replace(/^(o |a )?(modo|cena|rotina)\s+(de\s+)?/, '').trim();
  if (!t) return null;
  return list.find(c => c.id === q) || list.find(c => plain(c.nome).replace(/^(modo|cena)\s+/, '') === t) || list.find(c => plain(c.nome).includes(t) || t.includes(plain(c.nome).replace(/^(modo|cena)\s+/, ''))) || null;
}

/** Executa a cena: aciona os aparelhos em paralelo e avisa as telas para trocar o tema. */
export async function runScene(cena) {
  const devs = await listDevices();
  const res = await Promise.all((cena.acoes || []).map(async a => {
    const d = devs.find(x => x.id === a.dispositivo);
    if (!d) return { ok: false, nome: a.dispositivo, error: 'aparelho não encontrado' };
    try { await acionar(d, a.acao, a.kelvin || a.brilho ? { kelvin: a.kelvin, brilho: a.brilho } : null); return { ok: true, nome: d.nome, acao: a.acao }; }
    catch (e) { return { ok: false, nome: d.nome, error: e.message }; }
  }));
  if (cena.tema) await broadcast('tema', { tema: cena.tema });
  const ok = res.filter(r => r.ok), falhas = res.filter(r => !r.ok);
  const partes = [];
  const lig = ok.filter(r => r.acao === 'ligar').map(r => r.nome), des = ok.filter(r => r.acao === 'desligar').map(r => r.nome);
  if (des.length) partes.push('desliguei ' + des.join(', '));
  if (lig.length) partes.push('liguei ' + lig.join(', '));
  if (cena.tema) partes.push(cena.tema === 'dark' ? 'app no modo noturno' : 'app no modo claro');
  return { ok: falhas.length === 0 || ok.length > 0, cena: cena.nome, tema: cena.tema || null, resultados: res,
    msg: `${/^modo|^cena/i.test(cena.nome) ? cena.nome : 'Modo ' + cena.nome} ativado${partes.length ? ': ' + partes.join('; ') : ''}.` + (falhas.length ? ` Não consegui: ${falhas.map(f => f.nome).join(', ')}.` : '') };
}

/* ── Webhook de estado: o Home Assistant / Tuya / outro sistema avisa que um aparelho mudou ──
   Aceita:
   - Home Assistant (automação com rest_command ou webhook): { entity_id, state } ou
     { event: { data: { entity_id, new_state: { state } } } }
   - Tuya (mensagem de status repassada por Node-RED/IFTTT): { devId, status: [{ code: "switch_1", value: true }] }
   - genérico: { dispositivo | id | ref, estado: "ligado" | "desligado" | "on" | "off" | true | false }
   Só grava o estado (não aciona nada) e avisa as telas em tempo real. */
const ESTADO = v => {
  if (v === true || v === 1) return 'ligado';
  if (v === false || v === 0) return 'desligado';
  const s = plain(v);
  if (['on', 'ligado', 'ligar', 'true', '1', 'open', 'aberto', 'playing', 'home'].includes(s)) return 'ligado';
  if (['off', 'desligado', 'desligar', 'false', '0', 'closed', 'fechado', 'idle', 'standby', 'unavailable'].includes(s)) return 'desligado';
  return null;
};

export function lerWebhook(b) {
  if (!b || typeof b !== 'object') return null;
  const ev = b.event && b.event.data;
  if (ev && ev.entity_id) return { ref: ev.entity_id, estado: ESTADO(ev.new_state && ev.new_state.state) };
  if (b.entity_id) return { ref: b.entity_id, estado: ESTADO(b.state ?? b.estado) };
  if (b.devId && Array.isArray(b.status)) {
    const s = b.status.find(x => /^switch(_led|_\d+)?$/.test(String(x && x.code))) || b.status[0];
    return s ? { ref: b.devId, code: s.code, estado: ESTADO(s.value) } : null;
  }
  const alvo = b.ref || b.id || b.dispositivo;
  if (alvo && (b.estado !== undefined || b.state !== undefined)) return { ref: alvo, estado: ESTADO(b.estado ?? b.state) };
  return null;
}

export async function reportarEstado(b) {
  const w = lerWebhook(b);
  if (!w) throw err('formato não reconhecido: envie { entity_id, state }, { devId, status } ou { dispositivo, estado }', 400);
  if (!w.estado) throw err('estado não reconhecido (use on/off, ligado/desligado ou true/false)', 400);
  const list = await listDevices();
  const ref = plain(w.ref);
  const dev = list.find(d => plain(d.ref) === ref && (!w.code || !d.comando || d.comando === w.code)) || list.find(d => plain(d.ref) === ref) || findDevice(list, w.ref);
  if (!dev) return { ok: true, ignorado: true, msg: `nenhum aparelho cadastrado com "${w.ref}"` };
  if (dev.estado === w.estado) return { ok: true, id: dev.id, estado: w.estado, msg: 'sem mudança' };
  await rest(`${T}?id=eq.${encodeURIComponent(dev.id)}`, { method: 'PATCH', body: JSON.stringify({ estado: w.estado, atualizado_em: new Date().toISOString() }) });
  await broadcast('casa', { id: dev.id, estado: w.estado });
  return { ok: true, id: dev.id, estado: w.estado, msg: `${dev.nome}: ${w.estado} (informado pelo ${dev.provedor || 'sistema'}).` };
}

/* ── Automação contextual ──
   ausente (saiu de Uberlândia/geofence do celular, ou "Jarvis, indo pra rua"): desliga as tomadas de alto consumo
     e arma os sensores. Se existir uma cena "ausente", ela é usada no lugar.
   retorno ("cheguei em casa"): desarma os sensores, acende a luz da entrada e pergunta na TV se quer o briefing. */
export async function modoCasa(modo) {
  if (!['ausente', 'retorno'].includes(modo)) throw err('modo inválido: use ausente ou retorno', 400);
  const [devs, cenas] = await Promise.all([listDevices(), listScenes().catch(() => [])]);
  const cena = findScene(cenas, modo);
  let r;
  if (cena) r = await runScene(cena);
  else {
    const plano = modo === 'ausente'
      ? [...devs.filter(d => d.alto_consumo).map(d => [d, 'desligar']), ...devs.filter(d => d.papel === 'sensor').map(d => [d, 'ligar'])]
      : [...devs.filter(d => d.papel === 'sensor').map(d => [d, 'desligar']), ...devs.filter(d => d.papel === 'entrada').map(d => [d, 'ligar'])];
    const res = await Promise.all(plano.map(async ([d, a]) => { try { await acionar(d, a); return { ok: true, nome: d.nome, acao: a, sensor: d.papel === 'sensor' }; } catch (e) { return { ok: false, nome: d.nome, error: e.message }; } }));
    const ok = res.filter(x => x.ok), falhas = res.filter(x => !x.ok), partes = [];
    const des = ok.filter(x => x.acao === 'desligar' && !x.sensor).map(x => x.nome), lig = ok.filter(x => x.acao === 'ligar' && !x.sensor).map(x => x.nome), sen = ok.filter(x => x.sensor).map(x => x.nome);
    if (des.length) partes.push('desliguei ' + des.join(', '));
    if (lig.length) partes.push('acendi ' + lig.join(', '));
    if (sen.length) partes.push((modo === 'ausente' ? 'armei ' : 'desarmei ') + sen.join(', '));
    r = { ok: true, resultados: res, msg: (modo === 'ausente' ? 'Modo ausente' : 'Bem-vindo de volta') + (partes.length ? ': ' + partes.join('; ') + '.' : plano.length ? '.' : ': nenhum aparelho marcado como alto consumo, sensor ou entrada (Ajustes › Casa inteligente).') + (falhas.length ? ` Não consegui: ${falhas.map(f => f.nome).join(', ')}.` : '') };
  }
  if (modo === 'retorno') {
    const h = +new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hour12: false }) % 24;
    const per = h < 12 ? 'manha' : h < 18 ? 'tarde' : 'noite';
    const { salvarAviso } = await import('./aviso.js');
    await salvarAviso({ titulo: 'Bem-vindo de volta', texto: `Quer ouvir o briefing da ${per === 'manha' ? 'manhã' : per}?`, acao: { rotulo: 'Ouvir briefing', tipo: 'briefing', periodo: per } }).catch(() => {});
  }
  return { ...r, modo };
}

/* Simulação de amanhecer: luzes do quarto (papel "quarto") de 0 a 100% em tom amarelado (2700 K).
   Home Assistant faz a transição sozinho (um comando com transition); Tuya sobe um degrau por minuto;
   Voice Monkey/link só liga no fim. frac = 0..1 (quanto do tempo já passou). */
export async function amanhecer(frac, totalSeg, inicio) {
  const devs = (await listDevices()).filter(d => d.papel === 'quarto');
  const out = [];
  for (const d of devs) {
    try {
      if (d.provedor === 'homeassistant') { if (inicio) { await haServico(d.ref, 'ligar', { brilho: 100, kelvin: 2700, transicao: totalSeg }); out.push(d.nome); } }
      else if (d.provedor === 'tuya') { await tuyaComando(d.ref, true, d.comando || 'switch_led', { brilho: Math.max(1, Math.round(frac * 100)), kelvin: 2700 }); out.push(d.nome); }
      else if (frac >= 1) { await acionar(d, 'ligar'); out.push(d.nome); }
    } catch (e) { out.push(d.nome + ' (falhou: ' + e.message + ')'); }
  }
  return out;
}
