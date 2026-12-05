/* Integração direta com a Alexa (Fire TV Stick, Echo) via Voice Monkey v3.

   GET|POST /api/alexa-action?key=APP_SECRET_KEY[&action=briefing]
     → monta o resumo do momento (sono do Supabase, clima de Uberlândia na Open-Meteo, pontos de movimento
       para vender Claro, tarefas e marmita do dia), deixa o texto natural para fala e envia para
       POST https://api-v3.voicemonkey.io/announce { token, device, speech }.
     Resposta: { "success": true, "speech": "texto falado..." }

   Outras ações rápidas (registram no app e confirmam em voz):
     action=wake | water[&amount=2|&ml=500]
     | meal[&meal=almoco] | sale[&plano=..&ponto=..] | gym[&crowd=vazia|ok|cheia] | command&text=...
     | casa&dispositivo=luz da sala&estado=ligar|desligar|alternar   (casa inteligente)
     | cena&nome=descanso                                            (cena: vários aparelhos + tema do app)
   &periodo=manha|tarde|noite força o período do resumo; &silent=1 não manda a Alexa falar. */
import { guard, json, query, readBody } from '@/lib/http';
import { loadState, saveState } from '@/lib/store';
import { runAction } from '@/lib/engine';
import { buildBriefing } from '@/lib/briefing';
import { sendToAlexa } from '@/lib/alexa';
import { paraFala } from '@/lib/fala';
import { listDevices, findDevice, acionar, listScenes, findScene, runScene } from '@/lib/casa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type AlexaResult = { ok: boolean; api?: string; error?: string } | null;

async function handle(request: Request): Promise<Response> {
  const denied = guard(request);
  if (denied) return denied;

  const args: Record<string, any> = { ...query(request), ...(await readBody(request)) };
  delete args.key;
  delete args.token;
  const action = String(args.action || 'briefing').toLowerCase();
  const silent = String(args.silent || '') === '1' || args.silent === true;

  try {
    if (action === 'briefing') {
      const periodo = ['manha', 'tarde', 'noite', 'semana'].includes(args.periodo) ? args.periodo : null;
      const out: any = await buildBriefing({ alexa: !silent, periodo });
      const alexa: AlexaResult = out.alexa || null;
      const success = silent || !!(alexa && alexa.ok);
      return json(
        { success, speech: out.speech, action, periodo: out.periodo, alexa, ...(success ? {} : { error: alexa?.error || 'Voice Monkey não respondeu' }) },
        success ? 200 : 502
      );
    }

    if (action === 'cena') {
      const cenas = await listScenes(), c = findScene(cenas, args.nome || args.cena || '');
      if (!c) return json({ success: false, error: `não encontrei a cena "${args.nome || args.cena || ''}"` }, 404);
      const r: any = await runScene(c);
      const speech = paraFala(r.msg);
      const alexa: AlexaResult = silent ? null : await sendToAlexa(speech);
      return json({ success: true, speech, action, alexa, tema: r.tema });
    }
    if (action === 'casa') {
      const list = await listDevices(), dev = findDevice(list, args.dispositivo || args.id || '');
      if (!dev) return json({ success: false, error: `não encontrei "${args.dispositivo || ''}"` }, 404);
      const estado = ['ligar', 'desligar', 'alternar'].includes(args.estado) ? args.estado : 'alternar';
      const r: any = await acionar(dev, estado);
      const speech = paraFala(r.msg);
      const alexa: AlexaResult = silent ? null : await sendToAlexa(speech);
      return json({ success: true, speech, action, alexa, estado: r.estado });
    }
    const row: any = await loadState();
    const data = row.data || {};
    if (!data.S) return json({ success: false, error: 'abra o app uma vez com a chave configurada para criar o estado na nuvem' }, 409);

    const r: any = await runAction(data, action, args);
    let updated_at = row.updated_at;
    if (r.ok) updated_at = (await saveState({ ...data, ...r.state })).updated_at;
    const speech = paraFala(r.msg);
    const alexa: AlexaResult = silent ? null : await sendToAlexa(speech);
    const success = r.ok && (silent || !!(alexa && alexa.ok));
    return json({ success, speech, action, alexa, updated_at, ...(r.ok ? {} : { error: r.msg }) }, r.ok ? (success ? 200 : 502) : 400);
  } catch (e: any) {
    console.error('alexa-action falhou:', e);
    return json({ success: false, error: String(e?.message || e) }, e?.status || 500);
  }
}

export const GET = handle;
export const POST = handle;
