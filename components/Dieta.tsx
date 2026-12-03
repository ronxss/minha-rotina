'use client';
import { Card, Group, Stack, Text, Title, Button, RingProgress, SimpleGrid, Badge, Tabs } from '@mantine/core';
import { IconDroplet, IconSnowflake, IconToolsKitchen2, IconFridge, IconShoppingCart, IconAdjustments } from '@tabler/icons-react';
import { useEngine } from './engine';
import Cardapio from './dieta/Cardapio';
import Marmitas from './dieta/Marmitas';
import Compras from './dieta/Compras';
import AjustesDieta from './dieta/AjustesDieta';

/* Dietas & Marmitas: toda a interface em Mantine. Os números (plano do mês, macros, porções, potes,
   compras e preços) vêm do motor original, sem nenhuma fórmula reescrita. */
export function DietaTopo() {
  const { w } = useEngine();
  const D = w.__dieta;
  const water = D.water() || { copos: 0, meta: 0, litros: 0 };
  const mac = D.macros() || { feito: 0, meta: 0, planejado: 0, kcal: 0 };
  const prox = (D.meals() || []).find((m: any) => !m.feito && !m.livre);
  const thaw = D.thaw(), sk = D.stock();
  const pct = (a: number, b: number) => (b ? Math.min(100, Math.round(a / b * 100)) : 0);
  return (
    <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
      <Card>
        <Group wrap="nowrap">
          <RingProgress size={84} thickness={9} roundCaps sections={[{ value: pct(water.copos, water.meta), color: 'blue' }]} label={<IconDroplet size={22} style={{ display: 'block', margin: 'auto' }} color="var(--mantine-color-blue-6)" />} />
          <Stack gap={4}>
            <Text fw={700}>{water.copos} de {water.meta} copos</Text>
            <Text fz="xs" c="dimmed">meta de {String(water.litros).replace('.', ',')} L hoje{water.recuperacao ? ' (+500 ml recuperação)' : ''}</Text>
            <Group gap={4}><Button size="compact-xs" variant="light" onClick={() => D.addWater(1)}>+1 copo</Button><Button size="compact-xs" variant="subtle" onClick={() => D.addWater(2)}>+500 ml</Button></Group>
          </Stack>
        </Group>
      </Card>
      <Card>
        <Group wrap="nowrap">
          <RingProgress size={84} thickness={9} roundCaps sections={[{ value: pct(mac.feito, mac.meta), color: 'grape' }]} label={<Text ta="center" fz="xs" fw={700}>{pct(mac.feito, mac.meta)}%</Text>} />
          <Stack gap={2}>
            <Text fw={700}>Proteína {mac.feito} / {mac.meta} g</Text>
            <Text fz="xs" c="dimmed">do que já comeu hoje · {mac.kcalFeito || 0} kcal</Text>
            <Text fz="xs" c="dimmed">previsto hoje: {mac.planejado} g · {mac.kcal} kcal{mac.foraDoPlano ? ` (plano: ${mac.kcalPlano} kcal)` : ''}</Text>
          </Stack>
        </Group>
      </Card>
      <Card>
        <Stack gap={6}>
          <Title order={5}>Próxima refeição</Title>
          {prox ? <><Group gap={6}><Badge variant="light">{prox.t}</Badge><Text fw={600} fz="sm">{prox.h}</Text></Group><Text fz="sm" c="dimmed" lineClamp={2}>{prox.x}</Text>
            <Button size="compact-sm" variant="light" w="fit-content" onClick={() => D.markMeal(prox.k, true)}>Marcar como feita</Button></> : <Text fz="sm" c="dimmed">Todas as refeições de hoje estão feitas.</Text>}
          <Group gap={6} mt={4}>
            <Badge leftSection={<IconFridge size={12} />} color={sk.alerta ? 'red' : 'indigo'} variant="light">{sk.potes} potes prontos</Badge>
            {thaw > 0 && <Badge leftSection={<IconSnowflake size={12} />} color="cyan" variant="light">descongelar {thaw} hoje à noite</Badge>}
          </Group>
        </Stack>
      </Card>
    </SimpleGrid>
  );
}

export default function Dieta() {
  const { sub, setSub, isMobile } = useEngine();
  const val = ['cardapio', 'marmitas', 'compras', 'ajustes'].includes(sub) ? sub : 'cardapio';
  return (
    <Stack gap="md">
      <DietaTopo />
      <Tabs value={val} onChange={setSub} variant="pills" radius="md" keepMounted={false}>
        <Tabs.List grow mb="md" style={{ flexWrap: 'nowrap' }}>
          <Tabs.Tab value="cardapio" px="xs" leftSection={isMobile ? null : <IconToolsKitchen2 size={16} />}>Cardápio</Tabs.Tab>
          <Tabs.Tab value="marmitas" px="xs" leftSection={isMobile ? null : <IconFridge size={16} />}>Marmitas</Tabs.Tab>
          <Tabs.Tab value="compras" px="xs" leftSection={isMobile ? null : <IconShoppingCart size={16} />}>Compras</Tabs.Tab>
          <Tabs.Tab value="ajustes" px="xs" leftSection={isMobile ? null : <IconAdjustments size={16} />}>Ajustes</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="cardapio"><Cardapio /></Tabs.Panel>
        <Tabs.Panel value="marmitas"><Marmitas /></Tabs.Panel>
        <Tabs.Panel value="compras"><Compras /></Tabs.Panel>
        <Tabs.Panel value="ajustes"><AjustesDieta /></Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
