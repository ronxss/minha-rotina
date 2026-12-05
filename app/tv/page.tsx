'use client';
/* Painel para a TV (navegador Silk do Fire TV Stick) em Bento Grid escuro e de alto contraste.
   - Tamanhos em vw/vh: o Silk costuma renderizar a 960×540 (e às vezes 1920×1080); o layout escala igual.
   - Margem de segurança (overscan) nas bordas, sem rolagem, sem hover: só leitura de longe.
   - Atualiza os dados a cada minuto, o clima a cada 15 min e recarrega a cada 6 h.
   - Desloca o conteúdo levemente a cada 10 min (evita marca na tela) e pede para a tela não apagar.
   Abra uma vez /tv?key=SUA_CHAVE; a chave fica salva na TV. */
import { useEffect, useRef, useState } from 'react';
import { useRealtime } from '@/components/realtime';

const pad = (n: number) => String(n).padStart(2, '0');

function Ring({ pct, children }: { pct: number; children: React.ReactNode }) {
  const r = 42, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct));
  return (
    <div className="tv-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#0f1a24" strokeWidth="10" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={v >= 100 ? '#2dd4bf' : '#818cf8'} style={{ filter: 'drop-shadow(0 0 .6vw rgba(45,212,191,.35))', transition: 'stroke-dasharray 1s ease' }} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${(c * v) / 100} ${c}`} transform="rotate(-90 50 50)" />
      </svg>
      <div className="tv-ring-in">{children}</div>
    </div>
  );
}

const CSS = `
html,body{background:#000!important}
.tv{position:fixed;inset:0;background:#000;color:#f1f5f9;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  padding:3.2vh 3.6vw;box-sizing:border-box;overflow:hidden;font-size:1.25vw;line-height:1.25;transition:transform 2s ease}
.tv *{box-sizing:border-box}
.tv-grid{display:grid;height:100%;gap:1.6vw;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:auto minmax(0,1fr) minmax(0,1fr)}
.tv-t{background:#000;border:.12vw solid rgba(45,212,191,.22);border-radius:1.6vw;padding:1.6vw 1.8vw;min-width:0;min-height:0;overflow:hidden;display:flex;flex-direction:column;
  box-shadow:inset 0 0 2.4vw rgba(45,212,191,.05)}
.tv-l{font-size:.95em;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#2dd4bf;margin-bottom:.7vw;display:flex;align-items:center;gap:.6vw}
.tv-neon{color:#2dd4bf;text-shadow:0 0 1.2vw rgba(45,212,191,.45)}
.tv-indigo{color:#a5b4fc}
.tv-live{width:.7vw;height:.7vw;border-radius:50%;background:#2dd4bf;box-shadow:0 0 .9vw #2dd4bf;animation:tvb 4s ease-in-out infinite}
@keyframes tvb{50%{opacity:.3}}
@media (prefers-reduced-motion:reduce){.tv-live{animation:none}}
.tv-mut{color:#cbd5e1}.tv-dim{color:#8b9bb0}
.tv-clock{grid-column:span 5}.tv-wx{grid-column:span 4}.tv-water{grid-column:span 3}
.tv-meal{grid-column:span 5}.tv-list{grid-column:span 7;grid-row:span 2}.tv-extra{grid-column:span 5}
.tv-big{font-size:6.6em;font-weight:800;line-height:.95;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.tv-h{font-size:2.4em;font-weight:800;line-height:1.1}
.tv-ring{position:relative;width:9.5vw;height:9.5vw;flex:none}.tv-ring svg{width:100%;height:100%}
.tv-ring-in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:2.1em}
.tv-row{display:flex;align-items:center;gap:1.2vw}
.tv-item{display:flex;align-items:center;gap:1vw;font-size:1.55em;padding:.45vw 0;border-bottom:.1vw solid #10161f}
.tv-item:last-child{border-bottom:0}
.tv-dot{width:1.5vw;height:1.5vw;border-radius:50%;border:.25vw solid #475569;flex:none}
.tv-dot.ok{background:#2dd4bf;border-color:#2dd4bf;box-shadow:0 0 .8vw rgba(45,212,191,.6)}
.tv-time{font-weight:800;color:#a5b4fc;font-variant-numeric:tabular-nums;width:5.2em;flex:none}
.tv-done{opacity:.45;text-decoration:line-through}
.tv-warn{background:#0a0700;border-color:rgba(251,191,36,.6);color:#fcd34d;box-shadow:inset 0 0 2.4vw rgba(251,191,36,.08)}
.tv-pill{display:inline-block;padding:.25vw .8vw;border-radius:2vw;background:#0b1220;border:.1vw solid rgba(165,180,252,.25);font-weight:700;margin:.3vw .4vw .3vw 0}
.tv-av{position:fixed;inset:0;z-index:20;background:rgba(0,0,0,.82);display:grid;place-items:center;padding:6vh 6vw}
.tv-avc{max-width:70vw;background:#000;border:.15vw solid rgba(45,212,191,.6);border-radius:1.6vw;padding:4vh 3.5vw;box-shadow:0 0 4vw rgba(45,212,191,.18)}
.tv-avt{font-size:2.3vw;line-height:1.4;font-weight:600;color:#f1f5f9;margin-top:1.5vh}
.tv-btn{font:700 1.6vw/1 inherit;padding:1.4vh 2.2vw;border-radius:1vw;border:.15vw solid #2dd4bf;background:#2dd4bf;color:#00110e;cursor:pointer}
.tv-btn2{background:transparent;color:#a5b4fc;border-color:rgba(165,180,252,.5)}.tv-btn:focus{outline:.25vw solid #fff;outline-offset:.2vw}
.tv-pills{display:grid;grid-template-columns:1fr 1fr;gap:.5vw;font-size:1.1em}.tv-pills .tv-pill{margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
`;

export default function TV() {
  const [now, setNow] = useState<Date | null>(null);
  const [d, setD] = useState<any>(null), [wx, setWx] = useState<any>(null), [err, setErr] = useState(''), [shift, setShift] = useState(0);
  const [key, setKey] = useState(''), reload = useRef<() => void>(() => {});
  // tempo real: o que mudar no celular aparece na TV em segundos, sem recarregar
  // avisos do Jarvis (bem-vindo de volta, fechamento semanal): o canal só traz o id; o texto vem da API protegida
  const [av, setAv] = useState<any>(null), [avMsg, setAvMsg] = useState(''), visto = useRef('');
  const carregarAviso = useRef(async (_k: string) => {});
  carregarAviso.current = async (k: string) => {
    try {
      const r = await fetch('/api/aviso?key=' + encodeURIComponent(k), { cache: 'no-store' }); const j = await r.json();
      const a = j.aviso; if (!a || a.id === visto.current || Date.now() - new Date(a.em).getTime() > 10 * 60e3) return;
      visto.current = a.id; setAvMsg(''); setAv(a);
      setTimeout(() => setAv((x: any) => (x && x.id === a.id ? null : x)), (a.segundos || 90) * 1000);
    } catch {}
  };
  useRealtime(key, e => { if (e.event === 'estado') reload.current(); if (e.event === 'aviso') carregarAviso.current(key); });
  const acaoAviso = async () => {
    if (!av?.acao) return;
    setAvMsg('Pedindo para a Alexa…');
    try { const r = await fetch(`/api/alexa-action?key=${encodeURIComponent(key)}&action=briefing&periodo=${av.acao.periodo || ''}`); const j = await r.json(); setAvMsg(j.success ? 'A Alexa está falando o briefing.' : j.error || 'Não consegui.'); }
    catch { setAvMsg('Sem conexão.'); }
    setTimeout(() => setAv(null), 15000);
  };

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('key');
    try { if (q) localStorage.setItem('mr-token', q); } catch {}
    const key = q || (() => { try { return localStorage.getItem('mr-token') || ''; } catch { return ''; } })();
    const load = async () => {
      try { const r = await fetch('/api/tv?key=' + encodeURIComponent(key), { cache: 'no-store' }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); setD(j); setErr(''); }
      catch (e: any) { setErr(e.message); }
    };
    const loadWx = async () => { try { const r = await fetch('/api/weather'); const j = await r.json(); setWx(r.ok ? j : { error: j.error || 'HTTP ' + r.status }); } catch (e: any) { setWx({ error: e.message }); } };
    reload.current = load; setKey(key); carregarAviso.current(key);
    setNow(new Date()); load(); loadWx();
    let lock: any = null;
    const wake = async () => { try { lock = await (navigator as any).wakeLock?.request('screen'); } catch {} };
    wake(); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wake());
    const t = [setInterval(() => setNow(new Date()), 1000), setInterval(load, 60e3), setInterval(loadWx, 15 * 60e3),
      setInterval(() => setShift(s => (s + 1) % 4), 10 * 60e3), setTimeout(() => location.reload(), 6 * 3600e3)];
    return () => { t.forEach(x => clearInterval(x as any)); try { lock && lock.release(); } catch {} };
  }, []);

  const chuva = wx?.chuva?.max_prob ?? null, ag = d?.agua, agPct = ag?.meta ? Math.round(ag.copos / ag.meta * 100) : 0;
  const lista = d?.checklist || [], pend = lista.filter((x: any) => !x.feito), mostra = [...pend, ...lista.filter((x: any) => x.feito)].slice(0, 9);
  const off = [[0, 0], [0.3, 0.2], [0, 0.4], [-0.3, 0.2]][shift];
  const sk = d?.estoque, st = d?.streaks;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {av && <div className="tv-av" role="dialog" aria-label={av.titulo}>
        <div className="tv-avc"><div className="tv-l"><span className="tv-live" />{av.titulo}</div>
          <div className="tv-avt">{av.texto}</div>
          {av.acao && <div style={{ display: 'flex', gap: '1vw', marginTop: '2vh' }}>
            <button className="tv-btn" autoFocus onClick={acaoAviso}>{av.acao.rotulo || 'Sim'}</button>
            <button className="tv-btn tv-btn2" onClick={() => setAv(null)}>Agora não</button></div>}
          {avMsg && <div className="tv-dim" style={{ marginTop: '1.5vh', fontSize: '1.2em' }}>{avMsg}</div>}</div>
      </div>}
      <main className="tv" style={{ transform: `translate(${off[0]}vw, ${off[1]}vh)` }}>
        <div className="tv-grid">
          <section className="tv-t tv-clock">
            <div className="tv-l"><span className="tv-live" />Jarvis</div>
            <div className="tv-big tv-neon">{now ? `${pad(now.getHours())}:${pad(now.getMinutes())}` : '--:--'}</div>
            <div className="tv-h tv-mut" style={{ fontSize: '1.7em', marginTop: '.6vw', textTransform: 'capitalize' }}>{now ? now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) : ''}</div>
            <div className="tv-dim" style={{ fontSize: '1.3em', marginTop: '.4vw' }}>{d ? `${d.saudacao}${d.nome ? ', ' + d.nome : ''}` : 'Minha Rotina'}</div>
          </section>

          <section className="tv-t tv-wx">
            <div className="tv-l">Clima agora</div>
            {wx && !wx.error ? (
              <>
                <div className="tv-row"><div className="tv-big tv-indigo" style={{ fontSize: '5em' }}>{Math.round(wx.temp)}°</div>
                  <div className="tv-mut" style={{ fontSize: '1.4em' }}>{wx.descricao}<br />máx {Math.round(wx.max)}° · mín {Math.round(wx.min)}°</div></div>
                <div style={{ fontSize: '1.5em', fontWeight: 800, marginTop: 'auto', color: chuva >= 60 ? '#fbbf24' : '#34d399' }}>
                  {chuva >= 40 ? `☔ Chuva ${chuva}% por volta das ${wx.chuva.hora}` : `Chuva até ${chuva}% nas próximas 8 h`}</div>
              </>
            ) : <div className="tv-dim" style={{ fontSize: '1.4em' }}>{wx?.error ? 'Clima indisponível agora.' : 'Carregando clima…'}</div>}
          </section>

          <section className="tv-t tv-water">
            <div className="tv-l">Água</div>
            <div className="tv-row" style={{ flex: 1 }}>
              <Ring pct={agPct}>{ag ? ag.copos : '–'}<span className="tv-dim" style={{ fontSize: '.45em' }}>de {ag ? ag.meta : '–'}</span></Ring>
              <div style={{ fontSize: '1.3em' }}>{ag && ag.meta > ag.copos ? <><b style={{ color: '#fbbf24' }}>Faltam {ag.meta - ag.copos}</b><br /><span className="tv-dim">copos de 250 ml</span></> : <b style={{ color: '#34d399' }}>Meta batida!</b>}</div>
            </div>
          </section>

          <section className="tv-t tv-meal">
            <div className="tv-l">Próxima refeição</div>
            {d?.proxima ? (
              <>
                <div className="tv-row"><div className="tv-big tv-neon" style={{ fontSize: '3.6em' }}>{d.proxima.t}</div><div className="tv-h">{d.proxima.h}</div></div>
                <div className="tv-mut" style={{ fontSize: '1.4em', marginTop: '.6vw' }}>{d.proxima.x}</div>
              </>
            ) : <div className="tv-dim" style={{ fontSize: '1.5em' }}>{d ? 'Todas as refeições de hoje estão feitas.' : 'Carregando…'}</div>}
          </section>

          <section className="tv-t tv-list">
            <div className="tv-l">Checklist de hoje · {lista.length - pend.length}/{lista.length}</div>
            {mostra.map((x: any, i: number) => (
              <div key={i} className={'tv-item' + (x.feito ? ' tv-done' : '')}>
                <span className={'tv-dot' + (x.feito ? ' ok' : '')} /><span className="tv-time">{x.t}</span><span style={{ fontWeight: 600 }}>{x.titulo}</span>
              </div>
            ))}
            {lista.length > mostra.length && <div className="tv-dim" style={{ fontSize: '1.2em', marginTop: '.4vw' }}>+ {lista.length - mostra.length} item(ns)</div>}
            {d && !lista.length && <div className="tv-dim" style={{ fontSize: '1.5em' }}>Nada para hoje.</div>}
          </section>

          <section className={'tv-t tv-extra' + (d?.recuperacao?.on || sk?.alerta || err ? ' tv-warn' : '')}>
            {err ? <><div className="tv-l" style={{ color: '#fcd34d' }}>Sem atualizar</div><div style={{ fontSize: '1.3em' }}>{err}. Abra /tv?key=SUA_CHAVE uma vez.</div></>
              : d?.recuperacao?.on ? <><div className="tv-l" style={{ color: '#fcd34d' }}>Modo recuperação</div><div style={{ fontSize: '1.4em', fontWeight: 700 }}>{d.recuperacao.motivo}. Treino leve e +500 ml de água.</div></>
              : sk?.alerta ? <><div className="tv-l" style={{ color: '#fcd34d' }}>Estoque de marmitas</div><div style={{ fontSize: '1.4em', fontWeight: 700 }}>Restam {sk.potes} potes até o preparo de {sk.proximoPreparo?.dia}.</div></>
              : <>
                  <div className="tv-l">Hoje</div>
                  <div className="tv-pills">
                    {d?.degelo > 0 && <span className="tv-pill">❄ {d.degelo} pote(s) p/ descongelar</span>}
                    {sk && <span className="tv-pill">🍱 {sk.potes} potes prontos</span>}
                    {st && <span className="tv-pill">💧 {st.agua}d de água</span>}
                    {st && <span className="tv-pill">🏋 {st.treino}d de treino</span>}
                  </div>
                </>}
          </section>
        </div>
      </main>
    </>
  );
}
