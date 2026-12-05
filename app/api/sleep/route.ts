/* Webhook do Sleep Cycle (Atalhos do iOS ou MacroDroid), ao desligar o despertador.
   POST /api/sleep?key=APP_SECRET_KEY[&auto_briefing=true]   {"wake":"05:12","bed":"23:10","quality":85}
   GET  /api/sleep?key=APP_SECRET_KEY&auto_briefing=true[&bed=23:10&quality=85]  (sem wake = agora)
   Opcionais no corpo: "date":"AAAA-MM-DD", "minutes":362.
   Com ?auto_briefing=true, gera o resumo da manhã e manda a Alexa falar (Voice Monkey v3). */
import { guard, json, readBody, query } from '@/lib/http';
import { loadState, saveState } from '@/lib/store';
import { runJarvis } from '@/lib/engine';
import { nowLocal } from '@/lib/time';
import { buildBriefing } from '@/lib/briefing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const pad = n => String(n).padStart(2, '0');
function hhmm(v: any) {
  const m = String(v ?? '').trim().match(/(\d{1,2})[:h.](\d{2})(?:\s*([AaPp])\.?[Mm]\.?)?/);
  if (!m) return null;
  let h = +m[1]; const mi = +m[2];
  if (m[3]) { const pm = /p/i.test(m[3]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
  return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : null;
}
const toMin = t => { const [H, M] = t.split(':').map(Number); return H * 60 + M; };
const sleepDur = (bed, wake) => { if (!bed || !wake) return null; let d = toMin(wake) - toMin(bed); if (d <= 0) d += 1440; return d; };

async function handle(request: Request) {
  const g = guard(request); if (g) return g;
  try {
    const q = query(request), b = { ...q, ...(await readBody(request)) };
    const wake = hhmm(b.wake) || (b.wake === 'agora' || !b.wake ? nowLocal().hm : null), bed = hhmm(b.bed);
    if (!wake) return json({ error: 'campo "wake" no formato HH:MM' }, 400);
    let qq = b.quality == null || b.quality === '' ? null : parseFloat(String(b.quality).replace('%', '').replace(',', '.'));
    if (qq != null && isFinite(qq) && qq <= 1) qq *= 100;
    const quality = qq != null && isFinite(qq) ? Math.max(0, Math.min(100, Math.round(qq))) : null;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || '')) ? b.date : nowLocal().date;
    const minsIn = parseFloat(b.minutes);

    const row = await loadState();
    const data = row.data || {};
    if (!data.S) return json({ error: 'abra o app uma vez com a chave configurada para criar o estado na nuvem' }, 409);
    const S = data.S;
    S.sleep = S.sleep || { log: [] };
    S.sleep.log = (S.sleep.log || []).filter(l => l.date !== date);
    const entry = { date, wake, bed: bed || '', quality, mins: isFinite(minsIn) && minsIn > 0 ? Math.round(minsIn) : sleepDur(bed, wake), src: 'sleepcycle' };
    S.sleep.log.push(entry);
    S.sleep.log.sort((x, y) => x.date.localeCompare(y.date));
    if (S.sleep.log.length > 800) S.sleep.log = S.sleep.log.slice(-800);
    if (bed) S.sleep.lastBed = bed;
    // agenda elástica: com o sono do Sleep Cycle, reorganiza as tarefas de foco/burocráticas de hoje
    let estado: any = { ...data, S }, agenda: string | null = null;
    try {
      const j = await runJarvis(estado, J => { const f = J.aplicarFlex(true); return f ? J.flexTexto(f) : null; });
      if (j.state && j.state.S) { estado = { ...estado, ...j.state }; agenda = j.result || null; }
    } catch (e) { console.error('agenda elástica falhou:', e); }
    const saved = await saveState(estado);

    const out: any = { ok: true, entry, agenda, updated_at: saved.updated_at };
    const auto = [q.auto_briefing, q.trigger_alexa, b.alexa, b.auto_briefing].some(v => v === true || v === 'true' || v === '1');
    if (auto) { const br = await buildBriefing({ alexa: true }); out.briefing = br.text; out.alexa = br.alexa; }
    return json(out);
  } catch (e) { return json({ error: String(e.message || e) }, e.status || 500); }
}

// GET também funciona, para atalhos de um toque, links na tela inicial e rotinas que só abrem URL
export const GET = handle;
export const POST = handle;
