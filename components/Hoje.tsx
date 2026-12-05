'use client';
import { useEffect, useRef, useState } from 'react';
import { Card, Stack, Group, Title, Text, Button, Badge, SimpleGrid, RingProgress, Timeline, Checkbox, ThemeIcon, Anchor, Alert, ActionIcon, Tooltip, Divider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconVolume, IconPlayerStop, IconBrandAmazon, IconDroplet, IconMeat, IconChecklist, IconTrendingUp, IconCloudRain, IconMapPin, IconRefresh, IconAlarm, IconBarbell, IconToolsKitchen2, IconHome, IconReceipt, IconPlus } from '@tabler/icons-react';
import { useEngine, speak, stopSpeak, onSpeaking, hm, brl, fmtD, todayKey, authHeaders } from './engine';
import { Alertas, Streaks, Fechamento } from './HojeExtras';
import { JarvisHoje } from './Jarvis';
import ComiDiferente from './dieta/ComiDiferente';
import { CasaHoje } from './Casa';

const PER = { manha: 'manhã', tarde: 'tarde', noite: 'noite' };

export function CityCard({ compact, semClima }: any) {
  const { city, loadCity } = useEngine();
  const c = city || {}, cl = c.clima || {}, v = c.vendas || {}, ch = cl.chuva || {};
  const chuva = ch.max_prob ?? null;
  return (
    <Card>
      <Group justify="space-between" mb="xs" wrap="nowrap">
        <Title order={4}>{semClima ? 'Movimento Uberlândia (Claro)' : 'Clima & Movimento Uberlândia (Claro)'}</Title>
        <Tooltip label="Atualizar"><ActionIcon variant="subtle" onClick={() => loadCity(true)} aria-label="Atualizar clima e movimento"><IconRefresh size={18} /></ActionIcon></Tooltip>
      </Group>
      {!city ? <Text c="dimmed" fz="sm">Buscando clima e movimento…</Text> : (
        <Stack gap="sm">
          {!semClima && <><Group gap="lg" wrap="wrap">
            <div><Text fz="xs" c="dimmed">Agora</Text><Text fz={28} fw={700} lh={1}>{cl.temp != null ? Math.round(cl.temp) + '°C' : '—'}</Text>{cl.descricao && <Text fz="xs" c="dimmed">{cl.descricao}</Text>}</div>
            <div><Text fz="xs" c="dimmed">Máx / mín</Text><Text fz="lg" fw={600}>{cl.max != null ? `${Math.round(cl.max)}° / ${Math.round(cl.min)}°` : '—'}</Text></div>
            <div><Text fz="xs" c="dimmed">Chuva (8 h)</Text><Text fz="lg" fw={600} c={chuva >= 60 ? 'red' : chuva >= 40 ? 'orange' : undefined}>{chuva != null ? chuva + '%' : '—'}</Text></div>
          </Group>
          {chuva >= 40 && <Alert color={chuva >= 70 ? 'red' : 'orange'} icon={<IconCloudRain size={18} />} p="xs">{chuva >= 70 ? 'Alta chance' : 'Chance'} de chuva por volta das {ch.hora}. Leve guarda-chuva e prefira pontos cobertos.</Alert>}
          {cl.erro && <Text fz="sm" c="dimmed">Clima indisponível agora ({cl.erro}).</Text>}</>}
          {!compact && !semClima && ch.horas && ch.horas.length > 0 && (
            <Group gap={6} align="flex-end" wrap="nowrap" h={64}>
              {ch.horas.map(h => (
                <Stack key={h.h} gap={2} align="center" style={{ flex: 1 }}>
                  <div title={`${h.h}: ${h.p}%`} style={{ width: '100%', maxWidth: 26, height: Math.max(3, Math.round(h.p / 100 * 44)), borderRadius: 4, background: h.p >= 60 ? 'var(--mantine-color-red-5)' : 'var(--mantine-color-indigo-4)' }} />
                  <Text fz={10} c="dimmed">{h.h.slice(0, 2)}h</Text>
                </Stack>
              ))}
            </Group>
          )}
          <Divider hidden={semClima} label={v.fonte === 'tomtom' ? 'Melhores pontos agora (trânsito ao vivo)' : 'Melhores pontos agora (estimativa por horário)'} labelPosition="left" />
          {(v.top || []).map((p, i) => (
            <Group key={p.id} justify="space-between" wrap="nowrap">
              <Group gap="sm" wrap="nowrap"><Badge variant={i ? 'light' : 'filled'} circle>{i + 1}</Badge><div><Text fw={600} fz="sm">{p.nome}</Text><Text fz="xs" c="dimmed">{p.detalhe}</Text></div></Group>
              <Anchor fz="sm" href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`} target="_blank" rel="noopener"><IconMapPin size={18} /></Anchor>
            </Group>
          ))}
          {v.dia && v.dia.frase && <Text fz="sm" c={v.dia.destaque ? 'teal' : 'dimmed'} fw={v.dia.destaque ? 600 : 400}>{v.dia.frase}</Text>}
        </Stack>
      )}
    </Card>
  );
}

/* Bloco grande do Bento: relógio, saudação e clima de agora (chuva das próximas horas em barras) */
function ClockTile() {
  const { w, city } = useEngine();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const cl = (city && city.clima) || {}, ch = cl.chuva || {}, chuva = ch.max_prob ?? null;
  let name = ''; try { name = w.__dieta.name(); } catch {}
  const p2 = (n: number) => String(n).padStart(2, '0');
  return (
    <Card className="tile-clock" padding="xl">
      <Stack gap="md" h="100%" justify="space-between">
        <div>
          <Group gap={8} mb={6}><span className="neon-dot" /><Text className="tile-label">Jarvis · Uberlândia</Text></Group>
          <div className="clock-big">{now ? <>{p2(now.getHours())}:{p2(now.getMinutes())}<span className="clock-sec">{p2(now.getSeconds())}</span></> : '--:--'}</div>
          <Text fw={600} mt={6} tt="capitalize">{now ? now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) : ''}</Text>
          <Text c="dimmed" fz="sm">{w.__manha.greet()}{name ? ', ' + name : ''}</Text>
        </div>
        <div>
          {cl.temp != null ? (
            <Group gap="md" align="flex-end" wrap="nowrap">
              <Text fz={44} fw={800} lh={1} className="neon-text">{Math.round(cl.temp)}°</Text>
              <div><Text fw={600} tt="capitalize">{cl.descricao || ''}</Text><Text fz="sm" c="dimmed">máx {Math.round(cl.max)}° · mín {Math.round(cl.min)}°</Text></div>
            </Group>
          ) : <Text c="dimmed" fz="sm">{cl.erro || (city && city.erro) ? 'Clima indisponível agora.' : 'Buscando o clima…'}</Text>}
          {chuva != null && <Badge mt="sm" variant="light" color={chuva >= 70 ? 'red' : chuva >= 40 ? 'orange' : 'teal'} leftSection={<IconCloudRain size={14} />}>
            {chuva >= 40 ? `Chuva ${chuva}% por volta das ${ch.hora}` : `Chuva até ${chuva}% nas próximas 8 h`}</Badge>}
          {ch.horas && ch.horas.length > 0 && (
            <Group gap={5} align="flex-end" wrap="nowrap" h={46} mt="sm">
              {ch.horas.map((h: any) => (
                <Stack key={h.h} gap={2} align="center" style={{ flex: 1 }}>
                  <div title={`${h.h}: ${h.p}%`} style={{ width: '100%', maxWidth: 22, height: Math.max(3, Math.round(h.p / 100 * 30)), borderRadius: 4, background: h.p >= 60 ? 'var(--mantine-color-red-5)' : 'var(--neon)', opacity: h.p >= 60 ? 1 : .75, transition: 'height .5s ease' }} />
                  <Text fz={10} c="dimmed">{h.h.slice(0, 2)}h</Text>
                </Stack>
              ))}
            </Group>
          )}
        </div>
      </Stack>
    </Card>
  );
}

function Ring({ label, value, max, unit, color, icon: I, children }: any) {
  const pct = max ? Math.min(100, Math.round(value / max * 100)) : 0;
  return (
    <Card padding="md">
      <Stack align="center" gap={4}>
        <RingProgress size={110} thickness={10} roundCaps sections={[{ value: pct, color: pct >= 100 ? 'teal' : color }]}
          label={<Stack gap={0} align="center"><I size={18} color={`var(--mantine-color-${color}-6)`} /><Text fw={700} fz="lg" lh={1.1}>{value}{max ? <Text span c="dimmed" fz="xs">/{max}</Text> : null}</Text>{unit && <Text fz={10} c="dimmed">{unit}</Text>}</Stack>} />
        <Text fw={600} fz="sm">{label}</Text>
        {children}
      </Stack>
    </Card>
  );
}

function Rings() {
  const { w, go } = useEngine();
  const water = w.__dieta.water() || { copos: 0, meta: 0 };
  const mac = w.__dieta.macros() || { feito: 0, meta: 0, planejado: 0 };
  const tk = w.__manha.tasksToday(), done = tk.filter(t => t.feita).length;
  const v = w.__manha.vendasStats();
  return (
    <>
      <div className="b-1"><Ring label="Água do dia" value={water.copos} max={water.meta} unit="copos" color="blue" icon={IconDroplet}>
        <Group gap={4}><Button size="compact-xs" variant="light" onClick={() => w.__dieta.addWater(1)}>+1 copo</Button><Button size="compact-xs" variant="subtle" onClick={() => w.__dieta.addWater(2)}>+500 ml</Button></Group>
      </Ring></div>
      <div className="b-1"><Ring label="Proteína" value={mac.feito} max={mac.meta} unit="g feitos" color="grape" icon={IconMeat}>
        <Text fz={11} c="dimmed">previsto hoje: {mac.planejado} g{mac.foraDoPlano ? " · com trocas" : ""}</Text>
      </Ring></div>
      <div className="b-1"><Ring label="Tarefas" value={done} max={tk.length} color="orange" icon={IconChecklist}>
        <Button size="compact-xs" variant="subtle" onClick={() => go('rotina', 'agenda')}>Abrir agenda</Button>
      </Ring></div>
      <div className="b-1"><Ring label="Vendas Claro" value={v.n} max={v.meta} unit="no mês" color="indigo" icon={IconTrendingUp}>
        <Text fz={11} c="dimmed">hoje {v.hoje}{v.metaDia ? ` / meta ${v.metaDia}` : ''}</Text>
      </Ring></div>
    </>
  );
}

function Hero() {
  const { w } = useEngine();
  const [speaking, setSpeaking] = useState(false);
  const [sending, setSending] = useState(false);
  useEffect(() => { onSpeaking(setSpeaking); return () => onSpeaking(() => {}); }, []);
  const s = w.__manha.summary();
  let name = ''; try { name = w.__dieta.name(); } catch {}
  const d = new Date();
  const ouvir = () => { if (speaking) { stopSpeak(); return; } w.__manha.markSpoke(); speak(s.voz); };
  const alexa = async () => {
    setSending(true);
    try {
      await w.__cloud.flush();
      const r = await fetch('/api/briefing?trigger_alexa=true', { headers: authHeaders(), cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) throw new Error('chave de acesso inválida (Ajustes › Nuvem)');
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      notifications.show(j.alexa && j.alexa.ok ? { color: 'teal', message: 'Enviado ao Voice Monkey: o aparelho Alexa configurado nele vai falar o resumo.' } : { color: 'orange', message: 'Resumo gerado, mas a Alexa não respondeu: ' + ((j.alexa && j.alexa.error) || 'confira o Voice Monkey') });
    } catch (e) { notifications.show({ color: 'red', message: 'Não consegui enviar: ' + e.message }); }
    setSending(false);
  };
  return (
    <Card padding="xl" className="tile-hero">
      <Stack gap="md">
        <Group justify="space-between" align="flex-start">
          <div>
            <Title order={3} c="white">Resumo do Jarvis</Title>
            <Text c="indigo.1" fz="sm">{w.__manha.greet()}{name ? ', ' + name : ''}. Isto é o que importa agora.</Text>
          </div>
          <Badge variant="white" color="indigo">resumo da {PER[s.periodo] || 'manhã'}</Badge>
        </Group>
        <Stack gap={6} className="summary">
          {s.parts.map((p, i) => <Text key={i} fz="md" lh={1.45} dangerouslySetInnerHTML={{ __html: p.scr }} />)}
        </Stack>
        <Group gap="sm">
          <Button variant="white" color="indigo" leftSection={speaking ? <IconPlayerStop size={18} /> : <IconVolume size={18} />} onClick={ouvir}>{speaking ? 'Parar' : 'Ouvir'}</Button>
          <Button variant="outline" color="gray.0" c="white" leftSection={<IconBrandAmazon size={18} />} loading={sending} onClick={alexa}>Enviar p/ Alexa</Button>
        </Group>
      </Stack>
    </Card>
  );
}

function Agenda() {
  const { w, go } = useEngine();
  const M = w.__manha, f = M.facts(), cur = hm();
  const [comi, setComi] = useState<any>(null);
  const prev = useRef<Record<string, boolean>>({}), [pop, setPop] = useState<string>('');
  const items: any[] = [];
  if (f.sl) items.push({ t: f.sl.wake, icon: IconAlarm, color: 'yellow', done: true, title: 'Acordou', sub: f.sl.mins ? 'dormiu ' + Math.floor(f.sl.mins / 60) + 'h' + String(f.sl.mins % 60).padStart(2, '0') + (f.sl.quality != null ? ' · qualidade ' + f.sl.quality + '%' : '') : null });
  if (f.g) items.push({ t: f.g.time, icon: IconBarbell, color: 'teal', done: true, title: 'Academia', sub: 'treino feito · estava ' + (M.CROWD[f.g.crowd] || '') });
  else if (f.isGym) {
    const b = M.bestSlot().best, tg = M.gymTarget();
    items.push({ t: tg, icon: IconBarbell, color: 'indigo', title: 'Academia', sub: 'janela 5h30–8h' + (b ? ' · mais vazio às ' + b.s : ''),
      extra: <Group gap={4} mt={4}><Text fz="xs" c="dimmed">Cheguei e estava:</Text>{[1, 2, 3].map(c => <Button key={c} size="compact-xs" variant="light" onClick={() => M.logGym(hm(), c)}>{M.CROWD[c]}</Button>)}</Group> });
  }
  M.tasksToday().forEach(t => items.push({ t: t.hora, icon: IconHome, color: 'orange', done: t.feita, late: !t.feita && t.hora < cur, title: t.titulo, check: on => M.setTask(t.id, on) }));
  (w.__dieta.meals() || []).forEach(m => items.push({ t: m.t, icon: IconToolsKitchen2, color: 'green', done: m.feito, title: m.h, sub: m.comi ? 'Comi: ' + (m.comi.desc || 'outra coisa') + ' · ' + m.comi.macrosTxt : m.x, livre: m.livre, comi: !!m.comi,
    check: m.livre || m.comi ? null : on => w.__dieta.markMeal(m.k, on),
    extra: <Button mt={2} size="compact-xs" variant="subtle" color={m.comi ? 'orange' : 'gray'} px={0} onClick={() => setComi({ key: m.key, h: m.h, x: m.livre ? '' : m.x, marmita: m.marmita && !m.livre, comi: m.comi })}>{m.comi ? 'Editar o que comi' : m.livre ? 'Lançar o que comi' : 'Comi outra coisa'}</Button> }));
  f.due.forEach(p => items.push({ t: '', icon: IconReceipt, color: 'red', title: p.desc, sub: (p.type === 'in' ? 'a receber' : 'a pagar') + ' · ' + brl(p.value) + (p.date < todayKey() ? ' · desde ' + fmtD(p.date) : ''),
    extra: <Button mt={4} size="compact-xs" variant="light" onClick={() => M.settle(p.id)}>{p.type === 'in' ? 'Recebi' : 'Paguei'}</Button> }));
  items.sort((a, b) => a.t.localeCompare(b.t));
  // micro-interação: o item que acabou de ser concluído "acende" por um instante
  useEffect(() => {
    const cur: Record<string, boolean> = {}; let novo = '';
    items.forEach(x => { const k = x.t + x.title; cur[k] = !!x.done; if (x.done && prev.current[k] === false) novo = k; });
    prev.current = cur; if (novo) { setPop(novo); const t = setTimeout(() => setPop(''), 700); return () => clearTimeout(t); }
  });
  const active = items.reduce((n, x, i) => (x.done ? i : n), -1);
  const late = items.filter(x => x.late).length;
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Title order={4}>Linha do dia</Title>
        {late ? <Badge color="orange" variant="light">{late} atrasada{late > 1 ? 's' : ''}</Badge> : <Badge color="teal" variant="light">em dia</Badge>}
      </Group>
      {!items.length ? <Text c="dimmed" fz="sm">Nada na agenda de hoje.</Text> : (
        <Timeline active={active} bulletSize={26} lineWidth={2}>
          {items.map((x, i) => (
            <Timeline.Item key={x.t + x.title} className={pop === x.t + x.title ? 'done-pop' : undefined} bullet={<x.icon size={14} />} color={x.done ? x.color : 'gray'} lineVariant={x.done ? 'solid' : 'dashed'}
              title={
                <Group justify="space-between" wrap="nowrap" gap="xs">
                  <Group gap={8} wrap="nowrap">
                    {x.t && <Text fz="sm" fw={700} c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>{x.t}</Text>}
                    <Text fz="sm" fw={600} td={x.done && x.check ? 'line-through' : undefined} c={x.done && x.check ? 'dimmed' : undefined}>{x.title}</Text>
                    {x.late && <Badge size="xs" color="orange" variant="light">atrasada</Badge>}
                    {x.livre && <Badge size="xs" color="gray" variant="light">livre</Badge>}
                    {x.comi && <Badge size="xs" color="orange" variant="light">comi diferente</Badge>}
                  </Group>
                  {x.check && <Checkbox checked={!!x.done} onChange={e => x.check(e.currentTarget.checked)} aria-label={'Concluir ' + x.title} />}
                </Group>
              }>
              {x.sub && <Text fz="xs" c="dimmed" lineClamp={2}>{x.sub}</Text>}
              {x.extra}
            </Timeline.Item>
          ))}
        </Timeline>
      )}
      <ComiDiferente meal={comi} onClose={() => setComi(null)} />
      <Group mt="md" gap="xs"><Button size="xs" variant="subtle" leftSection={<IconPlus size={14} />} onClick={() => go('rotina', 'agenda')}>Tarefas</Button><Button size="xs" variant="subtle" onClick={() => go('dieta')}>Cardápio completo</Button></Group>
    </Card>
  );
}

/* Painel Hoje em Bento Grid: 4 colunas no computador, 2 no celular */
export default function Hoje() {
  return (
    <div className="bento">
      <div className="b-2 b-r2"><ClockTile /></div>
      <Rings />
      <Alertas />
      <div className="b-full"><Hero /></div>
      <div className="b-2"><Agenda /></div>
      <div className="b-2 b-stack"><JarvisHoje /><CityCard semClima /><Streaks /><Fechamento /><CasaHoje /></div>
    </div>
  );
}
