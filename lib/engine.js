/* Executa o próprio public/legacy/engine.html (o arquivo original) num DOM virtual (jsdom) com o estado salvo no Supabase.
   - runSummary: chama a mesma summary() do app (o resumo da Alexa é idêntico ao do botão "Ouvir resumo").
   - runAction: executa uma ação (água, sono, refeição, venda…) com o mesmo código do app e devolve o estado novo. */
process.env.TZ = 'America/Sao_Paulo'; // datas do app no fuso de Uberlândia

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { JSDOM, VirtualConsole } from 'jsdom';

const cache = {};
const file = f => (cache[f] = cache[f] || readFileSync(path.join(process.cwd(), 'public', 'legacy', f), 'utf8'));

export async function withApp({ S, st, city = null, push = null }, fn) {
  const html = file('engine.html'), extra = file('briefing-extra.js'), actions = file('actions.js'), alimentos = file('alimentos.js');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Not implemented/.test(String(e.message))) errors.push(String(e.message)); });

  const dom = new JSDOM(html, {
    url: 'https://minha-rotina.local/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(window) {
      window.structuredClone = v => JSON.parse(JSON.stringify(v));
      window.scrollTo = () => {};
      const ls = window.localStorage;
      if (S) {
        const s2 = JSON.parse(JSON.stringify(S));
        s2.cfg = { ...(s2.cfg || {}), autoWake: false, voice: false, sound: false }; // sem efeitos colaterais no servidor
        if (push) s2.fired = push.fired || {}; // lembretes já enviados por push
        ls.setItem('minhaManha.v1', JSON.stringify(s2));
      }
      if (st) ls.setItem('dieta-dez-2026', JSON.stringify(st));
      window.eval(extra);
      window.__cityData = city || null;
      if (push) window.__pushCapture = []; // o motor entrega os lembretes da hora em vez de mostrar
    }
  });
  const w = dom.window;
  try {
    await new Promise(r => (w.document.readyState === 'complete' ? r() : w.addEventListener('load', r)));
    w.eval(alimentos);
    w.eval(actions);
    if (!w.__manha || !w.__dieta) throw new Error('app não carregou: ' + errors.join(' | '));
    const result = await fn(w);
    const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
    const S2 = clone(w.__manha.getState());
    if (S2 && S) { S2.cfg = S.cfg; S2.fired = S.fired || {}; } // preferências originais; lembretes só disparam no aparelho
    return { result, state: { S: S2, st: clone(w.__dieta.dump()) }, errors };
  } finally {
    w.close();
  }
}

export async function runSummary({ S, st, city, periodo }) {
  const r = await withApp({ S, st, city }, w => w.__manha.summary(periodo ? { periodo } : undefined));
  const s = r.result;
  return { voz: s.voz, periodo: s.periodo, parts: s.parts.map(p => ({ k: p.k, texto: p.voz })), errors: r.errors };
}

export async function runAction(data, action, args) {
  const r = await withApp({ S: data.S, st: data.st }, w => w.__rotina.run(action, args));
  return { ...r.result, state: r.state, errors: r.errors };
}

/* Lembretes que estão na hora agora, pelas mesmas regras do app (tick): tarefas, aviso antecipado de
   tarefas e refeições, academia, marmitas, água, gastos, contas. Devolve o que enviar e o registro atualizado. */
export async function runReminders(data, fired) {
  const r = await withApp({ S: data.S, st: data.st, push: { fired } },
    w => ({ enviar: w.__pushCapture.slice(), fired: JSON.parse(JSON.stringify(w.__manha.getState().fired || {})),
      estoque: JSON.parse(JSON.stringify(w.__dieta.stock() || null)), tarefas: w.__manha.tasksToday().map(t => ({ titulo: t.titulo, hora: t.hora, feita: !!t.feita })) }));
  return { ...r.result, errors: r.errors };
}
