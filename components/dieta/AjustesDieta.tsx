'use client';
import { useState } from 'react';
import { Paper, Stack, Group, Title, Text, NumberInput, Slider, SegmentedControl, TextInput, Chip, Switch, Select, SimpleGrid, Button, Modal, Table } from '@mantine/core';
import { useEngine, brl } from '../engine';

function Sec({ t, sub, children }: { t: string; sub?: string; children: React.ReactNode }) {
  return <Paper withBorder p="lg" radius="md"><Title order={4} mb={sub ? 2 : 'sm'}>{t}</Title>{sub && <Text fz="sm" c="dimmed" mb="sm">{sub}</Text>}<Stack gap="sm">{children}</Stack></Paper>;
}
const num = (e: any) => String(e.currentTarget.value).replace(/[^\d,.]/g, '').replace(',', '.');

export default function AjustesDieta() {
  const { w } = useEngine();
  const D = w.__dieta, a = D.vm.ajustes(), act = D.act;
  const [conf, setConf] = useState(false);
  const toggleChip = (list: any[], key: string, type: string) => (vals: string[]) => {
    const on = list.filter(x => x.on).map(x => x[key]);
    const add = vals.find(v => !on.includes(v)), del = on.find(v => !vals.includes(v));
    if (add || del) act(type, add || del);
  };
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <Stack gap="md">
        <Sec t="Cartão">
          <NumberInput label="Valor que cai no cartão por mês" defaultValue={a.budget} min={0} decimalScale={2} decimalSeparator="," prefix="R$ " onBlur={e => act('setS', 'budget', num(e))} />
          <div>
            <Text fz="sm" fw={500}>Reserva para imprevistos e ceia: {a.reserve}%</Text>
            <Slider mt={6} min={0} max={30} step={5} defaultValue={a.reserve} marks={[0, 10, 20, 30].map(v => ({ value: v, label: v + '%' }))} onChangeEnd={v => act('setS', 'reserve', v)} />
            <Text fz="xs" c="dimmed" mt="lg">{brl(a.reservaValor)} ficam fora do plano.</Text>
          </div>
        </Sec>
        <Sec t="Pessoa">
          <SegmentedControl value={a.goal} onChange={v => act('setS', 'goal', v)} data={[{ label: 'Perder gordura', value: 'perder' }, { label: 'Manter', value: 'manter' }, { label: 'Ganhar massa', value: 'ganhar' }]} />
          <Group grow>
            <TextInput label="Nome" defaultValue={a.nome} maxLength={20} onBlur={e => act('pn', e.currentTarget.value)} />
            <NumberInput label="Peso (kg)" defaultValue={a.peso} min={35} max={200} step={0.5} decimalSeparator="," onBlur={e => act('pw', num(e))} />
          </Group>
          <div><Text fz="sm" fw={500} mb={4}>{a.nome} não come</Text>
            <Chip.Group multiple value={a.naoCome.filter((x: any) => x.on).map((x: any) => x.i)} onChange={toggleChip(a.naoCome, 'i', 'ex')}>
              <Group gap={6}>{a.naoCome.map((x: any) => <Chip key={x.i} value={x.i} size="xs">{x.n}</Chip>)}</Group></Chip.Group>
            <Text fz="xs" c="dimmed" mt={4}>Marcados saem das marmitas. Quando dá, entra um substituto (batata no lugar da batata-doce).</Text></div>
          <div><Text fz="sm" fw={500} mb={4}>Carnes que {a.nome} come</Text>
            <Chip.Group multiple value={a.carnesPessoa.filter((x: any) => x.on).map((x: any) => x.p)} onChange={toggleChip(a.carnesPessoa, 'p', 'np')}>
              <Group gap={6}>{a.carnesPessoa.map((x: any) => <Chip key={x.p} value={x.p} size="xs">{x.n}</Chip>)}</Group></Chip.Group>
            <Text fz="xs" c="dimmed" mt={4}>O peso ajusta a porção, a água e a meta de proteína.</Text></div>
        </Sec>
        <Sec t={`Treinos de ${a.nome}`} sub="Os dias e o horário marcados na aba Agenda & Ponto › Treino também valem aqui.">
          {a.treinos.map((t: any) => (
            <Group key={t.w} gap="xs" wrap="nowrap">
              <Text fw={700} w={36}>{t.dia}</Text>
              <Switch checked={t.on} onChange={() => act('tr', t.w, 'on')} aria-label={'Treino ' + t.diaLongo} />
              <TextInput type="time" defaultValue={t.t} onBlur={e => act('tr', t.w, 't', e.currentTarget.value)} w={110} aria-label={'Horário ' + t.diaLongo} />
              <Select data={t.tipos} value={t.y} onChange={v => v && act('tr', t.w, 'y', v)} allowDeselect={false} style={{ flex: 1 }} aria-label={'Tipo ' + t.diaLongo} />
            </Group>
          ))}
        </Sec>
      </Stack>
      <Stack gap="md">
        <Sec t="Refeições">
          <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="xs">
            {([['tC', 'Café'], ['tA', 'Almoço'], ['tL', 'Café da tarde'], ['tJ', 'Jantar'], ['tZ', 'Ceia']] as [string, string][]).map(([k, l]) =>
              <TextInput key={k} type="time" label={l} defaultValue={a.horarios[k]} onBlur={e => act('setS', k, e.currentTarget.value)} />)}
          </SimpleGrid>
          <Select label="Café da manhã" data={a.opcoes.cafe.map(([value, label]: any) => ({ value, label }))} value={a.cafe} onChange={v => v && act('setS', 'cafe', v)} allowDeselect={false} />
          <Select label="Café da tarde nos dias sem treino" description="No dia de treino, o lanche vira pré-treino, 1 h antes." data={a.opcoes.lanche.map(([value, label]: any) => ({ value, label }))} value={a.lanche} onChange={v => v && act('setS', 'lanche', v)} allowDeselect={false} />
          <Select label="Ceia" data={a.opcoes.ceia.map(([value, label]: any) => ({ value, label }))} value={a.ceia} onChange={v => v && act('setS', 'ceia', v)} allowDeselect={false} />
          <div><Text fz="sm" fw={500} mb={4}>Jantar</Text><SegmentedControl fullWidth value={a.jtipo} onChange={v => act('setS', 'jtipo', v)} data={[{ label: 'Sopa ou caldo', value: 'sopa' }, { label: 'Prato completo', value: 'prato' }]} />
            <Text fz="xs" c="dimmed" mt={4}>Sopa sai mais barata, esquenta fácil na panela e combina com perder gordura.</Text></div>
          <Switch checked={a.almoco} onChange={() => act('tog', 'almoco')} label="Marmita no almoço" />
          <Switch checked={a.jantar} onChange={() => act('tog', 'jantar')} label="Marmita no jantar" />
          <Switch checked={a.fds} onChange={() => act('tog', 'fds')} label="Marmitas também no fim de semana" />
        </Sec>
        <Sec t="Café puro" sub="Sem açúcar, xícara pequena (7 g de pó).">
          <Switch checked={a.cf.cafe} onChange={() => act('cf', 'cafe')} label="No café da manhã" />
          <Switch checked={a.cf.almoco} onChange={() => act('cf', 'almoco')} label="Depois do almoço" />
          <Switch checked={a.cf.lanche} onChange={() => act('cf', 'lanche')} label="No lanche e no pré-treino" />
          <Switch checked={a.cf.jantar} onChange={() => act('cf', 'jantar')} label="No jantar" />
        </Sec>
        <Sec t="Marmitas e compras">
          <div><Text fz="sm" fw={500} mb={4}>Ritmo do preparo</Text><SegmentedControl fullWidth value={a.prepMode} onChange={v => act('setS', 'prepMode', v)} data={[{ label: 'Toda semana', value: 'semanal' }, { label: 'A cada 15 dias', value: 'quinzenal' }]} /></div>
          <Select label="Dia do preparo" data={a.opcoes.dias.map(([v, l]: any) => ({ value: String(v), label: l }))} value={String(a.prepDay)} onChange={v => v != null && act('setS', 'prepDay', v)} allowDeselect={false} />
          <div><Text fz="sm" fw={500} mb={4}>Compras</Text><SegmentedControl fullWidth value={a.shop} onChange={v => act('setS', 'shop', v)} data={[{ label: 'Toda semana', value: 'semanal' }, { label: 'Grande no dia 1 + frescos', value: 'mensal' }]} /></div>
          <Switch checked={a.fit} onChange={() => act('tog', 'fit')} label="Trocar carnes caras para caber no orçamento" />
          <div><Text fz="sm" fw={500} mb={4}>Carnes que topa comer</Text>
            <Chip.Group multiple value={a.carnes.filter((x: any) => x.on).map((x: any) => x.p)} onChange={toggleChip(a.carnes, 'p', 'prot')}>
              <Group gap={6}>{a.carnes.map((x: any) => <Chip key={x.p} value={x.p} size="xs">{x.n}</Chip>)}</Group></Chip.Group></div>
        </Sec>
        <Sec t="Preços" sub="Corrija com o preço do seu mercado. Tudo se recalcula.">
          <Table verticalSpacing={4}><Table.Tbody>{a.precos.map((p: any) => (
            <Table.Tr key={p.i}><Table.Td><Text fz="sm">{p.n}</Text><Text fz={10} c="dimmed">{p.pl} · {p.fonte}</Text></Table.Td>
              <Table.Td w={130}><NumberInput size="xs" defaultValue={p.v} key={p.i + p.v} min={0} decimalScale={2} decimalSeparator="," prefix="R$ " onBlur={e => act('pp', p.i, num(e))} aria-label={'Preço ' + p.n} /></Table.Td></Table.Tr>))}</Table.Tbody></Table>
          <Button variant="default" onClick={() => act('resetpp')}>Voltar aos preços de referência</Button>
        </Sec>
        <Sec t="Dados da dieta">
          <Text fz="sm">{a.sync}</Text>
          <Button color="red" variant="light" onClick={() => setConf(true)}>Apagar tudo da dieta e recomeçar</Button>
        </Sec>
      </Stack>
      <Modal opened={conf} onClose={() => setConf(false)} title="Apagar a dieta?" centered>
        <Text fz="sm" mb="md">Isso apaga marcações, compras, gastos e ajustes da dieta. As outras partes do app continuam.</Text>
        <Group justify="flex-end"><Button variant="default" onClick={() => setConf(false)}>Cancelar</Button><Button color="red" onClick={() => { act('reset'); setConf(false); }}>Apagar</Button></Group>
      </Modal>
    </SimpleGrid>
  );
}
