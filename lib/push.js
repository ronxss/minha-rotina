/* Web Push: inscrições dos aparelhos e envio das notificações (VAPID).
   As inscrições ficam numa linha própria da tabela app_state (id 'ronaldo:push'), separada do estado do app. */
import * as webpush from 'web-push';
import { loadState, saveState, STATE_ID } from './store.js';

export const PUSH_ID = STATE_ID + ':push';
const clean = v => String(v || '').trim();

export function vapid(origin) {
  const pub = clean(process.env.VAPID_PUBLIC_KEY), priv = clean(process.env.VAPID_PRIVATE_KEY);
  if (!pub || !priv) throw Object.assign(new Error('VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY não configuradas na Vercel'), { status: 500 });
  const subject = clean(process.env.VAPID_SUBJECT) || (/^https:\/\//.test(origin || '') ? origin : 'https://minha-rotina.vercel.app');
  webpush.setVapidDetails(subject, pub, priv);
  return pub;
}

export async function loadPush() {
  const row = await loadState(PUSH_ID);
  const d = row.data || {};
  return { subs: Array.isArray(d.subs) ? d.subs : [], sent: d.sent && typeof d.sent === 'object' ? d.sent : {}, pro: d.pro && typeof d.pro === 'object' ? d.pro : {} };
}
export const savePush = d => saveState({ subs: d.subs, sent: d.sent, pro: d.pro || {} }, PUSH_ID);

const URLS = { hoje: '/', marmita: '/?tab=dieta', agenda: '/?tab=agenda', fin: '/?tab=financas' };

/** Envia para todos os aparelhos inscritos; remove inscrições que expiraram (404/410). */
export async function sendAll(d, msgs) {
  const out = { enviados: 0, falhas: [] };
  for (const m of msgs) {
    const payload = JSON.stringify({ title: m.title, body: m.body || '', url: m.url || URLS[m.go] || '/', tag: m.tag || undefined, actions: m.actions || undefined });
    for (const sub of d.subs.slice()) {
      try { await webpush.sendNotification(sub.subscription, payload, { TTL: 900, urgency: 'high' }); out.enviados++; }
      catch (e) {
        if (e && (e.statusCode === 404 || e.statusCode === 410)) d.subs = d.subs.filter(s => s !== sub);
        out.falhas.push(`${e && e.statusCode || ''} ${String(e && e.body || e && e.message || e).slice(0, 120)}`.trim());
      }
    }
  }
  return out;
}
