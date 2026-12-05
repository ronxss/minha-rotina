'use client';
import { useEffect, useState } from 'react';
import { Card, Stack, Group, Title, Text, Button, Badge, SimpleGrid, TextInput, NumberInput, PasswordInput, Switch, Textarea, SegmentedControl, Anchor, useMantineColorScheme } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useEngine, authHeaders, token } from './engine';
import AlexaCard from './AlexaCard';
import Relatorio from './Relatorio';
import PushCard from './PushCard';
import { CasaConfig, CenasConfig } from './Casa';
import Memoria from './Memoria';
import { JarvisConfig } from './Jarvis';

export default function Ajustes() {
  const { w } = useEngine();
  const M = w.__manha, S = M.getState(), C = w.__cloud;
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const [tok, setTok] = useState<any>(''), [bk, setBk] = useState<any>(''), [perm, setPerm] = useState('indisponível'), [busy, setBusy] = useState(false);
  useEffect(() => { setTok(token()); try { setPerm('Notification' in window ? Notification.permission : 'indisponível'); } catch {} }, []);
  const st = C.status();
  const stLabel = { ok: ['sincronizado', 'teal'], offline: ['sem conexão', 'orange'], auth: ['chave inválida', 'red'], sync: ['sincronizando…', 'indigo'], local: ['só neste aparelho', 'gray'] }[st] || [st, 'gray'];
  const conectar = async () => { setBusy(true); await C.connect(tok); setBusy(false); notifications.show({ color: C.status() === 'ok' ? 'teal' : 'orange', message: C.status() === 'ok' ? 'Nuvem conectada' : C.status() === 'auth' ? 'Chave inválida' : 'Sem conexão com a nuvem agora' }); };
  const alexa = async () => {
    try { await C.flush(); const r = await fetch('/api/briefing?trigger_alexa=true', { headers: authHeaders(), cache: 'no-store' }); const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
      notifications.show({ color: j.alexa && j.alexa.ok ? 'teal' : 'orange', message: j.alexa && j.alexa.ok ? 'Enviado ao Voice Monkey: o aparelho Alexa configurado nele vai falar o resumo.' : 'A Alexa não respondeu: ' + ((j.alexa && j.alexa.error) || '') });
    } catch (e) { notifications.show({ color: 'red', message: 'Não consegui enviar: ' + e.message }); }
  };
  const copiar = async () => { const t = M.backupText(); setBk(t); try { await navigator.clipboard.writeText(t); notifications.show({ message: 'Backup copiado' }); } catch { notifications.show({ message: 'Backup no campo abaixo: copie manualmente' }); } };
  const restaurar = () => { try { M.restoreBackup(bk); notifications.show({ color: 'teal', message: 'Backup restaurado' }); } catch { notifications.show({ color: 'red', message: 'Texto de backup inválido' }); } };
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <AlexaCard />
      <PushCard />
      <CasaConfig />
      <JarvisConfig />
      <CenasConfig />
      <Memoria />
      <Relatorio />
      <Card>
        <Group justify="space-between" mb="sm"><Title order={4}>Nuvem e Alexa</Title><Badge color={stLabel[1]} variant="light">{stLabel[0]}</Badge></Group>
        <Stack gap="sm">
          <Text fz="sm" c="dimmed">{C.note() || 'Com a chave, tudo fica salvo no Supabase e igual em todos os aparelhos. Sem internet, continua salvo neste aparelho e sobe quando a conexão voltar.'}</Text>
          <PasswordInput label="Chave de acesso (APP_SECRET_KEY)" value={tok} onChange={e => setTok(e.currentTarget.value)} placeholder="Cole aqui a chave" />
          <Group><Button onClick={conectar} loading={busy}>Salvar chave e sincronizar</Button><Button variant="default" onClick={() => C.sync()}>Sincronizar agora</Button></Group>
          <Group><Button variant="light" onClick={alexa}>Enviar resumo para a Alexa</Button><Anchor fz="sm" href={'/api/health?key=' + encodeURIComponent(tok)} target="_blank">Diagnóstico</Anchor></Group>
        </Stack>
      </Card>
      <Card>
        <Title order={4} mb="sm">Resumo e voz</Title>
        <Stack gap="sm">
          <Switch checked={S.cfg.autoWake !== false} onChange={e => M.setCfg('autoWake', e.currentTarget.checked)} label="Registrar que acordei quando eu abrir o app entre 4h e 11h" />
          <Switch checked={S.cfg.voice !== false} onChange={e => M.setCfg('voice', e.currentTarget.checked)} label="Falar o resumo sozinho no primeiro toque da manhã e responder meus pedidos em voz alta" />
          <Text fz="xs" c="dimmed">O navegador só libera som depois do primeiro toque na tela.</Text>
          <Text fw={600} fz="sm" mt="xs">Aparência</Text>
          <SegmentedControl value={colorScheme} onChange={setColorScheme} data={[{ label: 'Automático', value: 'auto' }, { label: 'Claro', value: 'light' }, { label: 'Escuro', value: 'dark' }]} />
        </Stack>
      </Card>
      <Card>
        <Title order={4} mb="sm">Lembretes</Title>
        <Stack gap="sm">
          <Text fz="sm" c="dimmed">{perm === 'granted' ? 'Notificações do sistema ativas. Os lembretes chegam enquanto o app estiver aberto, mesmo em segundo plano.' : perm === 'denied' ? 'O navegador bloqueou as notificações. Os lembretes aparecem dentro do app, com som.' : perm === 'indisponível' ? 'Sem notificações do sistema aqui: os lembretes aparecem dentro do app.' : 'Ative as notificações para receber os lembretes do sistema.'}</Text>
          {perm === 'default' && <Button variant="light" w="fit-content" onClick={async () => { try { setPerm(await Notification.requestPermission()); } catch {} }}>Ativar notificações</Button>}
          <NumberInput label="Avisar antes de cada tarefa e refeição" description="Minutos de antecedência (0 desliga). Marmitas já têm o aviso de esquentar 15 min antes." defaultValue={S.cfg.antes ?? 15} min={0} max={120} step={5} suffix=" min" onBlur={e => M.setCfg('antes', String(e.currentTarget.value).replace(/[^\d]/g, ''))} />
          <TextInput label="Horários para lembrar de lançar gastos (separe por vírgula)" defaultValue={S.cfg.exp} onBlur={e => M.setCfg('exp', e.currentTarget.value)} placeholder="12:30, 21:00" />
          <TextInput type="time" label="Lembrete das marmitas (domingo)" defaultValue={S.cfg.meal} onBlur={e => M.setCfg('meal', e.currentTarget.value)} />
          <Switch checked={!!S.cfg.sound} onChange={e => M.setCfg('sound', e.currentTarget.checked)} label="Tocar um som junto com o lembrete" />
          <Button variant="default" w="fit-content" onClick={() => M.remind('Teste de lembrete', 'Se você está vendo isto, os lembretes funcionam.')}>Testar lembrete</Button>
        </Stack>
      </Card>
      <Card>
        <Title order={4} mb="sm">Backup</Title>
        <Stack gap="sm">
          <Text fz="sm" c="dimmed">Copie o backup de vez em quando e guarde num lugar seguro. Ele inclui a dieta.</Text>
          <Group><Button onClick={copiar}>Copiar backup</Button><Button variant="default" onClick={restaurar} disabled={!bk.trim()}>Restaurar do texto abaixo</Button></Group>
          <Textarea autosize minRows={3} maxRows={8} value={bk} onChange={e => setBk(e.currentTarget.value)} placeholder="Cole aqui um backup para restaurar" />
          <Anchor fz="sm" href="/legacy/engine.html" target="_blank">Abrir a interface clássica</Anchor>
        </Stack>
      </Card>
    </SimpleGrid>
  );
}
