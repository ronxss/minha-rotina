/* Jarvis no servidor: o mesmo assistente do app, sem o app aberto (Atalhos do iPhone, MacroDroid, Alexa, TV).
   1) Tenta o comando direto no motor do app (check-in, venda/lead, foco, água, sono, casa…), sem IA e sem custo.
   2) Se não for um comando conhecido, a IA responde usando as ferramentas do próprio app (executadas no motor,
      com o estado da nuvem) e as do servidor (casa inteligente, memória de longo prazo com busca por significado).
   Salva o estado, executa os efeitos (memória, cenas, modo ausente/retorno), registra a conversa no log vetorial. */
import { loadState, saveState } from './store.js';
import { runCommand, withApp } from './engine.js';
import { criarMensagem, iaDisponivel } from './llm.js';
import { listDevices, listScenes, findDevice, findScene, acionar, runScene, modoCasa } from './casa.js';
import { listar as listarMem, salvar as salvarMem, registrarLog } from './memoria.js';

const SISTEMA = 'Você é o Jarvis, assistente pessoal de uma pessoa em Uberlândia-MG que vende internet da Claro na rua (prospecção externa, sem ponto). ' +
  'Responda em português do Brasil, em uma ou duas frases curtas e naturais para serem faladas (TTS), sem markdown. ' +
  'Use as ferramentas para registrar e consultar dados; nunca invente números. Quando a pessoa revelar uma preferência, aversão ou meta, salve com memoria_jarvis.';

const SERVER_TOOLS = [
  { name: 'controlar_dispositivo_casa', description: 'Liga, desliga ou alterna um aparelho da casa (lâmpada, tomada, interruptor) pelo nome; executa uma cena (ex.: "descanso", "foco"); ou ativa o modo "ausente"/"retorno".',
    input_schema: { type: 'object', properties: { dispositivo: { type: 'string' }, acao: { type: 'string', enum: ['ligar', 'desligar', 'alternar'] }, cena: { type: 'string' }, modo: { type: 'string', enum: ['ausente', 'retorno'] } } } },
  { name: 'listar_dispositivos_casa', description: 'Lista os aparelhos (com estado) e as cenas cadastradas.', input_schema: { type: 'object', properties: {} } },
  { name: 'memoria_jarvis', description: 'Memória de longo prazo (RAG pessoal): salvar preferência/aversão/meta/restrição/fato/reflexão, ou buscar por significado o que já foi dito.',
    input_schema: { type: 'object', properties: { acao: { type: 'string', enum: ['salvar', 'buscar'] }, texto: { type: 'string' }, tipo: { type: 'string', enum: ['preferencia', 'meta', 'fato', 'restricao', 'venda', 'reflexao'] } }, required: ['acao', 'texto'] } },
];

async function execServidor(name, a) {
  if (name === 'listar_dispositivos_casa') {
    const [d, c] = await Promise.all([listDevices(), listScenes().catch(() => [])]);
    return { dispositivos: d.map(x => ({ nome: x.nome, comodo: x.comodo, tipo: x.tipo, estado: x.estado || 'desconhecido' })), cenas: c.map(x => x.nome) };
  }
  if (name === 'memoria_jarvis') {
    if (a.acao === 'salvar') { const m = await salvarMem(a.texto, a.tipo || 'fato'); return { ok: true, msg: 'Anotado na memória: ' + m.texto }; }
    return { ok: true, memorias: (await listarMem(a.texto, 8)).map(m => ({ tipo: m.tipo, texto: m.texto, quando: String(m.criado_em).slice(0, 10) })) };
  }
  if (a.modo) return modoCasa(a.modo);
  if (a.cena) { const c = findScene(await listScenes(), String(a.cena)); return c ? runScene(c) : { erro: `cena "${a.cena}" não encontrada` }; }
  const dev = findDevice(await listDevices(), String(a.dispositivo || ''));
  if (!dev) return { erro: `aparelho "${a.dispositivo || ''}" não encontrado` };
  return acionar(dev, ['ligar', 'desligar', 'alternar'].includes(a.acao) ? a.acao : 'alternar');
}

/** Efeitos pedidos pelo motor (jarvis.js) que só o servidor executa. */
export async function executarEfeitos(lista) {
  const out = [];
  for (const e of lista || []) {
    try {
      if (e.tipo === 'mem') { await salvarMem(e.texto, e.tipo_mem || 'fato'); out.push({ ok: true, tipo: 'mem' }); }
      else if (e.tipo === 'casa') { const r = await modoCasa(e.modo); out.push({ ok: true, tipo: 'casa', msg: r.msg }); }
      else if (e.tipo === 'cena') {
        const c = findScene(await listScenes().catch(() => []), e.nome);
        if (c) { const r = await runScene(c); out.push({ ok: true, tipo: 'cena', msg: r.msg }); }
        else if (!e.opcional) out.push({ ok: false, tipo: 'cena', msg: `cena "${e.nome}" não cadastrada` });
      }
    } catch (x) { out.push({ ok: false, tipo: e.tipo, msg: String(x.message || x) }); }
  }
  return out;
}

const focoNovo = (antes, depois) => { const f = depois && depois.jx && depois.jx.foco; if (!f || !f.ate || new Date(f.ate) <= new Date()) return null; const a = antes && antes.jx && antes.jx.foco; return !a || a.ate !== f.ate ? f : null; };

/** texto livre (ou messages) → { resposta, origem, acoes, dnd? } */
export async function jarvis({ texto = '', messages = null, geo = null, origem = 'atalho' }) {
  const row = await loadState(), data = row.data || {};
  if (!data.S) throw Object.assign(new Error('abra o app uma vez com a chave configurada para criar o estado na nuvem'), { status: 409 });
  texto = String(texto || '').trim().slice(0, 2000);

  // 1) comando direto do app
  if (texto) {
    const r = await runCommand(data, texto, geo);
    if (r.msg) {
      await saveState({ ...data, ...r.state });
      const ef = await executarEfeitos(r.pendente);
      const casaMsg = ef.filter(x => x.tipo === 'casa' && x.msg).map(x => x.msg).join(' ');
      const resposta = casaMsg || r.msg;
      const f = focoNovo(data.S, r.state.S);
      registrarLog(texto, resposta, origem).catch(() => {});
      return { resposta, origem: 'comando', efeitos: ef, ...(f ? { dnd: { minutos: f.min, ate: f.ate } } : {}) };
    }
  }

  // 2) IA com as ferramentas do app e do servidor
  if (!iaDisponivel()) return { resposta: 'Não entendi o comando e nenhuma IA está configurada. Tente, por exemplo: "cheguei no Santa Mônica para prospecção".', origem: 'sem_ia' };
  const mem = texto ? await listarMem(texto, 6).catch(() => []) : [];
  const acoes = [];
  const r = await withApp({ S: data.S, st: data.st, geo }, async w => {
    const appTools = w.__rotina.aiTools().filter(t => !['controlar_dispositivo_casa', 'memoria_jarvis'].includes(t.name));
    const tools = [...appTools.map(t => ({ name: t.name, description: t.description, input_schema: t.inputSchema || { type: 'object' } })), ...SERVER_TOOLS];
    let ctx = {}; try { ctx = w.__rotina.context(); } catch {}
    if (mem.length) ctx.memorias_relevantes = mem.map(m => `[${m.tipo}] ${m.texto}`);
    const msgs = Array.isArray(messages) && messages.length ? [...messages] : [{ role: 'user', content: `${texto}\n\nContexto do app agora (JSON): ${JSON.stringify(ctx).slice(0, 6000)}` }];
    const sistema = SISTEMA + ` Agora: ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.`;
    for (let i = 0; i < 5; i++) {
      const m = await criarMensagem({ max_tokens: 700, system: sistema, messages: msgs, tools });
      const usos = (m.content || []).filter(c => c.type === 'tool_use');
      if (!usos.length) return { texto: (m.content || []).filter(c => c.type === 'text').map(c => c.text).join(' ').trim(), pendente: JSON.parse(JSON.stringify(w.__jxPendente || [])) };
      const res = [];
      for (const u of usos) {
        let out;
        try {
          const t = appTools.find(x => x.name === u.name);
          out = t ? await t.execute(u.input || {}) : await execServidor(u.name, u.input || {});
        } catch (e) { out = { erro: String(e?.message || e) }; }
        acoes.push({ ferramenta: u.name, entrada: u.input, resultado: out });
        res.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out).slice(0, 4000), is_error: !!out?.erro });
      }
      msgs.push({ role: 'assistant', content: m.content }, { role: 'user', content: res });
    }
    return { texto: acoes.map(a => a.resultado?.msg || a.resultado?.erro).filter(Boolean).join(' '), pendente: JSON.parse(JSON.stringify(w.__jxPendente || [])) };
  });
  const usouApp = acoes.some(a => !SERVER_TOOLS.some(s => s.name === a.ferramenta));
  if (usouApp) await saveState({ ...data, ...r.state });
  const ef = await executarEfeitos(r.result.pendente);
  const resposta = r.result.texto || acoes.map(a => a.resultado?.msg).filter(Boolean).join(' ') || 'Pronto.';
  const f = focoNovo(data.S, r.state.S);
  registrarLog(texto || JSON.stringify(messages).slice(0, 500), resposta, origem).catch(() => {});
  return { resposta, origem: 'ia', acoes, efeitos: ef, ...(f ? { dnd: { minutos: f.min, ate: f.ate } } : {}) };
}
