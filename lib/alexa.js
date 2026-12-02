/* Envia um texto para a Alexa falar, via Voice Monkey API v3.
   POST https://api-v3.voicemonkey.io/announce  { token, device, speech }
   VOICE_MONKEY_TOKEN: token da API · VOICE_MONKEY_DEVICE_ID: id do dispositivo (ex.: bom-dia-hw2gs)
   VOICE_MONKEY_VOICE (opcional): voz do anúncio. */
export async function sendToAlexa(text) {
  const token = process.env.VOICE_MONKEY_TOKEN;
  const device = process.env.VOICE_MONKEY_DEVICE_ID || process.env.VOICE_MONKEY_DEVICE;
  if (!token) return { ok: false, error: 'VOICE_MONKEY_TOKEN não configurado' };
  if (!device) return { ok: false, error: 'VOICE_MONKEY_DEVICE_ID não configurado' };
  const speech = String(text).replace(/\s+/g, ' ').trim().slice(0, 1800);
  const body = { token, device, speech };
  if (process.env.VOICE_MONKEY_VOICE) body.voice = process.env.VOICE_MONKEY_VOICE;
  try {
    const r = await fetch('https://api-v3.voicemonkey.io/announce', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000)
    });
    const resp = (await r.text()).slice(0, 300);
    return r.ok ? { ok: true, api: 'v3' } : { ok: false, error: `Voice Monkey ${r.status}: ${resp}` };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}
