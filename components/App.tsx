'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell, Group, Text, Title, UnstyledButton, Stack, NavLink, Loader, Center, Badge, Box, ActionIcon, Divider } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useComputedColorScheme } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconSun, IconListCheck, IconSalad, IconWallet, IconSettings } from '@tabler/icons-react';
import { EngineCtx, hm, speak } from './engine';
import Hoje from './Hoje';
import Rotina from './Rotina';
import Dieta from './Dieta';
import Financas from './Financas';
import Ajustes from './Ajustes';
import Voice from './Voice';

/* 4 abas principais (menu inferior no celular, lateral no computador); Ajustes fica no ícone do topo */
const TABS: { v: string; l: string; s?: string; I: any }[] = [
  { v: 'hoje', l: 'Hoje', I: IconSun },
  { v: 'rotina', l: 'Rotina & Agenda', s: 'Rotina', I: IconListCheck },
  { v: 'dieta', l: 'Dietas & Marmitas', s: 'Dietas', I: IconSalad },
  { v: 'financas', l: 'Finanças', I: IconWallet }
];
const VIEWS = [...TABS.map(t => t.v), 'ajustes'];
const ALIAS: Record<string, string> = { agenda: 'rotina', treino: 'rotina', sono: 'rotina', marmita: 'dieta', marmitas: 'dieta', compras: 'dieta', fin: 'financas', config: 'ajustes' };

export default function App() {
  const isMobile = useMediaQuery('(max-width: 48em)', true);
  const scheme = useComputedColorScheme('light', { getInitialValueInEffect: true });
  const [tab, setTab] = useState('hoje');
  const [sub, setSub] = useState<any>(null);
  const [w, setW] = useState<any>(null);
  const [ver, setVer] = useState(0);
  const [city, setCity] = useState<any>(null);
  const [clock, setClock] = useState<any>('');
  const frame = useRef(null);

  const go = useCallback((v: string, s?: string) => { const t = ALIAS[v] || v; setTab(VIEWS.includes(t) ? t : 'hoje'); setSub(s || (['agenda', 'treino', 'sono', 'marmitas', 'compras'].includes(v) ? v : null)); window.scrollTo(0, 0); }, []);

  // abre na aba pedida (?tab=) e trata #acordei
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get('tab')) go(q.get('tab'));
    setClock(hm());
    const t = setInterval(() => setClock(hm()), 20000);
    return () => clearInterval(t);
  }, [go]);

  // liga ao motor original quando o iframe carrega
  const onLoad = useCallback(() => {
    const win = frame.current && frame.current.contentWindow;
    if (!win) return;
    let tries = 0;
    const wait = () => {
      if (win.__manha && win.__dieta && win.__rotina && win.__cloud) {
        // atualização otimista: o motor grava no aparelho na hora e a tela redesenha no mesmo evento
        // (o React agrupa as mudanças); a nuvem sincroniza depois, em segundo plano
        const bump = () => setVer(v => v + 1);
        win.addEventListener('rotina-change', bump);
        setW(win); bump();
        if (location.hash === '#acordei' && !win.__manha.sleepToday()) { win.__manha.upsertSleep(hm(), '', null, 'auto'); notifications.show({ message: 'Registrei que você acordou agora.' }); }
        if (location.hash.length > 1) { const h = location.hash.slice(1); if (h !== 'acordei') go(h); }
      } else if (tries++ < 200) setTimeout(wait, 50);
    };
    wait();
  }, [go]);

  // avisos e voz vindos do motor
  useEffect(() => {
    // lembretes do motor (tarefas, academia, gastos, marmitas) aparecem como notificações
    window.__legacyToast = (msg, action) => notifications.show({
      message: <span dangerouslySetInnerHTML={{ __html: String(msg) }} />, autoClose: action ? 15000 : 4000
    });
    window.__speak = text => speak(text);
  }, []);

  // tema claro/escuro também no motor (a dieta usa o mesmo tema)
  useEffect(() => { try { if (w) w.document.documentElement.setAttribute('data-theme', scheme); } catch {} }, [w, scheme]);

  // clima e movimento em Uberlândia
  const loadCity = useCallback(async fresh => {
    try {
      const r = await fetch('/api/city-intel' + (fresh ? '?fresh=1' : ''), { cache: fresh ? 'no-store' : 'default' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const c = await r.json(); setCity(c);
      if (frame.current && frame.current.contentWindow) { const win = frame.current.contentWindow; win.__cityData = c; try { win.__manha && win.__manha.refresh(); } catch {} }
    } catch (e) { setCity(c => c || { erro: String(e.message || e) }); }
  }, []);
  useEffect(() => { loadCity(false); const t = setInterval(() => document.visibilityState === 'visible' && loadCity(false), 15 * 60e3); return () => clearInterval(t); }, [loadCity]);
  useEffect(() => { if (w && city && !city.erro) { w.__cityData = city; try { w.__manha.refresh(); } catch {} } }, [w, city]);

  // resumo falado sozinho no primeiro toque da manhã (como no original)
  useEffect(() => {
    if (!w) return;
    const once = async () => {
      try {
        const S = w.__manha.getState();
        if (S.cfg.voice === false || w.__manha.spokeToday() || new Date().getHours() >= 12) return;
        w.__manha.markSpoke(); await speak(w.__manha.summary().voz);
      } catch {}
    };
    window.addEventListener('pointerdown', once, { once: true });
    return () => window.removeEventListener('pointerdown', once);
  }, [w]);


  const nav = TABS.map(t => (
    <NavLink key={t.v} active={tab === t.v} label={t.l} leftSection={<t.I size={20} stroke={1.7} />} onClick={() => go(t.v)} style={{ borderRadius: 8 }} />
  ));
  const name = w ? (() => { try { return w.__dieta.name(); } catch { return ''; } })() : '';

  return (
    <EngineCtx.Provider value={{ w, ver, city, isMobile, go, sub, setSub, loadCity }}>
      <AppShell header={{ height: 56 }} navbar={{ width: 240, breakpoint: 'sm', collapsed: { mobile: true } }} footer={{ height: 66, collapsed: !isMobile }} padding="md">
        <AppShell.Header px="md">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Group gap={8} wrap="nowrap">
              <img src="/icons/icon.svg" alt="" width={28} height={28} style={{ borderRadius: 7 }} />
              <Title order={4}>Minha Rotina{name ? <Text span c="dimmed" fw={500}> · {name}</Text> : null}</Title>
            </Group>
            <Group gap="xs" wrap="nowrap">
              <Text fw={700} fz="xl" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>{clock}</Text>
              <ActionIcon variant={tab === 'ajustes' ? 'filled' : 'subtle'} size="lg" radius="xl" onClick={() => go('ajustes')} aria-label="Ajustes"><IconSettings size={20} /></ActionIcon>
            </Group>
          </Group>
        </AppShell.Header>

        <AppShell.Navbar p="sm"><Stack gap={4}>{nav}<Divider my="xs" /><NavLink active={tab === 'ajustes'} label="Ajustes" leftSection={<IconSettings size={20} stroke={1.7} />} onClick={() => go('ajustes')} style={{ borderRadius: 8 }} /></Stack></AppShell.Navbar>

        <AppShell.Main>
          <Box maw={1100} mx="auto" pb={isMobile ? 90 : 40}>
            {!w ? <Center h={300}><Stack align="center"><Loader /><Text c="dimmed">Carregando seus dados…</Text></Stack></Center> : (
              <>
                {tab === 'hoje' && <Hoje />}
                {tab === 'rotina' && <Rotina />}
                {tab === 'dieta' && <Dieta />}
                {tab === 'financas' && <Financas />}
                {tab === 'ajustes' && <Ajustes />}
              </>
            )}
            {/* motor de regras original: sempre invisível; a interface só lê e chama as funções dele */}
            <iframe ref={frame} src="/legacy/engine.html?embed=1" title="Motor de regras" aria-hidden="true" tabIndex={-1} onLoad={onLoad} style={{ display: 'none' }} />
          </Box>
        </AppShell.Main>

        <AppShell.Footer>
          <Group h="100%" grow gap={0} wrap="nowrap" pb="env(safe-area-inset-bottom)">
            {TABS.map(t => (
              <UnstyledButton key={t.v} onClick={() => go(t.v)} aria-label={t.l} h="100%">
                <Stack gap={2} align="center" c={tab === t.v ? 'indigo' : 'dimmed'}>
                  <t.I size={22} stroke={tab === t.v ? 2.2 : 1.7} />
                  <Text fz={11} fw={tab === t.v ? 700 : 500}>{t.s || t.l}</Text>
                </Stack>
              </UnstyledButton>
            ))}
          </Group>
        </AppShell.Footer>
      </AppShell>
      {w && <Voice />}
      {w && w.__cloud.status() === 'auth' && tab !== 'ajustes' && (
        <Badge color="red" pos="fixed" top={64} right={12} style={{ zIndex: 200, cursor: 'pointer' }} onClick={() => go('ajustes')}>Chave da nuvem inválida</Badge>
      )}
    </EngineCtx.Provider>
  );
}
