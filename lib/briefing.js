import { loadState } from './store.js';
import { getCityIntel } from './city.js';
import { runSummary, runJarvis } from './engine.js';
import { sendToAlexa } from './alexa.js';
import { paraFala } from './fala.js';

export async function buildBriefing({ alexa = false, periodo = null } = {}) {
  if (periodo === 'semana') { // fechamento semanal (~30 s): treinos, água, alimentação, bairro mais lucrativo
    const row = await loadState(), data = row.data || {};
    if (!data.S) return { text: 'Ainda não há dados na nuvem para o fechamento da semana.', speech: 'Ainda não há dados na nuvem para o fechamento da semana.', periodo };
    const r = await runJarvis(data, J => J.semana());
    const out = { text: r.result.voz, speech: paraFala(r.result.voz), periodo, semana: r.result };
    if (alexa) out.alexa = await sendToAlexa(r.result.voz);
    return out;
  }
  const [row, city] = await Promise.all([
    loadState(),
    getCityIntel().catch(e => ({ erro: String(e.message || e) }))
  ]);
  const data = row.data || {};
  let s;
  try {
    s = await runSummary({ S: data.S || null, st: data.st || null, city, periodo });
  } catch (e) {
    // Se o motor do resumo falhar, a Alexa ainda fala clima e pontos de venda.
    console.error('runSummary falhou:', e);
    const h = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hour12: false });
    const greet = +h < 12 ? 'Bom dia' : +h < 18 ? 'Boa tarde' : 'Boa noite';
    const extra = [city && city.clima && (city.clima.voz || city.clima.frase), city && city.vendas && (city.vendas.voz || city.vendas.frase)].filter(Boolean).join(' ');
    s = { voz: `${greet}! Não consegui montar o resumo completo agora. ${extra}`.trim(), parts: [], errors: ['resumo: ' + String(e && e.message || e).slice(0, 300)] };
  }
  const out = { text: s.voz, speech: paraFala(s.voz), periodo: s.periodo, parts: s.parts, city, state_updated_at: row.updated_at };
  if (s.errors.length) out.warnings = s.errors.slice(0, 5);
  if (alexa) out.alexa = await sendToAlexa(s.voz);
  return out;
}
