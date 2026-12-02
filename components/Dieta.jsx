'use client';
import { Card, Group, Stack, Text, Title, Button, RingProgress, SimpleGrid, Badge } from '@mantine/core';
import { IconDroplet, IconSnowflake } from '@tabler/icons-react';
import { useEngine } from './engine';

/* Topo da aba Dieta & Marmitas. Logo abaixo aparece o módulo original da dieta (cardápio, marmitas, compras e
   ajustes), com todas as regras de macros, porções, potes, preços e lista de compras exatamente como antes. */
export function DietaTopo() {
  const { w } = useEngine();
  const D = w.__dieta;
  const water = D.water() || { copos: 0, meta: 0, litros: 0 };
  const mac = D.macros() || { feito: 0, meta: 0, planejado: 0, kcal: 0 };
  const meals = D.meals() || [];
  const prox = meals.find(m => !m.feito && !m.livre);
  const thaw = D.thaw();
  const pct = (a, b) => (b ? Math.min(100, Math.round(a / b * 100)) : 0);
  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
        <Card>
          <Group wrap="nowrap">
            <RingProgress size={84} thickness={9} roundCaps sections={[{ value: pct(water.copos, water.meta), color: 'blue' }]} label={<IconDroplet size={22} style={{ display: 'block', margin: 'auto' }} color="var(--mantine-color-blue-6)" />} />
            <Stack gap={4}>
              <Text fw={700}>{water.copos} de {water.meta} copos</Text>
              <Text fz="xs" c="dimmed">meta de {String(water.litros).replace('.', ',')} L hoje</Text>
              <Group gap={4}><Button size="compact-xs" variant="light" onClick={() => D.addWater(1)}>+1 copo</Button><Button size="compact-xs" variant="subtle" onClick={() => D.addWater(2)}>+500 ml</Button><Button size="compact-xs" variant="subtle" color="gray" onClick={() => D.addWater(-1)}>−1</Button></Group>
            </Stack>
          </Group>
        </Card>
        <Card>
          <Group wrap="nowrap">
            <RingProgress size={84} thickness={9} roundCaps sections={[{ value: pct(mac.feito, mac.meta), color: 'grape' }]} label={<Text ta="center" fz="xs" fw={700}>{pct(mac.feito, mac.meta)}%</Text>} />
            <Stack gap={2}>
              <Text fw={700}>Proteína {mac.feito} / {mac.meta} g</Text>
              <Text fz="xs" c="dimmed">das refeições marcadas como feitas</Text>
              <Text fz="xs" c="dimmed">planejado hoje: {mac.planejado} g · {mac.kcal} kcal</Text>
            </Stack>
          </Group>
        </Card>
        <Card>
          <Stack gap={6}>
            <Title order={5}>Próxima refeição</Title>
            {prox ? <><Group gap={6}><Badge variant="light">{prox.t}</Badge><Text fw={600} fz="sm">{prox.h}</Text></Group><Text fz="sm" c="dimmed" lineClamp={2}>{prox.x}</Text>
              <Button size="compact-sm" variant="light" w="fit-content" onClick={() => D.markMeal(prox.k, true)}>Marcar como feita</Button></> : <Text fz="sm" c="dimmed">Todas as refeições de hoje estão feitas.</Text>}
            {thaw > 0 && <Badge leftSection={<IconSnowflake size={12} />} color="cyan" variant="light" mt={4}>Hoje à noite: descongelar {thaw} pote{thaw > 1 ? 's' : ''}</Badge>}
          </Stack>
        </Card>
      </SimpleGrid>
      <Text fz="sm" c="dimmed">Cardápio do mês, marmitas, lista de compras e ajustes da dieta:</Text>
    </Stack>
  );
}
