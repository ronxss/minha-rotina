/* Jarvis proativo: avisa antes de você abrir o app (chamado pelo agendador junto com os lembretes).
   - Chuva forte em Uberlândia nas próximas 2 h, em horário de rua (seg. a sáb., 8h–18h, ou com tarefa de
     venda/prospecção hoje): sugere focar nos pontos cobertos.
   - Estoque crítico de marmitas (≤ 2 potes antes do próximo preparo): pergunta se quer pôr os itens na
     lista de compras de hoje (botão na notificação).
   Cada aviso sai uma vez por período. PROACTIVE_VOICE=true também fala na Alexa (Voice Monkey). */
import { getWeather, PONTOS } from './city.js';
import { nowLocal } from './time.js';
import { sendToAlexa } from './alexa.js';

const RUA = /prospec|vend|claro|rua|cliente|visita|panflet/i;

export async function proativo({ pro, estoque, tarefas, agora = nowLocal() }) {
  const out = [], dia = agora.date;
  pro = pro || {};
  for (const k of Object.keys(pro)) if (!k.includes(dia)) delete pro[k]; // só guarda o de hoje

  // 1) chuva forte nas próximas 2 horas
  const deRua = (agora.wd >= 1 && agora.wd <= 6 && agora.h >= 8 && agora.h < 18) || (tarefas || []).some(t => !t.feita && RUA.test(t.titulo));
  const periodo = agora.h < 12 ? 'manha' : 'tarde', kChuva = `chuva:${dia}:${periodo}`;
  if (deRua && !pro[kChuva] && agora.h >= 6 && agora.h < 18 && (!pro.wxAt || Date.now() - pro.wxAt > 10 * 60e3)) {
    pro.wxAt = Date.now();
    try {
      const wx = await getWeather();
      const prox = (wx.chuva.horas || []).slice(0, 3); // agora + 2 h
      const forte = prox.find(h => h.p >= 70 || h.mm >= 2.5);
      if (forte) {
        const cobertos = PONTOS.filter(p => p.tipo === 'centro').map(p => p.curto).join(' e ');
        const quando = forte === prox[0] ? 'agora' : `a partir das ${forte.h}`;
        out.push({ tipo: 'chuva', title: '☔ Chuva forte chegando', tag: 'jarvis-chuva', url: '/',
          body: `Chefe, previsão de chuva forte em Uberlândia ${quando} (${forte.p}%). Sugiro focar nos pontos cobertos hoje: ${cobertos}.`,
          voz: `Chefe, previsão de chuva forte em Uberlândia ${quando}. Sugiro focar nos pontos cobertos hoje, como o ${cobertos}.` });
        pro[kChuva] = Date.now();
      }
    } catch { /* sem clima agora: tenta de novo em 10 min */ }
  }

  // 2) estoque crítico de marmitas
  const kEst = `estoque:${dia}`;
  if (estoque && estoque.alerta && !pro[kEst] && agora.h >= 9 && agora.h < 21) {
    const itens = (estoque.itens || []).slice(0, 3), lista = itens.length > 1 ? itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1] : itens[0] || '';
    const pp = estoque.proximoPreparo;
    out.push({ tipo: 'estoque', title: '🍱 Estoque de marmitas baixo', tag: 'jarvis-estoque', url: '/?tab=marmitas',
      body: `Restam ${estoque.potes} pote(s) para ${estoque.necessarios} refeição(ões) até o preparo de ${pp ? pp.dia : 'domingo'}.` + (lista ? ` Deseja adicionar ${lista} à lista de compras de hoje?` : ''),
      voz: `Estoque de marmitas baixo: restam ${estoque.potes} potes até o preparo de ${pp ? pp.dia : 'domingo'}.`,
      actions: lista ? [{ action: 'add', title: 'Adicionar à lista', url: '/?addCompra=' + encodeURIComponent(itens.join('|')) }, { action: 'ver', title: 'Ver marmitas', url: '/?tab=marmitas' }] : undefined });
    pro[kEst] = Date.now();
  }

  if (out.length && String(process.env.PROACTIVE_VOICE || '').toLowerCase() === 'true') {
    for (const m of out) { try { m.alexa = await sendToAlexa(m.voz); } catch {} }
  }
  return { msgs: out, pro };
}
