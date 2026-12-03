/* Minha Rotina — camada de nuvem.
   - Sincroniza o estado (S do app e st da dieta) com /api/state (Supabase), mantendo o localStorage como cache offline.
   - IA via /api/ai (Anthropic), com o mesmo formato que o app já usava (SAMPLE(prompt,opts) e SAMPLE.json).
   - Ditado por voz com a Web Speech API do navegador.
   - Card "Clima & Ponto de Venda (Claro)" via /api/city-intel.
   - Botão "Enviar para Alexa" via /api/briefing?trigger_alexa=true.
   Carregado no <head>, antes dos scripts do app. */
(function () {
  'use strict';
  var TK = 'mr-token', AT = 'mr-cloud-at', DIRTY = 'mr-dirty', CITY = 'mr-city';
  var ls = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var token = function () { return ls.get(TK) || ''; };
  var headers = function () { var h = { 'Content-Type': 'application/json' }; var t = token(); if (t) h.Authorization = 'Bearer ' + t; return h; };
  var fail = function (code, msg) { var e = new Error(msg || code); e.code = code; return e; };
  function toast(m) { try { if (window.__manha && window.__manha.toast) return window.__manha.toast(m); } catch (e) {} }

  /* ---------------- sincronização ---------------- */
  var applying = false, seq = 0, timer = null, busy = null, lastSnap = null, status = 'local', BASE = 'mr-base';
  function snapshot() {
    var S = window.__manha && window.__manha.getState ? window.__manha.getState() : null;
    var st = window.__dieta && window.__dieta.dump ? window.__dieta.dump() : null;
    return JSON.parse(JSON.stringify({ S: S, st: st }));
  }
  var lastNote = '';
  function setStatus(v, note) {
    status = v; if (note) lastNote = note; else if (v === 'ok') lastNote = '';
    try { window.dispatchEvent(new Event('rotina-change')); } catch (e) {}
    try { if (window.__dieta && window.__dieta.cloud) window.__dieta.cloud(v === 'ok' ? 'conta' : v === 'offline' ? 'offline' : 'local'); } catch (e) {}
    var tag = $('cloudTag'); if (!tag) return;
    tag.className = 'pill ' + (v === 'ok' ? 'good' : v === 'offline' || v === 'auth' ? 'warn' : '');
    tag.textContent = v === 'ok' ? 'sincronizado' : v === 'offline' ? 'sem conexão' : v === 'auth' ? 'chave inválida' : v === 'sync' ? 'sincronizando…' : 'só neste aparelho';
    if (note) { var n = $('cloudNote'); if (n) n.textContent = note; }
  }
  function errNote(e) {
    if (e && e.code === 'not_granted') return 'A chave não confere com o APP_TOKEN cadastrado na Vercel.';
    var m = (e && e.message) || String(e);
    if (e && /^http_/.test(e.code)) return 'Erro do servidor (' + e.code.slice(5) + '): ' + m;
    return 'Sem resposta do servidor: ' + m + '. Confira a internet.';
  }
  /* base = último estado que este aparelho e a nuvem tinham em comum (para juntar mudanças dos dois lados) */
  function getBase() { try { return JSON.parse(ls.get(BASE) || 'null'); } catch (e) { return null; } }
  function setBase(d, at) { ls.set(BASE, JSON.stringify(d || null)); ls.set(AT, at || ''); }
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  var isObj = function (o) { return o && typeof o === 'object' && !Array.isArray(o); };
  function keyOf(x) { return isObj(x) ? (x.id != null ? 'id:' + x.id : x.date != null && 'wake' in x ? 'd:' + x.date : null) : null; }
  /* junção de 3 vias: o que só um lado mudou é mantido; se os dois mudaram o mesmo valor, vale o deste aparelho.
     Listas com id (tarefas, lançamentos, vendas, noites de sono) são juntadas item a item. */
  function merge3(base, loc, rem) {
    if (same(loc, base)) return rem;
    if (same(rem, base) || same(loc, rem)) return loc;
    if (Array.isArray(loc) && Array.isArray(rem)) {
      if (!loc.concat(rem).every(keyOf)) return loc;
      var bm = {}, lm = {}, rm = {}, out = [], seen = {};
      (Array.isArray(base) ? base : []).forEach(function (x) { if (keyOf(x)) bm[keyOf(x)] = x; });
      loc.forEach(function (x) { lm[keyOf(x)] = x; }); rem.forEach(function (x) { rm[keyOf(x)] = x; });
      var put = function (k) {
        if (seen[k]) return; seen[k] = 1; var bx = bm[k], lx = lm[k], rx = rm[k];
        if (lx && rx) out.push(merge3(bx, lx, rx));
        else if (lx) { if (!bx || !same(bx, lx)) out.push(lx); }   // apagado na nuvem e intacto aqui: apaga
        else if (rx) { if (!bx || !same(bx, rx)) out.push(rx); }   // apagado aqui e intacto na nuvem: apaga
      };
      loc.forEach(function (x) { put(keyOf(x)); }); rem.forEach(function (x) { put(keyOf(x)); });
      return out;
    }
    if (isObj(loc) && isObj(rem)) {
      var b = isObj(base) ? base : {}, o = {};
      Object.keys(loc).concat(Object.keys(rem)).forEach(function (k) { if (k in o) return; var v = merge3(b[k], loc[k], rem[k]); if (v !== undefined) o[k] = v; });
      return o;
    }
    return loc;
  }
  function apply(d) {
    if (!d) return;
    applying = true;
    try {
      var cur = snapshot();
      if (d.S && window.__manha && !same(d.S, cur.S)) window.__manha.setState(d.S);
      if (d.st && window.__dieta && !same(d.st, cur.st)) window.__dieta.load(d.st);
    } finally { applying = false; }
    lastSnap = JSON.stringify(snapshot());
  }
  /* identificador deste aparelho: o aviso de tempo real que ele mesmo causou é ignorado */
  function cliente() { var c = ls.get('mr-cliente'); if (!c) { c = Math.random().toString(36).slice(2, 12); ls.set('mr-cliente', c); } return c; }
  async function api(path, opts) {
    var r = await fetch(path, Object.assign({ headers: headers(), cache: 'no-store' }, opts || {}));
    if (r.status === 401) throw fail('not_granted');
    if (r.status === 429) throw fail('rate_limited');
    if (!r.ok) { var t = ''; try { t = (await r.json()).error || ''; } catch (e) {} throw fail('http_' + r.status, t); }
    return r;
  }
  async function push(tries) {
    timer = null; tries = tries || 0;
    if (!token()) { setStatus('local'); return; }
    var snap = snapshot(); if (!snap.S) return;
    var str = JSON.stringify(snap);
    if (str === lastSnap) { ls.del(DIRTY); return; }
    var mySeq = seq; setStatus('sync');
    try {
      var r = await fetch('/api/state', { method: 'POST', headers: headers(), cache: 'no-store', body: JSON.stringify({ data: snap, base_at: ls.get(AT) || null, cliente: cliente() }) });
      if (r.status === 409 && tries < 3) {
        // a nuvem mudou (Alexa, Sleep Cycle ou outro aparelho): junta as duas versões e envia de novo
        var j = await r.json();
        var merged = merge3(getBase(), snap, j.data || {});
        setBase(j.data, j.updated_at);
        apply(merged); lastSnap = null; seq++;
        return push(tries + 1);
      }
      if (r.status === 401) throw fail('not_granted');
      if (!r.ok) { var t = ''; try { t = (await r.json()).error || ''; } catch (e) {} throw fail('http_' + r.status, t); }
      var res = await r.json();
      setBase(res.data, res.updated_at);
      if (mySeq === seq) { ls.del(DIRTY); apply(res.data); }
      else lastSnap = str;
      setStatus('ok');
    } catch (e) { setStatus(e.code === 'not_granted' ? 'auth' : 'offline', errNote(e)); }
  }
  async function pull() {
    if (!token()) { setStatus('local'); return; }
    setStatus('sync');
    try {
      var r = await (await api('/api/state')).json();
      if (!r.data || !r.data.S) return push(); // nuvem vazia: sobe o que está no aparelho
      if (!ls.get(AT)) {
        // aparelho que nunca sincronizou: a nuvem vale (evita apagar dados com um app recém-instalado)
        setBase(r.data, r.updated_at); apply(r.data); ls.del(DIRTY); setStatus('ok'); return;
      }
      if (r.updated_at !== ls.get(AT)) {
        if (ls.get(DIRTY)) { var merged = merge3(getBase(), snapshot(), r.data); setBase(r.data, r.updated_at); apply(merged); lastSnap = null; return push(); }
        setBase(r.data, r.updated_at); apply(r.data);
      } else if (ls.get(DIRTY)) return push();
      setStatus('ok');
    } catch (e) { setStatus(e.code === 'not_granted' ? 'auth' : 'offline', errNote(e)); }
  }
  function sync() { if (busy) return busy; busy = pull().finally(function () { busy = null; }); return busy; }
  async function flush() { clearTimeout(timer); timer = null; if (ls.get(DIRTY)) await push(); }

  window.__cloud = {
    merge3: merge3,
    dirty: function () { if (applying) return; seq++; ls.set(DIRTY, '1'); clearTimeout(timer); timer = setTimeout(push, 1500); },
    sync: sync, flush: flush, status: function () { return status; }, note: function () { return lastNote; },
    connect: function (tok) { tok = String(tok || '').trim(); if (tok) ls.set(TK, tok); else ls.del(TK); lastSnap = null; ls.del(AT); return sync(); },
    hasToken: function () { return !!token(); },
    cliente: cliente
  };

  /* ---------------- IA (/api/ai) ---------------- */
  async function streamText(body, opts) {
    opts = opts || {};
    var r;
    try { r = await api('/api/ai', { method: 'POST', body: JSON.stringify(Object.assign({ stream: true }, body)), signal: opts.signal }); }
    catch (e) { if (e && e.name === 'AbortError') throw fail('cancelled'); throw e; }
    var text = '';
    if (!r.body || !r.body.getReader) { text = await r.text(); if (opts.onText) opts.onText({ text: text }); return text; }
    var rd = r.body.getReader(), dec = new TextDecoder();
    try {
      for (;;) { var x = await rd.read(); if (x.done) break; text += dec.decode(x.value, { stream: true }); if (opts.onText) opts.onText({ text: text }); }
    } catch (e) { if (e && e.name === 'AbortError') throw fail('cancelled'); throw e; }
    if (text.indexOf('\u0000ERRO:') >= 0) throw fail(text.indexOf('rate_limited') >= 0 ? 'rate_limited' : 'error');
    return text;
  }
  function parseJSON(text) {
    var t = String(text || '').replace(/```(?:json)?/gi, '');
    var a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b <= a) throw fail('invalid_json');
    try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { throw fail('invalid_json'); }
  }
  async function sample(prompt, opts) {
    opts = opts || {};
    var tools = Array.isArray(opts.tools) ? opts.tools : null;
    if (!tools) return { text: await streamText({ messages: [{ role: 'user', content: prompt }], max_tokens: 1024 }, opts) };
    var defs = tools.map(function (t) { return { name: t.name, description: t.description, input_schema: t.inputSchema }; });
    var messages = [{ role: 'user', content: prompt }];
    for (var i = 0; i < 6; i++) {
      var r;
      try { r = await (await api('/api/ai', { method: 'POST', body: JSON.stringify({ messages: messages, tools: defs, max_tokens: 1024 }), signal: opts.signal })).json(); }
      catch (e) { if (e && e.name === 'AbortError') throw fail('cancelled'); throw e; }
      var blocks = Array.isArray(r.content) ? r.content : [];
      var text = blocks.filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('\n\n');
      if (r.stop_reason !== 'tool_use') return { text: text };
      messages.push({ role: 'assistant', content: blocks });
      var results = [];
      for (var k = 0; k < blocks.length; k++) {
        var b = blocks[k]; if (b.type !== 'tool_use') continue;
        var tool = tools.find(function (t) { return t.name === b.name; });
        try {
          if (!tool) throw new Error('ferramenta desconhecida');
          var out = await tool.execute(b.input || {});
          results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out) });
        } catch (e) { results.push({ type: 'tool_result', tool_use_id: b.id, content: String((e && e.message) || e), is_error: true }); }
      }
      messages.push({ role: 'user', content: results });
    }
    return { text: '' };
  }
  sample.json = async function (prompt, opts) {
    var text = await streamText({ messages: [{ role: 'user', content: prompt }], max_tokens: 8000 }, opts);
    return parseJSON(text);
  };

  /* ---------------- ditado (Web Speech API) ---------------- */
  function dictation() {
    var R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return null;
    var rec = null, cb = { p: function () {}, f: function () {}, s: function () {} };
    return {
      onPartial: function (f) { cb.p = f; }, onFinal: function (f) { cb.f = f; }, onState: function (f) { cb.s = f; },
      start: function () {
        return new Promise(function (res, rej) {
          rec = new R(); rec.lang = 'pt-BR'; rec.interimResults = true; rec.continuous = true;
          rec.onstart = function () { cb.s({ state: 'listening' }); res(); };
          rec.onresult = function (e) {
            var interim = '';
            for (var i = e.resultIndex; i < e.results.length; i++) { var r = e.results[i]; if (r.isFinal) cb.f({ text: r[0].transcript }); else interim += r[0].transcript; }
            if (interim) cb.p({ text: interim });
          };
          rec.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') rej(fail('not_granted')); };
          rec.onend = function () { cb.s({ state: 'idle' }); };
          try { rec.start(); } catch (err) { rej(err); }
        });
      },
      stop: function () { try { if (rec) rec.stop(); } catch (e) {} return Promise.resolve(); }
    };
  }

  window.__caps = { sample: sample, tools: true, dictation: dictation };

  /* ---------------- clima e pontos de venda ---------------- */
  try { var c0 = JSON.parse(ls.get(CITY) || 'null'); if (c0 && Date.now() - (c0._t || 0) < 3 * 3600e3) window.__cityData = c0; } catch (e) {}
  function renderCity(c, err) {
    var body = $('cityBody'), tag = $('cityTag'); if (!body) return;
    if (!c) { tag.className = 'pill warn'; tag.textContent = 'indisponível'; body.innerHTML = '<div class="muted small">' + esc(err || 'Não consegui buscar agora.') + '</div>'; return; }
    var cl = c.clima || {}, v = c.vendas || {}, ch = cl.chuva || {};
    tag.className = 'pill ' + (ch.max_prob >= 60 ? 'warn' : v.dia && v.dia.destaque ? 'good' : '');
    tag.textContent = ch.max_prob >= 60 ? 'risco de chuva' : v.dia && v.dia.destaque ? v.dia.rotulo : 'atualizado ' + (c.hora || '');
    var bars = (ch.horas || []).map(function (h) {
      return '<div class="b" title="' + esc(h.h) + ': ' + h.p + '%"><span class="bv">' + (h.p >= 30 ? h.p + '%' : '') + '</span><i style="height:' + Math.max(3, Math.round(h.p / 100 * 56)) + 'px"></i></div>';
    }).join('');
    var labels = (ch.horas || []).map(function (h) { return '<span>' + esc(h.h.slice(0, 2)) + 'h</span>'; }).join('');
    var top = (v.top || []).map(function (p, i) {
      return '<div class="it"><span class="pill ' + (i ? '' : 'accent') + '">' + (i + 1) + 'º</span><span class="d">' + esc(p.nome) + '<br><span class="small muted">' + esc(p.detalhe || '') + '</span></span>' +
        '<a class="btn ghost sm" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + p.lat + ',' + p.lon + '">Mapa</a></div>';
    }).join('');
    body.innerHTML =
      '<div class="kpis"><div class="kpi"><div class="l">Agora</div><div class="v">' + (cl.temp != null ? Math.round(cl.temp) + '°C' : '—') + '</div></div>' +
      '<div class="kpi"><div class="l">Máx / mín</div><div class="v">' + (cl.max != null ? Math.round(cl.max) + '° / ' + Math.round(cl.min) + '°' : '—') + '</div></div>' +
      '<div class="kpi"><div class="l">Chuva (8 h)</div><div class="v ' + (ch.max_prob >= 60 ? 'neg' : '') + '">' + (ch.max_prob != null ? ch.max_prob + '%' : '—') + '</div></div></div>' +
      (cl.frase ? '<div class="small">' + esc(cl.frase) + '</div>' : cl.erro ? '<div class="small muted">Clima indisponível agora (' + esc(cl.erro) + '). Toque em "Atualizar agora" daqui a pouco.</div>' : '') +
      (bars ? '<div><div class="small muted" style="margin-bottom:6px">Chance de chuva nas próximas 8 horas</div><div class="bars">' + bars + '</div><div class="bars-l">' + labels + '</div></div>' : '') +
      '<div class="small muted">Onde há mais movimento agora para vender Claro' + (v.fonte === 'tomtom' ? ' (trânsito ao vivo, TomTom)' : ' (estimativa por horário — configure a TomTom para dados ao vivo)') + '</div>' +
      '<div class="list">' + (top || '<div class="muted small">Sem dados de movimento.</div>') + '</div>' +
      (v.frase ? '<div class="small">' + esc(v.frase) + '</div>' : '');
  }
  var cityBusy = false;
  async function loadCity(force) {
    if (cityBusy) return; cityBusy = true;
    try {
      var r = await fetch('/api/city-intel' + (force ? '?fresh=1' : ''), { cache: force ? 'no-store' : 'default' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var c = await r.json(); c._t = Date.now(); window.__cityData = c; ls.set(CITY, JSON.stringify(c));
      renderCity(c);
      try { window.__manha && window.__manha.refresh(); } catch (e) {}
    } catch (e) { if (window.__cityData) renderCity(window.__cityData); else renderCity(null, 'Sem conexão com o serviço de clima agora.'); }
    finally { cityBusy = false; }
  }

  /* ---------------- Alexa ---------------- */
  async function sendAlexa(btn) {
    if (!token()) { toast('Configure a chave em Ajustes › Nuvem e Alexa'); return; }
    var old = btn ? btn.disabled : false; if (btn) btn.disabled = true;
    toast('Enviando o resumo para a Alexa…');
    try {
      await flush();
      var r = await (await api('/api/briefing?trigger_alexa=true', { method: 'GET' })).json();
      toast(r.alexa && r.alexa.ok ? 'Enviado ao Voice Monkey: o aparelho Alexa configurado nele vai falar o resumo.' : 'Resumo gerado, mas a Alexa não respondeu: ' + ((r.alexa && r.alexa.error) || 'confira o Voice Monkey'));
    } catch (e) { toast(e.code === 'not_granted' ? 'Chave de acesso inválida.' : 'Não consegui enviar: ' + ((e && e.message) || 'erro desconhecido')); }
    finally { if (btn) btn.disabled = old; }
  }

  /* ---------------- início ---------------- */
  function boot() {
    var ti = $('cloudToken'); if (ti) ti.value = token();
    var bs = $('cloudSave'); if (bs) bs.onclick = function () { var v = ($('cloudToken').value || '').trim(); if (v) ls.set(TK, v); else ls.del(TK); lastSnap = null; ls.del(AT); sync().then(function () { toast(status === 'ok' ? 'Nuvem conectada' : status === 'auth' ? 'Chave inválida' : 'Sem conexão com a nuvem agora'); }); };
    var bn = $('cloudNow'); if (bn) bn.onclick = function () { sync().then(function () { toast(status === 'ok' ? 'Sincronizado' : 'Não sincronizou: ' + ($('cloudTag') || {}).textContent); }); };
    var ab = $('alexaBtn'); if (ab) ab.onclick = function () { sendAlexa(ab); };
    var at = $('alexaTest'); if (at) at.onclick = function () { sendAlexa(at); };
    var cr = $('cityRefresh'); if (cr) cr.onclick = function () { loadCity(true); };
    if (window.__cityData) renderCity(window.__cityData);
    setStatus(token() ? 'sync' : 'local');
    sync(); loadCity(false);
    setInterval(function () { if (document.visibilityState === 'visible') sync(); }, 5 * 60e3);
    setInterval(function () { if (document.visibilityState === 'visible') loadCity(false); }, 15 * 60e3);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { sync(); loadCity(false); } else flush(); });
    window.addEventListener('online', function () { sync(); });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
  }
  if (document.readyState === 'complete') boot(); else window.addEventListener('load', boot);
})();
