'use client';
import { useState } from 'react';
import { Alert, Group, Badge, Card, Title, Text, Button, Modal, Stepper, Stack, Checkbox, NumberInput, Select, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconBatteryCharging, IconFlame, IconDroplet, IconBarbell, IconWallet, IconFridge, IconMoonStars, IconSnowflake } from '@tabler/icons-react';
import { useEngine, brl, todayKey, parseVal } from './engine';

/* Modo recuperação (sono × treino) e estoque de marmitas baixo */
export function Alertas() {
  const { w, go } = useEngine();
  const rc = w.__manha.recovery(), sk = w.__dieta.stock();
  if (!rc.on && !sk.alerta) return null;
  return (
    <div className="b-full"><Stack gap="md">
      {rc.on && (
        <Alert color="orange" variant="light" icon={<IconBatteryCharging size={20} />} title="Modo recuperação">
          Noite difícil: {rc.motivo}. Hoje vale treino leve (caminhada, mobilidade) ou adiar sem culpa. A meta de água subiu 500 ml.
          <Group gap="xs" mt="xs">
            <Button size="compact-sm" variant="light" color="orange" onClick={() => { const r = w.__manha.moveGym(new Date().getDay(), null); notifications.show({ message: 'Treino de hoje adiado. Dias de treino: ' + r.join(', ') }); }}>Adiar o treino de hoje</Button>
            <Button size="compact-sm" variant="subtle" color="orange" onClick={() => go('rotina', 'treino')}>Ver treino</Button>
          </Group>
        </Alert>
      )}
      {sk.alerta && (
        <Alert color="red" variant="light" icon={<IconFridge size={20} />} title="Estoque de marmitas baixo">
          Restam {sk.potes} pote(s) para {sk.necessarios} refeições até o preparo de {sk.proximoPreparo.dia}.
          <Group gap="xs" mt="xs">
            {(sk.itens || []).length > 0 && <Button size="compact-sm" variant="light" color="red" onClick={async () => {
              try { const r = await w.__rotina.call('adicionar_tarefa', { titulo: 'Comprar: ' + sk.itens.join(', '), so_hoje: true }); notifications.show({ color: 'teal', message: `Nas tarefas de hoje (${r.hora}): comprar ${sk.itens.join(', ')}.` }); }
              catch (e: any) { notifications.show({ color: 'red', message: 'Não consegui adicionar: ' + e.message }); }
            }}>Pôr {sk.itens.join(', ')} na lista de hoje</Button>}
            <Button size="compact-sm" variant="subtle" color="red" onClick={() => go('dieta', 'marmitas')}>Ver marmitas</Button>
          </Group>
        </Alert>
      )}
    </Stack></div>
  );
}

/* Sequências: água, treino e orçamento do dia */
export function Streaks() {
  const { w, go } = useEngine();
  const s = w.__manha.streaks();
  const b = (n: number, label: string, I: any, color: string, tip: string) => (
    <Tooltip label={tip} multiline w={220} key={label}>
      <Badge size="lg" radius="sm" variant={n ? 'light' : 'outline'} color={n ? color : 'gray'} leftSection={<I size={14} />}>
        {n} dia{n !== 1 ? 's' : ''} {label}{n >= 3 ? ' 🔥' : ''}
      </Badge>
    </Tooltip>
  );
  return (
    <Card>
      <Group gap={6} mb="sm"><IconFlame size={18} color="var(--mantine-color-orange-6)" /><Text className="tile-label">Sequências</Text></Group>
      <Group gap="xs">
      {b(s.agua, 'de água', IconDroplet, 'blue', 'Dias seguidos batendo a meta de água (hoje conta quando bater).')}
      {b(s.treino, 'de treino', IconBarbell, 'teal', 'Treinos seguidos: dias sem treino planejado não quebram a sequência.')}
      {s.limiteDia ? b(s.orcamento, 'no orçamento', IconWallet, 'indigo', `Dias seguidos gastando até ${brl(s.limiteDia)} por dia.`)
        : <Button size="compact-xs" variant="subtle" onClick={() => go('ajustes')}>Definir limite de gasto diário</Button>}
      </Group>
    </Card>
  );
}

/* Fechamento rápido do dia: gastos, checklist e potes do freezer */
export function Fechamento() {
  const { w } = useEngine();
  const M = w.__manha, D = w.__dieta, S = M.getState();
  const [open, setOpen] = useState(false), [step, setStep] = useState(0), [val, setVal] = useState<any>(''), [cat, setCat] = useState<string>(M.CATS[0]);
  const fx = M.fechamento(), h = new Date().getHours();
  if (h < 18 && h >= 4 && !open) return null;
  const k = todayKey(), tx = S.tx.filter((t: any) => t.date === k), out = tx.filter((t: any) => t.type === 'out').reduce((a: number, t: any) => a + t.value, 0);
  const tasks = M.tasksToday(), meals = (D.meals() || []).filter((m: any) => !m.livre), thaw = D.thaw();
  const pend = tasks.filter((t: any) => !t.feita).length + meals.filter((m: any) => !m.feito).length;
  const ok = (campo: string, next: number) => { M.setFechamento(campo, true); setStep(next); };
  return (
    <Card>
      <Group justify="space-between" wrap="nowrap">
        <Group gap="xs" wrap="nowrap"><IconMoonStars size={20} color="var(--mantine-color-indigo-6)" /><div><Title order={4}>Fechamento do dia</Title>
          <Text fz="sm" c="dimmed">{fx.fechado ? 'Dia fechado. Bom descanso!' : `Gastos, ${pend} pendência(s) e ${thaw} pote(s) para tirar do freezer.`}</Text></div></Group>
        <Button style={{ flexShrink: 0 }} variant={fx.fechado ? 'default' : 'filled'} onClick={() => { setStep(fx.gastos ? (fx.checklist ? 2 : 1) : 0); setOpen(true); }}>{fx.fechado ? 'Rever' : 'Fechar o dia'}</Button>
      </Group>
      <Modal opened={open} onClose={() => setOpen(false)} title={<Text fw={700}>Fechamento do dia</Text>} size="lg" centered>
        <Stepper active={step} onStepClick={setStep} size="sm" allowNextStepsSelect={false}>
          <Stepper.Step label="Gastos" description={brl(out)}>
            <Stack gap="xs" mt="sm">
              {tx.length ? tx.map((t: any) => <Group key={t.id} justify="space-between"><Text fz="sm">{t.desc || t.cat}</Text><Text fz="sm" fw={600} c={t.type === 'in' ? 'teal' : undefined}>{t.type === 'in' ? '+' : '−'}{brl(t.value)}</Text></Group>)
                : <Text fz="sm" c="dimmed">Nenhum lançamento hoje.</Text>}
              <Group gap="xs" align="flex-end">
                <NumberInput label="Esqueci de lançar" placeholder="R$" value={val} onChange={setVal} min={0} decimalScale={2} decimalSeparator="," prefix="R$ " style={{ flex: 1 }} />
                <Select data={M.CATS} value={cat} onChange={v => setCat(v || M.CATS[0])} allowDeselect={false} w={140} aria-label="Categoria" />
                <Button variant="light" disabled={!(parseVal(val) > 0)} onClick={() => { M.addTx('out', parseVal(val), cat, ''); setVal(''); }}>Lançar</Button>
              </Group>
              <Button onClick={() => ok('gastos', 1)}>Gastos conferidos</Button>
            </Stack>
          </Stepper.Step>
          <Stepper.Step label="Checklist" description={`${pend} pendente(s)`}>
            <Stack gap={6} mt="sm">
              {tasks.map((t: any) => <Checkbox key={t.id} checked={t.feita} onChange={e => M.setTask(t.id, e.currentTarget.checked)} label={`${t.hora} · ${t.titulo}`} />)}
              {meals.map((m: any) => <Checkbox key={m.key} checked={m.feito} onChange={e => D.markMeal(m.k, e.currentTarget.checked)} label={`${m.t} · ${m.h}`} />)}
              <Button mt="xs" onClick={() => ok('checklist', 2)}>Checklist conferido</Button>
            </Stack>
          </Stepper.Step>
          <Stepper.Step label="Freezer" description={`${thaw} pote(s)`} icon={<IconSnowflake size={16} />}>
            <Stack gap="sm" mt="sm">
              <Text>{thaw ? <>Passe <b>{thaw} pote{thaw > 1 ? 's' : ''}</b> do freezer para a geladeira, para as marmitas de amanhã.</> : 'Hoje não precisa tirar nada do freezer.'}</Text>
              <Button onClick={() => { M.setFechamento('degelo', true); setStep(3); notifications.show({ color: 'teal', message: 'Dia fechado. Bom descanso!' }); }}>{thaw ? 'Já tirei do freezer' : 'Ok'}</Button>
            </Stack>
          </Stepper.Step>
          <Stepper.Completed><Text ta="center" mt="md" fw={600}>Dia fechado. Bom descanso! 🌙</Text><Group justify="center" mt="sm"><Button variant="default" onClick={() => setOpen(false)}>Fechar</Button></Group></Stepper.Completed>
        </Stepper>
      </Modal>
    </Card>
  );
}
