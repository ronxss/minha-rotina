'use client';
/* Painel para a TV (navegador Silk do Fire TV Stick): alto contraste, fontes grandes, atualiza sozinho.
   Abra uma vez /tv?key=SUA_CHAVE; a chave fica salva neste aparelho. */
import { useEffect, useState } from 'react';
import { Box, Group, Stack, Text, SimpleGrid, RingProgress, ThemeIcon } from '@mantine/core';
import { IconCloudRain, IconSun, IconCircleCheck, IconCircle, IconToolsKitchen2, IconDroplet, IconBatteryCharging, IconSnowflake } from '@tabler/icons-react';

const C = { bg: '#05070d', card: '#11151f', line: '#273043', ink: '#ffffff', mut: '#aab4c8', acc: '#91a7ff', ok: '#69db7c', warn: '#ffa94d' };
const pad = (n: number) => String(n).padStart(2, '0');

function Painel({ title, children }: { title: string; children: React.ReactNode }) {
  return <Box p={28} style={{ background: C.card, border: `2px solid ${C.line}`, borderRadius: 20 }}><Text fz={26} fw={700} c={C.mut} mb={12} tt="uppercase" style={{ letterSpacing: 1 }}>{title}</Text>{children}</Box>;
}

export default function TV() {
  const [now, setNow] = useState<Date | null>(null);
  const [d, setD] = useState<any>(null), [wx, setWx] = useState<any>(null), [err, setErr] = useState('');
  useEffect(() => {
    const q = new URLSearchParams(location.search).get('key');
    try { if (q) localStorage.setItem('mr-token', q); } catch {}
    const key = q || (() => { try { return localStorage.getItem('mr-token') || ''; } catch { return ''; } })();
    const load = async () => {
      try {
        const r = await fetch('/api/tv?key=' + encodeURIComponent(key), { cache: 'no-store' }); const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); setD(j); setErr('');
      } catch (e: any) { setErr(e.message); }
    };
    const loadWx = async () => { try { const r = await fetch('/api/weather'); const j = await r.json(); setWx(r.ok ? j : { error: j.error || 'HTTP ' + r.status }); } catch (e: any) { setWx({ error: e.message }); } };
    setNow(new Date()); load(); loadWx();
    const t1 = setInterval(() => setNow(new Date()), 1000), t2 = setInterval(load, 60e3), t3 = setInterval(loadWx, 15 * 60e3);
    return () => { clearInterval(t1); clearInterval(t2); clearInterval(t3); };
  }, []);
  const chuva = wx?.chuva?.max_prob ?? null;
  const ag = d?.agua, agPct = ag?.meta ? Math.min(100, Math.round(ag.copos / ag.meta * 100)) : 0;
  return (
    <Box mih="100vh" p={40} style={{ background: C.bg, color: C.ink, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <Group justify="space-between" align="flex-start" mb={30}>
        <div>
          <Text fz={44} fw={800} c={C.ink}>{d ? `${d.saudacao}${d.nome ? ', ' + d.nome : ''}` : 'Minha Rotina'}</Text>
          <Text fz={28} c={C.mut}>{now ? now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) : ''}</Text>
        </div>
        <Text fz={120} fw={800} lh={1} c={C.ink} style={{ fontVariantNumeric: 'tabular-nums' }}>{now ? `${pad(now.getHours())}:${pad(now.getMinutes())}` : '--:--'}</Text>
      </Group>
      {err && <Text fz={26} c={C.warn} mb={20}>Não consegui atualizar: {err}. Abra /tv?key=SUA_CHAVE uma vez.</Text>}
      {d?.recuperacao?.on && <Box p={20} mb={24} style={{ background: '#3a2410', border: `2px solid ${C.warn}`, borderRadius: 16 }}><Group><IconBatteryCharging size={40} color={C.warn} /><Text fz={30} fw={700} c={C.warn}>Modo recuperação: {d.recuperacao.motivo}. Treino leve e +500 ml de água.</Text></Group></Box>}
      <SimpleGrid cols={3} spacing={28}>
        <Painel title="Clima · Uberlândia">
          {wx && !wx.error ? (
            <Stack gap={6}>
              <Group gap={16}>{chuva >= 40 ? <IconCloudRain size={70} color={C.acc} /> : <IconSun size={70} color="#ffd43b" />}<Text fz={84} fw={800} lh={1}>{Math.round(wx.temp)}°</Text></Group>
              <Text fz={28} c={C.mut}>{wx.descricao} · máx {Math.round(wx.max)}° · mín {Math.round(wx.min)}°</Text>
              <Text fz={30} fw={700} c={chuva >= 60 ? C.warn : C.ok}>Chuva até {chuva}%{wx.chuva?.hora && chuva >= 40 ? ` por volta das ${wx.chuva.hora}` : ' nas próximas 8 h'}</Text>
            </Stack>
          ) : <Text fz={28} c={C.mut}>{wx?.error ? 'Clima indisponível agora. Tento de novo em 15 min.' : 'Carregando clima…'}</Text>}
        </Painel>
        <Painel title="Próxima refeição">
          {d?.proxima ? (
            <Stack gap={8}>
              <Group gap={12}><IconToolsKitchen2 size={44} color={C.acc} /><Text fz={56} fw={800} lh={1}>{d.proxima.t}</Text></Group>
              <Text fz={36} fw={700}>{d.proxima.h}</Text>
              <Text fz={26} c={C.mut} lineClamp={3}>{d.proxima.x}</Text>
            </Stack>
          ) : <Text fz={30} c={C.mut}>{d ? 'Todas as refeições de hoje estão feitas.' : '…'}</Text>}
          {d?.degelo > 0 && <Group gap={10} mt={16}><IconSnowflake size={30} color={C.acc} /><Text fz={26} c={C.acc}>Hoje à noite: descongelar {d.degelo} pote(s)</Text></Group>}
        </Painel>
        <Painel title="Água">
          <Group gap={24} wrap="nowrap">
            <RingProgress size={200} thickness={20} roundCaps rootColor={C.line} sections={[{ value: agPct, color: agPct >= 100 ? 'teal' : 'blue' }]}
              label={<Stack gap={0} align="center"><IconDroplet size={36} color={C.acc} /><Text fz={44} fw={800} c={C.ink}>{ag ? ag.copos : '–'}</Text></Stack>} />
            <Stack gap={4}><Text fz={40} fw={800}>{ag ? `${ag.copos} de ${ag.meta}` : '–'}</Text><Text fz={26} c={C.mut}>copos de 250 ml</Text>
              {ag && ag.meta > ag.copos && <Text fz={28} c={C.warn}>Faltam {ag.meta - ag.copos}</Text>}</Stack>
          </Group>
        </Painel>
      </SimpleGrid>
      <Box mt={28}>
        <Painel title="Checklist de hoje">
          <SimpleGrid cols={2} spacing={14}>
            {(d?.checklist || []).map((x: any, i: number) => (
              <Group key={i} gap={14} wrap="nowrap" opacity={x.feito ? 0.5 : 1}>
                {x.feito ? <IconCircleCheck size={38} color={C.ok} /> : <IconCircle size={38} color={C.mut} />}
                <Text fz={32} fw={700} c={C.mut} w={110} style={{ fontVariantNumeric: 'tabular-nums' }}>{x.t}</Text>
                <Text fz={32} fw={600} td={x.feito ? 'line-through' : undefined}>{x.titulo}</Text>
              </Group>
            ))}
          </SimpleGrid>
          {d && !d.checklist.length && <Text fz={30} c={C.mut}>Nada para hoje.</Text>}
        </Painel>
      </Box>
      {d?.ponto?.saida_prevista && !d.ponto.saida_registrada && <Text fz={30} c={C.mut} mt={24}>Ponto: entrada {d.ponto.entrada} · saída prevista <b style={{ color: C.ink }}>{d.ponto.saida_prevista}</b></Text>}
    </Box>
  );
}
