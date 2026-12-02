import { loadState } from './store.js';
import { getCityIntel } from './city.js';
import { runSummary } from './engine.js';
import { sendToAlexa } from './alexa.js';

export async function buildBriefing({ alexa = false } = {}) {
  const [row, city] = await Promise.all([
    loadState(),
    getCityIntel().catch(e => ({ erro: String(e.message || e) }))
  ]);
  const data = row.data || {};
  const s = await runSummary({ S: data.S || null, st: data.st || null, city });
  const out = { text: s.voz, parts: s.parts, city, state_updated_at: row.updated_at };
  if (s.errors.length) out.warnings = s.errors.slice(0, 5);
  if (alexa) out.alexa = await sendToAlexa(s.voz);
  return out;
}
