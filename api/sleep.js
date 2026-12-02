/* Webhook do Sleep Cycle (Atalhos do iOS ou MacroDroid no Android).
   POST /api/sleep  {"bed":"23:10","wake":"05:12","quality":85}
   Opcionais: "date":"AAAA-MM-DD" (padrão: hoje em Uberlândia), "alexa":true (fala o resumo depois). */
import { requireAuth, readBody } from '../lib/auth.js';
import { loadState, saveState } from '../lib/store.js';
import { nowLocal } from '../lib/time.js';
import { buildBriefing } from '../lib/briefing.js';

const pad = n => String(n).padStart(2, '0');
function hhmm(v) {
  const m = String(v ?? '').trim().match(/(\d{1,2})[:h.](\d{2})(?:\s*([AaPp])\.?[Mm]\.?)?/);
  if (!m) return null;
  let h = +m[1]; const mi = +m[2];
  if (m[3]) { const pm = /p/i.test(m[3]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
  return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : null;
}
const toMin = t => { const [H, M] = t.split(':').map(Number); return H * 60 + M; };
const sleepDur = (bed, wake) => { if (!bed || !wake) return null; let d = toMin(wake) - toMin(bed); if (d <= 0) d += 1440; return d; };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'use POST' });
  if (!requireAuth(req, res)) return;
  try {
    const b = readBody(req);
    const wake = hhmm(b.wake), bed = hhmm(b.bed);
    if (!wake) return res.status(400).json({ error: 'campo "wake" obrigatório no formato HH:MM' });
    let q = b.quality == null || b.quality === '' ? null : parseFloat(String(b.quality).replace('%', '').replace(',', '.'));
    if (q != null && isFinite(q) && q <= 1) q *= 100;
    const quality = q != null && isFinite(q) ? Math.max(0, Math.min(100, Math.round(q))) : null;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || '')) ? b.date : nowLocal().date;
    const minsIn = parseFloat(b.minutes);

    const row = await loadState();
    const data = row.data || {};
    if (!data.S) return res.status(409).json({ error: 'abra o app uma vez com a chave configurada para criar o estado na nuvem' });
    const S = data.S;
    S.sleep = S.sleep || { log: [] };
    S.sleep.log = (S.sleep.log || []).filter(l => l.date !== date);
    const entry = { date, wake, bed: bed || '', quality, mins: isFinite(minsIn) && minsIn > 0 ? Math.round(minsIn) : sleepDur(bed, wake), src: 'sleepcycle' };
    S.sleep.log.push(entry);
    S.sleep.log.sort((x, y) => x.date.localeCompare(y.date));
    if (S.sleep.log.length > 800) S.sleep.log = S.sleep.log.slice(-800);
    if (bed) S.sleep.lastBed = bed;
    const saved = await saveState({ ...data, S });

    const out = { ok: true, entry, updated_at: saved.updated_at };
    if (b.alexa === true || b.alexa === 'true' || req.query.trigger_alexa === 'true') {
      const br = await buildBriefing({ alexa: true });
      out.briefing = br.text; out.alexa = br.alexa;
    }
    return res.status(200).json(out);
  } catch (e) {
    return res.status(e.status || 500).json({ error: String(e.message || e) });
  }
}
