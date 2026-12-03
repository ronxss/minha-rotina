/* Tabela de alimentos do app (valores aproximados por 100 g/ml, base TACO/IBGE e rótulos comuns) para estimar
   macros sem IA: "2 fatias de pizza e 1 lata de refrigerante" → soma das porções reconhecidas.
   Cada item: [padrão, nome, kcal, prot, carb, gord (por 100 g), porção padrão em g, unidade da porção]. */
(function () {
  'use strict';
  var A = [
    [/paes? de queijo/, 'pão de queijo', 363, 5, 34, 24, 40, 'unidade'],
    [/pizza/, 'pizza', 272, 11.5, 31, 11.5, 110, 'fatia'],
    [/x-?tudo|x-?bacon|x-?salada|x-?burg|hamburguer|sanduiche|lanche natural|cachorro.?quente|hot.?dog/, 'sanduíche', 250, 12.5, 25, 11.5, 200, 'unidade'],
    [/esfiha|esfirra/, 'esfiha', 280, 11, 35, 10, 80, 'unidade'],
    [/coxinha|kibe|quibe|risole|enroladinho|salgado/, 'salgado frito', 290, 9, 32, 14, 110, 'unidade'],
    [/pastel|pasteis/, 'pastel', 310, 7, 30, 18, 100, 'unidade'],
    [/caldo de cana|garapa/, 'caldo de cana', 60, 0.2, 15, 0, 300, 'copo'],
    [/feijoada/, 'feijoada', 140, 9, 8, 8, 250, 'concha'],
    [/strogonoff|estrogonofe/, 'strogonoff', 160, 13, 5, 10, 200, 'porção'],
    [/lasanha/, 'lasanha', 160, 9, 15, 7, 250, 'pedaço'],
    [/yakisoba|yakissoba/, 'yakisoba', 120, 6, 15, 4, 400, 'porção'],
    [/sushi|sashimi|temaki|hot roll|uramaki/, 'sushi', 150, 5, 28, 2, 30, 'peça'],
    [/marmitex|prato feito|\bpf\b|self.?service|comida de restaurante|quentinha/, 'prato feito', 160, 8, 20, 5.5, 500, 'prato'],
    [/macarrao|macarronada|espaguete|massa|nhoque/, 'macarrão', 135, 4.5, 22, 3.5, 220, 'prato'],
    [/arroz/, 'arroz', 128, 2.5, 28, 0.2, 150, 'porção'],
    [/feijao|feijoes/, 'feijão', 76, 4.8, 13.6, 0.5, 100, 'concha'],
    [/picanha|churrasco|costela|maminha|fraldinha/, 'carne de churrasco', 289, 25, 0, 21, 150, 'porção'],
    [/linguica|salsicha/, 'linguiça', 296, 16, 1, 25, 60, 'gomo'],
    [/carne moida|patinho moido/, 'carne moída', 212, 26, 0, 11, 120, 'porção'],
    [/bife|carne|alcatra|coxao|acem|patinho/, 'carne bovina', 219, 32, 0, 9, 120, 'bife'],
    [/frango frito|asinha|coxinha da asa|sobrecoxa frita/, 'frango frito', 260, 25, 5, 15, 120, 'pedaço'],
    [/frango|peito|file de frango|sobrecoxa/, 'frango', 159, 32, 0, 2.5, 120, 'filé'],
    [/peixe|tilapia|salmao|merluza|sardinha|atum/, 'peixe', 150, 25, 0, 5, 120, 'filé'],
    [/ovo frito|ovos fritos/, 'ovo frito', 240, 15.6, 1.2, 18.6, 50, 'unidade'],
    [/ovo|ovos|omelete/, 'ovo', 146, 13, 0.6, 9.5, 50, 'unidade'],
    [/batata frita|fritas/, 'batata frita', 274, 3.4, 35, 14, 150, 'porção'],
    [/pure|batata/, 'batata', 75, 1.5, 13, 2, 150, 'porção'],
    [/cuscuz/, 'cuscuz', 113, 2.2, 25, 0.7, 150, 'porção'],
    [/tapioca/, 'tapioca', 240, 0.5, 60, 0, 70, 'unidade'],
    [/(pao|paes) frances|paozinho|paezinhos|pao de sal/, 'pão francês', 300, 8, 58.6, 3.1, 50, 'unidade'],
    [/(pao|paes) de forma|torradas?|(pao|paes) integra/, 'pão de forma', 253, 12, 44, 2.7, 25, 'fatia'],
    [/\bpao|\bpaes/, 'pão', 300, 8, 58.6, 3.1, 50, 'unidade'],
    [/bolo/, 'bolo', 330, 5, 50, 12, 60, 'fatia'],
    [/brigadeiro|docinho/, 'brigadeiro', 410, 4, 62, 16, 20, 'unidade'],
    [/pudim/, 'pudim', 245, 5.5, 40, 7, 100, 'fatia'],
    [/sorvete|picole|acai/, 'sorvete/açaí', 160, 2.5, 24, 6, 200, 'porção'],
    [/chocolate|bombom/, 'chocolate', 540, 5, 60, 30, 25, 'barra'],
    [/biscoito recheado|bolacha recheada|cookie/, 'biscoito recheado', 470, 5, 70, 19, 15, 'unidade'],
    [/biscoito|bolacha|cream cracker/, 'biscoito', 430, 10, 68, 14, 8, 'unidade'],
    [/pipoca/, 'pipoca', 400, 9, 60, 14, 30, 'saco'],
    [/amendoim|castanha|nozes|amendoa/, 'castanhas', 590, 20, 20, 49, 30, 'punhado'],
    [/whey/, 'whey', 400, 80, 8, 6, 30, 'dose'],
    [/mucarela|queijo/, 'queijo', 330, 22.6, 3, 25, 20, 'fatia'],
    [/presunto|peito de peru/, 'presunto', 94, 14, 2, 2.7, 15, 'fatia'],
    [/iogurte grego/, 'iogurte grego', 120, 6, 13, 5, 100, 'pote'],
    [/iogurte|coalhada/, 'iogurte', 70, 3.5, 9, 2.5, 170, 'pote'],
    [/leite/, 'leite', 61, 3.2, 4.7, 3.3, 200, 'copo'],
    [/refrigerante|coca|guarana|fanta|sprite|soda/, 'refrigerante', 42, 0, 10.6, 0, 350, 'lata'],
    [/cerveja|chopp?/, 'cerveja', 41, 0.3, 3.3, 0, 350, 'lata'],
    [/suco/, 'suco', 50, 0.4, 12, 0.1, 250, 'copo'],
    [/cafe com leite|cappuccino/, 'café com leite', 50, 2.5, 6, 1.6, 200, 'xícara'],
    [/cafe|cha\b/, 'café/chá', 2, 0.1, 0.3, 0, 100, 'xícara'],
    [/banana/, 'banana', 98, 1.3, 26, 0.1, 86, 'unidade'],
    [/maca|pera|goiaba/, 'maçã', 56, 0.3, 15, 0, 130, 'unidade'],
    [/laranja|tangerina|mexerica/, 'laranja', 37, 1, 8.9, 0.1, 180, 'unidade'],
    [/mamao|melao|melancia|abacaxi|manga|uva|morango|fruta/, 'fruta', 45, 0.6, 11, 0.2, 150, 'porção'],
    [/salada|alface|tomate|legume|verdura|cenoura|brocolis|abobrinha|pepino/, 'salada/legumes', 25, 1.3, 4, 0.3, 80, 'porção'],
    [/farofa/, 'farofa', 400, 2, 70, 12, 30, 'colher'],
    [/acucar/, 'açúcar', 387, 0, 100, 0, 5, 'colher'],
    [/azeite|oleo|manteiga|margarina/, 'gordura', 880, 0, 0, 99, 8, 'colher'],
  ];
  var PRATO = /^(pizza|sanduíche|esfiha|feijoada|strogonoff|lasanha|yakisoba|sushi|prato feito|macarrão)$/;
  var ACOMP = /^(arroz|feijão|carne bovina|carne moída|frango|peixe|salada\/legumes|batata|ovo|queijo|presunto|farofa|gordura|linguiça)$/;
  var NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, meio: 0.5, meia: 0.5 };
  var plain = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var UN = { lata: 350, latinha: 350, garrafa: 600, long: 355, copo: 250, xicara: 200, caneca: 300, concha: 100, colher: 15, colherada: 15, escumadeira: 80, prato: null, fatia: null, pedaco: null, unidade: null, porcao: null, bola: 60, punhado: 30 };

  function estimar(texto) {
    var t = plain(texto), partes = t.split(/\s*(?:,|;|\+|\s+e\s+|\s+com\s+|\s+mais\s+)\s*/).filter(Boolean);
    var tot = [0, 0, 0, 0], ok = [], nao = [], temPrato = false;
    partes.forEach(function (p) { for (var i = 0; i < A.length; i++) if (A[i][0].test(p)) { if (PRATO.test(A[i][1])) temPrato = true; break; } });
    partes.forEach(function (p) {
      var item = null;
      for (var i = 0; i < A.length; i++) if (A[i][0].test(p)) { item = A[i]; break; }
      if (!item) { if (p.replace(/\b(de|do|da|um|uma|o|a|os|as)\b/g, '').trim().length > 2) nao.push(p); return; }
      if (temPrato && ACOMP.test(item[1]) && !/\d/.test(p)) { ok.push(item[1] + ' (incluído no prato)'); return; }
      var m, q = 1, g = null;
      if ((m = p.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|gramas?|ml|l|litros?)\b/))) {
        var v = parseFloat(m[1].replace(',', '.')); g = /^k|^l/.test(m[2]) ? v * 1000 : v;
      } else {
        if ((m = p.match(/^(\d+(?:[.,]\d+)?|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|meio|meia)\b/))) q = /\d/.test(m[1]) ? parseFloat(m[1].replace(',', '.')) : NUM[m[1]];
        var u = (p.match(/\b(latinha|lata|garrafa|long|copo|xicara|caneca|concha|colherada|colher|escumadeira|bola|punhado)s?\b/) || [])[1];
        var base = u && UN[u] ? UN[u] : item[6];
        if (/\b(grande|cheio|cheia|bem servid[oa])\b/.test(p)) base *= 1.4; else if (/\b(pequen[oa]|meia porcao)\b/.test(p)) base *= 0.6;
        g = q * base;
      }
      var f = g / 100;
      for (var k = 0; k < 4; k++) tot[k] += item[k + 2] * f;
      ok.push((q !== 1 && !/\d+\s*(g|ml)/.test(p) ? q + '× ' : '') + item[1] + ' (' + Math.round(g) + (/refriger|cerveja|suco|leite|caf|caldo/.test(item[1]) ? ' ml' : ' g') + ')');
    });
    if (!ok.length) return null;
    return { kcal: Math.round(tot[0]), prot: Math.round(tot[1]), carb: Math.round(tot[2]), gord: Math.round(tot[3]),
      porcao: ok.join(', ') + (nao.length ? ' · não reconheci: ' + nao.join(', ') : ''), fonte: 'tabela', naoReconhecidos: nao };
  }
  window.__alimentos = { estimar: estimar };
})();
