'use client';
import { useEffect, useState } from 'react';
import { Tabs, Card, Stack, Group, Title, Text, Button, Badge, SimpleGrid, TextInput, NumberInput, SegmentedControl, Chip, Checkbox, ActionIcon, Table, Alert, FileButton, Textarea, Paper, Divider, Modal, Switch, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconListCheck, IconBed, IconBarbell, IconTrash, IconUpload, IconAlertTriangle, IconPencil } from '@tabler/icons-react';
import { useEngine, hm, fmtD, durTxt, ymd, todayKey, speak } from './engine';

/* ---------------- Editar tarefa ---------------- */
function EditarTarefa({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { w } = useEngine();
  const M = w.__manha;
  const t = id ? M.getState().tasks.find((x: any) => x.id === id) : null;
  const [f, setF] = useState<any>(null);
  useEffect(() => {
    if (!t) { setF(null); return; }
    setF({ title: t.title, mode: t.rel != null ? 'rel' : 'fixed', time: t.time || '07:00', rel: t.rel ?? 10, once: !!t.once, days: (t.days || []).map(String) });
  }, [id]); // eslint-disable-line
  if (!t || !f) return null;
  const set = (k: string) => (v: any) => setF((o: any) => ({ ...o, [k]: v }));
  const ok = f.title.trim() && (f.once || f.days.length);
  const salvar = () => {
    const r = M.updateTask(id, { title: f.title, mode: f.mode, time: f.time, rel: f.rel, once: f.once, days: f.days.map(Number) });
    if (r) { notifications.show({ message: 'Tarefa atualizada' }); onClose(); }
  };
  return (
    <Modal opened onClose={onClose} title={<Text fw={700}>Editar tarefa</Text>} centered>
      <Stack gap="sm">
        <TextInput label="Nome" value={f.title} onChange={e => set('title')(e.currentTarget.value)} maxLength={80} data-autofocus />
        <SegmentedControl value={f.mode} onChange={set('mode')} data={[{ label: 'Horário fixo', value: 'fixed' }, { label: 'Depois de acordar', value: 'rel' }]} />
        {f.mode === 'fixed' ? <TextInput type="time" label="Horário" value={f.time} onChange={e => set('time')(e.currentTarget.value)} />
          : <NumberInput label="Minutos após acordar" value={f.rel} onChange={set('rel')} min={0} step={5} suffix=" min" />}
        {t.once && <Switch checked={f.once} onChange={e => set('once')(e.currentTarget.checked)} label={`Só em ${fmtD(t.once)} (não repete)`} />}
        {!f.once && <div><Text fz="sm" fw={500} mb={4}>Dias em que aparece</Text>
          <Chip.Group multiple value={f.days} onChange={set('days')}><Group gap={6}>{M.DOW.map((d: string, i: number) => <Chip key={i} value={String(i)} size="sm">{d}</Chip>)}</Group></Chip.Group></div>}
        <Text fz="xs" c="dimmed">Se a tarefa já foi marcada como feita hoje, ela continua marcada.</Text>
        <Group justify="space-between" mt="xs">
          <Button variant="subtle" color="red" leftSection={<IconTrash size={16} />} onClick={() => { M.delTask(id); onClose(); }}>Excluir</Button>
          <Group gap="xs"><Button variant="default" onClick={onClose}>Cancelar</Button><Button onClick={salvar} disabled={!ok}>Salvar</Button></Group>
        </Group>
      </Stack>
    </Modal>
  );
}

/* ---------------- Agenda ---------------- */
function Agenda() {
  const { w } = useEngine();
  const M = w.__manha, S = M.getState(), cur = hm();
  const [edit, setEdit] = useState<string | null>(null);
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
                <Group gap={4} wrap="nowrap">
                  {!t.feita && t.hora < cur && <Badge size="xs" color="orange" variant="light">atrasada</Badge>}
                  <ActionIcon variant="subtle" onClick={() => setEdit(t.id)} aria-label={'Editar ' + t.titulo}><IconPencil size={16} /></ActionIcon>
                </Group>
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
              <Group gap={2} wrap="nowrap">
                <Tooltip label="Editar"><ActionIcon variant="subtle" onClick={() => setEdit(t.id)} aria-label={'Editar ' + t.title}><IconPencil size={16} /></ActionIcon></Tooltip>
                <Tooltip label="Excluir"><ActionIcon variant="subtle" color="red" onClick={() => M.delTask(t.id)} aria-label={'Excluir ' + t.title}><IconTrash size={16} /></ActionIcon></Tooltip>
              </Group>
            </Group>))}
          </Stack>
        )}
      </Card>
      <EditarTarefa id={edit} onClose={() => setEdit(null)} />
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
  const val = ['agenda', 'sono', 'treino'].includes(sub) ? sub : 'agenda';
  return (
    <Tabs value={val} onChange={setSub} variant="pills" radius="md" keepMounted={false}>
      <Tabs.List mb="md" grow style={{ flexWrap: 'nowrap' }}>
        <Tabs.Tab value="agenda" px="xs" leftSection={isMobile ? null : <IconListCheck size={16} />}>Agenda</Tabs.Tab>
        <Tabs.Tab value="sono" px="xs" leftSection={isMobile ? null : <IconBed size={16} />}>Sono</Tabs.Tab>
        <Tabs.Tab value="treino" px="xs" leftSection={isMobile ? null : <IconBarbell size={16} />}>Treino</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="agenda"><Agenda /></Tabs.Panel>
      <Tabs.Panel value="sono"><Sono /></Tabs.Panel>
      <Tabs.Panel value="treino"><Treino /></Tabs.Panel>
    </Tabs>
  );
}
