'use client';
import { useEffect, useState } from 'react';
import { Tabs, Card, Stack, Group, Title, Text, Button, Badge, SimpleGrid, TextInput, NumberInput, SegmentedControl, Chip, Checkbox, ActionIcon, Table, Alert, FileButton, Textarea, Paper, Divider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconClock, IconListCheck, IconBed, IconBarbell, IconTrash, IconFingerprint, IconUpload, IconAlertTriangle } from '@tabler/icons-react';
import { useEngine, hm, fmtD, durTxt, ymd, todayKey, speak } from './engine';

/* ---------------- Ponto (cálculo do original: jornada + almoço, CLT, limite de 2h extras) ---------------- */
function Ponto() {
  const { w } = useEngine();
  const P = w.__pontoApi, v = P.get(), d = P.details();
  const field = (k, label) => (
    <Group gap="xs" align="flex-end" wrap="nowrap">
      <TextInput type="time" label={label} value={v[k] || ''} onChange={e => P.setField(k, e.currentTarget.value)} style={{ flex: 1 }} size="md" />
      <Button variant="light" size="md" onClick={() => P.setField(k, hm())}>Agora</Button>
    </Group>
  );
  const chips = (k, opts) => (
    <Chip.Group value={v[k]} onChange={x => P.setField(k, x)}>
      <Group gap={6} mt={6}>{opts.map(([val, l]) => <Chip key={val} value={val} size="xs">{l}</Chip>)}</Group>
    </Chip.Group>
  );
  const punch = async () => { const r = await w.__rotina.call('bater_ponto', { tipo: 'auto' }); notifications.show({ color: 'teal', message: r.msg }); };
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <Stack gap="md">
        <Card>
          <Group justify="space-between" mb="sm"><Title order={4}>Que horas eu saio?</Title>
            <SegmentedControl size="xs" value={v.mode} onChange={P.setMode} data={[{ label: 'Simples', value: 'S' }, { label: 'Completo', value: 'C' }]} /></Group>
          <Stack gap="sm">
            <div><TextInput type="time" label="Jornada do dia (sem contar almoço)" value={v.jornada} onChange={e => P.setField('jornada', e.currentTarget.value)} size="md" />
              {chips('jornada', [['06:00', '6h'], ['08:00', '8h'], ['08:48', '8h48'], ['09:00', '9h']])}</div>
            {field('entrada', 'Entrada')}
            <div><TextInput type="time" label={v.mode === 'C' ? 'Tempo de almoço previsto' : 'Tempo de almoço'} value={v.intervalo} onChange={e => P.setField('intervalo', e.currentTarget.value)} size="md" />
              {chips('intervalo', [['00:00', 'Sem'], ['00:30', '30min'], ['01:00', '1h'], ['01:30', '1h30'], ['02:00', '2h']])}</div>
            {v.mode === 'C' && <>{field('saiAlm', 'Saída para o almoço')}{field('volAlm', 'Volta do almoço')}
              <Text fz="xs" c="dimmed">Se ainda não voltou do almoço, uso o tempo de almoço previsto.</Text></>}
            {v.entrada && field('saida', 'Saída (para o banco de horas)')}
            <Group><Button leftSection={<IconFingerprint size={18} />} onClick={punch}>Bater ponto agora</Button><Button variant="subtle" color="gray" onClick={P.clear}>Limpar horários de hoje</Button></Group>
          </Stack>
        </Card>
      </Stack>
      <Stack gap="md">
        <Card style={{ textAlign: 'center' }} bg={d.vazio ? undefined : 'var(--mantine-color-teal-light)'}>
          <Text fz="xs" fw={700} tt="uppercase" c={d.vazio ? 'dimmed' : 'teal'}>Encerrar jornada às</Text>
          <Text fz={56} fw={800} lh={1.1} c={d.vazio ? 'dimmed' : undefined} style={{ fontVariantNumeric: 'tabular-nums' }}>{d.saida}</Text>
          <Text c="dimmed">{d.falta}</Text>
          {d.linhas.length > 0 && (
            <Table mt="md" verticalSpacing={6} fz="sm"><Table.Tbody>
              {d.linhas.map(([a, b], i) => <Table.Tr key={i}><Table.Td ta="left">{a}</Table.Td><Table.Td ta="right" fw={600}>{b}</Table.Td></Table.Tr>)}
            </Table.Tbody></Table>
          )}
        </Card>
        {d.avisos.length > 0 && <Alert color="orange" icon={<IconAlertTriangle size={18} />}>{d.avisos.map((a, i) => <div key={i}>{a}</div>)}</Alert>}
        <Banco />
      </Stack>
    </SimpleGrid>
  );
}

/* ---------------- Banco de horas do mês ---------------- */
const mm = (m: number) => (m < 0 ? '−' : '+') + Math.floor(Math.abs(m) / 60) + 'h' + String(Math.abs(m) % 60).padStart(2, '0');
function Banco() {
  const { w } = useEngine();
  const P = w.__pontoApi, b = P.banco(), d = P.details(), v = P.get();
  const toMin = (t: string) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const agora = toMin(hm()), saida = /^\d{2}:\d{2}/.test(d.saida) ? toMin(d.saida.slice(0, 5)) : null;
  const extra = saida != null && !v.saida && v.entrada ? agora - saida : null;
  return (
    <Card>
      <Group justify="space-between" mb="xs"><Title order={4}>Banco de horas do mês</Title><Badge size="lg" color={b.saldo >= 0 ? 'teal' : 'red'} variant="light">{mm(b.saldo)}</Badge></Group>
      {extra != null && extra >= 100 && extra < 120 && <Alert color="red" p="xs" mb="xs" icon={<IconAlertTriangle size={16} />}>Você está a {120 - extra} min do limite de 2h extras.</Alert>}
      {extra != null && extra >= 0 && extra < 100 && <Text fz="sm" c="orange" mb="xs">Fazendo hora extra: {mm(extra)} até agora (limite: 2h).</Text>}
      {!b.dias.length ? <Text fz="sm" c="dimmed">Bata a saída (ou preencha o campo "Saída") para o dia entrar no banco de horas.</Text> : (
        <Table verticalSpacing={4} fz="sm"><Table.Tbody>
          {b.dias.slice().reverse().slice(0, 10).map((x: any) => <Table.Tr key={x.data}><Table.Td>{fmtD(x.data)}</Table.Td><Table.Td c="dimmed">{x.entrada} → {x.saida}</Table.Td><Table.Td ta="right" fw={600} c={x.saldo >= 0 ? 'teal' : 'red'}>{mm(x.saldo)}</Table.Td></Table.Tr>)}
        </Table.Tbody></Table>
      )}
      <Text fz="xs" c="dimmed" mt="xs">Saldo = horas trabalhadas (sem o almoço) − jornada do dia, somado no mês. Você recebe um aviso 10 min antes do fim da jornada e outro com 1h40 de hora extra.</Text>
    </Card>
  );
}

/* ---------------- Agenda ---------------- */
function Agenda() {
  const { w } = useEngine();
  const M = w.__manha, S = M.getState(), cur = hm();
  const [title, setTitle] = useState<any>(''), [mode, setMode] = useState('fixed'), [time, setTime] = useState('07:00'), [rel, setRel] = useState<any>(10), [days, setDays] = useState(['1', '2', '3', '4', '5']);
  const add = () => {
    const t = M.addTask({ title, mode: mode === 'rel' ? 'rel' : 'fixed', time, rel, days: days.map(Number) });
    if (t) { setTitle(''); notifications.show({ message: 'Tarefa adicionada' }); }
  };
  const today = M.tasksToday();
  const all = S.tasks.slice().sort((a, b) => M.effTime(a).localeCompare(M.effTime(b)));
  const quando = t => (t.once ? 'só em ' + fmtD(t.once) : t.days.length === 7 ? 'todo dia' : t.days.slice().sort().map(i => M.DOW[i]).join(', '));
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <Card>
        <Title order={4} mb="sm">Tarefas de hoje</Title>
        {!today.length ? <Text c="dimmed" fz="sm">Nenhuma tarefa para hoje.</Text> : (
          <Stack gap="xs">{today.map(t => (
            <Paper key={t.id} withBorder p="xs" radius="md">
              <Group justify="space-between" wrap="nowrap">
                <Checkbox checked={t.feita} onChange={e => M.setTask(t.id, e.currentTarget.checked)} label={<Group gap={6}><Text fw={700} c="dimmed" fz="sm">{t.hora}</Text><Text fz="sm" td={t.feita ? 'line-through' : undefined}>{t.titulo}</Text></Group>} />
                {!t.feita && t.hora < cur && <Badge size="xs" color="orange" variant="light">atrasada</Badge>}
              </Group>
            </Paper>))}
          </Stack>
        )}
      </Card>
      <Card>
        <Title order={4} mb="sm">Nova tarefa</Title>
        <Stack gap="sm">
          <TextInput placeholder="Ex.: lavar a louça" value={title} onChange={e => setTitle(e.currentTarget.value)} aria-label="Nome da tarefa" />
          <SegmentedControl value={mode} onChange={setMode} data={[{ label: 'Horário fixo', value: 'fixed' }, { label: 'Depois de acordar', value: 'rel' }]} />
          {mode === 'fixed' ? <TextInput type="time" value={time} onChange={e => setTime(e.currentTarget.value)} aria-label="Horário" />
            : <NumberInput value={rel} onChange={setRel} min={0} step={5} suffix=" min após acordar" aria-label="Minutos após acordar" />}
          <Chip.Group multiple value={days} onChange={setDays}><Group gap={6}>{M.DOW.map((d, i) => <Chip key={i} value={String(i)} size="sm">{d}</Chip>)}</Group></Chip.Group>
          <Button onClick={add} disabled={!title.trim() || !days.length}>Adicionar tarefa</Button>
          <Text fz="xs" c="dimmed">Os dias marcados são os dias em que a tarefa aparece. Tarefas "depois de acordar" seguem a hora em que você acordou (sem registro, valem como 5h).</Text>
        </Stack>
      </Card>
      <Card style={{ gridColumn: '1 / -1' }}>
        <Title order={4} mb="sm">Todas as tarefas</Title>
        {!all.length ? <Text c="dimmed" fz="sm">Nenhuma tarefa cadastrada.</Text> : (
          <Stack gap={6}>{all.map(t => (
            <Group key={t.id} justify="space-between" wrap="nowrap">
              <Group gap="sm" wrap="nowrap"><Badge variant="light" w={74}>{t.rel != null ? '+' + t.rel + ' min' : t.time}</Badge><div><Text fz="sm">{t.title}</Text><Text fz="xs" c="dimmed">{quando(t)}</Text></div></Group>
              <ActionIcon variant="subtle" color="red" onClick={() => M.delTask(t.id)} aria-label={'Excluir ' + t.title}><IconTrash size={16} /></ActionIcon>
            </Group>))}
          </Stack>
        )}
      </Card>
    </SimpleGrid>
  );
}

/* ---------------- Sono (+ importação do CSV do Sleep Cycle, com o parser original) ---------------- */
function Sono() {
  const { w, ver } = useEngine();
  const M = w.__manha, S = M.getState(), sl = M.sleepToday();
  const [bed, setBed] = useState<any>(''), [wake, setWake] = useState<any>(''), [q, setQ] = useState<any>('');
  const [imp, setImp] = useState<any>(null), [paste, setPaste] = useState<any>('');
  const sig = JSON.stringify(sl || null) + (S.sleep.lastBed || '');
  useEffect(() => { setBed(sl ? sl.bed : S.sleep.lastBed || ''); setWake(sl ? sl.wake : ''); setQ(sl && sl.quality != null ? sl.quality : ''); }, [sig]); // eslint-disable-line
  const commit = (b, wk, qq) => { if (wk) M.upsertSleep(wk, b, qq, 'manual'); };
  const acordeiAgora = async () => { M.upsertSleep(hm(), bed, q, 'manual'); M.morningNotify(); if (S.cfg.voice !== false) { M.markSpoke(); speak(M.summary().voz); } };
  const doImport = txt => {
    try { const x = M.importCSV(txt); setImp({ ok: true, x }); setPaste(''); }
    catch (err) { setImp({ ok: false, H: err && err.H }); }
  };
  const onFile = f => { if (!f) return; const r = new FileReader(); r.onload = () => doImport(r.result); r.onerror = () => setImp({ ok: false, msg: 'Não consegui abrir o arquivo.' }); r.readAsText(f); };
  const hist = S.sleep.log.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
  const bars = S.sleep.log.filter(x => x.mins).sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
  const max = Math.max(480, ...bars.map(x => x.mins)), avg = M.sleepAvg(7);
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <Card>
        <Group justify="space-between" mb="sm"><Title order={4}>Sono de hoje</Title>
          <Badge color={sl && sl.mins ? (sl.mins < 360 ? 'orange' : 'teal') : 'gray'} variant="light">{sl ? (sl.mins ? durTxt(sl.mins) : 'acordou às ' + sl.wake) : 'sem registro hoje'}</Badge></Group>
        <Stack gap="sm">
          <SimpleGrid cols={3} spacing="xs">
            <TextInput type="time" label="Dormi às" value={bed} onChange={e => { setBed(e.currentTarget.value); commit(e.currentTarget.value, wake, q); }} />
            <TextInput type="time" label="Acordei às" value={wake} onChange={e => { setWake(e.currentTarget.value); commit(bed, e.currentTarget.value, q); }} />
            <NumberInput label="Qualidade %" value={q} min={0} max={100} onChange={setQ} onBlur={() => commit(bed, wake, q)} placeholder="Sleep Cycle" />
          </SimpleGrid>
          {!sl && <Button variant="light" onClick={acordeiAgora}>Acordei agora</Button>}
          {bars.length < 2 ? <Text c="dimmed" fz="sm">Com duas noites registradas, o gráfico das últimas noites aparece aqui.</Text> : (
            <div>
              <Text fz="xs" c="dimmed" mb={6}>Horas dormidas nas últimas noites · média {durTxt(avg)}</Text>
              <Group gap={6} align="flex-end" wrap="nowrap" h={96}>
                {bars.map((x, i) => (
                  <Stack key={x.date} gap={2} align="center" style={{ flex: 1 }}>
                    <Text fz={10} c="dimmed">{i === bars.length - 1 ? durTxt(x.mins) : ''}</Text>
                    <div title={`${fmtD(x.date)}: ${durTxt(x.mins)}`} style={{ width: '100%', maxWidth: 34, height: Math.max(4, Math.round(x.mins / max * 64)), borderRadius: 6, background: x.mins < 360 ? 'var(--mantine-color-orange-5)' : 'var(--mantine-color-indigo-5)' }} />
                    <Text fz={10} c="dimmed">{M.DOW[new Date(x.date + 'T12:00').getDay()]}</Text>
                  </Stack>))}
              </Group>
            </div>
          )}
        </Stack>
      </Card>
      <Card>
        <Title order={4} mb="sm">Últimas noites</Title>
        {!hist.length ? <Text c="dimmed" fz="sm">Nenhuma noite registrada ainda.</Text> : (
          <Stack gap={6}>{hist.map(x => (
            <Group key={x.date} justify="space-between" wrap="nowrap">
              <Group gap="xs" wrap="nowrap"><Badge variant="light" color="gray">{fmtD(x.date)}</Badge><Text fz="sm">{x.bed || '?'} → {x.wake}</Text>{(x.src === 'csv' || x.src === 'sleepcycle') && <Badge size="xs" variant="outline">Sleep Cycle</Badge>}</Group>
              <Group gap="xs" wrap="nowrap"><Text fz="sm" fw={600}>{durTxt(x.mins)}</Text><Badge size="sm" color={x.quality >= 75 ? 'teal' : x.quality != null && x.quality < 55 ? 'orange' : 'gray'} variant="light">{x.quality != null ? x.quality + '%' : '—'}</Badge></Group>
            </Group>))}
          </Stack>
        )}
      </Card>
      <Card style={{ gridColumn: '1 / -1' }}>
        <Title order={4} mb="xs">Importar do Sleep Cycle</Title>
        <Text fz="sm" c="dimmed" mb="sm">No Sleep Cycle: Perfil › Mais › Banco de dados › Exportar banco de dados para CSV. Escolha o arquivo aqui ou cole o texto. Noites repetidas são ignoradas.</Text>
        <Stack gap="sm">
          <FileButton onChange={onFile} accept=".csv,text/csv,text/plain">{props => <Button {...props} variant="light" leftSection={<IconUpload size={16} />} w="fit-content">Escolher arquivo CSV</Button>}</FileButton>
          <Textarea autosize minRows={3} maxRows={8} placeholder="Ou cole aqui o conteúdo do CSV (começa com Start;End;… ou Início;Fim;…)" value={paste} onChange={e => setPaste(e.currentTarget.value)} />
          <Button variant="default" w="fit-content" disabled={!paste.trim()} onClick={() => doImport(paste)}>Importar o texto colado</Button>
          {imp && (imp.ok
            ? <Alert color="teal">{imp.x.n} noite(s) importada(s){imp.x.upd ? ` · ${imp.x.upd} atualizada(s)` : ''}{imp.x.bad ? ` · ${imp.x.bad} linha(s) sem data legível` : ''}.</Alert>
            : <Alert color="orange">{imp.msg || 'Não reconheci isso como exportação do Sleep Cycle.'}{imp.H ? <Text fz="xs" mt={4}>Colunas encontradas: {imp.H.slice(0, 12).join(' · ')}</Text> : null}</Alert>)}
        </Stack>
      </Card>
    </SimpleGrid>
  );
}

/* ---------------- Treino ---------------- */
function Treino() {
  const { w } = useEngine();
  const M = w.__manha, S = M.getState(), g = M.gymToday();
  const [t, setT] = useState('05:30');
  const has = new Set(S.gym.log.map(l => l.date)), tk = todayKey();
  const { avg, best } = M.bestSlot();
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <Card>
        <Title order={4} mb="sm">Semana de treino</Title>
        <SimpleGrid cols={7} spacing={6}>
          {M.weekDates().map(d => {
            const dow = d.getDay(), plan = S.gym.days.includes(dow), done = has.has(ymd(d)), today = ymd(d) === tk;
            return (
              <Button key={dow} px={0} h={58} variant={done ? 'filled' : plan ? 'light' : 'default'} color={done ? 'teal' : 'indigo'} onClick={() => M.toggleGymDay(dow)} style={today ? { outline: '2px solid var(--mantine-color-indigo-5)', outlineOffset: 2 } : undefined}>
                <Stack gap={0} align="center"><Text fz={11}>{M.DOW[dow]}</Text><Text fw={700}>{d.getDate()}</Text></Stack>
              </Button>);
          })}
        </SimpleGrid>
        <Text fz="xs" c="dimmed" mt="sm">Toque num dia para planejar ou tirar o treino. Verde: treinou.</Text>
      </Card>
      <Card>
        <Title order={4} mb="sm">Registrar treino de hoje</Title>
        <Stack gap="sm">
          <TextInput type="time" label="Horário em que cheguei" value={t} min="05:00" max="09:00" onChange={e => setT(e.currentTarget.value)} />
          <Text fz="sm" c="dimmed">Como estava a academia?</Text>
          <Group>{[1, 2, 3].map(c => <Button key={c} variant="light" onClick={() => { M.logGym(t || hm(), c); notifications.show({ message: 'Treino registrado' }); }}>{['', 'Vazia', 'Ok', 'Cheia'][c]}</Button>)}</Group>
          {g ? <Badge color="teal" variant="light" size="lg">Hoje: chegou às {g.time}, academia {M.CROWD[g.crowd]}</Badge> : <Text fz="sm" c="dimmed">Ainda não registrado hoje.</Text>}
        </Stack>
      </Card>
      <Card style={{ gridColumn: '1 / -1' }}>
        <Title order={4} mb="sm">Lotação por horário</Title>
        <SimpleGrid cols={5} spacing="xs">
          {avg.map(x => (
            <Paper key={x.s} withBorder p="xs" ta="center" bg={best && x.s === best.s ? 'var(--mantine-color-teal-light)' : undefined}>
              <Text fw={700}>{x.s.replace(':', 'h')}</Text><Text fz="sm">{x.a === null ? '—' : M.CROWD[Math.round(x.a)]}</Text><Text fz="xs" c="dimmed">{x.n}x</Text>
            </Paper>))}
        </SimpleGrid>
        <Text fz="sm" c="dimmed" mt="sm">{best ? `O horário mais tranquilo tem sido ${best.s.replace(':', 'h')} (${best.n} registro${best.n > 1 ? 's' : ''}).` : 'Registre como estava a academia a cada treino para o app descobrir o horário mais vazio.'}</Text>
        <Divider my="sm" />
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <TextInput type="time" label="Horário em que pretendo chegar" value={S.gym.plan} min="05:30" max="08:00" onChange={e => M.setGymPlan(e.currentTarget.value)} />
          <NumberInput label="Avisar quantos minutos antes" value={S.gym.lead} min={0} max={90} step={5} onChange={v => M.setGymLead(v)} />
        </SimpleGrid>
        <Text fz="xs" c="dimmed" mt="xs">Chegada sugerida hoje: {M.gymTarget()} (calculada pela hora em que acordou e pelo horário mais vazio).</Text>
      </Card>
    </SimpleGrid>
  );
}

export default function RotinaPonto() {
  const { sub, setSub, isMobile } = useEngine();
  const val = ['ponto', 'agenda', 'sono', 'treino'].includes(sub) ? sub : 'ponto';
  return (
    <Tabs value={val} onChange={setSub} variant="pills" radius="md" keepMounted={false}>
      <Tabs.List mb="md" grow style={{ flexWrap: 'nowrap' }}>
        <Tabs.Tab value="ponto" px="xs" leftSection={isMobile ? null : <IconClock size={16} />}>Ponto</Tabs.Tab>
        <Tabs.Tab value="agenda" px="xs" leftSection={isMobile ? null : <IconListCheck size={16} />}>Agenda</Tabs.Tab>
        <Tabs.Tab value="sono" px="xs" leftSection={isMobile ? null : <IconBed size={16} />}>Sono</Tabs.Tab>
        <Tabs.Tab value="treino" px="xs" leftSection={isMobile ? null : <IconBarbell size={16} />}>Treino</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="ponto"><Ponto /></Tabs.Panel>
      <Tabs.Panel value="agenda"><Agenda /></Tabs.Panel>
      <Tabs.Panel value="sono"><Sono /></Tabs.Panel>
      <Tabs.Panel value="treino"><Treino /></Tabs.Panel>
    </Tabs>
  );
}
