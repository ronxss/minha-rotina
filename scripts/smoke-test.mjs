/* Teste local sem Supabase: roda o resumo do servidor com um estado de exemplo e o clima/movimento reais. */
import { runSummary } from '../lib/engine.js';
import { getCityIntel } from '../lib/city.js';

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const S = {
  tasks: [{ id: 'a1', title: 'Arrumar a cama', time: '05:10', days: [0, 1, 2, 3, 4, 5, 6] }, { id: 'a2', title: 'Lavar a louça', time: '08:30', days: [0, 1, 2, 3, 4, 5, 6] }],
  done: {}, tx: [], planned: [{ id: 'p1', date: today, type: 'out', value: 120.5, desc: 'Conta de luz', done: false }],
  gym: { days: [1, 2, 3, 4, 5], plan: '05:30', lead: 15, log: [] },
  sleep: { log: [{ date: today, bed: '22:40', wake: '05:05', quality: 82, mins: 385, src: 'sleepcycle' }] }
};
let city;
try { city = await getCityIntel(); console.log('CITY:', JSON.stringify({ clima: city.clima.frase || city.clima.erro, vendas: city.vendas.frase || city.vendas.erro, fonte: city.vendas.fonte }, null, 1)); }
catch (e) { console.log('city falhou:', e.message); }
const t = Date.now();
const r = await runSummary({ S, st: null, city });
console.log(`\nRESUMO (${Date.now() - t} ms):\n` + r.voz);
console.log('\nPARTES:', r.parts.map(p => p.k).join(', '));
if (r.errors.length) console.log('ERROS NO DOM:', r.errors);
