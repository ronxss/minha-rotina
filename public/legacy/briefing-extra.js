/* Partes extras do resumo: marmitas do dia, descongelar, ponto, água, clima e pontos de venda.
   Roda igual no navegador ("Ouvir resumo") e no servidor (/api/briefing). O app escolhe quais
   partes falar conforme o horário (manhã, tarde, noite). */
(function (g) {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var falaHora = function (t) { var p = String(t).split(':').map(Number), H = p[0], M = p[1]; return M === 0 ? H + ' horas' : M === 30 ? H + ' e meia' : H + ' e ' + M; };
  var limpa = function (x) { return String(x).replace(/\s*[+(]\s*/g, ', ').replace(/\)/g, ''); };

  function dietaParts(dieta, now) {
    if (!dieta || typeof dieta.items !== 'function') return [];
    var out = [], its = null;
    try { its = dieta.items(now); } catch (e) { its = null; }
    if (its && its.length) {
      var mar = its.filter(function (x) { return x.mar && !x.free; });
      if (mar.length) out.push({ k: 'marmitas',
        scr: 'Marmitas de hoje: ' + mar.map(function (x) { return '<b>' + esc(x.h.toLowerCase()) + '</b> (' + esc(x.t) + ') ' + esc(x.x); }).join('; ') + '.',
        voz: 'Suas marmitas de hoje: ' + mar.map(function (x) { return x.h.toLowerCase() + ', ' + limpa(x.x); }).join('; ') + '.' });
      var deg = its.find(function (x) { return x.k === 'degelo'; });
      var n = 0; try { n = dieta.thaw ? dieta.thaw(now) : 0; } catch (e) {}
      if (deg || n) out.push({ k: 'degelo',
        scr: 'Hoje à noite' + (deg ? ' (' + esc(deg.t) + ')' : '') + ': passe <b>' + n + ' pote' + (n > 1 ? 's' : '') + '</b> do freezer para a geladeira, para as marmitas de amanhã.',
        voz: 'Antes de dormir' + (deg ? ', às ' + falaHora(deg.t) : '') + ', passe ' + n + ' pote' + (n > 1 ? 's' : '') + ' do freezer para a geladeira, para as marmitas de amanhã.' });
    }
    try {
      var sk = dieta.stock ? dieta.stock(now) : null;
      if (sk && sk.alerta) out.push({ k: 'estoque',
        scr: 'Estoque de marmitas: <b>' + sk.potes + ' pote' + (sk.potes !== 1 ? 's' : '') + '</b> prontos e ' + sk.necessarios + ' refeições até o preparo de ' + esc(sk.proximoPreparo.dia) + '.',
        voz: 'Atenção ao estoque de marmitas: restam ' + sk.potes + ' pote' + (sk.potes !== 1 ? 's' : '') + ' e ainda faltam ' + sk.necessarios + ' refeições até o próximo preparo.' });
    } catch (e) {}
    try {
      var w = dieta.water ? dieta.water(now) : null;
      if (w && w.meta) {
        var falta = Math.max(0, w.meta - w.copos);
        out.push({ k: 'agua',
          scr: falta ? 'Água: <b>' + w.copos + ' de ' + w.meta + '</b> copos' + (w.recuperacao ? ' (meta +500 ml, modo recuperação)' : '') + '. Faltam ' + falta + ' (cerca de ' + (falta * 0.25).toFixed(2).replace('.', ',').replace(/,?0+$/, '') + ' L).' : 'Água: meta do dia cumprida (' + w.copos + ' copos).',
          voz: falta ? 'Você bebeu ' + w.copos + ' de ' + w.meta + ' copos de água. Faltam ' + falta + ' copos.' : 'Você já cumpriu a meta de água de hoje.' });
      }
    } catch (e) {}
    return out;
  }

  function pontoParts(ponto) {
    if (!ponto || typeof ponto.info !== 'function') return [];
    var i = null; try { i = ponto.info(); } catch (e) { return []; }
    if (!i || !i.entrada) return [];
    if (i.saida_registrada) return [{ k: 'ponto', scr: 'Ponto: jornada encerrada às <b>' + esc(i.saida_registrada) + '</b>.', voz: 'Sua jornada de hoje foi encerrada às ' + falaHora(i.saida_registrada) + '.' }];
    var sit = i.situacao ? ' ' + i.situacao + '.' : '';
    return [{ k: 'ponto',
      scr: 'Ponto: entrada às ' + esc(i.entrada) + (i.saida_prevista ? '; saída prevista às <b>' + esc(i.saida_prevista) + '</b>.' : '.') + esc(sit),
      voz: 'Você bateu o ponto às ' + falaHora(i.entrada) + (i.saida_prevista ? ' e a saída prevista é às ' + falaHora(i.saida_prevista.slice(0, 5)) : '') + '.' + sit }];
  }

  function cityParts(c) {
    if (!c) return [];
    var out = [];
    if (c.clima && c.clima.frase) out.push({ k: 'clima', scr: esc(c.clima.frase), voz: c.clima.voz || c.clima.frase, alerta: !!(c.clima.chuva && c.clima.chuva.max_prob >= 40) });
    if (c.vendas && c.vendas.frase) out.push({ k: 'vendas', scr: esc(c.vendas.frase), voz: c.vendas.voz || c.vendas.frase });
    return out;
  }

  g.__buildExtraParts = function (city, dieta, now, ponto) {
    return dietaParts(dieta, now || new Date()).concat(pontoParts(ponto), cityParts(city));
  };
  g.__extraParts = function () { return g.__buildExtraParts(g.__cityData || null, g.__dieta || null, new Date(), g.__pontoApi || null); };
})(typeof window !== 'undefined' ? window : globalThis);
