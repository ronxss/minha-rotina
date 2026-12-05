/* Minha Rotina — ações por voz e texto.
   - window.__rotina.tools(): ferramentas extras para a IA (/api/ai): água, refeições, refeição livre,
     sono, compras, treino (adiar/trocar dia) e vendas Claro. As de tarefas, gastos, contas e treino feito já
     existem no app (assistantTools) e são somadas a estas.
   - window.__rotina.local(texto): entende os comandos mais comuns sem IA (funciona offline e sem créditos).
   - window.__rotina.run(acao, args): usado pelo servidor (/api/alexa-action) com o mesmo código.
   - Botão flutuante de microfone em todas as abas e abertura com ?mic=1. */
(function () {
  'use strict';
  var M = function () { return window.__manha; }, D = function () { return window.__dieta; };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var agora = function () { var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var plain = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var DOW = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  var DOWF = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12 };
  var MEAL_NOME = { cafe: 'café da manhã', almoco: 'almoço', lanche: 'café da tarde', pre: 'pré-treino', jantar: 'jantar', ceia: 'ceia' };
  var PONTOS = [[/terminal|joao naves/, 'Terminal Central'], [/floriano|centro/, 'Av. Floriano Peixoto'], [/rondon/, 'Av. Rondon Pacheco'], [/luizote|fonseca/, 'Luizote de Freitas'], [/santa monica|segismundo/, 'Santa Mônica']];
  var CAT = [[/mercado|supermercado|feira|atacad/, 'Mercado'], [/lanche|almoc|restaurante|ifood|padaria|marmita|pizza|jantar/, 'Alimentação'], [/uber|onibus|gasolina|combustivel|\b99\b|passagem|estacionamento|moto/, 'Transporte'],
    [/aluguel|condominio|\bgas\b|casa/, 'Casa'], [/luz|energia|internet|telefone|celular|conta|boleto/, 'Contas'], [/farmacia|remedio|medic|saude|dentista/, 'Saúde'], [/academia|suplemento|whey/, 'Academia'], [/cinema|bar\b|cerveja|lazer|show|festa/, 'Lazer']];

  function numero(s) { s = plain(s).trim(); if (/^\d+([.,]\d+)?$/.test(s)) return parseFloat(s.replace(',', '.')); return NUM[s] != null ? NUM[s] : null; }
  /* "meia-noite", "meio-dia", "5h30", "5:30", "5 e meia", "cinco e 15", "às 11 da noite" → "HH:MM" */
  function hora(txt, noite) {
    var t = plain(txt).replace(/\b(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)\b/g, function (w) { return NUM[w]; });
    var m, h = null, mi = 0;
    if (/meia[\s-]?noite/.test(t)) { h = 0; if (/meia[\s-]?noite e meia/.test(t)) mi = 30; }
    else if (/meio[\s-]?dia/.test(t)) { h = 12; if (/meio[\s-]?dia e meia/.test(t)) mi = 30; }
    else if ((m = t.match(/(\d{1,2})\s*(?:h|:|horas?)\s*(\d{2})?/))) { h = +m[1]; mi = m[2] ? +m[2] : 0; if (!m[2] && (m = t.match(/(\d{1,2})\s*(?:h|horas?)\s*e\s*(meia|\d{1,2})/))) mi = m[2] === 'meia' ? 30 : +m[2]; }
    else if ((m = t.match(/(\d{1,2})\s*e\s*(meia|\d{1,2})\b/))) { h = +m[1]; mi = m[2] === 'meia' ? 30 : +m[2]; }
    else if ((m = t.match(/(?:as|a)\s+(\d{1,2})\b/)) || (m = t.match(/^\s*(\d{1,2})\s*$/))) { h = +m[1]; }
    if (h == null || h > 23 || mi > 59) return null;
    if (/da (noite|tarde)/.test(t) && h < 12) h += 12;
    else if (noite && h >= 6 && h <= 11 && !/manha|madrugada/.test(t)) h += 12;
    return pad(h) + ':' + pad(mi);
  }
  function diaSemana(txt) {
    var t = plain(txt), d = new Date().getDay();
    if (/\bhoje\b/.test(t)) return d;
    if (/depois de amanha/.test(t)) return (d + 2) % 7;
    if (/\bamanha\b/.test(t)) return (d + 1) % 7;
    for (var i = 0; i < 7; i++) if (t.indexOf(DOW[i]) >= 0) return i;
    return null;
  }
  var lista = function (a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a[0] || ''; };

  /* ---------------- ferramentas ---------------- */
  function tools() {
    return [
      { name: 'registrar_agua', description: 'Registra água bebida hoje, em copos de 250 ml ou em ml. Retorna o total do dia e a meta.',
        inputSchema: { type: 'object', properties: { copos: { type: 'number' }, ml: { type: 'number' } } },
        execute: function (i) {
          var n = i.copos != null && isFinite(+i.copos) ? +i.copos : i.ml ? Math.max(1, Math.round(+i.ml / 250)) : 1;
          var w = D().addWater(n);
          if (!w) throw new Error('água indisponível para hoje');
          var falta = Math.max(0, w.meta - w.copos);
          return { ok: true, msg: 'Registrei ' + n + ' copo' + (n !== 1 ? 's' : '') + ' de água. Hoje: ' + w.copos + ' de ' + w.meta + '.' + (falta ? ' Faltam ' + falta + '.' : ' Meta cumprida!'), copos: w.copos, meta: w.meta };
        } },
      { name: 'marcar_refeicao', description: 'Marca uma refeição de hoje da dieta como feita (ou desfaz). refeicao "proxima" marca a próxima ainda não feita.',
        inputSchema: { type: 'object', properties: { refeicao: { type: 'string', enum: ['proxima', 'cafe', 'almoco', 'lanche', 'pre', 'jantar', 'ceia'] }, feita: { type: 'boolean' } }, required: ['refeicao'] },
        execute: function (i) {
          var m = D().markMeal(i.refeicao, i.feita !== false);
          if (!m) throw new Error('refeição não encontrada hoje; refeições: ' + D().meals().map(function (x) { return x.h; }).join(', '));
          var est = '';
          try { if (m.marmita && i.feita !== false) { var sk = D().stock(); est = ' Baixa de 1 pote: restam ' + sk.potes + '.' + (sk.alerta ? ' Atenção: estoque baixo até o preparo de ' + sk.proximoPreparo.dia + '.' : ''); } } catch (e) {}
          return { ok: true, msg: (i.feita === false ? 'Desmarquei ' : 'Marquei como feito: ') + m.h.toLowerCase() + ' (' + m.t + ').' + est, refeicao: m.h };
        } },
      { name: 'comi_diferente', description: 'Registra o que a pessoa comeu de fato numa refeição de hoje quando foi diferente do cardápio/marmita (ou numa refeição livre), com macros estimados. Os totais do dia passam a usar esses números e a marmita volta ao estoque. Se kcal não vier, o app estima com IA pela descrição.',
        inputSchema: { type: 'object', properties: { refeicao: { type: 'string', enum: ['proxima', 'cafe', 'almoco', 'lanche', 'pre', 'jantar', 'ceia'] }, descricao: { type: 'string', description: 'o que comeu, com quantidades' }, kcal: { type: 'number' }, prot: { type: 'number' }, carb: { type: 'number' }, gord: { type: 'number' }, remover: { type: 'boolean', description: 'true para apagar o registro e voltar ao planejado' } }, required: ['refeicao'] },
        execute: async function (i) {
          if (i.remover) { var x = D().eat(i.refeicao, null); if (!x) throw new Error('refeição não encontrada hoje'); return { ok: true, msg: 'O ' + x.refeicao.toLowerCase() + ' voltou ao planejado.' }; }
          var desc = String(i.descricao || '').trim(); if (!desc) throw new Error('diga o que comeu');
          var mac = { kcal: i.kcal, prot: i.prot, carb: i.carb, gord: i.gord }, src = 'manual';
          if (!(+mac.kcal > 0)) { mac = await D().estimate(desc); src = mac.fonte || 'ia'; }
          var r = D().eat(i.refeicao, { desc: desc, kcal: mac.kcal, prot: mac.prot, carb: mac.carb, gord: mac.gord, src: src });
          if (!r) throw new Error('refeição não encontrada hoje; refeições: ' + D().meals().map(function (x) { return x.h; }).join(', '));
          var mm = D().macros(), cp = null; try { cp = D().compensa(); } catch (e) {}
          return { ok: true, refeicao: r.refeicao, macros: r.comi && r.comi.macros,
            msg: 'Anotei no ' + r.refeicao.toLowerCase() + ': ' + desc + ' (' + Math.round(+mac.kcal || 0) + ' kcal, ' + Math.round(+mac.prot || 0) + ' g de proteína). Proteína do dia: ' + mm.feito + ' de ' + mm.meta + ' g' + (cp && cp.faltaProt > 0 && cp.restantes.length ? '; some uns ' + cp.porRefeicao + ' g em cada refeição que falta.' : '.') };
        } },
      { name: 'refeicao_livre', description: 'Marca (ou desmarca) uma refeição de hoje como livre/fora de casa, por exemplo "vou jantar fora hoje".',
        inputSchema: { type: 'object', properties: { refeicao: { type: 'string', enum: ['cafe', 'almoco', 'lanche', 'jantar', 'ceia'] }, livre: { type: 'boolean' } }, required: ['refeicao'] },
        execute: function (i) {
          var r = D().setFree(i.refeicao, i.livre !== false);
          if (!r) throw new Error('refeição inválida');
          return { ok: true, msg: i.livre === false ? 'O ' + MEAL_NOME[i.refeicao] + ' de hoje voltou para o cardápio.' : 'Anotado: ' + MEAL_NOME[i.refeicao] + ' de hoje fora de casa.' };
        } },
      { name: 'registrar_sono', description: 'Registra o sono de hoje: horário em que dormiu, em que acordou ("agora" para já) e qualidade (0 a 100).',
        inputSchema: { type: 'object', properties: { dormiu: { type: 'string', description: 'HH:MM' }, acordou: { type: 'string', description: 'HH:MM ou "agora"' }, qualidade: { type: 'number' } } },
        execute: function (i) {
          var old = M().sleepToday() || {};
          var wake = i.acordou === 'agora' || (!i.acordou && !old.wake) ? agora() : (/^\d{1,2}:\d{2}$/.test(i.acordou || '') ? String(i.acordou).padStart(5, '0') : old.wake);
          var bed = /^\d{1,2}:\d{2}$/.test(i.dormiu || '') ? String(i.dormiu).padStart(5, '0') : (old.bed || '');
          var q = i.qualidade != null ? i.qualidade : old.quality;
          M().upsertSleep(wake, bed, q == null ? '' : q, 'manual');
          var s = M().sleepToday() || {};
          var dur = s.mins ? ' Você dormiu ' + Math.floor(s.mins / 60) + 'h' + pad(s.mins % 60) + '.' : '';
          return { ok: true, msg: 'Sono registrado: ' + (bed ? 'dormiu às ' + bed + ', ' : '') + 'acordou às ' + wake + (s.quality != null ? ', qualidade ' + s.quality + '%' : '') + '.' + dur };
        } },
      { name: 'marcar_compras', description: 'Marca itens da lista de compras da dieta como comprados (no carrinho), pelo nome aproximado. Retorna o que ainda falta.',
        inputSchema: { type: 'object', properties: { itens: { type: 'array', items: { type: 'string' } }, comprado: { type: 'boolean' } }, required: ['itens'] },
        execute: function (i) {
          var r = D().got(i.itens || [], i.comprado !== false);
          if (!r.marcados.length) throw new Error('nenhum item encontrado na lista; itens pendentes: ' + r.faltam.join(', '));
          return { ok: true, msg: 'Marquei como comprado: ' + lista(r.marcados.map(function (x) { return x.toLowerCase(); })) + '.' + (r.faltam.length ? ' Faltam ' + r.faltam.length + ' itens.' : ' Lista completa!'), faltam: r.faltam };
        } },
      { name: 'adiar_treino', description: 'Muda os dias de treino da semana: tira o treino de um dia (padrão: hoje) e, se pedido, coloca em outro. Dias: 0=domingo … 6=sábado.',
        inputSchema: { type: 'object', properties: { de: { type: 'integer' }, para: { type: 'integer' } } },
        execute: function (i) {
          var de = i.de != null ? +i.de : new Date().getDay(), para = i.para != null ? +i.para : null;
          var dias = M().moveGym(de, para);
          return { ok: true, msg: 'Treino de ' + DOWF[de] + ' ' + (para != null ? 'passado para ' + DOWF[para] : 'retirado') + '. Dias de treino: ' + (dias.join(', ') || 'nenhum') + '.' };
        } },
      { name: 'registrar_venda', description: 'Registra uma venda Claro fechada (plano, ponto/bairro onde vendeu, valor do plano opcional). Retorna o total do mês e a meta.',
        inputSchema: { type: 'object', properties: { plano: { type: 'string' }, ponto: { type: 'string' }, valor: { type: 'number' }, obs: { type: 'string' } }, required: ['plano'] },
        execute: function (i) {
          var v = M().addSale({ plano: i.plano, ponto: i.ponto, valor: i.valor, obs: i.obs }), s = M().vendasStats();
          return { ok: true, msg: 'Venda registrada: ' + v.plano + (v.ponto ? ' em ' + v.ponto : '') + '. Hoje: ' + s.hoje + (s.metaDia ? ' (meta do dia: ' + s.metaDia + ')' : '') + '; no mês: ' + s.n + (s.meta ? ' de ' + s.meta : '') + '.' + (s.comissao ? ' Comissão estimada: R$ ' + s.comissao.toFixed(2).replace('.', ',') + '.' : '') };
        } }
    ];
  }
  /* As 7 ferramentas que a IA recebe (nomes pedidos), montadas sobre as ações acima e as do app. */
  function aiTools() {
    var by = {}; allTools().forEach(function (t) { by[t.name] = t; });
    var run = function (n, a) { return call(n, a); };
    var T = [
      { name: 'registrar_sono', description: by.registrar_sono.description, inputSchema: by.registrar_sono.inputSchema, execute: function (i) { return run('registrar_sono', i); } },
      { name: 'gerenciar_dieta_agua', description: 'Dieta e água de hoje: marcar/desmarcar refeição como feita, marcar refeição livre (comer fora) ou cancelar, registrar água em copos de 250 ml ou ml, e "comi_diferente": lançar o que comeu de fato numa refeição quando saiu do cardápio/marmita (descricao com quantidades e sua estimativa de kcal, prot, carb e gord em gramas) ou "voltar_ao_planejado" para apagar esse lançamento.',
        inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['marcar_refeicao', 'desmarcar_refeicao', 'refeicao_livre', 'cancelar_refeicao_livre', 'agua', 'comi_diferente', 'voltar_ao_planejado'] }, refeicao: { type: 'string', enum: ['proxima', 'cafe', 'almoco', 'lanche', 'pre', 'jantar', 'ceia'] }, copos: { type: 'number' }, ml: { type: 'number' }, descricao: { type: 'string' }, kcal: { type: 'number' }, prot: { type: 'number' }, carb: { type: 'number' }, gord: { type: 'number' } }, required: ['acao'] },
        execute: function (i) {
          if (i.acao === 'comi_diferente' || i.acao === 'voltar_ao_planejado') return run('comi_diferente', { refeicao: i.refeicao || 'proxima', descricao: i.descricao, kcal: i.kcal, prot: i.prot, carb: i.carb, gord: i.gord, remover: i.acao === 'voltar_ao_planejado' });
          if (i.acao === 'agua') return run('registrar_agua', { copos: i.copos, ml: i.ml });
          if (i.acao === 'refeicao_livre' || i.acao === 'cancelar_refeicao_livre') return run('refeicao_livre', { refeicao: i.refeicao === 'proxima' || i.refeicao === 'pre' || !i.refeicao ? (new Date().getHours() < 15 ? 'almoco' : 'jantar') : i.refeicao, livre: i.acao === 'refeicao_livre' });
          return run('marcar_refeicao', { refeicao: i.refeicao || 'proxima', feita: i.acao !== 'desmarcar_refeicao' });
        } },
      { name: 'marcar_compra', description: by.marcar_compras.description, inputSchema: by.marcar_compras.inputSchema, execute: function (i) { return run('marcar_compras', i); } },
      { name: 'gerenciar_tarefa', description: 'Tarefas da casa: adicionar (só hoje, ou repetindo em dias da semana 0=domingo…6=sábado, num horário ou X minutos após acordar), concluir ou desmarcar uma tarefa de hoje pelo título aproximado.',
        inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['adicionar', 'concluir', 'desmarcar'] }, titulo: { type: 'string' }, hora: { type: 'string', description: 'HH:MM' }, minutos_apos_acordar: { type: 'number' }, so_hoje: { type: 'boolean' }, dias_da_semana: { type: 'array', items: { type: 'integer' } } }, required: ['acao', 'titulo'] },
        execute: async function (i) {
          if (i.acao === 'adicionar') { var r = await run('adicionar_tarefa', i); return Object.assign({ msg: 'Tarefa adicionada: ' + r.titulo + ' às ' + r.hora + ' (' + r.repete + ').' }, r); }
          if (i.acao === 'desmarcar') { var q = plain(i.titulo), t = M().tasksToday().find(function (x) { return plain(x.titulo).indexOf(q) >= 0 || q.indexOf(plain(x.titulo)) >= 0; }); if (!t) throw new Error('tarefa não encontrada'); M().setTask(t.id, false); return { ok: true, msg: 'Tarefa desmarcada: ' + t.titulo + '.' }; }
          var c = await run('concluir_tarefa', i); return Object.assign({ msg: 'Tarefa concluída: ' + c.titulo + '.' }, c);
        } },
      { name: 'gerenciar_treino', description: 'Treino: registrar o treino de hoje com a lotação da academia (e hora de chegada), ou trocar/tirar dias de treino da semana (0=domingo…6=sábado; padrão: hoje).',
        inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['registrar', 'trocar_dia', 'tirar_dia'] }, lotacao: { type: 'string', enum: ['vazia', 'ok', 'cheia'] }, hora_chegada: { type: 'string', description: 'HH:MM' }, de: { type: 'integer' }, para: { type: 'integer' } }, required: ['acao'] },
        execute: async function (i) {
          if (i.acao === 'registrar') { var r = await run('registrar_treino', { lotacao: i.lotacao || 'ok', hora_chegada: i.hora_chegada }); return Object.assign({ msg: 'Treino registrado às ' + r.hora + ', academia ' + r.lotacao + '.' }, r); }
          return run('adiar_treino', { de: i.de, para: i.acao === 'trocar_dia' ? i.para : undefined });
        } },
      { name: 'lancar_financas_e_vendas', description: 'Finanças e vendas: lançar gasto ou recebimento de hoje, agendar conta a pagar ou valor a receber numa data, ou registrar uma venda Claro fechada (plano e bairro/ponto). Categorias de gasto: ' + ((M() && M().CATS) || []).join(', ') + '.',
        inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['gasto', 'recebido', 'agendar_pagar', 'agendar_receber', 'venda_claro'] }, valor: { type: 'number' }, categoria: { type: 'string' }, descricao: { type: 'string' }, data: { type: 'string', description: 'AAAA-MM-DD' }, plano: { type: 'string' }, ponto: { type: 'string' } }, required: ['acao'] },
        execute: async function (i) {
          if (i.acao === 'venda_claro') return run('registrar_venda', { plano: i.plano || i.descricao || 'Plano Claro', ponto: i.ponto, valor: i.valor });
          if (i.acao === 'agendar_pagar' || i.acao === 'agendar_receber') { var a = await run('agendar_conta', { tipo: i.acao === 'agendar_pagar' ? 'pagar' : 'receber', valor: i.valor, descricao: i.descricao || 'Conta', data: i.data }); return Object.assign({ msg: 'Agendado para ' + a.data + ': R$ ' + a.valor.toFixed(2).replace('.', ',') + '.' }, a); }
          var l = await run('lancar_dinheiro', { tipo: i.acao === 'recebido' ? 'recebido' : 'gasto', valor: i.valor, categoria: i.categoria, descricao: i.descricao });
          return Object.assign({ msg: (i.acao === 'recebido' ? 'Recebimento' : 'Gasto') + ' lançado: R$ ' + l.valor.toFixed(2).replace('.', ',') + ' em ' + l.categoria + '.' }, l);
        } },
      casaTool, memTool, vendasTool
    ];
    return T;
  }
  /* Casa inteligente: chama /api/casa/acao (Voice Monkey ou link cadastrado) */
  async function casa(dispositivo, acao) {
    var tok = ''; try { tok = localStorage.getItem('mr-token') || ''; } catch (e) {}
    var r = await fetch('/api/casa/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ dispositivo: dispositivo, acao: acao }) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || !j.ok) throw new Error(j.error || 'casa inteligente indisponível');
    return { ok: true, msg: j.msg, estado: j.estado };
  }
  /* Cenas: vários aparelhos de uma vez e o tema do app ("modo descanso", "modo cinema") */
  async function cena(nome) {
    var tok = ''; try { tok = localStorage.getItem('mr-token') || ''; } catch (e) {}
    var r = await fetch('/api/smart-home', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ cena: nome }) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || !j.ok) throw new Error(j.error || 'cena indisponível');
    // aplica o tema nesta tela na hora (as outras recebem pelo tempo real)
    if (j.tema) { try { (window.parent || window).dispatchEvent(new CustomEvent('jarvis-tema', { detail: j.tema })); } catch (e) {} }
    return { ok: true, msg: j.msg, tema: j.tema };
  }
  var casaTool = { name: 'controlar_dispositivo_casa', description: 'Casa inteligente: liga, desliga ou alterna um aparelho (luz, tomada, ventilador, TV…) pelo nome e cômodo, como "luz da sala"; ou ativa uma cena ("modo descanso", "modo cinema") com o campo cena. Os aparelhos cadastrados estão no contexto.',
    inputSchema: { type: 'object', properties: { dispositivo: { type: 'string', description: 'nome do aparelho, com o cômodo se houver' }, acao: { type: 'string', enum: ['ligar', 'desligar', 'alternar'] }, cena: { type: 'string', description: 'nome da cena, ex.: descanso' } } },
    execute: function (i) { if (i.cena) return cena(i.cena); if (!i.dispositivo) throw new Error('informe o aparelho ou a cena'); return casa(i.dispositivo, i.acao || 'alternar'); } };
  /* ---------------- memória de longo prazo e análise de vendas ---------------- */
  function tok() { try { return localStorage.getItem('mr-token') || ''; } catch (e) { return ''; } }
  async function memApi(method, qs, body) {
    var r = await fetch('/api/memoria' + (qs || ''), { method: method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok() }, body: body ? JSON.stringify(body) : undefined });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(j.error || 'memória indisponível');
    return j;
  }
  var memCache = [];
  function carregarMemorias() { if (!tok()) return; memApi('GET', '?limite=40').then(function (j) { memCache = j.memorias || []; prefs(); }).catch(function () {}); }
  /* preferências e restrições entram nos pedidos de cardápio da dieta (filtro permanente) */
  function prefs() { window.__jxPrefs = memCache.filter(function (m) { return m.tipo === 'preferencia' || m.tipo === 'restricao'; }).slice(0, 15).map(function (m) { return m.texto; }).join('; '); }
  window.__jxSalvarMemoria = async function (e) { var s = await memApi('POST', '', { texto: e.texto, tipo: e.tipo_mem || 'fato' }); memCache.unshift(s.memoria); prefs(); return s.memoria; };
  setTimeout(carregarMemorias, 1500);
  var memTool = { name: 'memoria_jarvis', description: 'Memória de longo prazo do usuário (RAG pessoal): salvar algo que ele pediu para lembrar ou que revelou sobre si (preferências e aversões alimentares, metas, restrições, fatos de vendas, reflexões) — salve espontaneamente quando ele disser do que gosta ou não gosta —, buscar o que já foi salvo sobre um assunto (busca por significado), ou esquecer um item.',
    inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['salvar', 'buscar', 'esquecer'] }, texto: { type: 'string', description: 'o que lembrar, ou o termo da busca' }, tipo: { type: 'string', enum: ['preferencia', 'meta', 'fato', 'restricao', 'venda', 'reflexao'] }, id: { type: 'string' } }, required: ['acao'] },
    execute: async function (i) {
      if (i.acao === 'salvar') { var s = await memApi('POST', '', { texto: i.texto, tipo: i.tipo || 'fato' }); memCache.unshift(s.memoria); prefs(); return { ok: true, msg: 'Anotado na memória: ' + s.memoria.texto }; }
      if (i.acao === 'esquecer') { if (!i.id) { var f = (await memApi('GET', '?q=' + encodeURIComponent(i.texto || ''))).memorias || []; if (!f.length) throw new Error('não achei isso na memória'); i.id = f[0].id; } await memApi('DELETE', '?id=' + encodeURIComponent(i.id)); memCache = memCache.filter(function (m) { return m.id !== i.id; }); return { ok: true, msg: 'Esqueci.' }; }
      var b = await memApi('GET', '?q=' + encodeURIComponent(i.texto || '') + '&limite=10');
      return { ok: true, memorias: (b.memorias || []).map(function (m) { return { id: m.id, tipo: m.tipo, texto: m.texto, quando: String(m.criado_em).slice(0, 10) }; }) };
    } };
  /* Vendas Claro: mês atual × mês anterior (inteiro e até o mesmo dia), pontos/bairros, dias da semana e comissão */
  function analisarVendas(meses) {
    var S = M().getState(), log = (S.vendas && S.vendas.log) || [], com = +(S.vendas && S.vendas.comissao) || 0, hoje = new Date();
    var key = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
    var n = Math.min(Math.max(+meses || 2, 2), 12), out = [];
    for (var k = 0; k < n; k++) {
      var d = new Date(hoje.getFullYear(), hoje.getMonth() - k, 1), mk = key(d), vs = log.filter(function (v) { return String(v.date).slice(0, 7) === mk; });
      var ate = vs.filter(function (v) { return +String(v.date).slice(8, 10) <= hoje.getDate(); }).length;
      var por = {}, dow = {}; vs.forEach(function (v) { var p = v.ponto || 'sem ponto'; por[p] = (por[p] || 0) + 1; var w = DOWF[new Date(v.date + 'T12:00').getDay()]; dow[w] = (dow[w] || 0) + 1; });
      var tx = (S.tx || []).filter(function (t) { return String(t.date).slice(0, 7) === mk; });
      out.push({ mes: mk, vendas: vs.length, ate_o_dia_de_hoje: ate, comissao_estimada: Math.round(vs.length * com * 100) / 100, valor_planos: Math.round(vs.reduce(function (a, v) { return a + (+v.valor || 0); }, 0) * 100) / 100,
        por_ponto: Object.entries(por).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6), por_dia_da_semana: Object.entries(dow).sort(function (a, b) { return b[1] - a[1]; }),
        recebido: Math.round(tx.filter(function (t) { return t.type === 'in'; }).reduce(function (a, t) { return a + t.value; }, 0) * 100) / 100,
        gasto: Math.round(tx.filter(function (t) { return t.type === 'out'; }).reduce(function (a, t) { return a + t.value; }, 0) * 100) / 100 });
    }
    var a = out[0], b = out[1], dif = a.vendas - b.ate_o_dia_de_hoje;
    return { meta_do_mes: +(S.vendas && S.vendas.meta) || 0, comissao_por_venda: com, meses: out,
      comparacao: 'Este mês: ' + a.vendas + ' venda(s) até hoje; no mesmo ponto do mês passado eram ' + b.ate_o_dia_de_hoje + ' (' + (dif >= 0 ? '+' : '') + dif + '); o mês passado fechou com ' + b.vendas + '.',
      melhor_ponto_do_mes: a.por_ponto[0] ? a.por_ponto[0][0] : (b.por_ponto[0] ? b.por_ponto[0][0] : null) };
  }
  var vendasTool = { name: 'analisar_vendas', description: 'Analisa as vendas Claro e as finanças: mês atual comparado ao anterior (inteiro e até o mesmo dia), pontos/bairros que mais vendem, dias da semana, comissão estimada, recebido e gasto. Use para perguntas como "como estão minhas vendas comparado ao mês passado?".',
    inputSchema: { type: 'object', properties: { meses: { type: 'integer', description: 'quantos meses olhar (2 a 12)' } } },
    execute: function (i) { return Object.assign({ ok: true }, analisarVendas(i.meses)); } };
  function allTools() { return (M() && M().tools ? M().tools() : []).concat(tools(), [casaTool, memTool, vendasTool]); }
  async function call(name, args) {
    var t = allTools().find(function (x) { return x.name === name; });
    if (!t) throw new Error('ação desconhecida: ' + name);
    return await t.execute(args || {});
  }

  /* ---------------- comandos sem IA ---------------- */
  async function local(q) {
    var o = String(q || '').trim().replace(/^(ok\s+|ei\s+|hey\s+)?jarvis[,!.\s]*/i, ''), t = plain(o), m;
    if (!t) return null;
    try {
      // memória: "lembra que eu não como cebola", "anota que minha meta é 25 vendas"
      if ((m = o.match(/^(?:lembr[ae](?:-se)?|anot[ae]|guard[ae]|memoriz[ae])\s+(?:que\s+|de que\s+|isso:?\s*)?(.{3,})$/i)) && !/^(de\s+)?(beber|tomar|comprar|pagar|ligar|levar)\b/i.test(m[1])) {
        var tipo = /n[aã]o como|alerg|restri/i.test(m[1]) ? 'restricao' : /meta|objetivo/i.test(m[1]) ? 'meta' : /prefir|gosto|odeio|adoro/i.test(m[1]) ? 'preferencia' : /vend|claro|cliente|bairro/i.test(m[1]) ? 'venda' : 'fato';
        return (await call('memoria_jarvis', { acao: 'salvar', texto: m[1].replace(/[.!]$/, ''), tipo: tipo })).msg;
      }
      // vendas: "como estão minhas vendas comparado ao mês passado?"
      if (/\bvendas?\b/.test(t) && /(como (estao|esta|tao|vao)|compar|mes passado|relatorio|resumo)/.test(t)) {
        var av = analisarVendas(2), mm = av.meses;
        return av.comparacao + (av.meta_do_mes ? ' Meta do mês: ' + av.meta_do_mes + '.' : '') + (mm[0].comissao_estimada ? ' Comissão estimada: R$ ' + mm[0].comissao_estimada.toFixed(2).replace('.', ',') + '.' : '') + (av.melhor_ponto_do_mes ? ' Ponto que mais vende: ' + av.melhor_ponto_do_mes + '.' : '');
      }
      // cenas: "modo descanso", "ativar modo cinema", "cena jantar"
      if ((m = t.match(/^(?:ativa(?:r)?|liga(?:r)?|inicia(?:r)?|entra(?:r)? (?:no|em)|coloca(?:r)? (?:no|em))?\s*(?:o\s+)?(modo|cena)\s+(?:de\s+)?(.+?)[.!]?$/)) && !/^(escuro|claro|noturno|aviao)$/.test(m[2])) {
        return (await cena(m[2])).msg;
      }
      // casa inteligente (só com aparelhos cadastrados)
      if ((window.__casaDevices || []).length && (m = t.match(/^(liga|ligar|acende|acender|desliga|desligar|apaga|apagar)\s+(?:o|a|os|as)?\s*(.+?)[.!]?$/))) {
        var lig = /^(liga|ligar|acende|acender)$/.test(m[1]);
        return (await casa(m[2], lig ? 'ligar' : 'desligar')).msg;
      }
      // água
      if (/\b(bebi|tomei|registra\w*)\b/.test(t) && /\bagua\b/.test(t)) {
        var ml = (m = t.match(/(\d+)\s*ml\b/)) ? +m[1] : (m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:l|litros?)\b/)) ? parseFloat(m[1].replace(',', '.')) * 1000 : /meio litro/.test(t) ? 500 : null;
        var cp = (m = t.match(/(\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s+cop/)) ? numero(m[1]) : null;
        return (await call('registrar_agua', cp != null ? { copos: cp } : ml ? { ml: ml } : { copos: 1 })).msg;
      }
      // sono
      if (/\bdormi\b/.test(t) || /\bacordei\b/.test(t)) {
        var a = {}, ib = t.search(/\bdormi\b/), iw = t.search(/\bacordei\b/);
        if (ib >= 0) { var sb = t.slice(ib + 5, iw > ib ? iw : undefined).replace(/\s+e\s*$/, ''); var hb = hora(sb, true); if (hb) a.dormiu = hb; }
        if (iw >= 0) { var sw = t.slice(iw + 7, ib > iw ? ib : undefined); a.acordou = /agora/.test(sw) || !/\d|meia|meio|uma|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze/.test(sw) ? 'agora' : hora(sw) || 'agora'; }
        if ((m = t.match(/qualidade\D{0,6}(\d{1,3})|(\d{1,3})\s*(%|por cento)/))) a.qualidade = +(m[1] || m[2]);
        if (a.dormiu || a.acordou) return (await call('registrar_sono', a)).msg;
      }
      // venda Claro
      if (/\b(vendi|fechei)\b/.test(t)) {
        var pm = o.match(/\b(?:vendi|fechei)\s+(?:(?:a|uma|um|o|mais)\s+)?(?:venda\s+(?:de\s+)?)?(.+?)(?=\s+(?:no|na|em|pelo|pela|por|para|pra)\s+|$)/i);
        var plano = pm ? pm[1].replace(/^(?:um|uma|o|a)\s+/i, '').trim() : 'Plano Claro';
        var pt = ''; PONTOS.some(function (p) { if (p[0].test(t)) { pt = p[1]; return true; } return false; });
        if (!pt && (m = o.match(/\s(?:no|na|em)\s+(?:bairro\s+)?([^,.]+?)(?=\s+por\s+|$|[,.])/i))) pt = m[1].trim();
        var val = (m = t.match(/por\s+(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/)) ? parseFloat(m[1].replace(',', '.')) : undefined;
        return (await call('registrar_venda', { plano: plano.charAt(0).toUpperCase() + plano.slice(1), ponto: pt, valor: val })).msg;
      }
      // compras da lista (sem valor em dinheiro)
      if (/^(ja )?(comprei|peguei|coloquei no carrinho)\b/.test(t) && !/\d+\s*(reais|conto|pila)|r\$/.test(t)) {
        var itens = o.replace(/^(j[aá]\s+)?(comprei|peguei|coloquei no carrinho)\s*/i, '').split(/\s*,\s*|\s+e\s+/).filter(Boolean);
        var r = D().got(itens, true);
        if (r.marcados.length) return 'Marquei como comprado: ' + lista(r.marcados.map(function (x) { return x.toLowerCase(); })) + '.' + (r.faltam.length ? ' Faltam ' + r.faltam.length + ' itens.' : ' Lista completa!');
      }
      // refeição livre
      if ((m = t.match(/\b(vou|irei|vamos|vou ter que)\s+(jantar|almocar|comer|tomar (o )?cafe|lanchar)\s+fora\b/)) || /(nao vou|nao irei) (jantar|almocar) em casa/.test(t)) {
        var w = /jant/.test(t) ? 'jantar' : /almoc/.test(t) ? 'almoco' : /cafe/.test(t) ? 'cafe' : /lanch/.test(t) ? 'lanche' : new Date().getHours() < 15 ? 'almoco' : 'jantar';
        return (await call('refeicao_livre', { refeicao: w, livre: true })).msg;
      }
      // comi diferente: "almocei uma pizza", "no jantar comi 2 pastéis e um suco", "comi x no café da tarde"
      if ((m = o.match(/^(?:jarvis[,\s]+)?(?:hoje\s+)?(?:(?:no|na)\s+(caf[eé] da manh[aã]|caf[eé] da tarde|almo[cç]o|jantar|lanche|ceia|pr[eé].?treino)\s*,?\s*)?(almocei|jantei|lanchei|comi|tomei de caf[eé](?: da manh[aã])?)\s+(.+)$/i))) {
        var food = m[3].replace(/\s+(?:no|na)\s+(caf[eé] da manh[aã]|caf[eé] da tarde|almo[cç]o|jantar|lanche|ceia)\s*$/i, function (_, r) { m[1] = m[1] || r; return ''; }).trim();
        var pf = plain(food), ref = plain((m[1] || '') + ' ' + m[2]);
        var planejado = /^(a |minha )?marmita\b|^(o |a )?(almoco|jantar|lanche|cafe( da (manha|tarde))?|ceia|refeicao|pre.?treino)( (de hoje|todo|toda|do plano|certinho))?$|^(agora|ja|aqui|em casa|bem|direitinho|tudo|certinho|o que (estava|tava) (no plano|planejado))\b/.test(pf);
        if (!planejado && pf.split(/\s+/).length >= 1 && pf.length >= 3) {
          var rf2 = /almoc/.test(ref) ? 'almoco' : /jant/.test(ref) ? 'jantar' : /pre.?treino/.test(ref) ? 'pre' : /ceia/.test(ref) ? 'ceia' : /lanch|cafe da tarde/.test(ref) ? 'lanche' : /cafe/.test(ref) ? 'cafe' : 'proxima';
          return (await call('comi_diferente', { refeicao: rf2, descricao: food })).msg;
        }
      }
      // refeição feita
      if (/\b(almocei|jantei|lanchei|comi|tomei (o )?cafe|fiz (o|a) (lanche|refeicao)|tomei (o )?cha)\b/.test(t)) {
        var rf = /almoc/.test(t) ? 'almoco' : /jant/.test(t) ? 'jantar' : /pre.?treino/.test(t) ? 'pre' : /ceia|\bcha\b/.test(t) ? 'ceia' : /lanch|cafe da tarde/.test(t) ? 'lanche' : /cafe/.test(t) ? 'cafe' : 'proxima';
        return (await call('marcar_refeicao', { refeicao: rf, feita: true })).msg;
      }
      // treino
      if (/\b(adia\w*|pular|pulei|trocar?|nao vou treinar|sem treino)\b/.test(t) && /trein|academia/.test(t)) {
        var pr = t.split(/\b(?:para|pra)\b/), de = diaSemana(pr[0]), para = pr[1] ? diaSemana(pr[1]) : null;
        return (await call('adiar_treino', { de: de != null ? de : new Date().getDay(), para: para != null ? para : undefined })).msg;
      }
      if (/\b(treinei|terminei o treino|fui (na|a|pra) academia|cheguei na academia)\b/.test(t)) {
        var lot = /vazia|tranquil/.test(t) ? 'vazia' : /cheia|lotad/.test(t) ? 'cheia' : 'ok';
        var hg = /\b(as|a)\s+\d/.test(t) ? hora(t.slice(t.search(/\b(as|a)\s+\d/))) : null;
        await call('registrar_treino', { lotacao: lot, hora_chegada: hg || undefined });
        return 'Treino registrado' + (hg ? ' às ' + hg : '') + ', academia ' + lot + '.';
      }
      // dinheiro
      if ((m = t.match(/\b(gastei|paguei|comprei .+? por)\s+(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/))) {
        var v = parseFloat(m[2].replace(',', '.')), cat = 'Outros'; CAT.some(function (c) { if (c[0].test(t)) { cat = c[1]; return true; } return false; });
        var desc = (o.match(/\s(?:no|na|em|com|de)\s+(.+)$/i) || [])[1] || '';
        await call('lancar_dinheiro', { tipo: 'gasto', valor: v, categoria: cat, descricao: desc.slice(0, 60) });
        return 'Lancei um gasto de R$ ' + v.toFixed(2).replace('.', ',') + ' em ' + cat + '.';
      }
      if ((m = t.match(/\brecebi\s+(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/))) {
        var vr = parseFloat(m[1].replace(',', '.')), ci = /salario/.test(t) ? 'Salário' : /freela|bico/.test(t) ? 'Freela' : /pix/.test(t) ? 'Pix recebido' : 'Outros';
        await call('lancar_dinheiro', { tipo: 'recebido', valor: vr, categoria: ci });
        return 'Lancei um recebimento de R$ ' + vr.toFixed(2).replace('.', ',') + ' (' + ci + ').';
      }
      // tarefas
      if ((m = o.match(/^(?:adicion\w*|cri\w*|anot\w*)\s+(?:a\s+|uma\s+)?tarefa:?\s+(.+?)(?:\s+(?:[àa]s|para as)\s+(.+))?$/i))) {
        var ht = m[2] ? hora('as ' + m[2]) : null;
        var rt = await call('adicionar_tarefa', { titulo: m[1], hora: ht || undefined, so_hoje: true });
        return 'Tarefa adicionada: ' + rt.titulo + ' às ' + rt.hora + '.';
      }
      if (/^(fiz|terminei|conclui|concluir|feito|ja fiz|marca\w*)\b/.test(t)) {
        var tk = M().tasksToday().filter(function (x) { return !x.feita; });
        var hit = tk.find(function (x) { var a = plain(x.titulo); return t.indexOf(a) >= 0 || a.split(' ').filter(function (w) { return w.length > 3; }).every(function (w) { return t.indexOf(w) >= 0; }); });
        if (hit) { M().setTask(hit.id, true); return 'Tarefa concluída: ' + hit.titulo + '.'; }
      }
    } catch (e) {
      return 'Não consegui: ' + (e && e.message || e) + '.';
    }
    return null;
  }

  /* ---------------- usado pelo servidor (/api/alexa-action) ---------------- */
  async function run(action, args) {
    args = args || {};
    var map = {
      wake: ['registrar_sono', { acordou: 'agora' }],
      water: ['registrar_agua', args.ml ? { ml: +args.ml } : { copos: args.amount != null ? +args.amount : 1 }],
      sale: ['registrar_venda', { plano: args.plano || 'Plano Claro', ponto: args.ponto || '' }],
      meal: ['marcar_refeicao', { refeicao: args.meal || 'proxima' }],
      gym: ['registrar_treino', { lotacao: args.crowd || 'ok' }]
    };
    try {
      if (action === 'command' || action === 'texto') {
        var r = await window.__rotina.local(args.text || '');
        return r ? { ok: !/^Não consegui/.test(r), msg: r } : { ok: false, msg: 'Não entendi o comando: ' + (args.text || '') };
      }
      var x = map[action];
      if (!x) return { ok: false, msg: 'Ação desconhecida: ' + action + '. Use wake, water, sale, meal, gym, command ou briefing.' };
      var out = await call(x[0], x[1]);
      return { ok: true, msg: out.msg || (action === 'gym' ? 'Treino registrado.' : 'Feito.'), data: out };
    } catch (e) { return { ok: false, msg: 'Não consegui: ' + (e && e.message || e) + '.' }; }
  }

  function context() {
    var c = {};
    try { c.agua_hoje = D() ? D().water() : null; } catch (e) {}
    try { c.refeicoes_da_dieta_hoje = D() ? D().meals().map(function (x) { return { refeicao: x.k, nome: x.h, hora: x.t, feita: x.feito, livre: x.livre }; }) : null; } catch (e) {}
    try { c.lista_de_compras_pendente = D() ? D().shopping().filter(function (x) { return !x.got; }).map(function (x) { return x.n; }) : null; } catch (e) {}
    c.dias_da_semana = '0=domingo … 6=sábado; hoje=' + new Date().getDay();
    if (memCache.length) c.memoria_do_usuario = memCache.slice(0, 30).map(function (m) { return '[' + m.tipo + '] ' + m.texto; });
    try { c.casa_inteligente = (window.__casaDevices || []).map(function (d) { return d.nome + (d.comodo ? ' (' + d.comodo + ')' : '') + (d.estado ? ': ' + d.estado : ''); }); } catch (e) {}
    return c;
  }

  window.__rotina = { tools: tools, aiTools: aiTools, local: local, run: run, call: call, context: context, hora: hora };

  /* ---------------- microfone flutuante ---------------- */
  function ui() {
    if (window.__embedded || !document.getElementById('tabs') || document.getElementById('vozFab')) return;
    var css = document.createElement('style');
    css.textContent =
      '.voz-fab{position:fixed;right:16px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:60;width:58px;height:58px;border-radius:50%;border:0;background:var(--accent);color:var(--accent-ink);box-shadow:0 6px 18px rgba(0,0,0,.25);display:grid;place-items:center;cursor:pointer}' +
      '.voz-fab svg{width:26px;height:26px}.voz-fab.live{background:var(--crit);animation:vozp 1.2s infinite}@keyframes vozp{50%{transform:scale(1.08)}}' +
      '.voz-sheet{position:fixed;left:0;right:0;bottom:0;z-index:70;background:rgba(0,0,0,.35);display:flex;align-items:flex-end;justify-content:center}' +
      '.voz-card{background:var(--surface);color:var(--ink);width:100%;max-width:560px;border-radius:20px 20px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;box-shadow:0 -8px 30px rgba(0,0,0,.2)}' +
      '.voz-st{font:600 13px var(--body);color:var(--muted);text-transform:uppercase;letter-spacing:.06em}.voz-tx{font:600 18px/1.35 var(--display);min-height:24px}.voz-ans{font-size:15px;line-height:1.45;white-space:pre-wrap}' +
      '.voz-card form{display:flex;gap:8px}.voz-card form input{flex:1;min-width:0}';
    document.head.appendChild(css);
    var mic = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
    var fab = document.createElement('button'); fab.type = 'button'; fab.id = 'vozFab'; fab.className = 'voz-fab'; fab.setAttribute('aria-label', 'Falar um comando'); fab.innerHTML = mic;
    var sh = document.createElement('div'); sh.className = 'voz-sheet'; sh.hidden = true; sh.id = 'vozSheet';
    sh.innerHTML = '<div class="voz-card" role="dialog" aria-label="Comando de voz"><div class="voz-st" id="vozSt">Fale um comando</div><div class="voz-tx" id="vozTx"></div><div class="voz-ans" id="vozAns"></div>' +
      '<form id="vozForm"><input id="vozIn" autocomplete="off" aria-label="Digite um comando" placeholder="Ex.: bebi 2 copos de água"><button class="btn">Enviar</button></form>' +
      '<div class="row"><button type="button" class="btn" id="vozMic">Falar de novo</button><button type="button" class="btn ghost" id="vozClose">Fechar</button></div>' +
      '<div class="small muted">Exemplos: "vendi um plano fibra de 500 mega no Terminal Central" · "dormi meia-noite e acordei às 5h30" · "comprei o frango e a banana" · "vou jantar fora hoje"</div></div>';
    document.body.appendChild(fab); document.body.appendChild(sh);
    var $ = function (id) { return document.getElementById(id); };
    var R = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, ouvindo = false, final = '';
    if (!R) $('vozMic').hidden = true;
    function estado(t) { $('vozSt').textContent = t; }
    function abrir() { sh.hidden = false; }
    function fechar() { parar(); sh.hidden = true; }
    function parar() { ouvindo = false; fab.classList.remove('live'); try { if (rec) rec.abort(); } catch (e) {} rec = null; }
    function enviar(q) {
      q = String(q || '').trim(); if (!q) return;
      $('vozTx').textContent = '"' + q + '"'; $('vozAns').textContent = 'Fazendo…'; estado('Você disse');
      try { M().ask(q); } catch (e) { $('vozAns').textContent = 'Não consegui: ' + e.message; }
    }
    function ouvir() {
      abrir(); $('vozAns').textContent = '';
      if (!R) { estado('Seu navegador não tem reconhecimento de voz: digite o comando'); $('vozIn').focus(); return; }
      try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
      parar(); final = ''; rec = new R(); rec.lang = 'pt-BR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
      rec.onstart = function () { ouvindo = true; fab.classList.add('live'); estado('Ouvindo…'); $('vozTx').textContent = ''; };
      rec.onresult = function (e) { var it = ''; for (var i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) final += e.results[i][0].transcript; else it += e.results[i][0].transcript; } $('vozTx').textContent = (final + ' ' + it).trim(); };
      rec.onerror = function (e) { ouvindo = false; fab.classList.remove('live'); estado(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microfone bloqueado: libere nas permissões do site ou digite' : e.error === 'no-speech' ? 'Não ouvi nada. Toque em "Falar de novo"' : 'Erro no microfone (' + e.error + ')'); };
      rec.onend = function () { var q = final.trim(); ouvindo = false; fab.classList.remove('live'); rec = null; if (q) enviar(q); else if (/Ouvindo/.test($('vozSt').textContent)) estado('Não ouvi nada. Toque em "Falar de novo"'); };
      try { rec.start(); } catch (e) { estado('Toque em "Falar de novo" para usar o microfone'); }
    }
    fab.onclick = function () { if (ouvindo) { try { rec.stop(); } catch (e) {} } else ouvir(); };
    $('vozMic').onclick = ouvir; $('vozClose').onclick = fechar;
    sh.addEventListener('click', function (e) { if (e.target === sh) fechar(); });
    $('vozForm').addEventListener('submit', function (e) { e.preventDefault(); var v = $('vozIn').value; $('vozIn').value = ''; parar(); enviar(v); });
    window.addEventListener('rotina-answer', function (e) { if (!sh.hidden) { $('vozAns').textContent = e.detail.t; estado('Resposta'); } });
    try { if (new URLSearchParams(location.search).get('mic') === '1') setTimeout(ouvir, 600); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
})();
