/* Home Assistant (local exposto na internet ou Nabu Casa) pela REST API.
   Variáveis: HA_URL (ex.: https://sua-casa.ui.nabu.casa) e HA_TOKEN (Perfil › Segurança › Token de acesso de longa duração).
   Cada aparelho aponta para uma entidade: light.sala, switch.tomada_ventilador, fan.quarto, scene.descanso… */
const env = k => String(process.env[k] || '').trim();
export const haOn = () => !!(env('HA_URL') && env('HA_TOKEN'));
const base = () => env('HA_URL').replace(/\/+$/, '');
const err = (m, s = 502) => Object.assign(new Error(m), { status: s });

async function ha(path, opts = {}) {
  if (!haOn()) throw err('HA_URL e HA_TOKEN não configurados', 500);
  const r = await fetch(base() + path, { ...opts, headers: { Authorization: 'Bearer ' + env('HA_TOKEN'), 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw err(`Home Assistant ${r.status}: ${(await r.text()).slice(0, 150)}`);
  return r.json().catch(() => null);
}

/** acao: ligar | desligar | alternar. Cenas e scripts só "ligam" (executam). */
export async function haServico(entityId, acao) {
  const dom = String(entityId).split('.')[0];
  if (!/^[a-z_]+\.[a-z0-9_]+$/.test(entityId)) throw err('entidade inválida: use o formato light.sala', 400);
  const serv = ['scene', 'script'].includes(dom) ? 'turn_on' : acao === 'alternar' ? 'toggle' : acao === 'ligar' ? 'turn_on' : 'turn_off';
  await ha(`/api/services/${dom}/${serv}`, { method: 'POST', body: JSON.stringify({ entity_id: entityId }) });
  return { ok: true };
}

/** Entidades controláveis, para escolher no cadastro. */
export async function haEntidades() {
  const all = (await ha('/api/states')) || [];
  return all.filter(e => /^(light|switch|fan|scene|script|climate|media_player|cover|input_boolean)\./.test(e.entity_id))
    .map(e => ({ id: e.entity_id, nome: (e.attributes && e.attributes.friendly_name) || e.entity_id, estado: e.state }))
    .sort((a, b) => a.id.localeCompare(b.id));
}
