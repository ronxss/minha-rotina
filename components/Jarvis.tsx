'use client';
/* Jarvis na interface: vendas em campo (check-in, matriz por bairro, meta dinâmica, leads de instalação),
   o cartão "Jarvis hoje" (agenda elástica, modo foco, pós-treino, calor, instalações de amanhã),
   lista de compras para o WhatsApp, receitas com o que tem no frio e as preferências do Jarvis (Ajustes).
   As regras ficam em public/legacy/jarvis.js (window.__jarvis), que roda no aparelho e no servidor. */
import { useEffect, useState } from 'react';
import { Card, Stack, Group, Title, Text, Button, Badge, Table, TextInput, Select, Alert, Paper, Switch, SimpleGrid, Chip, NumberInput, Anchor, Loader, ActionIcon, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconMapPin, IconBrandWhatsapp, IconTarget, IconFocus2, IconFlame, IconBarbell, IconCalendarTime, IconCheck, IconX, IconSnowflake, IconShoppingCart, IconSunrise, IconChartBar, IconLogout } from '@tabler/icons-react';
import { useEngine, fmtD, brl } from './engine';

const toast = (message: string, color = 'teal') => notifications.show({ color, message });
const J = (w: any) => w.__jarvis;
const num = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');

/* ---------------- Vendas em campo (Finanças) ---------------- */
export function Campo() {
  const { w } = useEngine();
  const jv = J(w);
  const [ponto, setPonto] = useState<string | null>(null), [livre, setLivre] = useState(''), [busy, setBusy] = useState(false), [dias, setDias] = useState('90');
  const [lead, setLead] = useState(''), [, force] = useState(0);
  if (!jv) return null;
  const ab = jv.checkinAberto(), md = jv.metaDinamica(), mt = jv.matriz(+dias), leads = jv.leads().filter((l: any) => l.status === 'agendada').slice(0, 8);
  const pontos = jv.pontosConhecidos();
  const chegar = async () => {
    setBusy(true);
    try {
      const msg = await w.__rotina.local('cheguei no ' + (livre.trim() || ponto || '') + ' para prospecção').catch(() => null);
      if (!(livre.trim() || ponto)) { const r = await w.__rotina.local('cheguei aqui para prospecção'); toast(r || 'Check-in feito'); }
      else toast(msg || 'Check-in feito');
      setLivre('');
    } finally { setBusy(false); force(x => x + 1); }
  };
  const sair = () => { try { toast(jv.checkout().msg); } catch (e: any) { toast(e.message, 'red'); } force(x => x + 1); };
  const novoLead = async () => {
    if (!lead.trim()) return;
    const r = await w.__rotina.local(/^(venda|vendi|fechei)\b/i.test(lead.trim()) ? lead.trim() : 'venda ' + lead.trim());
    toast(r || 'Não entendi: use "500 Mega para o João na Av. João Naves, instalação amanhã"', r ? 'teal' : 'red'); if (r) setLead(''); force(x => x + 1);
  };
  const marcar = (l: any, status: string) => { jv.atualizarLead({ id: l.id, status }); toast(status === 'instalada' ? `Instalação de ${l.cliente} confirmada` : `Lead de ${l.cliente}: ${status}`); force(x => x + 1); };
  return (
    <Card>
      <Group justify="space-between" mb="xs"><Title order={4}>Prospecção em campo</Title>{ab ? <Badge color="teal" variant="dot">em campo: {ab.ponto} desde {ab.hora}</Badge> : <Badge variant="light" color="gray">fora de campo</Badge>}</Group>
      {md && <Alert variant="light" color={md.faltaHoje ? 'indigo' : 'teal'} icon={<IconTarget size={18} />} mb="sm" p="xs"><Text fz="sm">{md.txt}</Text></Alert>}
      <Group gap="xs" align="end" wrap="wrap" mb="xs">
        <Select style={{ flex: '1 1 160px' }} label="Cheguei em" placeholder="ponto conhecido" data={pontos} value={ponto} onChange={setPonto} clearable />
        <TextInput style={{ flex: '1 1 140px' }} label="ou bairro" placeholder="ex.: Tibery" value={livre} onChange={e => setLivre(e.currentTarget.value)} />
        <Button leftSection={<IconMapPin size={16} />} loading={busy} onClick={chegar}>Check-in</Button>
        {ab && <Button variant="default" leftSection={<IconLogout size={16} />} onClick={sair}>Saí</Button>}
      </Group>
      <Text fz="xs" c="dimmed" mb="sm">Sem escolher, usa o GPS. Por voz: "Jarvis, cheguei no Santa Mônica para prospecção". As vendas registradas durante o check-in entram no ponto.</Text>

      <Group justify="space-between" mt="xs" mb={4}><Text fw={600} fz="sm">Matriz de conversão por bairro</Text>
        <Select size="xs" w={110} data={[{ value: '30', label: '30 dias' }, { value: '90', label: '90 dias' }, { value: '365', label: '1 ano' }]} value={dias} onChange={v => setDias(v || '90')} allowDeselect={false} aria-label="Período da matriz" /></Group>
      {mt.length ? (
        <Table.ScrollContainer minWidth={420}>
          <Table striped withTableBorder fz="sm" verticalSpacing={4}>
            <Table.Thead><Table.Tr><Table.Th>Ponto</Table.Th><Table.Th ta="right">Visitas</Table.Th><Table.Th ta="right">Horas</Table.Th><Table.Th ta="right">Vendas</Table.Th><Table.Th ta="right">/visita</Table.Th><Table.Th ta="right">/hora</Table.Th><Table.Th>Melhor</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>{mt.slice(0, 8).map((x: any, i: number) => (
              <Table.Tr key={x.ponto}><Table.Td fw={i === 0 ? 700 : 400}>{x.ponto}</Table.Td><Table.Td ta="right">{x.visitas}</Table.Td><Table.Td ta="right">{num(x.horas)}</Table.Td><Table.Td ta="right">{x.vendas}</Table.Td>
                <Table.Td ta="right">{x.porVisita != null ? num(x.porVisita) : '—'}</Table.Td><Table.Td ta="right">{x.porHora != null ? num(x.porHora) : '—'}</Table.Td><Table.Td fz="xs" c="dimmed">{[x.melhorTurno, x.melhorDia].filter(Boolean).join(' · ')}</Table.Td></Table.Tr>))}</Table.Tbody>
          </Table>
        </Table.ScrollContainer>) : <Text fz="sm" c="dimmed">Faça check-in nos pontos para ver onde você vende mais por hora.</Text>}

      <Text fw={600} fz="sm" mt="md" mb={4}>Leads de instalação</Text>
      <Group gap="xs" align="end" wrap="nowrap">
        <TextInput style={{ flex: 1 }} placeholder="500 Mega para o João na Av. João Naves, instalação amanhã, tel 34 99999-0000" value={lead} onChange={e => setLead(e.currentTarget.value)} onKeyDown={e => { if (e.key === 'Enter') novoLead(); }} aria-label="Nova venda com instalação" />
        <Button variant="light" onClick={novoLead}>Registrar</Button>
      </Group>
      <Text fz="xs" c="dimmed" mt={4}>Na véspera, às {jv.cfg('leadHora') || '18:00'}, o Jarvis manda a mensagem pronta para confirmar a visita técnica no WhatsApp do cliente.</Text>
      <Stack gap={6} mt="xs">
        {leads.map((l: any) => (
          <Paper key={l.id} withBorder p="xs" radius="md">
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <div style={{ minWidth: 0 }}><Text fw={600} fz="sm" truncate>{l.cliente} · {l.plano}</Text>
                <Text fz="xs" c="dimmed" truncate>{l.instalacao ? 'Instalação ' + fmtD(l.instalacao) + (l.turno ? ' (' + l.turno + ')' : '') : 'sem data'}{l.endereco ? ' · ' + l.endereco : ''}</Text></div>
              <Group gap={4} wrap="nowrap">
                <Tooltip label="Confirmar pelo WhatsApp"><ActionIcon component="a" href={jv.waLink(l)} target="_blank" rel="noopener" color="green" variant="light" aria-label={'WhatsApp de ' + l.cliente}><IconBrandWhatsapp size={18} /></ActionIcon></Tooltip>
                <Tooltip label="Instalada"><ActionIcon color="teal" variant="subtle" onClick={() => marcar(l, 'instalada')} aria-label="Marcar instalada"><IconCheck size={18} /></ActionIcon></Tooltip>
                <Tooltip label="Cancelada"><ActionIcon color="red" variant="subtle" onClick={() => marcar(l, 'cancelada')} aria-label="Marcar cancelada"><IconX size={18} /></ActionIcon></Tooltip>
              </Group>
            </Group>
          </Paper>))}
        {!leads.length && <Text fz="sm" c="dimmed">Nenhuma instalação pendente.</Text>}
      </Stack>
    </Card>
  );
}

/* ---------------- Jarvis hoje (Hoje) ---------------- */
function useRelogio(ms = 30000) { const [, set] = useState(0); useEffect(() => { const t = setInterval(() => set(x => x + 1), ms); return () => clearInterval(t); }, [ms]); }

export function JarvisHoje() {
  const { w } = useEngine();
  useRelogio();
  const [, force] = useState(0);
  const jv = J(w); if (!jv) return null;
  const f = jv.focoAtivo(), fx = jv.flex(), aj = jv.ajusteHoje(), calor = jv.calor(), lv = jv.leadsDaVespera(), ab = jv.checkinAberto();
  const flexTxt = fx && fx.moves.length ? jv.flexTexto({ ...fx, off: false }) : null;
  const restante = f ? Math.max(0, Math.round((new Date(f.ate).getTime() - Date.now()) / 60000)) : 0;
  const focar = (on: boolean) => { const r = on ? w.__rotina.call('rotina_adaptativa', { acao: 'foco', minutos: 50 }) : w.__rotina.call('rotina_adaptativa', { acao: 'encerrar_foco' }); Promise.resolve(r).then((x: any) => { toast(x.msg); force(n => n + 1); }); };
  const agenda = (desfazer: boolean) => { Promise.resolve(w.__rotina.call('rotina_adaptativa', { acao: desfazer ? 'desfazer_agenda' : 'reorganizar_agenda' })).then((x: any) => { toast(x.msg); force(n => n + 1); }); };
  const itens = [
    flexTxt && <Alert key="fx" p="xs" variant="light" color={fx.modo === 'foco_manha' ? 'teal' : 'yellow'} icon={<IconCalendarTime size={18} />} title={fx.modo === 'foco_manha' ? 'Agenda elástica: manhã de foco' : 'Agenda elástica: modo recuperação'}>
      <Text fz="sm">{flexTxt.replace(/^[^:]+: /, '')}</Text>
      <Button mt={6} size="compact-xs" variant="default" onClick={() => agenda(!fx.off)}>{fx.off ? 'Reaplicar' : 'Manter horários originais'}</Button></Alert>,
    aj && <Alert key="aj" p="xs" variant="light" color="orange" icon={<IconBarbell size={18} />} title="Ajuste pós-treino"><Text fz="sm">{aj.txt}</Text></Alert>,
    calor && <Alert key="ca" p="xs" variant="light" color="red" icon={<IconFlame size={18} />} title={`Dia quente: ${calor}°C`}><Text fz="sm">Beba +300 ml além da meta habitual (já somei 1 copo à meta de hoje).</Text></Alert>,
    ...lv.map((l: any) => <Alert key={'l' + l.id} p="xs" variant="light" color="green" icon={<IconBrandWhatsapp size={18} />} title={`Instalação amanhã: ${l.cliente}`}>
      <Text fz="sm">{l.plano}{l.turno ? ' · ' + l.turno : ''}{l.endereco ? ' · ' + l.endereco : ''}</Text>
      <Button mt={6} size="compact-xs" color="green" component="a" href={l.link} target="_blank" rel="noopener" leftSection={<IconBrandWhatsapp size={14} />}>Confirmar no WhatsApp</Button></Alert>),
  ].filter(Boolean);
  return (
    <Card>
      <Group justify="space-between" mb="xs" wrap="nowrap">
        <Group gap={8} wrap="nowrap"><span className="neon-dot" /><Title order={4}>Jarvis hoje</Title></Group>
        {ab && <Badge variant="dot" color="teal">em campo: {ab.ponto}</Badge>}
      </Group>
      <Paper withBorder p="xs" radius="md" mb={itens.length ? 'xs' : 0}>
        <Group justify="space-between" wrap="nowrap">
          <Group gap={8} wrap="nowrap"><IconFocus2 size={20} color={f ? 'var(--neon)' : 'var(--mantine-color-dimmed)'} />
            <div><Text fw={600} fz="sm">{f ? `Modo foco · ${restante} min` : 'Modo foco'}</Text><Text fz="xs" c="dimmed">{f ? 'Notificações do app pausadas e luz fria no escritório.' : '"Jarvis, bloqueia distrações" — pausa avisos e ajusta a luz.'}</Text></div></Group>
          <Button size="xs" variant={f ? 'default' : 'filled'} onClick={() => focar(!f)}>{f ? 'Encerrar' : 'Focar 50 min'}</Button>
        </Group>
      </Paper>
      <Stack gap="xs">{itens}</Stack>
      {!itens.length && !fx && <Group mt={6} gap="xs"><Text fz="xs" c="dimmed">Registre o sono para o Jarvis adaptar a agenda.</Text><Anchor fz="xs" onClick={() => agenda(false)}>Reorganizar agora</Anchor></Group>}
    </Card>
  );
}

/* ---------------- Lista de compras → WhatsApp (Dietas › Compras) ---------------- */
export function ListaWhats() {
  const { w } = useEngine();
  const jv = J(w); if (!jv) return null;
  const l = jv.listaCompras();
  return (
    <Paper withBorder p="md" radius="md">
      <Group justify="space-between" wrap="nowrap">
        <div><Text fw={600}><IconShoppingCart size={16} style={{ verticalAlign: -2 }} /> Lista do mercado por corredor</Text>
          <Text fz="xs" c="dimmed">{l.total ? `${l.total} itens pendentes: ${l.secoes.map((s: any) => s.secao + ' ' + s.itens.length).join(' · ')}` : 'Nada pendente na lista.'}</Text></div>
        <Button color="green" leftSection={<IconBrandWhatsapp size={16} />} component="a" href={l.whatsapp} target="_blank" rel="noopener" disabled={!l.total}>Enviar no WhatsApp</Button>
      </Group>
    </Paper>
  );
}

/* ---------------- O que tem no frio (Dietas › Marmitas) ---------------- */
export function FrioIA() {
  const { w } = useEngine();
  const [txt, setTxt] = useState(''), [busy, setBusy] = useState(false);
  const jv = J(w); if (!jv) return null;
  const fr = jv.frio(), dom = new Date().getDay() === 0;
  const gerar = async () => {
    setBusy(true); setTxt('');
    try { const r = await w.__caps.sample(fr.prompt, { cache: false }); setTxt((r && r.text) || fr.semIA); }
    catch { setTxt(fr.semIA + ' (IA indisponível agora.)'); }
    setBusy(false);
  };
  return (
    <Paper withBorder p="md" radius="md">
      <Group justify="space-between" wrap="nowrap" mb={txt ? 'xs' : 0}>
        <div><Text fw={600}><IconSnowflake size={16} style={{ verticalAlign: -2 }} /> Receitas com o que tem no frio{dom ? ' · hoje é dia de preparo' : ''}</Text>
          <Text fz="xs" c="dimmed">{fr.potes != null ? `${fr.potes} pote(s) no congelador · ` : ''}{fr.comprados.length} item(ns) já comprados · evita desperdício e compra repetida.</Text></div>
        <Button variant="light" onClick={gerar} loading={busy}>Sugerir</Button>
      </Group>
      {busy && <Loader size="xs" />}
      {txt && <Text fz="sm" style={{ whiteSpace: 'pre-wrap' }}>{txt}</Text>}
    </Paper>
  );
}

/* ---------------- Preferências do Jarvis (Ajustes) ---------------- */
export function JarvisConfig() {
  const { w } = useEngine();
  const [, force] = useState(0), [busy, setBusy] = useState(false);
  const jv = J(w); if (!jv) return null;
  const c = jv.cfg(), am = c.amanhecer || { on: false, hora: '05:30', min: 10, dias: [1, 2, 3, 4, 5, 6] };
  const set = (k: string, v: any) => { jv.cfg(k, v); force(x => x + 1); };
  const setAm = (o: any) => set('amanhecer', { ...am, ...o });
  const ouvir = async () => {
    setBusy(true);
    try { const r = await fetch('/api/briefing?periodo=semana&trigger_alexa=true', { headers: { Authorization: 'Bearer ' + (localStorage.getItem('mr-token') || '') } }); const j = await r.json(); toast(j.alexa && j.alexa.ok ? 'A Alexa está lendo o fechamento da semana.' : (j.text || j.error || 'Falhou'), j.alexa && j.alexa.ok ? 'teal' : 'yellow'); }
    catch { toast('Sem conexão', 'red'); }
    setBusy(false);
  };
  const s = jv.semana();
  return (
    <Card>
      <Title order={4} mb="xs">Jarvis: rotina adaptativa</Title>
      <Stack gap="sm">
        <Switch checked={c.flex !== false} onChange={e => set('flex', e.currentTarget.checked)} label="Agenda elástica pelo sono" description="Sono excelente: tarefas de foco pela manhã. Noite ruim (modo recuperação): manhã leve e burocrática, foco à tarde." />
        <Group gap="sm" align="end">
          <TextInput type="time" label="Lembrete de instalação na véspera" value={c.leadHora || '18:00'} onChange={e => set('leadHora', e.currentTarget.value || '18:00')} w={200} />
        </Group>
        <Paper withBorder p="sm" radius="md">
          <Group justify="space-between" wrap="nowrap" mb={6}><Text fw={600} fz="sm"><IconChartBar size={16} style={{ verticalAlign: -2 }} /> Fechamento semanal (domingo)</Text>
            <Switch checked={c.semanal !== false} onChange={e => set('semanal', e.currentTarget.checked)} aria-label="Fechamento semanal" /></Group>
          <Text fz="xs" c="dimmed" mb={6}>A Alexa/Fire Stick lê ~30 s e a TV mostra: treinos, água, gasto com alimentação e bairro mais lucrativo.</Text>
          <Group gap="xs" align="end"><TextInput type="time" label="Horário" value={c.semanalHora || '20:00'} onChange={e => set('semanalHora', e.currentTarget.value || '20:00')} w={120} />
            <Button size="xs" variant="light" loading={busy} onClick={ouvir}>Ouvir agora na Alexa</Button></Group>
          <Text fz="xs" mt={6}>{s.texto}</Text>
        </Paper>
        <Paper withBorder p="sm" radius="md">
          <Group justify="space-between" wrap="nowrap" mb={6}><Text fw={600} fz="sm"><IconSunrise size={16} style={{ verticalAlign: -2 }} /> Despertar com amanhecer simulado</Text>
            <Switch checked={!!am.on} onChange={e => setAm({ on: e.currentTarget.checked })} aria-label="Amanhecer simulado" /></Group>
          <Text fz="xs" c="dimmed" mb={6}>As luzes com papel "quarto" (Casa inteligente) acendem de 0 a 100% em tom amarelado antes do alarme do Sleep Cycle. Precisa do agendador (pg_cron) ligado.</Text>
          <Group gap="xs" align="end" wrap="wrap">
            <TextInput type="time" label="Alarme" value={am.hora} onChange={e => setAm({ hora: e.currentTarget.value || '05:30' })} w={110} />
            <NumberInput label="Minutos antes" value={am.min} min={5} max={30} onChange={v => setAm({ min: +v || 10 })} w={120} />
          </Group>
          <Chip.Group multiple value={(am.dias || []).map(String)} onChange={v => setAm({ dias: v.map(Number).sort() })}>
            <Group gap={4} mt={8}>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <Chip key={i} value={String(i)} size="xs">{d}</Chip>)}</Group>
          </Chip.Group>
        </Paper>
      </Stack>
    </Card>
  );
}
