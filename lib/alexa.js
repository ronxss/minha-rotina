import { paraFala } from './fala.js';
/* Envia um texto para a Alexa falar, via Voice Monkey API v3 (/announce).
   1ª tentativa: POST com o token no cabeçalho, no link e no corpo.
   2ª tentativa (se a 1ª for recusada): GET com tudo no link — o mesmo formato do teste no navegador.
   VOICE_MONKEY_TOKEN, VOICE_MONKEY_DEVICE_ID (ex.: bom-dia-hw2gs), VOICE_MONKEY_VOICE (opcional). */
const BASE = 'https://api-v3.voicemonkey.io/announce';
const clean = v => String(v || '').replace(/^\s*["']|["']\s*$/g, '').trim();

export async function sendToAlexa(text) {
  const token = clean(process.env.VOICE_MONKEY_TOKEN);
  const device = clean(process.env.VOICE_MONKEY_DEVICE_ID || process.env.VOICE_MONKEY_DEVICE);
  const voice = clean(process.env.VOICE_MONKEY_VOICE);
  if (!token) return { ok: false, error: 'VOICE_MONKEY_TOKEN não configurado' };
  if (!device) return { ok: false, error: 'VOICE_MONKEY_DEVICE_ID não configurado' };
  const speech = paraFala(text).slice(0, 1800);
  const tentativas = [];

  const tentar = async (nome, url, opts) => {
    try {
      const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(10000) });
      const body = (await r.text()).slice(0, 200);
      tentativas.push(`${nome} ${r.status}${r.ok ? '' : ': ' + body}`);
      return r.ok;
    } catch (e) { tentativas.push(`${nome} falhou: ${e.message || e}`); return false; }
  };

  const qToken = new URLSearchParams({ token });
  const body = { token, device, speech };
  if (voice) body.voice = voice;
  if (await tentar('POST', `${BASE}?${qToken}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body)
  })) return { ok: true, api: 'v3 POST' };

  // Mesmo formato do link que funciona no navegador. O texto é encurtado para caber no link.
  const q = new URLSearchParams({ token, device, speech: speech.slice(0, 1200) });
  if (voice) q.set('voice', voice);
  if (await tentar('GET', `${BASE}?${q}`, { method: 'GET' })) return { ok: true, api: 'v3 GET' };

  return { ok: false, error: `Voice Monkey recusou (token com ${token.length} caracteres, termina em …${token.slice(-4)}). ${tentativas.join(' | ')}` };
}
