/* Minha Rotina — Jarvis: vendas em campo, agenda adaptativa, fechamento semanal, nutrição viva.
   Roda no navegador (motor escondido) e no servidor (jsdom), com o mesmo estado (S.jx):
   - Check-in de prospecção por voz/GPS ("cheguei no Santa Mônica para prospecção") e matriz de conversão por bairro.
   - Meta dinâmica de vendas (média por dia útil e alvo de hoje) no resumo da manhã, tarde e noite.
   - Leads de instalação ("venda 500 mega para o João na Av. João Naves, instalação amanhã"): lembrete na véspera
     com mensagem pronta para o WhatsApp do cliente.
   - Agenda elástica: sono bom → tarefas de foco de manhã; modo recuperação → manhã leve/burocrática, foco à tarde.
   - Modo foco ("bloqueia distrações"): pausa as notificações do app e aciona a cena "foco" (luz fria).
   - Fechamento semanal (domingo à noite): treinos, água, gasto com alimentação e bairro mais lucrativo.
   - Pós-treino pesado → mais carboidrato complexo nas marmitas do dia seguinte; calor > 30 °C → +300 ml de água.
   - Preferências alimentares ("não gosto de brócolis cozido") saem do cardápio de marmitas.
   API: window.__jarvis. As ferramentas da IA e os comandos de voz entram em window.__rotina. */
(function () {
  'use strict';
  var M = function () { return window.__manha; }, D = function () { return window.__dieta; };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var plain = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); };
  var key = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var hoje = function () { return key(new Date()); };
  var hm = function (d) { d = d || new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var toMin = function (t) { var p = String(t || '0:0').split(':'); return +p[0] * 60 + +p[1]; };
  var deMin = function (m) { m = Math.max(0, Math.min(23 * 60 + 59, Math.round(m))); return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  var addDias = function (k, n) { var d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return key(d); };
  var DOWF = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var DOW = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  var num = function (x, c) { return (Math.round(x * 10) / 10).toFixed(c == null ? 1 : c).replace('.', ','); };
  var brl = function (v) { return 'R$ ' + (+v || 0).toFixed(2).replace('.', ','); };
  var lista = function (a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a[0] || ''; };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  var cap = function (s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

  function S() { return M().getState(); }
  function jx() {
    var s = S(); if (!s.jx || typeof s.jx !== 'object') s.jx = {};
    var j = s.jx;
    if (!Array.isArray(j.checkins)) j.checkins = [];
    if (!Array.isArray(j.leads)) j.leads = [];
    if (!j.posTreino || typeof j.posTreino !== 'object') j.posTreino = {};
    if (!j.calor || typeof j.calor !== 'object') j.calor = {};
    if (!j.cfg || typeof j.cfg !== 'object') j.cfg = {};
    return j;
  }
  function salvar() { M().commit(); }

  /* ======================= VENDAS EM CAMPO ======================= */
  // pontos conhecidos de Uberlândia (mesmas coordenadas do lib/city.js)
  var PONTOS = [
    { nome: 'Terminal Central', re: /terminal|joao naves/, lat: -18.9189, lng: -48.2768 },
    { nome: 'Av. Floriano Peixoto', re: /floriano|centro\b/, lat: -18.9165, lng: -48.2795 },
    { nome: 'Av. Rondon Pacheco', re: /rondon/, lat: -18.9235, lng: -48.2680 },
    { nome: 'Luizote de Freitas', re: /luizote|fonseca e silva/, lat: -18.9142, lng: -48.3290 },
    { nome: 'Santa Mônica', re: /santa monica|segismundo/, lat: -18.9130, lng: -48.2410 }
  ];
  function distM(a, b, c, d) { var R = 6371e3, r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * R; }
  function pontoDoTexto(t) {
    var p = plain(t); if (!p) return '';
    for (var i = 0; i < PONTOS.length; i++) if (PONTOS[i].re.test(p)) return PONTOS[i].nome;
    return cap(String(t).replace(/^(o|a|no|na|bairro|setor)\s+/i, '').trim()).slice(0, 50);
  }
  function pontoPorGps(lat, lng) {
    if (!isFinite(lat) || !isFinite(lng)) return '';
    var best = null;
    jx().checkins.forEach(function (c) { if (isFinite(c.lat) && isFinite(c.lng) && c.ponto && !/^Local /.test(c.ponto)) { var d = distM(lat, lng, c.lat, c.lng); if (d < 700 && (!best || d < best.d)) best = { d: d, p: c.ponto }; } });
    PONTOS.forEach(function (p) { var d = distM(lat, lng, p.lat, p.lng); if (d < 1500 && (!best || d < best.d)) best = { d: d, p: p.nome }; });
    return best ? best.p : '';
  }
  var mesmoPonto = function (a, b) { a = plain(a); b = plain(b); return !!a && !!b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0); };
  /* GPS do aparelho (só no navegador, até 6 s); no servidor vem do atalho (lat/lng) */
  function geoAgora() {
    return new Promise(function (ok) {
      try {
        if (location.hostname === 'minha-rotina.local' || !navigator.geolocation) return ok(null);
        var fim = setTimeout(function () { ok(null); }, 6500);
        navigator.geolocation.getCurrentPosition(function (p) { clearTimeout(fim); ok({ lat: p.coords.latitude, lng: p.coords.longitude }); }, function () { clearTimeout(fim); ok(null); }, { enableHighAccuracy: true, timeout: 6000, maximumAge: 120000 });
      } catch (e) { ok(null); }
    });
  }
  function checkinAberto() { var k = hoje(); return jx().checkins.find(function (c) { return c.date === k && !c.fim; }) || null; }

  function checkin(o) {
    o = o || {};
    var geo = o.lat != null ? { lat: +o.lat, lng: +o.lng } : (window.__jxGeo || null);
    var ponto = o.ponto ? pontoDoTexto(o.ponto) : '';
    if (!ponto && geo) ponto = pontoPorGps(geo.lat, geo.lng);
    if (!ponto && geo) ponto = 'Local ' + num(geo.lat, 4) + ', ' + num(geo.lng, 4);
    if (!ponto) throw new Error('diga onde chegou, por exemplo: "cheguei no Santa Mônica para prospecção"');
    var ab = checkinAberto(), agora = hm();
    if (ab) ab.fim = agora;
    var c = { id: uid(), date: hoje(), hora: agora, ponto: ponto, lat: geo ? +geo.lat : null, lng: geo ? +geo.lng : null, fim: null, obs: String(o.obs || '').slice(0, 80) };
    jx().checkins.unshift(c); if (jx().checkins.length > 1500) jx().checkins.length = 1500;
    salvar();
    var m = matriz(90).find(function (x) { return mesmoPonto(x.ponto, ponto); });
    var dica = m && m.visitas > 1 ? ' Histórico aqui: ' + m.vendas + ' venda(s) em ' + m.visitas + ' visita(s)' + (m.porHora ? ', ' + num(m.porHora) + ' por hora' : '') + '.' : ' Primeira visita registrada aqui.';
    return { ok: true, checkin: c, msg: 'Check-in às ' + agora + ' em ' + ponto + (geo ? ' (localização salva)' : '') + '.' + (ab && ab.ponto !== ponto ? ' Encerrei ' + ab.ponto + '.' : '') + dica };
  }
  function checkout() {
    var ab = checkinAberto(); if (!ab) throw new Error('não há check-in aberto hoje');
    ab.fim = hm(); salvar();
    var vs = vendasEm(ab.ponto, ab.date, ab.hora, ab.fim).length;
    return { ok: true, msg: 'Saída de ' + ab.ponto + ' às ' + ab.fim + ': ' + Math.max(0, toMin(ab.fim) - toMin(ab.hora)) + ' min em campo e ' + vs + ' venda(s).' };
  }
  function vendasEm(ponto, data, ini, fim) {
    var log = (S().vendas && S().vendas.log) || [];
    return log.filter(function (v) { return v.date === data && mesmoPonto(v.ponto, ponto) && (!ini || !v.time || (v.time >= ini && (!fim || v.time <= fim))); });
  }
  /* matriz de conversão por bairro/ponto: visitas, horas em campo, vendas, vendas por visita e por hora, melhor turno */
  function matriz(dias) {
    var desde = addDias(hoje(), -(dias || 90)), log = ((S().vendas && S().vendas.log) || []).filter(function (v) { return v.date >= desde; }), by = {};
    var get = function (p) { var k = plain(p) || 'sem ponto'; var f = Object.keys(by).find(function (x) { return mesmoPonto(x, k); }); k = f || k; return (by[k] = by[k] || { ponto: p || 'Sem ponto', visitas: 0, min: 0, vendas: 0, manha: 0, tarde: 0, dias: {} }); };
    jx().checkins.filter(function (c) { return c.date >= desde; }).forEach(function (c) {
      var x = get(c.ponto), fim = c.fim || (c.date === hoje() ? hm() : deMin(toMin(c.hora) + 120));
      x.visitas++; x.min += Math.min(480, Math.max(0, toMin(fim) - toMin(c.hora)));
    });
    log.forEach(function (v) { if (!v.ponto) return; var x = get(v.ponto); x.vendas++; if (v.time && v.time < '12:00') x.manha++; else x.tarde++; var w = new Date(v.date + 'T12:00').getDay(); x.dias[w] = (x.dias[w] || 0) + 1; });
    var com = +(S().vendas && S().vendas.comissao) || 0;
    return Object.keys(by).map(function (k) {
      var x = by[k], h = x.min / 60, bd = Object.keys(x.dias).sort(function (a, b) { return x.dias[b] - x.dias[a]; })[0];
      return { ponto: x.ponto, visitas: x.visitas, horas: Math.round(h * 10) / 10, vendas: x.vendas, porVisita: x.visitas ? Math.round(x.vendas / x.visitas * 100) / 100 : null,
        porHora: h >= 0.25 ? Math.round(x.vendas / h * 100) / 100 : null, comissao: Math.round(x.vendas * com * 100) / 100, melhorTurno: x.vendas ? (x.manha > x.tarde ? 'manhã' : x.tarde > x.manha ? 'tarde' : 'igual') : null,
        melhorDia: bd != null ? DOWF[bd] : null };
    }).sort(function (a, b) { return (b.porHora || 0) - (a.porHora || 0) || b.vendas - a.vendas; });
  }

  /* meta dinâmica: média por dia útil (seg. a sáb.) que falta para fechar o mês e o alvo de hoje */
  function metaDinamica() {
    var v = M().vendasStats(); if (!v.meta) return null;
    var antes = v.n - v.hoje, restante = Math.max(0, v.meta - antes), dias = Math.max(1, v.diasRestantes);
    var hojeUtil = new Date().getDay() !== 0;
    var media = restante / dias, alvo = hojeUtil ? Math.ceil(media) : 0, falta = Math.max(0, alvo - v.hoje), fimMes = Math.max(0, v.meta - v.n);
    var txt, voz;
    if (v.n >= v.meta) { txt = 'Meta do mês batida: ' + v.n + ' de ' + v.meta + ' vendas. Cada venda agora é bônus.'; voz = 'Meta do mês batida, com ' + v.n + ' vendas. A partir de agora, cada venda é bônus.'; }
    else {
      txt = 'Para fechar a meta do mês (' + v.n + '/' + v.meta + '), você precisa de média ' + num(media) + ' venda' + (Math.abs(media - 1) > 0.05 ? 's' : '') + ' por dia útil nos ' + dias + ' dia(s) que restam.' +
        (hojeUtil ? (falta ? ' Hoje ainda falta' + (falta > 1 ? 'm ' : ' ') + falta + ' para o alvo diário de ' + alvo + '.' : ' Alvo de hoje (' + alvo + ') cumprido.') : '');
      voz = 'Para fechar a meta do mês, você precisa de média ' + num(media).replace(',', ' vírgula ') + ' venda' + (Math.abs(media - 1) > 0.05 ? 's' : '') + ' por dia útil.' +
        (hojeUtil ? (falta ? ' Hoje ainda falta' + (falta > 1 ? 'm ' : ' ') + falta + ' para o alvo diário.' : ' O alvo de hoje já foi cumprido.') : '');
    }
    return { meta: v.meta, vendidas: v.n, hoje: v.hoje, diasUteis: dias, media: Math.round(media * 100) / 100, alvoHoje: alvo, faltaHoje: falta, faltaMes: fimMes, txt: txt, voz: voz };
  }

  /* ---- leads de instalação (follow-up) ---- */
  function dataFalada(t) {
    var p = plain(t), d = new Date(), m;
    if (/depois de amanha/.test(p)) { d.setDate(d.getDate() + 2); return key(d); }
    if (/\bamanha\b/.test(p)) { d.setDate(d.getDate() + 1); return key(d); }
    if (/\bhoje\b/.test(p)) return key(d);
    if ((m = p.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) { var y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : d.getFullYear(), x = new Date(y, +m[2] - 1, +m[1]); if (!m[3] && x < new Date(d.getFullYear(), d.getMonth(), d.getDate())) x.setFullYear(y + 1); return key(x); }
    if ((m = p.match(/\bdia\s+(\d{1,2})\b/))) { var z = new Date(d.getFullYear(), d.getMonth(), +m[1]); if (+m[1] < d.getDate()) z.setMonth(z.getMonth() + 1); return key(z); }
    for (var i = 0; i < 7; i++) if (new RegExp('\\b' + DOW[i] + '\\b').test(p)) { var w = new Date(d); do { w.setDate(w.getDate() + 1); } while (w.getDay() !== i); return key(w); }
    return null;
  }
  function vendedor() { var n = ''; try { n = D().name(); } catch (e) {} return n || ''; }
  function waTexto(l) {
    var dt = new Date(l.instalacao + 'T12:00'), quando = l.instalacao === addDias(hoje(), 1) ? 'amanhã (' + DOWF[dt.getDay()] + ', ' + pad(dt.getDate()) + '/' + pad(dt.getMonth() + 1) + ')' : DOWF[dt.getDay()] + ', ' + pad(dt.getDate()) + '/' + pad(dt.getMonth() + 1);
    var v = vendedor();
    return 'Olá, ' + l.cliente + '! Tudo bem? ' + (v ? 'Aqui é o ' + v + ', ' : 'Aqui é ') + 'seu consultor da Claro. Passando para confirmar a visita técnica da instalação do seu plano ' + l.plano + ' ' + quando +
      (l.turno ? ', no período da ' + l.turno : l.hora ? ', por volta das ' + l.hora : '') + (l.endereco ? ', no endereço ' + l.endereco : '') +
      '. Vai ter alguém no local para receber o técnico? Qualquer dúvida, estou à disposição!';
  }
  function waLink(l) { var tel = String(l.tel || '').replace(/\D/g, ''); if (tel && tel.length <= 11) tel = '55' + tel; return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(waTexto(l)); }
  function leadDe(o) {
    var t = String(o || '').trim(), p = plain(t), m;
    if (!/\b(venda|vendi|fechei)\b/.test(p) || !/\b(para|pro|pra)\s+(o|a|seu|dona|sr|sra)?\s*[a-z]/.test(p)) return null;
    var plano = (m = t.match(/\b(?:venda|vendi|fechei)\s+(?:(?:de|do|da|um|uma|o|a|plano)\s+)*(.+?)\s+(?:para|pro|pra)\s+/i)) ? m[1].trim() : 'Plano Claro';
    plano = plano.replace(/(\d+)\s*(mega|mb|giga|gb)\b/i, function (_, n, u) { return n + ' ' + (/^g/i.test(u) ? 'Giga' : 'Mega'); }).replace(/^plano\s+/i, '');
    var cli = (m = t.match(/\b(?:para|pro|pra)\s+(?:(?:o|a|seu|dona|sr\.?|sra\.?)\s+)?(.+?)(?=\s*,|\s+(?:na|no|em|instala\w*|telefone|tel|fone|whats\w*|celular)\b|$)/i)) ? cap(m[1]) : 'Cliente';
    var end = (m = t.match(/\s(?:na|no|em)\s+((?:av\.?|avenida|rua|r\.|alameda|travessa|pra[cç]a|bairro)?\s*.+?)(?=\s*,|\s+instala\w*|\s+(?:telefone|tel|fone|whats\w*|celular)\b|$)/i)) ? m[1].trim() : '';
    var ins = (m = t.match(/instala\w*\s*(?:é|e|marcad[ao]|agendad[ao]|fica|vai ser|:)?\s*(?:para|pra)?\s*(.+?)(?=\s*,|\s+(?:telefone|tel|fone|whats\w*|celular)\b|$)/i)) ? m[1] : '';
    var data = dataFalada(ins) || dataFalada(t);
    var turno = /\bmanha\b/.test(plain(ins)) ? 'manhã' : /\btarde\b/.test(plain(ins)) ? 'tarde' : /\bnoite\b/.test(plain(ins)) ? 'noite' : '';
    var hora = (m = plain(ins).match(/\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b/)) ? pad(+m[1]) + ':' + (m[2] || '00') : '';
    var tel = (m = t.match(/(?:\+?55\s?)?\(?(\d{2})\)?\s?(9?\d{4})[-.\s]?(\d{4})\b/)) ? m[1] + m[2] + m[3] : '';
    return { plano: cap(plano).slice(0, 60), cliente: cli.slice(0, 40), endereco: end.slice(0, 90), instalacao: data, turno: turno, hora: hora, tel: tel };
  }
  function registrarLead(o) {
    if (!o.cliente) throw new Error('diga o nome do cliente');
    var ponto = o.ponto || pontoDoTexto((PONTOS.find(function (p) { return p.re.test(plain(o.endereco)); }) || {}).nome || '') || (checkinAberto() || {}).ponto || '';
    var venda = o.semVenda ? null : M().addSale({ plano: o.plano || 'Plano Claro', ponto: ponto, valor: o.valor, obs: 'Cliente: ' + o.cliente });
    var l = { id: uid(), venda: venda ? venda.id : null, criado: hoje(), cliente: o.cliente, tel: String(o.tel || '').replace(/\D/g, ''), endereco: o.endereco || '', plano: o.plano || 'Plano Claro',
      instalacao: o.instalacao || null, turno: o.turno || '', hora: o.hora || '', status: 'agendada', avisado: null };
    jx().leads.unshift(l); if (jx().leads.length > 500) jx().leads.length = 500;
    salvar();
    var vesp = l.instalacao ? addDias(l.instalacao, -1) : null, msg = 'Venda registrada: ' + l.plano + ' para ' + l.cliente + (ponto ? ' (' + ponto + ')' : '') + '.';
    if (l.instalacao) {
      var dt = new Date(l.instalacao + 'T12:00');
      msg += ' Instalação ' + (l.instalacao === hoje() ? 'hoje' : l.instalacao === addDias(hoje(), 1) ? 'amanhã' : 'na ' + DOWF[dt.getDay()] + ', ' + pad(dt.getDate()) + '/' + pad(dt.getMonth() + 1)) + '.';
      msg += vesp <= hoje() ? ' A mensagem de confirmação para o WhatsApp do cliente já está pronta no app.' : ' Na véspera, às ' + (jx().cfg.leadHora || '18:00') + ', te mando a mensagem pronta para confirmar a visita técnica no WhatsApp.';
    } else msg += ' Sem data de instalação: diga "instalação do ' + l.cliente + ' dia 12" para agendar o lembrete.';
    return { ok: true, lead: l, whatsapp: waLink(l), msg: msg };
  }
  function leadPor(nome) { var q = plain(nome); return jx().leads.find(function (l) { return l.status === 'agendada' && (plain(l.cliente).indexOf(q) >= 0 || q.indexOf(plain(l.cliente)) >= 0); }) || null; }
  function atualizarLead(o) {
    var l = o.id ? jx().leads.find(function (x) { return x.id === o.id; }) : leadPor(o.cliente || '');
    if (!l) throw new Error('lead não encontrado');
    if (o.instalacao) l.instalacao = o.instalacao;
    if (o.turno != null) l.turno = o.turno;
    if (o.tel) l.tel = String(o.tel).replace(/\D/g, '');
    if (o.status && ['agendada', 'instalada', 'cancelada', 'reagendar'].includes(o.status)) l.status = o.status;
    if (o.avisado) l.avisado = o.avisado;
    salvar();
    return { ok: true, lead: l, msg: 'Lead de ' + l.cliente + ': ' + l.status + (l.instalacao ? ', instalação ' + l.instalacao.split('-').reverse().slice(0, 2).join('/') : '') + '.' };
  }
  /* lembretes: leads com instalação amanhã (véspera) a partir do horário configurado */
  function leadsDaVespera() {
    var am = addDias(hoje(), 1);
    return jx().leads.filter(function (l) { return l.status === 'agendada' && l.instalacao === am; }).map(function (l) { return { id: l.id, cliente: l.cliente, plano: l.plano, endereco: l.endereco, turno: l.turno, texto: waTexto(l), link: waLink(l) }; });
  }

  /* ======================= AGENDA ELÁSTICA ======================= */
  var FOCO = /estud|planej|ler\b|leitura|curso|projeto|relatorio|estrateg|escrever|apresenta|organizar (a )?(semana|rota|carteira)|analis|revis(ar|ao) (as )?(vendas|metas)|ingles|foco|criar|treinamento/;
  var BURO = /pagar|conta|boleto|banco|e-?mail|document|papel|cartorio|imposto|declara|nota fiscal|planilha|lancar|cadastr|ligar para|agendar|renovar|enviar|imprimir|protocolo|burocr|conferir|organizar (as )?(contas|papeis)/;
  function tipoTarefa(t) { var p = plain(t); return BURO.test(p) ? 'burocratica' : FOCO.test(p) ? 'foco' : null; }
  function sonoHoje() { try { return M().sleepToday(); } catch (e) { return null; } }
  function calcFlex() {
    var sl = sonoHoje(); if (!sl || !sl.wake) return null;
    var rec = false; try { rec = M().recovery().on; } catch (e) {}
    var bom = !rec && ((sl.mins != null && sl.mins >= 420 && (sl.quality == null || sl.quality >= 75)) || (sl.mins == null && sl.quality != null && sl.quality >= 85));
    if (!rec && !bom) return { date: hoje(), modo: 'normal', sono: sl.date + sl.wake + sl.mins + sl.quality, moves: [] };
    var k = hoje(), tasks = S().tasks.filter(function (t) { return t.rel == null && /^\d{2}:\d{2}$/.test(t.time || '') && M().isToday(t); });
    var ocup = tasks.map(function (t) { return toMin(t.time); }), moves = [];
    var livre = function (m) { return ocup.every(function (o) { return Math.abs(o - m) >= 25; }); };
    var acha = function (ini, fim, passo) { for (var m = ini; m <= fim; m += passo || 15) if (livre(m)) return m; return null; };
    var agoraMin = new Date().getHours() * 60 + new Date().getMinutes() + 10, wake = toMin(sl.wake);
    var mover = function (t, ini, fim) { var m = acha(Math.max(ini, agoraMin), fim); if (m == null) return; ocup.push(m); moves.push({ id: t.id, titulo: t.title, tipo: tipoTarefa(t.title), de: t.time, para: deMin(m) }); };
    tasks.forEach(function (t) {
      var tp = tipoTarefa(t.title), tm = toMin(t.time); if (!tp || tm < agoraMin - 10) return;
      if (bom) { // manhã com cérebro descansado: foco cedo; burocracia no pós-almoço (menor exigência)
        if (tp === 'foco' && tm >= 12 * 60) mover(t, Math.max(wake + 60, 7 * 60), 11 * 60 + 30);
        else if (tp === 'burocratica' && tm < 12 * 60) mover(t, 13 * 60 + 30, 16 * 60);
      } else { // modo recuperação: manhã leve (burocracia), foco só à tarde
        if (tp === 'foco' && tm < 15 * 60) mover(t, 15 * 60, 18 * 60);
        else if (tp === 'burocratica' && tm >= 15 * 60) mover(t, Math.max(wake + 90, 9 * 60), 11 * 60 + 30);
      }
    });
    return { date: k, modo: bom ? 'foco_manha' : 'recuperacao', sono: sl.date + sl.wake + sl.mins + sl.quality, moves: moves };
  }
  /* calcula uma vez por dia (e de novo se o sono mudar); fica salvo para não "andar" com o relógio */
  function aplicarFlex(forcar) {
    var j = jx(), sl = sonoHoje(); if (!sl) return null;
    var sig = sl.date + sl.wake + sl.mins + sl.quality;
    if (!forcar && j.flex && j.flex.date === hoje() && j.flex.sono === sig) return j.flex;
    if (j.cfg.flex === false) return null;
    var f = calcFlex(); if (!f) return null;
    if (j.flex && j.flex.date === hoje() && j.flex.off) f.off = true;
    j.flex = f; salvar(); return f;
  }
  function flexDe(t) {
    var s = M() && M().getState(), f = s && s.jx && s.jx.flex; if (!f || f.off || f.date !== hoje() || !f.moves || !f.moves.length) return null;
    for (var i = 0; i < f.moves.length; i++) if (f.moves[i].id === t.id) return f.moves[i].para;
    return null;
  }
  function flexTexto(f) {
    if (!f || !f.moves.length || f.off) return null;
    var ms = f.moves.map(function (x) { return x.titulo + ' ' + x.de + '→' + x.para; });
    return f.modo === 'foco_manha' ? 'Sono excelente: puxei as tarefas de foco para a manhã e deixei a burocracia para depois do almoço (' + ms.join('; ') + ').'
      : 'Noite ruim: deixei a manhã para tarefas leves e burocráticas e passei as que exigem foco para depois das 15h (' + ms.join('; ') + ').';
  }

  /* ======================= MODO FOCO / ANTI-PROCRASTINAÇÃO ======================= */
  function focoAtivo() { var f = jx().foco; return f && f.ate && new Date(f.ate) > new Date() ? f : null; }
  function foco(min, on) {
    var j = jx();
    if (on === false) { j.foco = null; salvar(); return { ok: true, msg: 'Modo foco encerrado: notificações do app de volta.', foco: null }; }
    min = Math.max(10, Math.min(240, Math.round(+min || 50)));
    var ate = new Date(Date.now() + min * 60e3);
    j.foco = { desde: new Date().toISOString(), ate: ate.toISOString(), min: min };
    j.focoLog = (j.focoLog || []).concat([{ date: hoje(), hora: hm(), min: min }]).slice(-200);
    salvar();
    return { ok: true, foco: j.foco, dnd: { minutos: min, ate: hm(ate) },
      msg: 'Modo foco por ' + min + ' min, até ' + hm(ate) + ': pausei as notificações do app. Ative o Não Perturbe do celular (o atalho do Jarvis faz isso sozinho).' };
  }

  /* ======================= NUTRIÇÃO VIVA ======================= */
  var INTENSO = /inferior|perna|corpo todo|full ?body|pesad|hiit|crossfit|intens|leg\b|agachament/;
  function registrarPosTreino(tipo, intenso) {
    var tr = null; try { tr = D().treino(); } catch (e) {}
    var y = tipo || (tr && tr.tipo) || '';
    var it = intenso != null ? !!intenso : INTENSO.test(plain(y));
    jx().posTreino[hoje()] = { tipo: y, intenso: it };
    var ks = Object.keys(jx().posTreino).sort(); while (ks.length > 30) delete jx().posTreino[ks.shift()];
    salvar();
    return it;
  }
  function ajusteHoje() {
    var ont = jx().posTreino[addDias(hoje(), -1)];
    if (!ont || !ont.intenso) return null;
    var semBd = false; try { semBd = (D().profile().naoCome || []).some(function (x) { return /batata-doce|batata doce/.test(x); }); } catch (e) {}
    if (semBd) return { motivo: 'treino pesado ontem', carb: 30, kcal: 130, txt: 'Pós-treino pesado ontem' + (ont.tipo ? ' (' + ont.tipo.toLowerCase() + ')' : '') + ': hoje some +100 g de arroz (ou +80 g de macarrão) no almoço — cerca de +30 g de carboidrato complexo e +130 kcal.', voz: 'Como o treino de ontem foi pesado, hoje some 100 gramas de arroz no almoço, para repor o carboidrato.' };
    return { motivo: 'treino pesado ontem' + (ont.tipo ? ' (' + ont.tipo + ')' : ''), carb: 30, kcal: 130,
      txt: 'Pós-treino pesado ontem' + (ont.tipo ? ' (' + ont.tipo.toLowerCase() + ')' : '') + ': hoje some +150 g de batata-doce (ou +100 g de arroz) no almoço — cerca de +30 g de carboidrato complexo e +130 kcal para a recuperação muscular.',
      voz: 'Como o treino de ontem foi pesado, hoje some 150 gramas de batata-doce no almoço, para repor o carboidrato.' };
  }
  function calor() {
    var c = window.__cityData && window.__cityData.clima, max = c && isFinite(+c.max) ? +c.max : null, j = jx();
    if (max != null && (!j.calor[hoje()] || j.calor[hoje()] !== Math.round(max))) { j.calor = {}; j.calor[hoje()] = Math.round(max); }
    var m = j.calor[hoje()]; return m != null && m > 30 ? m : null;
  }
  function listaCompras(pend) {
    var L = []; try { L = D().shopping() || []; } catch (e) {}
    L = L.filter(function (x) { return pend === false || !x.got; });
    var extra = []; try { extra = M().tasksToday().filter(function (t) { return !t.feita && /^Comprar:/i.test(t.titulo); }).map(function (t) { return t.titulo.replace(/^Comprar:\s*/i, ''); }); } catch (e) {}
    var ord = (D() && D().CORD) || [], by = {};
    L.forEach(function (x) { (by[x.secao] = by[x.secao] || { c: x.c, itens: [] }).itens.push(x.n + (x.qtd ? ' (' + x.qtd + ')' : '')); });
    var secoes = Object.keys(by).sort(function (a, b) { return ord.indexOf(by[a].c) - ord.indexOf(by[b].c); }).map(function (k) { return { secao: k, itens: by[k].itens }; });
    if (extra.length) secoes.push({ secao: 'Extras do dia', itens: extra });
    var txt = '🛒 *Lista de compras*' + (L[0] && L[0].dia ? ' (compra do dia ' + L[0].dia + ')' : '') + '\n' + secoes.map(function (s) { return '\n*' + s.secao + '*\n' + s.itens.map(function (i) { return '• ' + i; }).join('\n'); }).join('\n');
    return { secoes: secoes, total: L.length + extra.length, texto: txt, whatsapp: 'https://wa.me/?text=' + encodeURIComponent(txt) };
  }
  function prefsTexto() { return window.__jxPrefs || ''; }
  /* domingo de preparo: o que tem no frio + compras feitas + preferências → pedido para a IA sugerir receitas */
  function frio() {
    var sk = null, bought = [], pend = [], nc = []; try { sk = D().stock(); } catch (e) {} try { bought = D().bought(); } catch (e) {}
    try { pend = D().shopping().filter(function (x) { return !x.got; }).map(function (x) { return x.n; }); } catch (e) {}
    try { nc = D().profile().naoCome; } catch (e) {}
    var b = bought.map(function (x) { return x.n + (x.qt ? ' (' + x.qt + ')' : ''); });
    var prompt = 'Sou nutricionista prático brasileiro ajudando no preparo de marmitas (almoço e jantar congelados). Situação: ' +
      (sk ? sk.potes + ' pote(s) prontos no congelador e ' + sk.necessarios + ' refeição(ões) até o próximo preparo' + (sk.proximoPreparo ? ' (' + sk.proximoPreparo.dia + ')' : '') + '. ' : '') +
      (b.length ? 'Ingredientes já comprados: ' + b.join(', ') + '. ' : '') + (pend.length ? 'Ainda na lista (não comprados): ' + pend.join(', ') + '. ' : '') +
      (nc.length ? 'Não come: ' + nc.join(', ') + '. ' : '') + (prefsTexto() ? 'Preferências registradas: ' + prefsTexto() + '. ' : '') +
      'Sugira de 3 a 5 receitas de marmita que usem primeiro o que já está comprado e o que sobrou, evitando desperdício e evitando comprar o que não precisa. Para cada uma: nome, ingredientes com quantidades por pote, quantos potes rende, kcal e proteína por pote, e qual item da lista ela dispensa comprar. Termine com "Use primeiro:" listando o que vence antes. Responda em português, em tópicos curtos.';
    var semIA = 'Use primeiro o que já está em casa: ' + (b.slice(0, 8).join(', ') || 'nada registrado como comprado') + '.' + (sk ? ' No congelador: ' + sk.potes + ' pote(s); monte só ' + Math.max(0, sk.necessarios - sk.potes) + ' novo(s) para fechar até o preparo.' : '');
    return { prompt: prompt, semIA: semIA, potes: sk ? sk.potes : null, comprados: b, pendentes: pend };
  }

  /* ======================= FECHAMENTO SEMANAL ======================= */
  function semana(fimK) {
    fimK = fimK || hoje(); var ini = addDias(fimK, -6), s = S(), dentro = function (d) { return d >= ini && d <= fimK; };
    var tr = ((s.gym && s.gym.log) || []).filter(function (l) { return dentro(l.date); }).length, metaTr = ((s.gym && s.gym.days) || []).length;
    var agua = 0, diasAgua = 0;
    for (var k = 0; k < 7; k++) { var dt = new Date(addDias(ini, k) + 'T12:00'); try { var w = D().water(dt); if (w && w.meta) { diasAgua++; if (w.copos >= w.meta) agua++; } } catch (e) {} }
    var tx = (s.tx || []).filter(function (t) { return t.type === 'out' && dentro(t.date); });
    var ALIM = function (t) { return /aliment|mercado/i.test(t.cat || '') || /vale|cart[aã]o alimenta|\bva\b|\bvr\b|refei/i.test(t.desc || ''); };
    var alim = tx.filter(ALIM).reduce(function (a, t) { return a + (+t.value || 0); }, 0), total = tx.reduce(function (a, t) { return a + (+t.value || 0); }, 0);
    var vs = ((s.vendas && s.vendas.log) || []).filter(function (v) { return dentro(v.date); }), by = {}, com = +(s.vendas && s.vendas.comissao) || 0;
    vs.forEach(function (v) { var p = v.ponto || 'sem ponto'; by[p] = by[p] || { n: 0, valor: 0 }; by[p].n++; by[p].valor += com || (+v.valor || 0); });
    var top = Object.keys(by).sort(function (a, b) { return by[b].valor - by[a].valor || by[b].n - by[a].n; })[0];
    var sono = null; try { var sl = (s.sleep.log || []).filter(function (l) { return dentro(l.date) && l.mins; }); sono = sl.length ? Math.round(sl.reduce(function (a, l) { return a + l.mins; }, 0) / sl.length) : null; } catch (e) {}
    var nota = Math.round(((metaTr ? Math.min(1, tr / metaTr) : 1) + (diasAgua ? agua / diasAgua : 1)) / 2 * 100);
    var fala = function (m) { return Math.floor(m / 60) + ' horas' + (m % 60 ? ' e ' + (m % 60) + ' minutos' : ''); };
    var voz = 'Fechamento da semana. Você treinou ' + tr + (metaTr ? ' de ' + metaTr : '') + ' vez' + ((metaTr || tr) !== 1 ? 'es' : '') + ' e bateu a meta de água em ' + agua + ' de ' + (diasAgua || 7) + ' dias. ' +
      'Gastou ' + Math.round(alim) + ' reais com alimentação, de ' + Math.round(total) + ' no total. ' +
      (vs.length ? 'Foram ' + vs.length + ' venda' + (vs.length > 1 ? 's' : '') + ' da Claro' + (top && top !== 'sem ponto' ? ', e o bairro mais lucrativo foi ' + top : '') + '. ' : 'Nenhuma venda registrada nesta semana. ') +
      (sono ? 'Sono médio de ' + fala(sono) + '. ' : '') + 'Consistência da semana: ' + nota + ' por cento. ' + (nota >= 80 ? 'Excelente, chefe. Mantenha o ritmo.' : nota >= 50 ? 'Bom, mas dá para subir na próxima.' : 'Semana difícil: escolha um hábito para focar na próxima.');
    return { inicio: ini, fim: fimK, treinos: tr, metaTreinos: metaTr, aguaDias: agua, diasComMeta: diasAgua, gastoAlimentacao: Math.round(alim * 100) / 100, gastoTotal: Math.round(total * 100) / 100,
      vendas: vs.length, bairroMaisLucrativo: top && top !== 'sem ponto' ? top : null, porBairro: by, sonoMedioMin: sono, consistencia: nota, voz: voz,
      texto: 'Semana ' + ini.split('-').reverse().slice(0, 2).join('/') + '–' + fimK.split('-').reverse().slice(0, 2).join('/') + ': treinos ' + tr + (metaTr ? '/' + metaTr : '') + ' · água ' + agua + '/' + (diasAgua || 7) + ' dias · alimentação ' + brl(alim) + ' · vendas ' + vs.length + (top && top !== 'sem ponto' ? ' (top: ' + top + ')' : '') + ' · consistência ' + nota + '%.' };
  }

  /* ======================= PREFERÊNCIAS ALIMENTARES ======================= */
  var EXMAP = [[/cebola/, 'cebola'], [/\balho\b/, 'alho'], [/tomate/, 'tomate'], [/batata[\s-]?doce/, 'batdoce'], [/batata(?![\s-]?doce)/, 'batata'], [/cenoura/, 'cenoura'], [/abobrinha/, 'abobrinha'], [/brocol/, 'brocolis'], [/repolho/, 'repolho'], [/chuchu/, 'chuchu'], [/aveia/, 'aveia'], [/iogurte/, 'iogurte']];
  function excluirDoCardapio(txt) {
    var p = plain(txt), hit = EXMAP.find(function (e) { return e[0].test(p); });
    if (!hit) return null;
    try { return D().exclude(hit[1], true); } catch (e) { return null; }
  }

  /* ======================= RESUMO (manhã/tarde/noite) ======================= */
  function partes() {
    var out = [];
    try { var md = metaDinamica(); if (md) out.push({ k: 'meta_vendas', scr: md.txt, voz: md.voz }); } catch (e) {}
    try { var lv = leadsDaVespera(); if (lv.length) out.push({ k: 'leads', scr: 'Instalações amanhã: ' + lv.map(function (l) { return l.cliente + ' (' + l.plano + ')'; }).join(', ') + '. Confirme pelo WhatsApp.', voz: 'Amanhã tem instalação de ' + lista(lv.map(function (l) { return l.cliente; })) + '. Mande a mensagem de confirmação pelo WhatsApp.' }); } catch (e) {}
    try { var f = jx().flex, ft = f && f.date === hoje() ? flexTexto(f) : null; if (ft) out.push({ k: 'agenda', scr: ft, voz: f.modo === 'foco_manha' ? 'Você dormiu bem: coloquei as tarefas de foco pela manhã.' : 'Como a noite foi ruim, deixei a manhã mais leve e passei as tarefas de foco para a tarde.' }); } catch (e) {}
    try { var a = ajusteHoje(); if (a) out.push({ k: 'pos_treino', scr: a.txt, voz: a.voz }); } catch (e) {}
    try { var c = calor(); if (c) out.push({ k: 'calor', scr: 'Dia quente lá fora (máxima de ' + c + '°C): beba +300 ml de água extra além da meta habitual (já somei 1 copo à meta de hoje).', voz: 'Dia quente lá fora, com máxima de ' + c + ' graus. Lembre-se de beber mais 300 mililitros de água além da sua meta habitual.' }); } catch (e) {}
    return out;
  }
  var base = window.__extraParts;
  window.__extraParts = function () { var b = []; try { b = base ? base() : []; } catch (e) {} return (b || []).concat(partes()); };

  /* ======================= FERRAMENTAS DA IA ======================= */
  var tools = [
    { name: 'prospeccao_claro', description: 'Vendas Claro em campo: check-in num ponto/bairro de prospecção (com GPS se houver), saída do ponto, matriz de conversão por bairro (visitas, horas, vendas por visita e por hora) e meta dinâmica (média por dia útil para fechar o mês e alvo de hoje).',
      inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['checkin', 'checkout', 'matriz', 'meta'] }, ponto: { type: 'string', description: 'bairro ou ponto, ex.: Santa Mônica' }, dias: { type: 'integer' } }, required: ['acao'] },
      execute: function (i) {
        if (i.acao === 'checkin') return geoAgora().then(function (g) { return checkin(Object.assign({ ponto: i.ponto }, g ? { lat: g.lat, lng: g.lng } : {})); });
        if (i.acao === 'checkout') return checkout();
        if (i.acao === 'meta') { var m = metaDinamica(); return m ? Object.assign({ ok: true, msg: m.txt }, m) : { ok: true, msg: 'Defina a meta mensal de vendas em Finanças.' }; }
        var mt = matriz(i.dias || 90); return { ok: true, matriz: mt, msg: mt.length ? 'Melhor por hora: ' + mt[0].ponto + (mt[0].porHora ? ' (' + num(mt[0].porHora) + ' venda/h)' : '') + '.' : 'Sem check-ins ainda.' };
      } },
    { name: 'lead_instalacao', description: 'Venda fechada com instalação agendada (follow-up): registra a venda e o lead (cliente, telefone, endereço, plano, data e turno da instalação). Na véspera o app manda a mensagem pronta para o WhatsApp do cliente. Também marca o lead como instalado, cancelado ou reagendado.',
      inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['registrar', 'instalado', 'cancelado', 'reagendar', 'listar'] }, cliente: { type: 'string' }, telefone: { type: 'string' }, endereco: { type: 'string' }, plano: { type: 'string' }, instalacao: { type: 'string', description: 'AAAA-MM-DD' }, turno: { type: 'string', enum: ['manhã', 'tarde', 'noite', ''] }, valor: { type: 'number' } }, required: ['acao'] },
      execute: function (i) {
        if (i.acao === 'listar') return { ok: true, leads: jx().leads.filter(function (l) { return l.status === 'agendada'; }).slice(0, 20) };
        if (i.acao === 'registrar') return registrarLead({ cliente: i.cliente, tel: i.telefone, endereco: i.endereco, plano: i.plano, instalacao: i.instalacao, turno: i.turno, valor: i.valor });
        return atualizarLead({ cliente: i.cliente, status: i.acao === 'instalado' ? 'instalada' : i.acao === 'cancelado' ? 'cancelada' : 'agendada', instalacao: i.instalacao, turno: i.turno, tel: i.telefone });
      } },
    { name: 'rotina_adaptativa', description: 'Produtividade: modo foco/bloquear distrações por X minutos (pausa notificações e aciona a cena "foco"), encerrar o foco, reorganizar a agenda de hoje pelo sono (agenda elástica) ou desfazer, e gerar o fechamento semanal (treinos, água, gasto com alimentação, bairro mais lucrativo).',
      inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['foco', 'encerrar_foco', 'reorganizar_agenda', 'desfazer_agenda', 'fechamento_semanal'] }, minutos: { type: 'number' } }, required: ['acao'] },
      execute: function (i) {
        if (i.acao === 'foco') return focoComCena(i.minutos);
        if (i.acao === 'encerrar_foco') return foco(0, false);
        if (i.acao === 'desfazer_agenda') { var j = jx(); if (j.flex) { j.flex.off = true; salvar(); } return { ok: true, msg: 'Voltei os horários originais de hoje.' }; }
        if (i.acao === 'reorganizar_agenda') { var j2 = jx(); if (j2.flex) j2.flex.off = false; var f = aplicarFlex(true); return { ok: true, msg: flexTexto(f) || 'Sem sono registrado hoje ou nada a mudar: horários mantidos.' }; }
        var w = semana(); return Object.assign({ ok: true, msg: w.texto }, w);
      } },
    { name: 'nutricao_jarvis', description: 'Nutrição: lista de compras agrupada por corredor (açougue, hortifrúti, mercearia) com link do WhatsApp, receitas com o que tem no congelador/comprado (dia de preparo), ajuste de carboidrato pós-treino pesado, e tirar do cardápio um ingrediente que a pessoa não gosta.',
      inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['lista_compras', 'o_que_tem_no_frio', 'ajuste_pos_treino', 'nao_gosto'] }, ingrediente: { type: 'string' } }, required: ['acao'] },
      execute: function (i) {
        if (i.acao === 'lista_compras') { var l = listaCompras(); return { ok: true, secoes: l.secoes, whatsapp: l.whatsapp, msg: l.total ? l.total + ' itens pendentes, agrupados por corredor.' : 'Lista de compras em dia.' }; }
        if (i.acao === 'o_que_tem_no_frio') { var fr = frio(); return { ok: true, situacao: fr.semIA, comprados: fr.comprados, pendentes: fr.pendentes, potes: fr.potes }; }
        if (i.acao === 'ajuste_pos_treino') { var a = ajusteHoje(); return { ok: true, msg: a ? a.txt : 'Sem treino pesado ontem: macros normais.' }; }
        var x = excluirDoCardapio(i.ingrediente || ''); return { ok: true, msg: x ? 'Tirei ' + x.item.toLowerCase() + ' do cardápio de marmitas.' : 'Anotei a preferência; esse ingrediente não está no cardápio automático.' };
      } }
  ];
  /* Efeitos fora do motor (memória no Supabase, cenas e modos da casa). No navegador, executa pela API;
     no servidor (jsdom), fica em window.__jxPendente e a rota executa depois (lib/jarvis-server.js). */
  var noServidor = function () { return location.hostname === 'minha-rotina.local'; };
  async function efeito(e) {
    if (noServidor()) { window.__jxPendente = (window.__jxPendente || []).concat([e]); return null; }
    if (e.tipo === 'mem') { if (typeof window.__jxSalvarMemoria === 'function') return window.__jxSalvarMemoria(e); return null; }
    var tk = ''; try { tk = localStorage.getItem('mr-token') || ''; } catch (x) {}
    var r = await fetch('/api/smart-home', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify(e.tipo === 'casa' ? { modo: e.modo } : { cena: e.nome }) });
    var j = await r.json().catch(function () { return {}; });
    if (j.tema) { try { (window.parent || window).dispatchEvent(new CustomEvent('jarvis-tema', { detail: j.tema })); } catch (x) {} }
    return j;
  }
  /* foco + cena "foco" da casa (luz fria), se existir */
  function focoComCena(min) { var r = foco(min); efeito({ tipo: 'cena', nome: 'foco', opcional: true }).catch(function () {}); return r; }

  /* ======================= COMANDOS DE VOZ (sem IA) ======================= */
  async function local(q) {
    var o = String(q || '').trim().replace(/^(ok\s+|ei\s+|hey\s+)?jarvis[,!.\s]*/i, ''), t = plain(o), m;
    if (!t) return null;
    try {
      // lead: "venda 500 mega para o João na Av. João Naves, instalação amanhã"
      if (/\b(venda|vendi|fechei)\b/.test(t) && /(instala|\b(para|pro|pra) (o|a|dona|seu) [a-z])/.test(t)) {
        var ld = leadDe(o); if (ld && ld.cliente !== 'Cliente') return registrarLead(ld).msg;
      }
      if ((m = t.match(/^(?:a\s+)?instalacao d[oa]\s+(.+?)\s+(?:foi|esta|ficou|ta)\s+(feita|instalad[ao]|concluida|ok|cancelad[ao])/))) return atualizarLead({ cliente: m[1], status: /cancel/.test(m[2]) ? 'cancelada' : 'instalada' }).msg;
      if ((m = t.match(/^(?:reagend\w*|mud\w*)\s+(?:a\s+)?instalacao d[oa]\s+(.+?)\s+(?:para|pra)\s+(.+)$/)) || (m = t.match(/^instalacao d[oa]\s+(.+?)\s+(?:e |fica |vai ser )?(?:dia|amanha|hoje|segunda|terca|quarta|quinta|sexta|sabado)\b/))) {
        var dtl = dataFalada(t.slice(t.indexOf(m[1]) + m[1].length)); if (dtl) return atualizarLead({ cliente: m[1], instalacao: dtl, status: 'agendada' }).msg;
      }
      // casa: "indo pra rua" (modo ausente) / "cheguei em casa" (retorno seguro)
      if (/^(to |estou |ja )?(indo (pra|para a) rua|saindo de casa|sai de casa|vou sair|fui pra rua|modo ausente)\b/.test(t)) {
        var ra = await efeito({ tipo: 'casa', modo: 'ausente' }); return (ra && (ra.msg || ra.error)) || 'Modo ausente: desligando as tomadas de alto consumo e armando os sensores.';
      }
      if (/^(cheguei|to|estou|ja estou|voltei)( em| pra| na)? casa\b|^modo retorno/.test(t)) {
        var rr = await efeito({ tipo: 'casa', modo: 'retorno' }); return (rr && (rr.msg || rr.error)) || 'Bem-vindo de volta: acendendo a luz da entrada.';
      }
      // check-in: "cheguei no Santa Mônica para prospecção", "check-in no Terminal"
      if ((m = o.match(/^(?:cheguei|estou|to|t[oô]|chegando|check-?in)\s+(?:aqui\s+)?(?:no|na|em|ao|à)\s+(.+?)(?:\s+(?:para|pra)\s+(?:prospec\w*|vender|vendas|trabalhar|panflet\w*).*)?[.!]?$/i)) && !/\b(casa|academia|mercado|supermercado)\b/.test(plain(m[1]))) {
        var g1 = window.__jxGeo || await geoAgora(); return checkin(Object.assign({ ponto: m[1] }, g1 ? { lat: g1.lat, lng: g1.lng } : {})).msg;
      }
      if (/^(cheguei|check-?in|to aqui|estou aqui)\b/.test(t) && (/prospec|aqui|ponto/.test(t))) { var g0 = window.__jxGeo || await geoAgora(); return checkin(g0 ? { lat: g0.lat, lng: g0.lng } : {}).msg; }
      if (/^(sai|saindo|terminei|encerr\w*|check-?out)\b.*\b(prospec|ponto|campo|daqui)/.test(t)) return checkout().msg;
      if (/\b(matriz|conversao|rende mais|vende mais|melhor (bairro|ponto))\b/.test(t)) {
        var mt = matriz(90); if (!mt.length) return 'Ainda sem check-ins: diga "cheguei no Santa Mônica para prospecção" ao chegar num ponto.';
        return 'Conversão por ponto (90 dias): ' + mt.slice(0, 4).map(function (x) { return x.ponto + ': ' + x.vendas + ' venda(s) em ' + x.visitas + ' visita(s)' + (x.porHora ? ', ' + num(x.porHora) + '/h' : ''); }).join('; ') + '.';
      }
      if (/\b(meta|alvo)\b/.test(t) && /\bvenda|mes|dia\b/.test(t) && /(quanto|falta|preciso|como)/.test(t)) { var md = metaDinamica(); return md ? md.txt : 'Defina a meta mensal de vendas em Finanças.'; }
      // foco / distrações
      if (/(bloque\w*|corta\w*|sem) (as )?distrac|modo foco|hora do foco|preciso (de )?focar|nao perturbe/.test(t)) {
        if (/(desativ|encerr|sai|termin|fim|desliga)/.test(t)) return foco(0, false).msg;
        var mm = (m = t.match(/(\d+)\s*(min|minutos|h|hora|horas)\b/)) ? (+m[1] * (/^h/.test(m[2]) ? 60 : 1)) : /uma hora/.test(t) ? 60 : /meia hora/.test(t) ? 30 : 50;
        var fr = focoComCena(mm); return fr.msg;
      }
      // reflexão rápida: "reflexão: hoje rendi pouco à tarde"
      if ((m = o.match(/^(?:reflex[aã]o|registr\w* (?:uma )?reflex[aã]o|di[aá]rio)\s*[:,-]?\s*(.{3,})$/i))) {
        await efeito({ tipo: 'mem', texto: m[1].replace(/[.!]$/, ''), tipo_mem: 'reflexao' }); return 'Reflexão registrada.';
      }
      // agenda elástica
      if (/(reorganiz|organiza) (o |meu )?(dia|agenda)/.test(t)) { var j2 = jx(); if (j2.flex) j2.flex.off = false; var f = aplicarFlex(true); return flexTexto(f) || 'Sem sono registrado hoje ou nada a mudar: mantive os horários.'; }
      if (/(volta|desfaz|mantem) (os )?(horarios|agenda)/.test(t)) { var j3 = jx(); if (j3.flex) { j3.flex.off = true; salvar(); } return 'Voltei os horários originais de hoje.'; }
      // fechamento semanal
      if (/(fechamento|resumo|relatorio) (da |de )?semana|como foi (a|minha) semana/.test(t)) return semana().voz;
      // treino pesado
      if (/\btreino\b.*\b(pesado|intenso|de perna|pernas|inferior)\b|\b(treinei|terminei o treino)\b.*\b(perna|pesado|intenso)/.test(t)) {
        try { M().logGym(hm(), 'ok'); } catch (e) {}
        registrarPosTreino(o, true);
        return 'Treino pesado registrado. Amanhã somo +30 g de carboidrato complexo (batata-doce) no almoço para a recuperação.';
      }
      // lista de compras para o WhatsApp
      if (/lista de compras/.test(t) && /(whats|zap|manda|envia|monta|mostra)/.test(t)) { var lc = listaCompras(); return lc.total ? lc.total + ' itens pendentes, agrupados por corredor. Abra Dietas › Compras e toque em "Enviar no WhatsApp".' : 'Lista de compras em dia.'; }
      // preferência alimentar: "não gosto de brócolis cozido"
      if ((m = o.match(/^(?:eu\s+)?(n[aã]o gosto|odeio|detesto|n[aã]o suporto|n[aã]o curto)\s+(?:de\s+|da\s+|do\s+)?(.{3,})$/i))) {
        var ex = excluirDoCardapio(m[2]);
        await efeito({ tipo: 'mem', texto: 'Não gosta de ' + m[2].replace(/[.!]$/, ''), tipo_mem: 'preferencia' });
        return 'Anotado para sempre: você não gosta de ' + m[2].replace(/[.!]$/, '') + '.' + (ex ? ' Tirei ' + ex.item.toLowerCase() + ' do cardápio de marmitas.' : ' Vou evitar nas sugestões de cardápio.');
      }
    } catch (e) { return 'Não consegui: ' + (e && e.message || e) + '.'; }
    return null;
  }

  /* ======================= LIGAÇÕES COM O APP ======================= */
  var R = window.__rotina;
  if (R) {
    var baseLocal = R.local, baseAi = R.aiTools, baseCall = R.call;
    R.local = async function (q) { var r = await local(q); return r != null ? r : baseLocal(q); };
    R.aiTools = function () { return baseAi().concat(tools); };
    R.call = async function (n, a) { var t = tools.find(function (x) { return x.name === n; }); return t ? t.execute(a || {}) : baseCall(n, a); };
    var baseCtx = R.context;
    R.context = function () {
      var c = baseCtx(); try { var md = metaDinamica(); if (md) c.meta_dinamica_vendas = md.txt; } catch (e) {}
      try { var ab = checkinAberto(); if (ab) c.checkin_aberto = ab.ponto + ' desde ' + ab.hora; } catch (e) {}
      try { var lv = jx().leads.filter(function (l) { return l.status === 'agendada'; }).slice(0, 8); if (lv.length) c.leads_agendados = lv.map(function (l) { return l.cliente + ' · ' + l.plano + ' · ' + (l.instalacao || 'sem data'); }); } catch (e) {}
      try { var f = focoAtivo(); if (f) c.modo_foco_ate = f.ate; } catch (e) {}
      return c;
    };
  }
  // venda sem ponto durante um check-in fica no ponto do check-in
  var baseAdd = M() && M().addSale;
  if (baseAdd) M().addSale = function (o) { o = Object.assign({}, o || {}); if (!o.ponto) { var ab = checkinAberto(); if (ab) o.ponto = ab.ponto; } return baseAdd(o); };
  // treino registrado → detecta se foi pesado (tipo do dia na dieta: "Musculação: inferior")
  var baseGym = M() && M().logGym;
  if (baseGym) M().logGym = function (a, b) { var r = baseGym(a, b); try { if (!jx().posTreino[hoje()]) registrarPosTreino(); } catch (e) {} return r; };
  // sono registrado → agenda elástica
  var baseSleep = M() && M().upsertSleep;
  if (baseSleep) M().upsertSleep = function (a, b, c, d) { var r = baseSleep(a, b, c, d); try { aplicarFlex(true); } catch (e) {} return r; };

  window.__jarvis = { checkin: checkin, checkout: checkout, checkinAberto: checkinAberto, matriz: matriz, metaDinamica: metaDinamica, leadDe: leadDe, registrarLead: registrarLead, atualizarLead: atualizarLead,
    leads: function () { return jx().leads.slice(); }, leadsDaVespera: leadsDaVespera, waLink: waLink, waTexto: waTexto, flexDe: flexDe, aplicarFlex: aplicarFlex, flex: function () { var f = jx().flex; return f && f.date === hoje() ? f : null; },
    flexTexto: flexTexto, foco: foco, focoAtivo: focoAtivo, semana: semana, ajusteHoje: ajusteHoje, calor: calor, listaCompras: listaCompras, frio: frio, partes: partes, local: local, tools: tools,
    cfg: function (k, v) { var c = jx().cfg; if (v === undefined) return k ? c[k] : Object.assign({}, c); c[k] = v; salvar(); return c[k]; },
    pontosConhecidos: function () { return PONTOS.map(function (p) { return p.nome; }); }, registrarPosTreino: registrarPosTreino, tipoTarefa: tipoTarefa };

  if (!noServidor() && M() && M().ask) {
    var ultima = null, baseAsk = M().ask;
    M().ask = function (q) { ultima = { q: String(q || '').slice(0, 500), at: Date.now() }; return baseAsk(q); };
    window.addEventListener('rotina-answer', function (e) {
      if (!ultima || Date.now() - ultima.at > 60000) return; var q = ultima; ultima = null;
      var tk = ''; try { tk = localStorage.getItem('mr-token') || ''; } catch (x) {}
      fetch('/api/memoria', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify({ log: { pergunta: q.q, resposta: String(e.detail && e.detail.t || '').slice(0, 1000), origem: 'app' } }) }).catch(function () {});
    });
  }
  // ao abrir: aplica a agenda elástica do dia (se já houver sono registrado) — só no navegador
  if (location.hostname !== 'minha-rotina.local') setTimeout(function () { try { aplicarFlex(false); } catch (e) {} }, 1200);
})();
