'use client';
/* "Comi diferente": registra o que foi comido de fato numa refeição (fora da marmita ou do plano).
   A IA estima os macros pela descrição; os números ficam editáveis. Os totais do dia, a proteína do
   Hoje, a compensação e o estoque de marmitas passam a usar o que foi comido. */
import { useEffect, useState } from 'react';
import { Modal, Stack, Text, Textarea, Button, Group, NumberInput, SimpleGrid, Alert, Paper } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconSparkles, IconTrash } from '@tabler/icons-react';
import { useEngine } from '../engine';

export type MealRef = { key: string; h: string; x?: string; macrosTxt?: string; marmita?: boolean; comi?: any } | null;

const F: [string, string][] = [['kcal', 'Calorias (kcal)'], ['prot', 'Proteína (g)'], ['carb', 'Carboidrato (g)'], ['gord', 'Gordura (g)']];
const vazio = { kcal: '', prot: '', carb: '', gord: '' } as Record<string, any>;

export default function ComiDiferente({ meal, onClose }: { meal: MealRef; onClose: () => void }) {
  const { w } = useEngine();
  const D = w.__dieta;
  const [desc, setDesc] = useState(''), [m, setM] = useState<Record<string, any>>(vazio), [src, setSrc] = useState('manual');
  const [busy, setBusy] = useState(false), [porcao, setPorcao] = useState(''), [erro, setErro] = useState('');
  useEffect(() => {
    if (!meal) return;
    const c = meal.comi;
    setDesc(c ? c.desc : ''); setM(c ? { ...c.macros } : vazio); setSrc(c ? c.fonte : 'manual'); setPorcao(''); setErro('');
  }, [meal]);

  const estimar = async () => {
    setBusy(true); setErro('');
    try {
      const r = await D.estimate(desc); setM({ kcal: r.kcal, prot: r.prot, carb: r.carb, gord: r.gord });
      setPorcao((r.fonte === 'tabela' ? 'Tabela do app: ' : 'Porção considerada: ') + r.porcao); setSrc(r.fonte || 'ia'); if (r.aviso) setErro(r.aviso);
    }
    catch (e: any) { setErro(e.message || 'Não deu para estimar agora.'); }
    setBusy(false);
  };
  const ok = desc.trim() && (+m.kcal > 0 || +m.prot > 0);
  const salvar = () => {
    // otimista: grava no aparelho e a tela redesenha na hora; a nuvem sincroniza depois
    D.act('eat', meal!.key, { desc, kcal: m.kcal, prot: m.prot, carb: m.carb, gord: m.gord, src });
    notifications.show({ color: 'teal', message: `${meal!.h}: registrado (${Math.round(+m.kcal || 0)} kcal, ${Math.round(+m.prot || 0)} g de proteína).` });
    onClose();
  };
  const remover = () => { D.act('uneat', meal!.key); notifications.show({ message: `${meal!.h}: voltou ao planejado.` }); onClose(); };

  return (
    <Modal opened={!!meal} onClose={onClose} centered size="md" title={<Text fw={700}>O que você comeu no {meal?.h.toLowerCase()}?</Text>}>
      {meal && (
        <Stack gap="sm">
          {meal.x && <Paper withBorder p="xs" radius="md"><Text fz="xs" c="dimmed">Planejado</Text><Text fz="sm">{meal.x}</Text>{meal.macrosTxt && <Text fz="xs" c="indigo">{meal.macrosTxt}</Text>}</Paper>}
          <Textarea label="Descreva com as quantidades" autosize minRows={2} maxLength={200} value={desc} onChange={e => setDesc(e.currentTarget.value)}
            placeholder="Ex.: 2 fatias de pizza de calabresa e 1 lata de refrigerante" data-autofocus />
          <Group gap="xs">
            <Button variant="light" leftSection={<IconSparkles size={16} />} loading={busy} disabled={!desc.trim()} onClick={estimar}>Calcular macros</Button>
            {porcao && <Text fz="xs" c="dimmed" style={{ flex: 1 }}>{porcao}</Text>}
          </Group>
          {erro && <Alert color="orange" variant="light" p="xs"><Text fz="sm">{erro}</Text></Alert>}
          <SimpleGrid cols={2} spacing="xs">
            {F.map(([k, l]) => <NumberInput key={k} label={l} min={0} max={k === 'kcal' ? 5000 : 500} allowDecimal={false} value={m[k]} onChange={v => { setM(x => ({ ...x, [k]: v })); setSrc('manual'); }} />)}
          </SimpleGrid>
          {meal.marmita && <Text fz="xs" c="dimmed">A marmita desta refeição continua no estoque.</Text>}
          <Group justify="space-between" mt="xs">
            {meal.comi ? <Button variant="subtle" color="red" leftSection={<IconTrash size={16} />} onClick={remover}>Voltar ao planejado</Button> : <span />}
            <Button disabled={!ok} onClick={salvar}>Salvar</Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
