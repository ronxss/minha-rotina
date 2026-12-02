/* Executa o próprio public/index.html num DOM virtual (jsdom) com o estado salvo no Supabase
   e chama a mesma função summary() do app. Assim o resumo da Alexa usa 100% da lógica original
   (sono, treino, tarefas, contas, dieta/marmitas) sem duplicar código. */
process.env.TZ = 'America/Sao_Paulo'; // datas do app no fuso de Uberlândia

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { JSDOM, VirtualConsole } from 'jsdom';

let HTML = null, EXTRA = null;
const file = f => path.join(process.cwd(), 'public', f);

export async function runSummary({ S, st, city }) {
  HTML = HTML || readFileSync(file('index.html'), 'utf8');
  EXTRA = EXTRA || readFileSync(file('briefing-extra.js'), 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Not implemented/.test(String(e.message))) errors.push(String(e.message)); });

  const dom = new JSDOM(HTML, {
    url: 'https://minha-rotina.local/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      window.structuredClone = v => JSON.parse(JSON.stringify(v));
      window.scrollTo = () => {};
      if (S) {
        // cópia só para leitura: sem "acordei automático" nem voz no servidor
        const s2 = JSON.parse(JSON.stringify(S));
        s2.cfg = { ...(s2.cfg || {}), autoWake: false, voice: false, sound: false };
        window.localStorage.setItem('minhaManha.v1', JSON.stringify(s2));
      }
      if (st) window.localStorage.setItem('dieta-dez-2026', JSON.stringify(st));
      window.eval(EXTRA);
      window.__cityData = city || null;
    }
  });
  try {
    const w = dom.window;
    await new Promise(r => (w.document.readyState === 'complete' ? r() : w.addEventListener('load', r)));
    if (!w.__manha || !w.__manha.summary) throw new Error('summary() indisponível: ' + errors.join(' | '));
    const s = w.__manha.summary();
    return { voz: s.voz, parts: s.parts.map(p => ({ k: p.k, texto: p.voz })), errors };
  } finally {
    dom.window.close();
  }
}
