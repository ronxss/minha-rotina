/* Clima (Open-Meteo) + movimento urbano (TomTom Traffic Flow) para vendas da Claro em Uberlândia-MG. */
import { nowLocal, ymd, TZ } from './time.js';

export const CITY = { nome: 'Uberlândia', lat: -18.9186, lon: -48.2772 };

export const PONTOS = [
  { id: 'terminal', nome: 'Terminal Central / Av. João Naves de Ávila', curto: 'Terminal Central', lat: -18.9189, lon: -48.2768, tipo: 'centro' },
  { id: 'floriano', nome: 'Av. Floriano Peixoto / Centro Comercial', curto: 'Av. Floriano Peixoto', lat: -18.9165, lon: -48.2795, tipo: 'centro' },
  { id: 'rondon', nome: 'Av. Rondon Pacheco', curto: 'Av. Rondon Pacheco', lat: -18.9235, lon: -48.2680, tipo: 'avenida' },
  { id: 'luizote', nome: 'Luizote de Freitas / Av. José Fonseca e Silva', curto: 'Luizote (Av. José Fonseca e Silva)', lat: -18.9142, lon: -48.3290, tipo: 'bairro' },
  { id: 'santamonica', nome: 'Santa Mônica / Av. Segismundo Pereira', curto: 'Santa Mônica (Av. Segismundo Pereira)', lat: -18.9130, lon: -48.2410, tipo: 'bairro' }
];

/* WMO weather codes → português */
const WMO = { 0: 'céu limpo', 1: 'predomínio de sol', 2: 'parcialmente nublado', 3: 'nublado', 45: 'neblina', 48: 'neblina', 51: 'garoa fraca', 53: 'garoa', 55: 'garoa forte',
  56: 'garoa gelada', 57: 'garoa gelada', 61: 'chuva fraca', 63: 'chuva', 65: 'chuva forte', 66: 'chuva gelada', 67: 'chuva gelada', 71: 'neve', 73: 'neve', 75: 'neve', 77: 'neve',
  80: 'pancadas de chuva fracas', 81: 'pancadas de chuva', 82: 'pancadas de chuva fortes', 85: 'neve', 86: 'neve', 95: 'trovoadas', 96: 'trovoadas com granizo', 99: 'trovoadas com granizo' };

const timeout = ms => AbortSignal.timeout(ms);
const falaHora = h => { const H = +String(h).slice(0, 2); return H === 0 ? 'meia-noite' : H === 12 ? 'meio-dia' : `${H} horas`; };

export async function getWeather() {
  const q = new URLSearchParams({
    latitude: CITY.lat, longitude: CITY.lon, timezone: TZ, forecast_days: '2',
    current: 'temperature_2m,apparent_temperature,precipitation,weather_code',
    hourly: 'precipitation_probability,precipitation',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max'
  });
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal: timeout(8000) });
  if (!r.ok) throw new Error(`Open-Meteo ${r.status}`);
  const j = await r.json();
  const cur = j.current || {}, H = j.hourly || {}, D = j.daily || {};
  const hourKey = String(cur.time || '').slice(0, 13) + ':00';
  let i0 = (H.time || []).indexOf(hourKey); if (i0 < 0) i0 = 0;
  const horas = (H.time || []).slice(i0, i0 + 8).map((t, k) => ({ h: t.slice(11, 16), p: Math.round(H.precipitation_probability?.[i0 + k] ?? 0), mm: H.precipitation?.[i0 + k] ?? 0 }));
  const pico = horas.reduce((a, x) => (x.p > a.p ? x : a), { p: -1, h: null });
  const primeira = horas.find(x => x.p >= 50);
  const temp = cur.temperature_2m, max = D.temperature_2m_max?.[0], min = D.temperature_2m_min?.[0];
  const desc = WMO[cur.weather_code] || '';
  const chuva = { max_prob: Math.max(0, pico.p), hora: pico.h, primeira_hora_50: primeira ? primeira.h : null, horas };

  let alerta = '', alertaVoz = '';
  if (chuva.max_prob >= 70) { alerta = `Alta chance de chuva (${chuva.max_prob}%) por volta das ${pico.h}: leve guarda-chuva e prefira pontos cobertos, como o Terminal Central.`; alertaVoz = `Alta chance de chuva, ${chuva.max_prob} por cento, por volta das ${falaHora(pico.h)}. Leve guarda-chuva e prefira pontos cobertos, como o Terminal Central.`; }
  else if (chuva.max_prob >= 40) { alerta = `Pode chover (${chuva.max_prob}%) por volta das ${pico.h}: tenha um guarda-chuva por perto.`; alertaVoz = `Pode chover, ${chuva.max_prob} por cento de chance, por volta das ${falaHora(pico.h)}. Tenha um guarda-chuva por perto.`; }
  else { alerta = `Chuva improvável nas próximas 8 horas (até ${chuva.max_prob}%).`; alertaVoz = 'Chuva improvável nas próximas oito horas.'; }
  const calor = max >= 32 ? ' Dia quente: leve água e protetor solar.' : '';

  return {
    temp, sensacao: cur.apparent_temperature, descricao: desc, max, min, chuva,
    frase: `Uberlândia agora: ${Math.round(temp)}°C${desc ? ', ' + desc : ''}; máxima de ${Math.round(max)}° e mínima de ${Math.round(min)}°. ${alerta}${calor}`,
    voz: `Em Uberlândia faz ${Math.round(temp)} graus agora${desc ? ', ' + desc : ''}, com máxima de ${Math.round(max)} e mínima de ${Math.round(min)}. ${alertaVoz}${calor ? ' Dia quente: leve água e protetor solar.' : ''}`
  };
}

/* ---------- dias de maior conversão ---------- */
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(Date.UTC(y, mo - 1, da)); }
function feriados(y) {
  const set = new Set(['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map(x => `${y}-${x}`));
  const p = easter(y); const sexta = new Date(p); sexta.setUTCDate(p.getUTCDate() - 2);
  set.add(sexta.toISOString().slice(0, 10));
  return set;
}
/** 5º dia útil: pela regra da CLT (art. 459), o sábado conta como dia útil; domingos e feriados nacionais não. */
export function quintoDiaUtil(y, m) {
  const fer = feriados(y); let n = 0;
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(Date.UTC(y, m - 1, d)); if (dt.getUTCMonth() !== m - 1) break;
    if (dt.getUTCDay() === 0 || fer.has(ymd(y, m, d))) continue;
    if (++n === 5) return d;
  }
  return null;
}
export function diaDeConversao(L = nowLocal()) {
  const ultimo = new Date(Date.UTC(L.y, L.m, 0)).getUTCDate();
  const q = quintoDiaUtil(L.y, L.m);
  if (L.d === q) return { destaque: true, rotulo: '5º dia útil', frase: 'Hoje é o 5º dia útil, dia de salário: o comércio enche e é um dos melhores dias do mês para fechar planos da Claro.', peso: 1.0 };
  if (L.d === 15) return { destaque: true, rotulo: 'dia 15', frase: 'Hoje é dia 15, dia de adiantamento salarial para muita gente: ótimo dia de conversão.', peso: 0.9 };
  if (L.d === 20) return { destaque: true, rotulo: 'dia 20', frase: 'Hoje é dia 20, outro pico de pagamentos e vales: bom dia para fechar vendas.', peso: 0.8 };
  if (L.d === 30 || (ultimo < 30 && L.d === ultimo)) return { destaque: true, rotulo: 'dia 30', frase: 'Hoje é fim de mês, dia de pagamento para muita gente: aproveite para fechar vendas.', peso: 0.9 };
  const prox = [q, 15, 20, Math.min(30, ultimo)].filter(x => x && x > L.d).sort((a, b) => a - b)[0];
  return { destaque: false, rotulo: '', frase: prox ? `Próximo dia forte de vendas: dia ${prox}${prox === q ? ', o 5º dia útil' : ''}.` : '', peso: 0, proximo: prox || null };
}

/* ---------- movimento (TomTom) ---------- */
function prior(p, L) {
  // Peso por horário quando o trânsito não diferencia os pontos (ou sem TomTom).
  const comercial = L.wd >= 1 && L.wd <= 5 ? L.h >= 8 && L.h < 18 : L.wd === 6 ? L.h >= 8 && L.h < 13 : false;
  if (comercial) return p.tipo === 'centro' ? 1 : p.tipo === 'avenida' ? 0.8 : 0.6;
  return p.tipo === 'bairro' ? 1 : p.tipo === 'avenida' ? 0.7 : 0.5; // noite/fim de semana: gente em casa nos bairros
}

async function flow(p, key) {
  const u = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=${p.lat},${p.lon}&unit=KMPH&key=${encodeURIComponent(key)}`;
  const r = await fetch(u, { signal: timeout(6000) });
  if (!r.ok) throw new Error(`TomTom ${r.status}`);
  const f = (await r.json()).flowSegmentData;
  if (!f || !f.freeFlowSpeed) throw new Error('sem dados');
  return { atual: f.currentSpeed, livre: f.freeFlowSpeed, confianca: f.confidence ?? 1, fechada: !!f.roadClosure };
}

export async function getMovement(L = nowLocal()) {
  const key = process.env.TOMTOM_API_KEY;
  const dia = diaDeConversao(L);
  let fonte = 'estimativa';
  const pontos = await Promise.all(PONTOS.map(async p => {
    const base = { id: p.id, nome: p.nome, curto: p.curto, lat: p.lat, lon: p.lon, prior: prior(p, L) };
    if (!key) return base;
    try { return { ...base, ...(await flow(p, key)) }; } catch (e) { return { ...base, erro: String(e.message || e) }; }
  }));
  for (const p of pontos) {
    if (p.livre) {
      fonte = 'tomtom';
      p.ratio = +(p.atual / p.livre).toFixed(2);
      p.lentidao_pct = Math.max(0, Math.round((1 - p.ratio) * 100));
      const congest = Math.max(0, 1 - p.ratio) * Math.min(1, Math.max(0.3, p.confianca));
      p.score = +(p.fechada ? -1 : congest * 0.7 + p.prior * 0.3 * 0.5).toFixed(3);
      p.detalhe = p.fechada ? 'via interditada agora' : `${p.atual} km/h (livre: ${p.livre} km/h) · ${p.lentidao_pct}% mais lento que o normal`;
    } else {
      p.score = +(p.prior * 0.35).toFixed(3);
      p.detalhe = 'estimativa pelo horário';
    }
  }
  const top = pontos.filter(p => p.score >= 0).sort((a, b) => b.score - a.score).slice(0, 2);
  const desc = p => (p.lentidao_pct != null ? `${p.curto} (trânsito ${p.lentidao_pct}% mais lento que o normal)` : p.curto);
  const fluido = fonte === 'tomtom' && top.every(p => (p.lentidao_pct ?? 0) < 10);
  let frase = top.length
    ? `Melhores pontos para vender Claro agora: ${desc(top[0])}${top[1] ? ' e ' + desc(top[1]) : ''}.`
    : 'Sem dados de movimento agora.';
  if (fluido) frase += ' O trânsito está fluindo bem na cidade toda, então a escolha considera também o horário.';
  if (dia.frase) frase += ' ' + dia.frase;
  const voz = (top.length ? `Para vender Claro agora, o maior movimento está em ${top.map(p => p.curto).join(' e em ')}.` : '') + (dia.frase ? ' ' + dia.frase : '');
  return { fonte, dia, pontos, top, frase, voz: voz.trim() };
}

export async function getCityIntel() {
  const L = nowLocal();
  const [w, m] = await Promise.allSettled([getWeather(), getMovement(L)]);
  const clima = w.status === 'fulfilled' ? w.value : { erro: String(w.reason?.message || w.reason) };
  const vendas = m.status === 'fulfilled' ? m.value : { erro: String(m.reason?.message || m.reason), top: [] };
  const frase = [clima.frase, vendas.frase].filter(Boolean).join(' ');
  return { cidade: CITY.nome, atualizado: new Date().toISOString(), data: L.date, hora: L.hm, clima, vendas, frase };
}
