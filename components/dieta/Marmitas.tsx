'use client';
import { useState } from 'react';
import { Paper, Stack, Group, Title, Text, Badge, Table, Accordion, List, SimpleGrid, Checkbox, Alert, NumberInput, Button, RingProgress, Tooltip } from '@mantine/core';
import { IconFridge, IconSnowflake, IconAlertTriangle } from '@tabler/icons-react';
import { useEngine } from '../engine';
import { MesBar } from './Cardapio';
import { FrioIA } from '../Jarvis';

const ESQUENTAR: [string, string][] = [
  ['Na véspera', 'Passe os potes do dia seguinte do freezer para a geladeira à noite. Sem micro-ondas não dá para descongelar na hora. O app avisa a noite certa.'],
  ['Prato', 'Vire o pote numa frigideira ou panela com 2 a 3 colheres de sopa de água, tampe e esquente em fogo médio-baixo por 6 a 8 min, mexendo. O vapor solta o arroz.'],
  ['Sopa', 'Na panela, mexendo, até ferver.'],
  ['Forno', 'Opcional: em marmitex de alumínio ou refratário, coberto com papel-alumínio, 180 °C por 20 a 25 min. Não leve vidro gelado direto ao forno quente: pode trincar.'],
  ['No trabalho', 'Esquente de manhã até sair vapor e ponha num pote térmico escaldado com água fervente. Coma em até 4 horas.']
];
const GUARDAR: [string, string][] = [
  ['Geladeira', 'Os potes dos 3 primeiros dias de cada preparo. Consuma em até 3 dias.'],
  ['Freezer', 'Todos os outros, a −18 °C, por até 30 dias. Na sopa, deixe 2 cm livres no pote: ela aumenta ao congelar.'],
  ['Esfriar', 'Espalhe em assadeiras rasas. Em até 2 h, tudo na geladeira ou no freezer.'],
  ['Potes', 'Como tudo vai para a panela, qualquer pote com tampa que aguente freezer serve.'],
  ['Etiqueta', 'Fita crepe na tampa: o que é, de quem é, data do preparo e data limite.']
];

function Estoque() {
  const { w } = useEngine();
  const k = w.__dieta.stock(), M = w.__manha;
  const [real, setReal] = useState<any>('');
  const corrigir = () => { const n = +real; if (!(n >= 0)) return; M.setStockAdj(k.mes, n - (k.produzidos - k.consumidos)); setReal(''); };
  return (
    <Paper withBorder p="md" radius="md">
      <Group wrap="nowrap" align="flex-start">
        <RingProgress size={92} thickness={10} roundCaps sections={[{ value: Math.min(100, k.necessarios ? k.potes / k.necessarios * 100 : 100), color: k.alerta ? 'red' : 'indigo' }]}
          label={<Stack gap={0} align="center"><IconFridge size={18} color="var(--mantine-color-indigo-6)" /><Text fw={800}>{k.potes}</Text></Stack>} />
        <Stack gap={4} style={{ flex: 1 }}>
          <Text fw={700}>Estoque de marmitas: {k.potes} pote{k.potes !== 1 ? 's' : ''}</Text>
          <Text fz="xs" c="dimmed">{k.produzidos} feitos nos preparos − {k.consumidos} comidos{k.ajuste ? ` ${k.ajuste > 0 ? '+' : '−'} ${Math.abs(k.ajuste)} de correção` : ''}. Cada almoço ou jantar de marmita marcado como feito dá baixa de 1 pote.</Text>
          {k.proximoPreparo && <Text fz="sm">Até o preparo de <b>{k.proximoPreparo.dia}</b>: {k.necessarios} refeição(ões) de marmita.</Text>}
          {k.alerta && <Alert color="red" p="xs" icon={<IconAlertTriangle size={16} />}>Estoque baixo: {k.potes} pote(s) para {k.necessarios} refeições. Antecipe o preparo ou marque refeições como livres.</Alert>}
          <Group gap="xs" align="flex-end" mt={4}>
            <NumberInput size="xs" w={150} label="Corrigir contagem real" placeholder="potes na geladeira + freezer" min={0} value={real} onChange={setReal} />
            <Button size="xs" variant="default" onClick={corrigir} disabled={real === ''}>Corrigir</Button>
          </Group>
        </Stack>
      </Group>
    </Paper>
  );
}

export default function Marmitas() {
  const { w } = useEngine();
  const D = w.__dieta, m = D.vm.marmitas(), cs = D.vm.casal();
  const smx = Math.max(1, ...cs.estoqueDia.map((x: any) => x.tot));
  return (
    <Stack gap="md">
      <MesBar mes={m.mes} onPer={v => D.act('per', v)} />
      <Estoque />
      <FrioIA />
      <Paper withBorder p="lg" radius="md">
        <Title order={3}>{m.titulo}</Title>
        <Text c="dimmed" fz="sm" mb="sm">{m.sub}</Text>
        <Table.ScrollContainer minWidth={420}>
          <Table striped highlightOnHover withTableBorder>
            <Table.Thead><Table.Tr><Table.Th>Preparo</Table.Th><Table.Th>Para os dias</Table.Th><Table.Th ta="right">Almoço</Table.Th><Table.Th ta="right">{m.sopa ? 'Sopa' : 'Jantar'}</Table.Th><Table.Th ta="right">Potes</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {m.tabela.map((r: any) => <Table.Tr key={r.preparo}><Table.Td fw={700}>{r.preparo}</Table.Td><Table.Td>{r.dias}</Table.Td><Table.Td ta="right">{r.al}</Table.Td><Table.Td ta="right">{r.ja}</Table.Td><Table.Td ta="right" fw={700}>{r.potes}</Table.Td></Table.Tr>)}
              <Table.Tr fw={700}><Table.Td>Total</Table.Td><Table.Td>{m.total.refeicoes} refeições</Table.Td><Table.Td ta="right">{m.total.al}</Table.Td><Table.Td ta="right">{m.total.ja}</Table.Td><Table.Td ta="right">{m.total.potes}</Table.Td></Table.Tr>
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        <Text fz="xs" c="dimmed" mt="sm">Porção crua por pote:</Text>
        {m.porcoes.map((p: any) => (
          <Text key={p.nome} fz="sm"><b>{p.nome}</b> ({p.peso} kg): frango {p.frango} g ou equivalente · arroz {p.arroz} g · feijão {p.feijao} g · legumes {p.legumes} g{p.sopaFrango ? ` · na sopa, ${p.sopaFrango} g de frango` : ''}{p.naoCome.length ? ` · não come ${p.naoCome.join(' nem ')}` : ''}</Text>
        ))}
      </Paper>

      <Paper withBorder p="md" radius="md">
        <Text fw={700} mb={4}>Potes guardados por dia</Text>
        <Text fz="xs" c="dimmed" mb="sm">Quantos ficam prontos ao fim de cada dia (planejado). Azul-escuro: freezer · claro: geladeira.</Text>
        <Group gap={2} align="flex-end" wrap="nowrap" h={80}>
          {cs.estoqueDia.map((x: any) => (
            <Tooltip key={x.d} label={`Dia ${x.d}: ${x.tot} potes (${x.fz} freezer, ${x.fr} geladeira)`}>
              <Stack gap={0} justify="flex-end" style={{ flex: 1, height: '100%' }}>
                <div style={{ height: `${x.fr / smx * 100}%`, background: 'var(--mantine-color-indigo-2)', borderRadius: '3px 3px 0 0' }} />
                <div style={{ height: `${x.fz / smx * 100}%`, background: 'var(--mantine-color-indigo-7)' }} />
              </Stack>
            </Tooltip>
          ))}
        </Group>
        <Group justify="space-between" mt={4}>{[1, 8, 15, 22, 29].map(d => <Text key={d} fz={10} c="dimmed">{d}</Text>)}</Group>
        <Text fz="xs" c="dimmed" mt={6}>No máximo {cs.fzMax} no freezer ao mesmo tempo.</Text>
      </Paper>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <Paper withBorder p="md" radius="md"><Text fw={700} mb="xs">Como esquentar sem micro-ondas</Text><Stack gap={6}>{ESQUENTAR.map(([t, d]) => <Text key={t} fz="sm"><b>{t}:</b> {d}</Text>)}</Stack></Paper>
        <Paper withBorder p="md" radius="md"><Text fw={700} mb="xs">Como guardar</Text><Stack gap={6}>{GUARDAR.map(([t, d]) => <Text key={t} fz="sm"><b>{t}:</b> {d}</Text>)}</Stack></Paper>
      </SimpleGrid>

      <div>
        <Title order={4} mb={4}>Preparo por preparo</Title>
        <Text fz="sm" c="dimmed" mb="sm">Toque para abrir o que cozinhar, o passo a passo e as noites de descongelar.</Text>
        <Accordion variant="separated" radius="md">
          {m.sessoes.map((s: any) => (
            <Accordion.Item key={s.id} value={s.id}>
              <Accordion.Control>
                <Group justify="space-between" wrap="nowrap" pr="xs">
                  <div><Text fw={700}>{s.dia}</Text><Text fz="xs" c="dimmed">para {s.de} a {s.ate} · {s.al} almoços, {s.ja} {m.sopa ? 'sopas' : 'jantares'}</Text></div>
                  <Group gap={6} wrap="nowrap">{s.prepFeito && <Badge color="teal" variant="light">feito</Badge>}<Text fw={800} c="indigo" style={{ whiteSpace: 'nowrap' }}>{s.potes} potes</Text></Group>
                </Group>
              </Accordion.Control>
              <Accordion.Panel>
                <Stack gap="md">
                  <Checkbox checked={s.prepFeito} onChange={() => D.act('done', s.prepKey)} label="Preparo feito (os potes entram no estoque)" />
                  <div><Text fw={700} fz="sm" mb={4}>Cardápio</Text><Group gap={6}>{s.cardapio.map((c: any, i: number) => (
                    <Badge key={i} variant="outline" size="lg" radius="sm" styles={{ label: { textTransform: 'none', whiteSpace: 'normal', height: 'auto' } }} h="auto" py={4}>
                      {c.t} <Text span fz={10} c="dimmed">· {c.m} · {c.n} pote{c.n > 1 ? 's' : ''}{c.note ? ' · ' + c.note : ''}</Text></Badge>))}</Group></div>
                  <div><Text fw={700} fz="sm" mb={4}>O que cozinhar (cru)</Text>
                    <Table verticalSpacing={4} fz="sm"><Table.Tbody>{s.cozinhar.map((x: any) => <Table.Tr key={x.n}><Table.Td>{x.n}</Table.Td><Table.Td ta="right" fw={600}>{x.q}</Table.Td></Table.Tr>)}</Table.Tbody></Table></div>
                  <div><Text fw={700} fz="sm" mb={4}>Passo a passo</Text><List type="ordered" size="sm" spacing={4}>{s.passos.map((p: string, i: number) => <List.Item key={i}>{p}</List.Item>)}</List></div>
                  <Group gap="xs"><Badge leftSection={<IconFridge size={12} />} variant="light">{s.geladeira} na geladeira</Badge>{s.freezer > 0 && <Badge leftSection={<IconSnowflake size={12} />} color="cyan" variant="light">{s.freezer} no freezer até {s.validadeFreezer}</Badge>}</Group>
                  {s.degelo.length > 0 && <div><Text fw={700} fz="sm" mb={4}>Noites de descongelar</Text>
                    <Table verticalSpacing={4} fz="sm"><Table.Tbody>{s.degelo.map((x: any) => <Table.Tr key={x.d}><Table.Td>{x.dia}, à noite</Table.Td><Table.Td ta="right" fw={600}>{x.potes} pote{x.potes > 1 ? 's' : ''}</Table.Td></Table.Tr>)}</Table.Tbody></Table></div>}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
      </div>
    </Stack>
  );
}
