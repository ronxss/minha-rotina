/* Partes extras do resumo do dia: marmitas + descongelamento, clima e pontos de venda.
   Este arquivo roda igual no navegador (botão "Ouvir resumo") e no servidor (/api/briefing),
   para que o que a Alexa fala seja o mesmo que aparece no app. */
(function (g) {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var falaHora = function (t) { var p = String(t).split(':').map(Number), H = p[0], M = p[1]; return M === 0 ? H + ' horas' : M === 30 ? H + ' e meia' : H + ' e ' + M; };
  var limpa = function (x) { return String(x).replace(/\s*[+(]\s*/g, ', ').replace(/\)/g, ''); };

  function marmitaParts(dieta, now) {
    if (!dieta || typeof dieta.items !== 'function') return [];
    var its = null;
    try { its = dieta.items(now); } catch (e) { its = null; }
    if (!its || !its.length) return [];
    var mar = its.filter(function (x) { return x.mar && !x.free; });
    var deg = its.find(function (x) { return x.k === 'degelo'; });
    if (!mar.length && !deg) return [];
    var scr = [], voz = [];
    if (mar.length) {
      scr.push('Marmitas de hoje: ' + mar.map(function (x) { return '<b>' + esc(x.h.toLowerCase()) + '</b> (' + esc(x.t) + ') ' + esc(x.x); }).join('; ') + '.');
      voz.push('Suas marmitas de hoje: ' + mar.map(function (x) { return x.h.toLowerCase() + ', ' + limpa(x.x); }).join('; ') + '.');
    }
    if (deg) {
      scr.push('Descongelar às ' + esc(deg.t) + ': ' + esc(deg.x) + '.');
      voz.push('Às ' + falaHora(deg.t) + ', lembre de descongelar: ' + deg.x.replace(/\(([^)]*)\)/g, ', $1') + '.');
    }
    return [{ k: 'degelo', scr: scr.join(' '), voz: voz.join(' ') }];
  }

  function cityParts(c) {
    if (!c) return [];
    var out = [];
    if (c.clima && c.clima.frase) out.push({ k: 'clima', scr: esc(c.clima.frase), voz: c.clima.voz || c.clima.frase });
    if (c.vendas && c.vendas.frase) out.push({ k: 'vendas', scr: esc(c.vendas.frase), voz: c.vendas.voz || c.vendas.frase });
    return out;
  }

  g.__buildExtraParts = function (city, dieta, now) {
    return marmitaParts(dieta, now || new Date()).concat(cityParts(city));
  };
  g.__extraParts = function () { return g.__buildExtraParts(g.__cityData || null, g.__dieta || null, new Date()); };
})(typeof window !== 'undefined' ? window : globalThis);
