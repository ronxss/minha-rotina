'use client';
import { useState } from 'react';
import { Paper, Stack, Group, Title, Text, Badge, Accordion, Checkbox, SimpleGrid, SegmentedControl, NumberInput, Button, CopyButton, Progress, Alert, TextInput, ActionIcon } from '@mantine/core';
import { IconCopy, IconCheck, IconCreditCard, IconTrash } from '@tabler/icons-react';
import { useEngine, brl } from '../engine';
import { MesBar } from './Cardapio';
import { ListaWhats } from '../Jarvis';

function Cartao({ c }: { c: any }) {
  return (
    <Paper withBorder p="lg" radius="md">
      <Title order={3} c={c.cabe ? undefined : 'red'}>{c.titulo}</Title>
      <Text c="dimmed" fz="sm" mb="md">{c.lede}</Text>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        <Paper p="md" radius="md" bg="var(--mantine-color-indigo-filled)" c="white">
          <Group justify="space-between"><Text fz="sm" c="indigo.1">Cartão alimentação</Text><IconCreditCard size={22} /></Group>
          <Text fz={30} fw={800}>{brl(c.saldo)}</Text>
          <Text fz="xs" c="indigo.1">saldo agora, de {brl(c.budget)}</Text>
          <Progress.Root size={10} mt="sm" radius="xl" bg="rgba(255,255,255,.25)">
            <Progress.Section value={c.pctGasto} color="white" />
            <Progress.Section value={c.pctPrevisto} color="rgba(255,255,255,.55)" />
          </Progress.Root>
          <Group gap="md" mt={6}><Text fz="xs">Gasto <b>{brl(c.gasto)}</b></Text><Text fz="xs">Previsto <b>{brl(c.previsto)}</b></Text><Text fz="xs">Sobra <b>{brl(c.sobra)}</b></Text></Group>
        </Paper>
        <SimpleGrid cols={2} spacing="xs">
          <Paper withBorder p="xs" radius="md"><Text fz="xs" c="dimmed">Custo por dia</Text><Text fw={700}>{brl(c.custoDia)}</Text></Paper>
          <Paper withBorder p="xs" radius="md"><Text fz="xs" c="dimmed">Refeições em marmita</Text><Text fw={700}>{c.refeicoes}</Text><Text fz={10} c="dimmed">{c.potes} potes · {c.preparos} preparos</Text></Paper>
          <Paper withBorder p="xs" radius="md"><Text fz="xs" c="dimmed">Proteína por dia</Text><Text fw={700}>≈ {c.protDia} g</Text><Text fz={10} c="dimmed">meta ≈ {c.metaProt} g</Text></Paper>
          <Paper withBorder p="xs" radius="md"><Text fz="xs" c="dimmed">Treinos feitos</Text><Text fw={700}>{c.treinos}</Text></Paper>
        </SimpleGrid>
      </SimpleGrid>
      {c.notas.map((n: string, i: number) => <Alert key={i} mt="sm" color="orange" p="xs">{n}</Alert>)}
    </Paper>
  );
}

export default function Compras() {
  const { w } = useEngine();
  const D = w.__dieta, v = D.vm.compras();
  const [xd, setXd] = useState(''), [xv, setXv] = useState<any>(''), [xdy, setXdy] = useState<any>(v.refD);
  return (
    <Stack gap="md">
      <MesBar mes={v.mes} onPer={x => D.act('per', x)} />
      <Cartao c={v.casal} />
      <ListaWhats />
      <Paper withBorder p="lg" radius="md">
        <Title order={3}>{v.titulo}</Title>
        <Text c="dimmed" fz="sm" mb="sm">{v.sub}</Text>
        <SegmentedControl fullWidth value={v.shop} onChange={x => D.act('setS', 'shop', x)} data={[{ label: 'Tudo toda semana', value: 'semanal' }, { label: 'Grande no dia 1 + frescos', value: 'mensal' }]} />
        <Text fz="xs" c="dimmed" mt={6}>{v.shopNota}</Text>
      </Paper>

      <Accordion variant="separated" radius="md">
        {v.trips.map((t: any) => {
          let cat = '';
          return (
            <Accordion.Item key={t.id} value={t.id}>
              <Accordion.Control>
                <Group justify="space-between" wrap="nowrap" pr="xs">
                  <div><Text fw={700}>{t.dia}</Text><Text fz="xs" c="dimmed">{t.pegos} de {t.itens.length} itens no carrinho · para {t.de} a {t.ate}</Text></div>
                  <Text fw={800} c="indigo" style={{ whiteSpace: 'nowrap' }}>≈ {brl(t.custo)}</Text>
                </Group>
              </Accordion.Control>
              <Accordion.Panel>
                <Stack gap={4}>
                  {t.itens.map((it: any) => {
                    const head = it.cat !== cat ? (cat = it.cat) : null;
                    return (
                      <div key={it.key}>
                        {head && <Text fz="xs" fw={700} tt="uppercase" c="indigo" mt="sm">{head}</Text>}
                        <Group justify="space-between" wrap="nowrap" py={4}>
                          <Checkbox checked={it.got} onChange={() => D.act('got', it.key)} label={<div><Text fz="sm" td={it.got ? 'line-through' : undefined}>{it.n}</Text><Text fz="xs" c="dimmed">{it.q}</Text></div>} />
                          <Text fz="sm" fw={600}>{brl(it.preco)}</Text>
                        </Group>
                      </div>
                    );
                  })}
                  <Group align="flex-end" mt="sm" gap="sm">
                    <NumberInput label="Quanto gastei" placeholder={brl(t.custo)} defaultValue={t.spent ?? ''} min={0} decimalScale={2} decimalSeparator="," prefix="R$ " w={170}
                      onBlur={e => D.act('spent', t.spentKey, String(e.currentTarget.value).replace(/[^\d,.]/g, '').replace(',', '.'))} />
                    <CopyButton value={t.texto}>{({ copied, copy }) => <Button variant="default" leftSection={copied ? <IconCheck size={16} /> : <IconCopy size={16} />} onClick={copy}>{copied ? 'Copiada!' : 'Copiar lista'}</Button>}</CopyButton>
                  </Group>
                  {t.spent != null && <Text fz="xs" c={t.spent <= t.custo ? 'teal' : 'red'}>{t.spent <= t.custo ? `${brl(t.custo - t.spent)} abaixo do previsto.` : `${brl(t.spent - t.custo)} acima do previsto.`}</Text>}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          );
        })}
      </Accordion>

      <Paper withBorder p="lg" radius="md">
        <Title order={4}>Outros gastos no cartão</Title>
        <Text c="dimmed" fz="sm" mb="sm">Padaria, ceia, delivery: tudo que sai do saldo e não está na lista.</Text>
        <Group align="flex-end" gap="xs">
          <TextInput label="O quê" placeholder="Ex.: ceia de Natal" value={xd} onChange={e => setXd(e.currentTarget.value)} style={{ flex: '2 1 160px' }} maxLength={60} />
          <NumberInput label="Valor" value={xv} onChange={setXv} min={0} decimalScale={2} decimalSeparator="," prefix="R$ " style={{ flex: '1 1 100px' }} />
          <NumberInput label="Dia" value={xdy} onChange={setXdy} min={1} max={v.PN} w={70} />
          <Button onClick={() => { D.act('extra', xd, xv, xdy); setXd(''); setXv(''); }} disabled={!(+xv > 0)}>Lançar gasto</Button>
        </Group>
        <Stack gap={4} mt="sm">
          {v.extras.length ? v.extras.map((x: any) => (
            <Group key={x.id} justify="space-between"><Text fz="sm">{x.dia} · {x.desc}</Text><Group gap={6}><Text fz="sm" fw={600}>{brl(x.v)}</Text><ActionIcon variant="subtle" color="red" onClick={() => D.act('delx', x.id)} aria-label="Apagar"><IconTrash size={14} /></ActionIcon></Group></Group>
          )) : <Text fz="sm" c="dimmed">Nenhum gasto extra lançado.</Text>}
        </Stack>
        <Text fw={700} mt="sm">Total gasto até agora: {brl(v.gastoTotal)}</Text>
      </Paper>
      <Text fz="xs" c="dimmed">Preços: média de São Paulo (Procon-SP/Dieese, out/2026) e estimativas. Ajuste ao seu mercado em Ajustes da dieta › Preços.</Text>
    </Stack>
  );
}
