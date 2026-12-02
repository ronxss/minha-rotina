'use client';
/* Ponte entre a interface Mantine e o motor original (public/legacy/engine.html), que roda num iframe invisível
   da mesma origem. Todas as regras (dieta, macros, marmitas, compras, finanças, ponto, CSV do Sleep Cycle)
   continuam no código original; a interface só lê e chama as funções expostas por ele. */
import { createContext, useContext } from 'react';

export const EngineCtx = createContext<any>({ w: null, ver: 0, city: null, isMobile: true, go: () => {} });
export const useEngine = () => useContext(EngineCtx);

export const pad = (n: any) => String(n).padStart(2, '0');
export const ymd = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const todayKey = () => ymd(new Date());
export const hm = (d = new Date()) => pad(d.getHours()) + ':' + pad(d.getMinutes());
export const brl = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const fmtD = s => { const [, m, d] = String(s).split('-'); return d + '/' + m; };
export const durTxt = m => (m == null ? '—' : Math.floor(m / 60) + 'h' + pad(m % 60));
export const parseVal = v => parseFloat(String(v).replace(',', '.'));
export const token = () => { try { return localStorage.getItem('mr-token') || ''; } catch { return ''; } };
export const authHeaders = () => { const t = token(); return t ? { Authorization: 'Bearer ' + t } : {}; };

/* ---- voz (síntese) no app principal ---- */
let speakingCb: (v: boolean) => void = () => {};
export const onSpeaking = (cb: (v: boolean) => void) => { speakingCb = cb; };
export function stopSpeak() { try { speechSynthesis.cancel(); } catch {} speakingCb(false); }
export function speak(text: string): Promise<boolean> {
  text = String(text || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 1900);
  return new Promise<boolean>(res => {
    try {
      if (!text || !('speechSynthesis' in window)) return res(false);
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = 'pt-BR';
      const v = speechSynthesis.getVoices().find(v => /pt[-_]BR/i.test(v.lang)); if (v) u.voice = v;
      let started = false;
      u.onstart = () => { started = true; speakingCb(true); };
      u.onend = () => { speakingCb(false); res(true); };
      u.onerror = () => { speakingCb(false); res(started); };
      speechSynthesis.speak(u);
    } catch { res(false); }
  });
}
