'use client';
/* Notificações com o app fechado (Web Push). Inscreve este aparelho no servidor; os lembretes passam a
   sair do servidor a cada minuto (mesmas regras do app), e a notificação local do app é desligada
   neste aparelho para não chegar em dobro. */
import { useEffect, useState } from 'react';
import { Card, Title, Text, Button, Group, Stack, Badge, Alert } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconBellRinging, IconInfoCircle } from '@tabler/icons-react';
import { authHeaders } from './engine';

const b64 = (s: string) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, c => c.charCodeAt(0)); };
const setFlag = (on: boolean) => { try { on ? localStorage.setItem('mr-push', '1') : localStorage.removeItem('mr-push'); } catch {} };

async function registro() {
  const reg = (await navigator.serviceWorker.getRegistration('/')) || (await navigator.serviceWorker.register('/sw.js'));
  await navigator.serviceWorker.ready;
  return reg;
}

export default function PushCard() {
  const [suporte, setSuporte] = useState<boolean | null>(null), [ativo, setAtivo] = useState(false), [busy, setBusy] = useState(false), [ios, setIos] = useState(false);
  useEffect(() => {
    const ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setSuporte(ok);
    setIos(/iPhone|iPad/.test(navigator.userAgent) && !(window.matchMedia && matchMedia('(display-mode: standalone)').matches));
    if (ok) registro().then(r => r.pushManager.getSubscription()).then(s => { setAtivo(!!s); setFlag(!!s); }).catch(() => {});
  }, []);

  const ligar = async () => {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw new Error('permissão de notificação negada nas configurações do navegador');
      const k = await (await fetch('/api/push/key')).json();
      if (!k.publicKey) throw new Error(k.error || 'chave VAPID ausente');
      const reg = await registro();
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(k.publicKey) }));
      const r = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ subscription: sub.toJSON(), device: navigator.userAgent }) });
      const j = await r.json(); if (!r.ok) throw new Error(r.status === 401 ? 'chave de acesso inválida (card Nuvem e Alexa)' : j.error || 'HTTP ' + r.status);
      setAtivo(true); setFlag(true);
      notifications.show({ color: 'teal', message: 'Pronto: as notificações chegam mesmo com o app fechado.' });
    } catch (e: any) { notifications.show({ color: 'red', message: 'Não consegui ativar: ' + e.message }); }
    setBusy(false);
  };
  const desligar = async () => {
    setBusy(true);
    try {
      const reg = await registro(), sub = await reg.pushManager.getSubscription();
      if (sub) { await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); }
      setAtivo(false); setFlag(false);
      notifications.show({ message: 'Notificações com o app fechado desligadas neste aparelho.' });
    } catch (e: any) { notifications.show({ color: 'red', message: 'Não consegui desligar: ' + e.message }); }
    setBusy(false);
  };
  const testar = async () => {
    setBusy(true);
    try { const r = await fetch('/api/push/test', { method: 'POST', headers: authHeaders() }); const j = await r.json();
      notifications.show(j.ok ? { color: 'teal', message: 'Teste enviado. Feche o app para ver chegar.' } : { color: 'red', message: 'Falhou: ' + (j.error || (j.falhas || []).join('; ')) });
    } catch (e: any) { notifications.show({ color: 'red', message: e.message }); }
    setBusy(false);
  };

  return (
    <Card>
      <Group justify="space-between" mb="sm"><Group gap="xs"><IconBellRinging size={20} /><Title order={4}>Notificações com o app fechado</Title></Group>
        <Badge color={ativo ? 'teal' : 'gray'} variant="light">{ativo ? 'ativas' : 'desligadas'}</Badge></Group>
      <Stack gap="sm">
        <Text fz="sm" c="dimmed">Os lembretes (15 min antes de tarefas e refeições, academia, marmitas, água, gastos e contas) passam a vir do servidor e chegam mesmo com o app fechado.</Text>
        {suporte === false && <Alert color="orange" icon={<IconInfoCircle size={16} />} p="xs">Este navegador não aceita notificações com o app fechado. No Android, use o Chrome.</Alert>}
        {ios && <Alert color="orange" icon={<IconInfoCircle size={16} />} p="xs">No iPhone, primeiro adicione o app à Tela de Início e abra por lá.</Alert>}
        <Group>
          {ativo ? <Button variant="default" onClick={desligar} loading={busy}>Desligar neste aparelho</Button>
            : <Button onClick={ligar} loading={busy} disabled={suporte === false}>Ativar neste aparelho</Button>}
          {ativo && <Button variant="light" onClick={testar} loading={busy}>Enviar teste</Button>}
        </Group>
      </Stack>
    </Card>
  );
}
