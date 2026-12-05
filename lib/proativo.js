/* Jarvis proativo: avisa antes de você abrir o app (chamado pelo agendador junto com os lembretes).
   - Chuva forte em Uberlândia nas próximas 2 h, em horário de rua (seg. a sáb., 8h–18h, ou com tarefa de
     venda/prospecção hoje): sugere focar nos pontos cobertos.
   - Estoque crítico de marmitas (≤ 2 potes antes do próximo preparo): pergunta se quer pôr os itens na
     lista de compras de hoje (botão na notificação).
   - Leads de instalação: na véspera (18h, ajustável), push com a mensagem pronta para o WhatsApp do cliente.
   - Fechamento semanal: domingo à noite (20h, ajustável), push + Alexa/Fire Stick fala ~30 s + aviso na TV.
   - Simulação de amanhecer: N min antes do alarme (Ajustes › Jarvis), as luzes do quarto acendem de 0 a 100% em 2700 K.
   Cada aviso sai uma vez por período. PROACTIVE_VOICE=true também fala na Alexa (Voice Monkey). */
import { getWeather, PONTOS } from './city.js';
import { nowLocal } from './time.js';
import { sendToAlexa } from './alexa.js';
import { amanhecer } from './casa.js';
import { salvarAviso } from './aviso.js';

const RUA = /prospec|vend|claro|rua|cliente|visita|panflet/i;

export async function proativo({ pro, estoque, tarefas, jarvis = null, agora = nowLocal() }) {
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

  const J = jarvis || {}, cfg = J.cfg || {}, hmAgora = `${String(agora.h).padStart(2, '0')}:${String(agora.mi).padStart(2, '0')}`;
  const minAgora = agora.h * 60 + agora.mi, toMin = t => { const p = String(t || '').split(':'); return +p[0] * 60 + +p[1]; };

  // 3) leads: véspera da instalação → mensagem pronta para o WhatsApp do cliente
  for (const l of J.leads || []) {
    const k = `lead:${l.id}:${dia}`;
    if (pro[k] || hmAgora < (cfg.leadHora || '18:00') || agora.h >= 22) continue;
    out.push({ tipo: 'lead', title: `📲 Confirmar instalação: ${l.cliente}`, tag: 'jarvis-lead-' + l.id, url: l.link,
      body: `Amanhã: ${l.plano}${l.turno ? ' (' + l.turno + ')' : ''}${l.endereco ? ', ' + l.endereco : ''}. Toque para abrir o WhatsApp com a mensagem pronta e blindar a comissão.`,
      voz: `Amanhã tem instalação do ${l.cliente}. Mande a confirmação pelo WhatsApp.`,
      actions: [{ action: 'wa', title: 'Abrir WhatsApp', url: l.link }, { action: 'ver', title: 'Ver leads', url: '/?tab=financas' }] });
    pro[k] = Date.now();
  }

  // 4) fechamento semanal: domingo à noite
  const kSem = `semana:${dia}`;
  if (cfg.semanal !== false && agora.wd === 0 && hmAgora >= (cfg.semanalHora || '20:00') && agora.h < 23 && !pro[kSem] && J.semana) {
    pro[kSem] = Date.now();
    const s = J.semana;
    out.push({ tipo: 'semana', title: '📊 Fechamento da semana', tag: 'jarvis-semana', url: '/', body: s.texto, voz: s.voz, falarSempre: true });
    await salvarAviso({ titulo: 'Fechamento da semana', texto: s.voz, segundos: 75 }).catch(() => {});
  }

  // 5) simulação de amanhecer (luzes do quarto), antes do alarme
  const am = cfg.amanhecer;
  if (am && am.on && /^\d{2}:\d{2}$/.test(am.hora || '') && (!Array.isArray(am.dias) || am.dias.includes(agora.wd))) {
    const dur = Math.max(5, Math.min(30, +am.min || 10)), fim = toMin(am.hora), ini = fim - dur, kAm = `amanhecer:${dia}`;
    if (minAgora >= ini && minAgora <= fim && !pro[kAm + ':fim']) {
      const inicio = !pro[kAm];
      pro[kAm] = pro[kAm] || Date.now();
      const frac = Math.min(1, (minAgora - ini) / dur);
      try { pro.amanhecerLuzes = await amanhecer(frac, Math.max(60, (fim - minAgora) * 60), inicio); } catch (e) { pro.amanhecerErro = String(e.message || e); }
      if (frac >= 1) pro[kAm + ':fim'] = Date.now();
    }
  }

  if (out.length && String(process.env.PROACTIVE_VOICE || '').toLowerCase() === 'true') {
    for (const m of out) { if (!m.falarSempre) { try { m.alexa = await sendToAlexa(m.voz); } catch {} } }
  }
  for (const m of out) if (m.falarSempre) { try { m.alexa = await sendToAlexa(m.voz); } catch {} } // o fechamento semanal sempre fala na Alexa/Fire Stick
  return { msgs: out, pro };
}
