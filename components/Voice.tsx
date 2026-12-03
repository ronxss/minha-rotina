'use client';
/* Microfone sempre à mão (Affix): ditado nativo do navegador (pt-BR), transcrição ao vivo e resposta.
   Os comandos comuns são executados no próprio aparelho; o resto vai para a IA (/api/ai) com as ferramentas do app.
   ?mic=1 abre o app já ouvindo. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Affix, ActionIcon, Modal, Drawer, Stack, Text, TextInput, Button, Group, Loader } from '@mantine/core';
import { IconMicrophone, IconPlayerStop, IconSend } from '@tabler/icons-react';
import { useEngine, stopSpeak } from './engine';

/* no celular: painel que sobe de baixo; no computador: janela central */
function Sheet({ opened, onClose, isMobile, children }: any) {
  const title = <Text fw={700}>Comando de voz</Text>;
  return isMobile
    ? <Drawer opened={opened} onClose={onClose} position="bottom" title={title} styles={{ content: { height: 'auto', maxHeight: '85vh', flex: '0 0 auto', borderRadius: '16px 16px 0 0', paddingBottom: 'env(safe-area-inset-bottom)' } }}>{children}</Drawer>
    : <Modal opened={opened} onClose={onClose} title={title} radius="lg" centered size="lg">{children}</Modal>;
}

export default function Voice() {
  const { w, isMobile } = useEngine();
  const [open, setOpen] = useState(false), [live, setLive] = useState(false), [tx, setTx] = useState<any>(''), [ans, setAns] = useState<any>(''), [st, setSt] = useState('Fale um comando'), [typed, setTyped] = useState<any>(''), [busy, setBusy] = useState(false);
  const rec = useRef(null), fin = useRef('');
  const R = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

  useEffect(() => {
    const on = e => { setAns(e.detail.t); setBusy(false); setSt('Resposta'); };
    w.addEventListener('rotina-answer', on);
    return () => w.removeEventListener('rotina-answer', on);
  }, [w]);

  const enviar = useCallback(q => {
    q = String(q || '').trim(); if (!q) return;
    setTx(q); setAns(''); setBusy(true); setSt('Você disse');
    try { w.__manha.ask(q); } catch (e) { setAns('Não consegui: ' + e.message); setBusy(false); }
  }, [w]);

  const parar = () => { try { rec.current && rec.current.abort(); } catch {} rec.current = null; setLive(false); };
  const ouvir = useCallback(() => {
    setOpen(true); setAns(''); setTx('');
    if (!R) { setSt('Seu navegador não tem ditado por voz: digite o comando'); return; }
    stopSpeak(); try { rec.current && rec.current.abort(); } catch {}
    fin.current = '';
    const r = new R(); r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onstart = () => { setLive(true); setSt('Ouvindo…'); };
    r.onresult = e => { let it = ''; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) fin.current += e.results[i][0].transcript; else it += e.results[i][0].transcript; } setTx((fin.current + ' ' + it).trim()); };
    r.onerror = e => { setLive(false); setSt(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microfone bloqueado: libere nas permissões do site ou digite' : e.error === 'no-speech' ? 'Não ouvi nada. Toque no microfone de novo.' : 'Erro no microfone (' + e.error + ')'); };
    r.onend = () => { setLive(false); rec.current = null; const q = fin.current.trim(); if (q) enviar(q); else setSt(s => (s === 'Ouvindo…' ? 'Não ouvi nada. Toque no microfone de novo.' : s)); };
    rec.current = r;
    try { r.start(); } catch { setSt('Toque no microfone para falar'); }
  }, [R, enviar]);

  useEffect(() => { try { if (new URLSearchParams(location.search).get('mic') === '1') setTimeout(ouvir, 500); } catch {} }, [ouvir]);

  return (
    <>
      <Affix position={{ bottom: isMobile ? 82 : 24, right: 18 }} zIndex={150}>
        <ActionIcon size={60} radius="xl" variant="filled" color={live ? 'red' : 'indigo'} className={live ? 'pulse' : undefined} onClick={() => (live ? rec.current && rec.current.stop() : ouvir())} aria-label="Falar um comando" style={{ boxShadow: '0 6px 18px rgba(0,0,0,.25)' }}>
          {live ? <IconPlayerStop size={26} /> : <IconMicrophone size={28} />}
        </ActionIcon>
      </Affix>
      <Sheet opened={open} onClose={() => { parar(); setOpen(false); }} isMobile={isMobile}>
        <Stack gap="sm">
          <Text fz="xs" fw={700} tt="uppercase" c="dimmed">{st}</Text>
          <Text fz="xl" fw={600} mih={28}>{tx ? `"${tx}"` : ''}</Text>
          {busy ? <Group gap="xs"><Loader size="xs" /><Text c="dimmed">Fazendo…</Text></Group> : ans && <Text fz="md" style={{ whiteSpace: 'pre-wrap' }}>{ans}</Text>}
          <form onSubmit={e => { e.preventDefault(); parar(); enviar(typed); setTyped(''); }}>
            <Group gap="xs" wrap="nowrap">
              <TextInput style={{ flex: 1 }} value={typed} onChange={e => setTyped(e.currentTarget.value)} placeholder="Ou digite: bebi 2 copos de água" aria-label="Digite um comando" />
              <ActionIcon type="submit" size="lg" variant="light" aria-label="Enviar"><IconSend size={18} /></ActionIcon>
            </Group>
          </form>
          <Group>{R && <Button leftSection={<IconMicrophone size={16} />} variant="light" onClick={ouvir}>Falar de novo</Button>}</Group>
          <Text fz="xs" c="dimmed">Exemplos: "Jarvis, liga a luz da sala" · "vendi um plano fibra de 500 mega no Terminal Central" · "dormi meia-noite e acordei às 5h30" · "comprei o frango e a banana" · "vou jantar fora hoje" · "bebi 500ml de água"</Text>
        </Stack>
      </Sheet>
    </>
  );
}
