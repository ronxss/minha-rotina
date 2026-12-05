'use client';
import { useState } from 'react';
import { Card, Stack, Group, Title, Text, Button, Badge, SimpleGrid, TextInput, NumberInput, Select, SegmentedControl, ActionIcon, Progress, Paper, Divider, RingProgress } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconTrash, IconTrendingUp } from '@tabler/icons-react';
import { useEngine, brl, fmtD, todayKey, parseVal } from './engine';
import { Campo } from './Jarvis';

function Kpi({ l, v, c }: any) {
  return <Paper withBorder p="sm" radius="md"><Text fz="xs" c="dimmed">{l}</Text><Text fw={700} fz="lg" c={c}>{v}</Text></Paper>;
}

/* ---------------- Vendas Claro ---------------- */
function Vendas() {
  const { w } = useEngine();
  const M = w.__manha, S = M.getState(), s = M.vendasStats();
  const [plano, setPlano] = useState<any>(''), [ponto, setPonto] = useState(M.PONTOS_VENDA[0]), [valor, setValor] = useState<any>('');
  const m = todayKey().slice(0, 7), list = S.vendas.log.filter(v => String(v.date).startsWith(m)).slice(0, 12);
  const add = () => { M.addSale({ plano: plano.trim() || 'Plano Claro', ponto, valor: valor === '' ? null : +valor }); setPlano(''); setValor(''); notifications.show({ color: 'teal', message: 'Venda registrada' }); };
  return (
    <Card>
      <Group justify="space-between" mb="sm"><Title order={4}>Vendas Claro do mês</Title><Badge color={s.meta && s.n >= s.meta ? 'teal' : 'indigo'} variant="light">{s.meta ? s.pct + '% da meta' : 'defina a meta'}</Badge></Group>
      <Group wrap="nowrap" align="center" mb="sm">
        <RingProgress size={96} thickness={10} roundCaps sections={[{ value: s.pct, color: s.pct >= 100 ? 'teal' : 'indigo' }]} label={<Stack gap={0} align="center"><IconTrendingUp size={16} color="var(--mantine-color-indigo-6)" /><Text fw={700}>{s.n}</Text></Stack>} />
        <SimpleGrid cols={2} spacing="xs" style={{ flex: 1 }}>
          <Kpi l={'Hoje' + (s.metaDia ? ' / meta do dia' : '')} v={s.hoje + (s.metaDia ? ' / ' + s.metaDia : '')} />
          <Kpi l="Comissão estimada" v={S.vendas.comissao ? brl(s.comissao) : '—'} c="teal" />
        </SimpleGrid>
      </Group>
      {s.porPonto.length > 0 && <Text fz="xs" c="dimmed" mb="sm">Por ponto: {s.porPonto.slice(0, 5).map(([k, n]) => `${k} ${n}`).join(' · ')}</Text>}
      <Stack gap="xs">
        <TextInput placeholder="Plano (ex.: Fibra 500 Mega)" value={plano} onChange={e => setPlano(e.currentTarget.value)} aria-label="Plano vendido" />
        <Group grow gap="xs">
          <Select data={M.PONTOS_VENDA} value={ponto} onChange={setPonto} allowDeselect={false} aria-label="Ponto ou bairro" />
          <NumberInput placeholder="Valor (opcional)" value={valor} onChange={setValor} min={0} decimalScale={2} decimalSeparator="," prefix="R$ " aria-label="Valor do plano" />
        </Group>
        <Button onClick={add}>Registrar venda</Button>
      </Stack>
      <Divider my="sm" />
      <SimpleGrid cols={2} spacing="xs">
        <NumberInput label="Meta do mês" defaultValue={S.vendas.meta || ''} min={0} onBlur={e => M.setVendasCfg('meta', e.currentTarget.value)} />
        <NumberInput label="Comissão por venda" defaultValue={S.vendas.comissao || ''} min={0} decimalScale={2} decimalSeparator="," prefix="R$ " onBlur={e => M.setVendasCfg('comissao', String(e.currentTarget.value).replace(/[^\d,.]/g, ''))} />
      </SimpleGrid>
      <Stack gap={6} mt="sm">
        {!list.length ? <Text c="dimmed" fz="sm">Nenhuma venda neste mês ainda.</Text> : list.map(v => (
          <Group key={v.id} justify="space-between" wrap="nowrap">
            <Group gap="xs" wrap="nowrap"><Badge variant="light" color="gray">{fmtD(v.date)} {v.time || ''}</Badge><div><Text fz="sm">{v.plano}</Text><Text fz="xs" c="dimmed">{v.ponto}{v.valor ? ' · ' + brl(v.valor) : ''}</Text></div></Group>
            <ActionIcon variant="subtle" color="red" onClick={() => M.delSale(v.id)} aria-label="Excluir venda"><IconTrash size={16} /></ActionIcon>
          </Group>))}
      </Stack>
    </Card>
  );
}

/* ---------------- Lançar ---------------- */
function Lancar() {
  const { w } = useEngine();
  const M = w.__manha;
  const [type, setType] = useState('out'), [val, setVal] = useState<any>(''), [cat, setCat] = useState(M.CATS[0]), [desc, setDesc] = useState<any>(''), [date, setDate] = useState(todayKey());
  const cats = type === 'in' ? M.CATS_IN : M.CATS;
  const salvar = () => { const v = parseVal(val); if (!(v > 0)) return; M.addTx(type, v, cats.includes(cat) ? cat : cats[0], desc.trim(), date); setVal(''); setDesc(''); notifications.show({ message: 'Lançamento salvo' }); };
  return (
    <Card>
      <Title order={4} mb="sm">Lançar agora</Title>
      <Stack gap="sm">
        <SegmentedControl value={type} onChange={t => { setType(t); setCat((t === 'in' ? M.CATS_IN : M.CATS)[0]); }} data={[{ label: 'Gastei', value: 'out' }, { label: 'Recebi', value: 'in' }]} />
        <Group grow gap="xs">
          <NumberInput placeholder="R$ 0,00" value={val} onChange={setVal} min={0} decimalScale={2} decimalSeparator="," prefix="R$ " aria-label="Valor" />
          <Select data={cats} value={cats.includes(cat) ? cat : cats[0]} onChange={setCat} allowDeselect={false} aria-label="Categoria" />
        </Group>
        <TextInput placeholder="Descrição (opcional)" value={desc} onChange={e => setDesc(e.currentTarget.value)} />
        <TextInput type="date" value={date} onChange={e => setDate(e.currentTarget.value)} aria-label="Data" />
        <Button onClick={salvar}>Salvar lançamento</Button>
      </Stack>
    </Card>
  );
}

/* ---------------- Resumo do mês ---------------- */
function Mes() {
  const { w } = useEngine();
  const M = w.__manha, S = M.getState(), s = M.finStats();
  const m = todayKey().slice(0, 7), by: Record<string, number> = {};
  S.tx.filter(t => t.date.startsWith(m) && t.type === 'out').forEach(t => { by[t.cat] = (by[t.cat] || 0) + t.value; });
  const arr = Object.entries(by).sort((a, b) => b[1] - a[1]), max = arr.length ? arr[0][1] : 1;
  return (
    <Card>
      <Title order={4} mb="sm">Resumo do mês</Title>
      <SimpleGrid cols={3} spacing="xs" mb="md">
        <Kpi l="Entradas" v={brl(s.inn)} c="teal" /><Kpi l="Saídas" v={brl(s.out)} /><Kpi l="Saldo" v={brl(s.inn - s.out)} c={s.inn - s.out < 0 ? 'red' : undefined} />
      </SimpleGrid>
      <Stack gap="xs">
        {arr.map(([c, v]) => <div key={c}><Group justify="space-between"><Text fz="sm">{c}</Text><Text fz="sm" fw={700}>{brl(v)}</Text></Group><Progress value={v / max * 100} size="sm" /></div>)}
        {!arr.length && <Text fz="sm" c="dimmed">Sem gastos neste mês ainda.</Text>}
      </Stack>
    </Card>
  );
}

/* ---------------- A receber e a pagar ---------------- */
function Contas() {
  const { w } = useEngine();
  const M = w.__manha, S = M.getState(), t = todayKey();
  const [type, setType] = useState('out'), [val, setVal] = useState<any>(''), [desc, setDesc] = useState<any>(''), [date, setDate] = useState<any>('');
  const add = () => { if (M.addPlanned({ type, value: val, desc, date })) { setVal(''); setDesc(''); } };
  const list = S.planned.filter(p => !p.done).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Card>
      <Title order={4} mb="sm">A receber e a pagar</Title>
      <Stack gap="sm">
        <SegmentedControl value={type} onChange={setType} data={[{ label: 'Vou pagar', value: 'out' }, { label: 'Vou receber', value: 'in' }]} />
        <Group grow gap="xs">
          <NumberInput placeholder="R$" value={val} onChange={setVal} min={0} decimalScale={2} decimalSeparator="," prefix="R$ " aria-label="Valor" />
          <TextInput type="date" value={date} onChange={e => setDate(e.currentTarget.value)} aria-label="Data" />
        </Group>
        <Group gap="xs" wrap="nowrap"><TextInput placeholder="Ex.: conta de luz" value={desc} onChange={e => setDesc(e.currentTarget.value)} style={{ flex: 1 }} aria-label="Descrição" /><Button onClick={add} disabled={!(parseVal(val) > 0) || !date}>Agendar</Button></Group>
        {!list.length ? <Text c="dimmed" fz="sm">Nada agendado.</Text> : list.map(p => (
          <Group key={p.id} justify="space-between" wrap="nowrap">
            <Group gap="xs" wrap="nowrap"><Badge color={p.date < t ? 'red' : p.date === t ? 'orange' : 'gray'} variant="light">{p.date === t ? 'hoje' : fmtD(p.date)}</Badge><Text fz="sm">{p.desc}</Text></Group>
            <Group gap="xs" wrap="nowrap"><Text fz="sm" fw={600} c={p.type === 'in' ? 'teal' : undefined}>{p.type === 'in' ? '+' : '−'}{brl(p.value)}</Text><Button size="compact-xs" variant="light" onClick={() => M.settle(p.id)}>{p.type === 'in' ? 'Recebi' : 'Paguei'}</Button></Group>
          </Group>))}
      </Stack>
    </Card>
  );
}

/* ---------------- Lançamentos ---------------- */
function Lancamentos() {
  const { w } = useEngine();
  const M = w.__manha, S = M.getState(), pend = S.tx.filter(t => !t.synced).length;
  return (
    <Card>
      <Group justify="space-between" mb="xs"><Title order={4}>Lançamentos</Title>{pend > 0 && <Badge color="orange" variant="light">{pend} para passar ao app</Badge>}</Group>
      <Text fz="xs" c="dimmed" mb="sm">Toque em "passar p/ app" depois de copiar o lançamento para o seu Controle Financeiro.</Text>
      <Stack gap={6}>
        {!S.tx.length ? <Text c="dimmed" fz="sm">Nenhum lançamento ainda.</Text> : S.tx.slice(0, 40).map(t => (
          <Group key={t.id} justify="space-between" wrap="nowrap">
            <Group gap="xs" wrap="nowrap"><Badge variant="light" color="gray">{fmtD(t.date)}</Badge><div><Text fz="sm">{t.desc || t.cat}</Text><Text fz="xs" c="dimmed">{t.cat}</Text></div></Group>
            <Group gap={6} wrap="nowrap">
              <Text fz="sm" fw={600} c={t.type === 'in' ? 'teal' : undefined}>{t.type === 'in' ? '+' : '−'}{brl(t.value)}</Text>
              {t.synced ? <Badge color="teal" variant="light" size="sm">no app</Badge> : <Button size="compact-xs" variant="default" onClick={() => M.syncTx(t.id)}>passar p/ app</Button>}
              <ActionIcon variant="subtle" color="red" onClick={() => M.delTx(t.id)} aria-label="Excluir lançamento"><IconTrash size={16} /></ActionIcon>
            </Group>
          </Group>))}
      </Stack>
    </Card>
  );
}

export default function Financas() {
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <Vendas />
      <Campo />
      <Lancar />
      <Mes />
      <Contas />
      <Lancamentos />
    </SimpleGrid>
  );
}
