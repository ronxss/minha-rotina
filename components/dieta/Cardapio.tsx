'use client';
import { useEffect, useState } from 'react';
import { Paper, Stack, Group, Title, Text, Badge, Button, ActionIcon, ScrollArea, UnstyledButton, Checkbox, Accordion, List, Progress, RingProgress, Chip, Textarea, Alert, SimpleGrid } from '@mantine/core';
import { IconChevronLeft, IconChevronRight, IconBarbell, IconSparkles, IconMinus, IconPlus, IconDroplet, IconScale, IconPencil, IconToolsKitchen2 } from '@tabler/icons-react';
import { useEngine } from '../engine';
import ComiDiferente from './ComiDiferente';

export function MesBar({ mes, onPer }: { mes: any; onPer: (v: number) => void }) {
  return (
    <Paper withBorder p={6} radius="md">
      <Group justify="space-between" wrap="nowrap">
        <ActionIcon variant="default" size="lg" onClick={() => onPer(-1)} aria-label="Mês anterior"><IconChevronLeft size={18} /></ActionIcon>
        <Group gap="xs"><Text fw={700}>{mes.rotulo}</Text>{!mes.atual && <Button size="compact-xs" variant="light" onClick={() => onPer(0)}>Mês atual</Button>}</Group>
        <ActionIcon variant="default" size="lg" onClick={() => onPer(1)} aria-label="Próximo mês"><IconChevronRight size={18} /></ActionIcon>
      </Group>
    </Paper>
  );
}

const FREE: [string, string][] = [['cafe', 'Café'], ['almoco', 'Almoço'], ['lanche', 'Café da tarde'], ['jantar', 'Jantar'], ['ceia', 'Ceia']];

export default function Cardapio() {
  const { w } = useEngine();
  const D = w.__dieta;
  const c = D.vm.cardapio();
  const [ai, setAi] = useState<string>(c.aiIn || '');
  const [comi, setComi] = useState<any>(null);
  useEffect(() => { setAi(c.aiIn || ''); }, [c.aiIn]);
  const comp = c.hoje ? D.compensa() : null;
  const ag = c.agua;
  const pct = ag.copos ? Math.min(100, Math.round(ag.feitos / ag.copos * 100)) : 0;
  const freeChange = (vals: string[]) => {
    const add = vals.find(v => !c.livres.includes(v)), del = c.livres.find((v: string) => !vals.includes(v));
    if (add) D.act('free', add); else if (del) D.act('free', del);
  };
  return (
    <Stack gap="md">
      <MesBar mes={c.mes} onPer={v => D.act('per', v)} />
      <ScrollArea type="auto" offsetScrollbars>
        <Group gap={6} wrap="nowrap" py={4}>
          {c.dias.map((d: any) => (
            <UnstyledButton key={d.d} onClick={() => D.act('day', d.d)} aria-pressed={d.d === c.dia} aria-label={`Dia ${d.d}`}>
              <Paper withBorder w={46} h={60} radius="md" bg={d.d === c.dia ? 'var(--mantine-color-indigo-filled)' : undefined}
                style={{ display: 'grid', placeItems: 'center', outline: d.hoje ? '2px solid var(--mantine-color-indigo-4)' : undefined, outlineOffset: 1 }}>
                <Stack gap={0} align="center">
                  <Text fz={11} c={d.d === c.dia ? 'white' : 'dimmed'}>{d.letra}</Text>
                  <Text fw={700} c={d.d === c.dia ? 'white' : undefined}>{d.d}</Text>
                  {d.treino && <div style={{ width: 6, height: 6, borderRadius: 6, background: d.d === c.dia ? 'white' : 'var(--mantine-color-orange-6)' }} />}
                </Stack>
              </Paper>
            </UnstyledButton>
          ))}
        </Group>
      </ScrollArea>

      <Paper withBorder p="lg" radius="md">
        <Title order={3}>{c.titulo}</Title>
        <Text c="dimmed" fz="sm">{c.treino ? `Treino às ${c.treino.t} (${c.treino.y})` : 'Dia sem treino'}{c.total ? ` · ${c.totalTxt} · proteína ${c.total.prot} de ${c.metaProt} g` : ''}</Text>
        {c.total && (
          <>
            <Progress.Root size={12} mt="sm" radius="xl">
              <Progress.Section value={c.pct.p} color="indigo" />
              <Progress.Section value={c.pct.c} color="orange" />
              <Progress.Section value={c.pct.g} color="teal" />
            </Progress.Root>
            <Group gap="md" mt={6}><Text fz="xs" c="indigo">● Proteína {c.pct.p}%</Text><Text fz="xs" c="orange">● Carboidrato {c.pct.c}%</Text><Text fz="xs" c="teal">● Gordura {c.pct.g}%</Text></Group>
          </>
        )}
        {c.real.fora > 0 && (
          <Paper withBorder p="xs" radius="md" mt="sm" bg="var(--mantine-color-orange-light)">
            <Text fz="sm" fw={600}>Com {c.real.fora} refeição{c.real.fora > 1 ? 'ões' : ''} fora do plano: {c.real.previstoTxt}</Text>
            <Text fz="xs" c="dimmed">Proteína do dia: {c.real.previsto ? c.real.previsto.prot : 0} de {c.metaProt} g{c.total && c.real.previsto && Math.abs(c.real.previsto.kcal - c.total.kcal) >= 50 ? ` · ${c.real.previsto.kcal - c.total.kcal >= 0 ? '+' : ''}${c.real.previsto.kcal - c.total.kcal} kcal em relação ao plano` : ''}</Text>
          </Paper>
        )}
        {c.real.consumido && <Text fz="xs" c="dimmed" mt={6}>Consumido até agora: {c.real.consumidoTxt}</Text>}
      </Paper>

      {comp && (
        <Alert color="grape" icon={<IconScale size={18} />} title={`Compensação: ${[...comp.fora.map((x: any) => x.h.toLowerCase() + ' diferente'), ...comp.livres.map((x: any) => x.h.toLowerCase() + ' livre')].join(', ')}`}>
          {comp.faltaProt > 0
            ? <>Para chegar a {comp.metaProt} g de proteína faltam <b>{comp.faltaProt} g</b>{comp.restantes.length ? <>: some cerca de <b>{comp.porRefeicao} g</b> em cada refeição que falta ({comp.restantes.join(', ').toLowerCase()}). 1 ovo ≈ 6 g; 1 concha de feijão ≈ 7 g.</> : '.'}</>
            : <>A proteína do dia continua na meta ({comp.realProt} de {comp.metaProt} g).</>}
          {comp.fora.length > 0 && Math.abs(comp.difKcal) >= 50 && <Text fz="sm" mt={4}>Calorias do dia: {comp.realKcal} kcal ({comp.difKcal > 0 ? `${comp.difKcal} acima` : `${-comp.difKcal} abaixo`} do plano de {comp.planejadoKcal} kcal){comp.difKcal > 150 && comp.restantes.length ? '. Nas próximas refeições, evite acréscimos de carboidrato e doces.' : '.'}</Text>}
          {comp.livres.map((x: any) => x.kcalRef ? <Text key={x.k} fz="sm" mt={4}>No {x.h.toLowerCase()} fora, mire em até ~{x.kcalRef} kcal e ~{x.protRef} g de proteína (a média do seu {x.h.toLowerCase()} no mês).</Text> : null)}
        </Alert>
      )}

      <Stack gap="xs">
        {c.refeicoes.map((m: any) => (
          <Paper key={m.key} withBorder p="md" radius="md" opacity={m.livre ? 0.7 : 1}>
            <Group justify="space-between" align="flex-start" wrap="nowrap">
              <Group gap="sm" align="flex-start" wrap="nowrap">
                <Badge variant="light" size="lg" radius="sm" miw={62} style={{ flexShrink: 0 }}>{m.t}</Badge>
                <Stack gap={2}>
                  <Group gap={6}>
                    <Text fw={700} td={m.feito ? 'line-through' : undefined}>{m.h}</Text>
                    {m.treino && <Badge size="xs" color="orange" leftSection={<IconBarbell size={10} />}>treino</Badge>}
                    {m.posTreino && <Badge size="xs" color="grape" variant="light">pós-treino</Badge>}
                    {m.marmita && <Badge size="xs" variant="outline">marmita</Badge>}
                    {m.livre && <Badge size="xs" color="gray" variant="light">livre</Badge>}
                    {m.comi && <Badge size="xs" color="orange" variant="light">comi diferente</Badge>}
                  </Group>
                  <Text fz="sm" td={m.comi ? 'line-through' : undefined} c={m.comi ? 'dimmed' : undefined}>{m.x}</Text>
                  {m.macrosTxt && <Text fz="xs" fw={600} c={m.comi ? 'dimmed' : 'indigo'} td={m.comi ? 'line-through' : undefined}>{m.macrosTxt}</Text>}
                  {m.comi && <>
                    <Text fz="sm" fw={600}>Comi: {m.comi.desc || 'outra coisa'}</Text>
                    <Text fz="xs" fw={600} c="orange">{m.comi.macrosTxt}{m.comi.fonte === 'ia' ? ' · estimado pela IA' : m.comi.fonte === 'tabela' ? ' · estimado pela tabela' : ''}</Text>
                  </>}
                  {(m.refeicao || m.livre) && (
                    <Button size="compact-xs" variant="subtle" color={m.comi ? 'orange' : 'gray'} px={4} w="fit-content" leftSection={m.comi ? <IconPencil size={13} /> : <IconToolsKitchen2 size={13} />}
                      onClick={() => setComi({ key: m.key, h: m.h, x: m.livre ? '' : m.x, macrosTxt: m.macrosTxt, marmita: m.marmita && !m.livre, comi: m.comi })}>
                      {m.comi ? 'Editar o que comi' : m.livre ? 'Lançar o que comi' : 'Comi outra coisa'}
                    </Button>
                  )}
                </Stack>
              </Group>
              {!m.livre && !m.comi && <Checkbox size="md" checked={m.feito} onChange={() => D.act('done', m.key)} aria-label={`Marcar ${m.h} como feito`} />}
            </Group>
            {m.receitas.length > 0 && (
              <Accordion variant="contained" mt="sm" radius="md" chevronPosition="left">
                <Accordion.Item value="r">
                  <Accordion.Control><Text fz="sm" fw={600} c="indigo">Como fazer</Text></Accordion.Control>
                  <Accordion.Panel>
                    <Stack gap="md">
                      {m.receitas.map((r: any) => (
                        <div key={r.id}>
                          <Text fw={700} fz="sm">{r.nome} <Text span c="dimmed" fz="xs">· {r.tempo}</Text></Text>
                          <Text fz="xs" c="dimmed" mb={4}>Porção: {r.porcao}</Text>
                          <List type="ordered" size="sm" spacing={2}>{r.passos.map((p: string, i: number) => <List.Item key={i}>{p}</List.Item>)}</List>
                          {r.esquentar && <Text fz="xs" mt={4}>{r.esquentar}</Text>}
                        </div>
                      ))}
                    </Stack>
                  </Accordion.Panel>
                </Accordion.Item>
              </Accordion>
            )}
          </Paper>
        ))}
      </Stack>

      <Paper withBorder p="md" radius="md">
        <Text fz="sm" c="dimmed" mb={6}>Vai comer fora? (a refeição vira livre e o plano se recalcula)</Text>
        <Chip.Group multiple value={c.livres} onChange={freeChange}>
          <Group gap={6}>{FREE.map(([k, l]) => <Chip key={k} value={k} size="sm">{l}</Chip>)}</Group>
        </Chip.Group>
      </Paper>

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        <Paper withBorder p="md" radius="md">
          <Group wrap="nowrap">
            <RingProgress size={96} thickness={10} roundCaps sections={[{ value: pct, color: pct >= 100 ? 'teal' : 'blue' }]} label={<IconDroplet size={24} color="var(--mantine-color-blue-6)" style={{ display: 'block', margin: 'auto' }} />} />
            <Stack gap={4}>
              <Text fw={700}>Água: {ag.feitos} de {ag.copos} copos</Text>
              <Text fz="xs" c="dimmed">{String(ag.litros).replace('.', ',')} L em copos de 250 ml{ag.treino ? ' · inclui +0,5 L do treino' : ''}{ag.recuperacao ? ' · +0,5 L do modo recuperação' : ''}</Text>
              <Group gap={6}>
                <ActionIcon variant="default" onClick={() => D.act('wa', ag.key, -1)} aria-label="Tirar um copo"><IconMinus size={16} /></ActionIcon>
                <ActionIcon variant="filled" onClick={() => D.act('wa', ag.key, 1)} aria-label="Mais um copo"><IconPlus size={16} /></ActionIcon>
              </Group>
            </Stack>
          </Group>
        </Paper>
        <Paper withBorder p="md" radius="md">
          <Text fw={700} mb={4}>Complementar com o que mais comprou</Text>
          <Text fz="xs" c="dimmed" mb="xs">Escreva o que comprou fora da lista e a IA sugere como encaixar, com os macros.</Text>
          <Textarea autosize minRows={2} value={ai} onChange={e => setAi(e.currentTarget.value)} placeholder="Ex.: 500 g de queijo branco, 6 iogurtes gregos, castanhas" />
          <Group mt="xs" gap="sm"><Button size="xs" leftSection={<IconSparkles size={14} />} onClick={() => D.aiSuggest(ai)} disabled={!ai.trim()}>Sugerir com IA</Button><Text fz="xs" c="dimmed">{c.aiSt}</Text></Group>
          {c.ai.length > 0 && <Stack gap={6} mt="sm">{c.ai.map((x: any, i: number) => (
            <Paper key={i} withBorder p="xs" radius="sm"><Text fw={600} fz="sm">{x.refeicao}</Text><Text fz="sm">{x.prato}</Text><Text fz="xs" c="indigo">{x.kcal} kcal · P {x.prot} g · C {x.carb} g · G {x.gord} g</Text></Paper>))}</Stack>}
        </Paper>
      </SimpleGrid>
      <ComiDiferente meal={comi} onClose={() => setComi(null)} />
      <Text fz="xs" c="dimmed">Macros estimados pelas quantidades cruas de cada porção (tabelas de composição de alimentos). Não substitui um nutricionista.</Text>
    </Stack>
  );
}
