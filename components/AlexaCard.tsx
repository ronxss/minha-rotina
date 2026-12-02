'use client';
import { useEffect, useState } from 'react';
import { Card, Stack, Group, Title, Text, Button, Badge, Code, CopyButton, ActionIcon, Tooltip, Tabs, Timeline, Alert, Select, Switch, Paper } from '@mantine/core';
import { IconCopy, IconCheck, IconBrandAmazon, IconDeviceMobile, IconAlarm, IconMicrophone, IconInfoCircle, IconPlayerPlay, IconDeviceTv } from '@tabler/icons-react';
import { token, useEngine } from './engine';

const ACOES = [
  { value: 'briefing', label: 'Resumo do momento (padrão)' },
  { value: 'wake', label: 'Acordei agora (registra o sono)' },
  { value: 'punch', label: 'Bater o ponto' },
  { value: 'water', label: 'Bebi 1 copo de água' }
];

function Linha({ label, url, mostrar }: any) {
  const shown = mostrar ? url : url.replace(/key=([^&]{0,4})[^&]*/, (_, a) => 'key=' + a + '••••••');
  return (
    <Paper withBorder p="xs" radius="md">
      <Text fz="xs" c="dimmed" mb={4}>{label}</Text>
      <Group gap="xs" wrap="nowrap" align="flex-start">
        <Code block style={{ flex: 1, wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>{shown}</Code>
        <CopyButton value={url} timeout={1500}>
          {({ copied, copy }) => (
            <Tooltip label={copied ? 'Copiado' : 'Copiar'}>
              <ActionIcon variant="light" color={copied ? 'teal' : 'indigo'} onClick={copy} aria-label={'Copiar ' + label}>{copied ? <IconCheck size={16} /> : <IconCopy size={16} />}</ActionIcon>
            </Tooltip>
          )}
        </CopyButton>
      </Group>
    </Paper>
  );
}

export default function AlexaCard() {
  const [origin, setOrigin] = useState<any>(''), [key, setKey] = useState<any>(''), [acao, setAcao] = useState('briefing'), [mostrar, setMostrar] = useState(false);
  const [teste, setTeste] = useState<any>(null), [testando, setTestando] = useState(false);
  const { ver } = useEngine();
  useEffect(() => { setOrigin(location.origin); setKey(token()); }, [ver]);
  const k = encodeURIComponent(key || 'SUA_CHAVE');
  const link = `${origin}/api/alexa-action?key=${k}${acao === 'briefing' ? '' : '&action=' + acao}`;
  const linkAlarme = `${origin}/api/sleep?key=${k}&auto_briefing=true`;

  const testar = async () => {
    setTestando(true); setTeste(null);
    try {
      const r = await fetch(`/api/alexa-action?key=${k}&action=briefing`, { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      setTeste({ ok: !!j.success, speech: j.speech, erro: j.error || (r.status === 401 ? 'chave de acesso inválida' : !r.ok ? 'HTTP ' + r.status : '') });
    } catch (e) { setTeste({ ok: false, erro: e.message }); }
    setTestando(false);
  };

  return (
    <Card style={{ gridColumn: '1 / -1' }}>
      <Group justify="space-between" mb="xs">
        <Group gap="xs"><IconBrandAmazon size={22} /><Title order={4}>Integração de Voz & Alexa</Title></Group>
        <Badge variant="light" leftSection={<IconDeviceTv size={12} />}>Fire TV Stick · Echo</Badge>
      </Group>
      <Text fz="sm" c="dimmed" mb="md">Ao abrir o link abaixo, o app monta o resumo (sono, clima de Uberlândia, pontos de venda da Claro, tarefas e marmita), deixa o texto natural para fala e manda a Alexa falar pelo Voice Monkey.</Text>

      <Stack gap="sm">
        {!key && <Alert color="orange" icon={<IconInfoCircle size={18} />} p="xs">Salve a chave de acesso no card "Nuvem e Alexa" para o link sair completo.</Alert>}
        <Group grow gap="sm" align="flex-end">
          <Select label="O que o link faz" data={ACOES} value={acao} onChange={v => setAcao(v || 'briefing')} allowDeselect={false} />
          <Switch label="Mostrar a chave no link" checked={mostrar} onChange={e => setMostrar(e.currentTarget.checked)} />
        </Group>
        <Linha label="Link da Alexa" url={link} mostrar={mostrar} />
        <Group>
          <Button leftSection={<IconPlayerPlay size={16} />} onClick={testar} loading={testando} disabled={!key}>Testar agora</Button>
          <Text fz="xs" c="dimmed">A Alexa deve falar em poucos segundos.</Text>
        </Group>
        {teste && (teste.ok
          ? <Alert color="teal" title="Enviado ao Voice Monkey">{teste.speech}</Alert>
          : <Alert color="red" title="Não funcionou">{teste.erro || 'Sem resposta.'}{teste.speech ? <Text fz="sm" mt={6}>Texto gerado: {teste.speech}</Text> : null}</Alert>)}

        <Title order={5} mt="md">1. Faça a Alexa falar no Fire TV (uma vez só)</Title>
        <Timeline bulletSize={22} lineWidth={2} active={-1}>
          <Timeline.Item title="Voice Monkey">
            <Text fz="sm" c="dimmed">Em voicemonkey.io, crie um alto-falante (Speaker). O id dele vai em <Code>VOICE_MONKEY_DEVICE_ID</Code> na Vercel, e o token em <Code>VOICE_MONKEY_TOKEN</Code>.</Text>
          </Timeline.Item>
          <Timeline.Item title="Skill no app Alexa">
            <Text fz="sm" c="dimmed">No app Alexa, ative a skill <b>Voice Monkey</b> com a mesma conta Amazon do Fire TV. Em Dispositivos deve aparecer <b>Alexa Voice Monkey v3</b>.</Text>
          </Timeline.Item>
          <Timeline.Item title="Rotina que fala">
            <Text fz="sm" c="dimmed">Mais › Rotinas › +<br />• <b>Quando:</b> Casa inteligente › Alexa Voice Monkey v3 › VM Speakers › seu alto-falante<br />• <b>Ação:</b> Skills › Voice Monkey (ou Personalizado: "abrir Voice Monkey")<br />• <b>De:</b> Fire TV Stick<br />Salve.</Text>
          </Timeline.Item>
          <Timeline.Item title="Teste">
            <Text fz="sm" c="dimmed">Com a TV ligada, toque em <b>Testar agora</b> acima.</Text>
          </Timeline.Item>
        </Timeline>

        <Title order={5} mt="md">2. Escolha como disparar o link</Title>
        <Tabs defaultValue="atalho" variant="outline" radius="md">
          <Tabs.List grow style={{ flexWrap: 'nowrap' }}>
            <Tabs.Tab value="atalho" leftSection={<IconDeviceMobile size={14} />}>Atalho</Tabs.Tab>
            <Tabs.Tab value="alarme" leftSection={<IconAlarm size={14} />}>Alarme</Tabs.Tab>
            <Tabs.Tab value="alexa" leftSection={<IconMicrophone size={14} />}>Rotina</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="atalho" pt="sm">
            <Timeline bulletSize={20} lineWidth={2} active={-1}>
              <Timeline.Item title="Copie o link da Alexa"><Text fz="sm" c="dimmed">Use o botão de copiar ao lado do link.</Text></Timeline.Item>
              <Timeline.Item title="Abra no Chrome do celular"><Text fz="sm" c="dimmed">Cole na barra de endereço e abra. Aparece um texto técnico e a Alexa fala.</Text></Timeline.Item>
              <Timeline.Item title="Adicione à tela inicial"><Text fz="sm" c="dimmed">⋮ › Adicionar à tela inicial › nome "Bom dia". A partir daí é um toque só.</Text></Timeline.Item>
            </Timeline>
          </Tabs.Panel>

          <Tabs.Panel value="alarme" pt="sm">
            <Text fz="sm" mb="xs">Ao desligar o alarme do Sleep Cycle, registra a hora em que você acordou e a Alexa fala o resumo. Use este link:</Text>
            <Linha label="Link do alarme" url={linkAlarme} mostrar={mostrar} />
            <Timeline bulletSize={20} lineWidth={2} active={-1} mt="sm">
              <Timeline.Item title="MacroDroid › Adicionar macro"><Text fz="sm" c="dimmed">No Galaxy: Configurações › Bateria › MacroDroid como "Não restringido", e libere o acesso às notificações.</Text></Timeline.Item>
              <Timeline.Item title="Gatilho"><Text fz="sm" c="dimmed">Notificação › Notificação removida › Sleep Cycle. Restrição: entre 3h e 11h.</Text></Timeline.Item>
              <Timeline.Item title="Ação"><Text fz="sm" c="dimmed">Conectividade › Requisição HTTP › GET ou POST com o link do alarme.</Text></Timeline.Item>
            </Timeline>
          </Tabs.Panel>

          <Tabs.Panel value="alexa" pt="sm">
            <Alert color="orange" icon={<IconInfoCircle size={18} />} mb="sm">
              A rotina da Alexa não consegue abrir um link sozinha. Para isso é preciso uma skill de URL, como a <b>URL Switch</b> (Virtual Smart Home), que hoje não está na loja da Alexa no Brasil. Se ela (ou outra parecida) ficar disponível na sua conta, siga os passos abaixo.
            </Alert>
            <Timeline bulletSize={20} lineWidth={2} active={-1}>
              <Timeline.Item title="Crie o interruptor de URL"><Text fz="sm" c="dimmed">No site da skill, crie um interruptor "Bom dia" e cole o <b>link da Alexa</b> em "On URL".</Text></Timeline.Item>
              <Timeline.Item title="Ative a skill e descubra dispositivos"><Text fz="sm" c="dimmed">No app Alexa: Mais › Skills e jogos › ative a skill › Descobrir dispositivos.</Text></Timeline.Item>
              <Timeline.Item title="Crie a rotina"><Text fz="sm" c="dimmed">Mais › Rotinas › + <br />• <b>Quando:</b> Voz › "bom dia"<br />• <b>Ação 1:</b> Casa inteligente › Bom dia › Ligar<br />• <b>Ação 2:</b> Aguardar 30 segundos<br />• <b>Ação 3:</b> Casa inteligente › Bom dia › Desligar</Text></Timeline.Item>
              <Timeline.Item title="Fale"><Text fz="sm" c="dimmed">No Fire TV, segure o botão do microfone e diga "bom dia". No app Alexa do celular, diga "Alexa, bom dia".</Text></Timeline.Item>
            </Timeline>
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </Card>
  );
}
