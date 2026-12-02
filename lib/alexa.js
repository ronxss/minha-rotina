/* Envia um texto para a Alexa falar, via Voice Monkey.
   - Com VOICE_MONKEY_TOKEN + VOICE_MONKEY_SECRET: API v1 (trigger do monkey com anúncio).
   - Só com VOICE_MONKEY_TOKEN: API v2 (announcement no dispositivo).
   VOICE_MONKEY_DEVICE define o monkey/dispositivo (padrão: iniciar-dia). */
export async function sendToAlexa(text) {
  const token = process.env.VOICE_MONKEY_TOKEN, secret = process.env.VOICE_MONKEY_SECRET;
  const device = process.env.VOICE_MONKEY_DEVICE || 'iniciar-dia';
  const voice = process.env.VOICE_MONKEY_VOICE || 'Camila';
  if (!token) return { ok: false, error: 'VOICE_MONKEY_TOKEN não configurado' };
  const announcement = String(text).replace(/\s+/g, ' ').trim().slice(0, 1800);
  try {
    let r;
    if (secret) {
      r = await fetch('https://api.voicemonkey.io/trigger', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ access_token: token, secret_token: secret, monkey: device, announcement, voice, language: 'pt-BR' })
      });
    } else {
      const q = new URLSearchParams({ token, device, text: announcement, voice, language: 'pt-BR' });
      r = await fetch(`https://api-v2.voicemonkey.io/announcement?${q}`, { signal: AbortSignal.timeout(10000) });
    }
    const body = (await r.text()).slice(0, 300);
    return r.ok ? { ok: true, api: secret ? 'v1' : 'v2' } : { ok: false, error: `Voice Monkey ${r.status}: ${body}` };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}
