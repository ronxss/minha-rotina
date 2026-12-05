'use client';
/* Casa inteligente: aparelhos e cenas cadastrados em Ajustes. Cada aparelho usa um provedor: Voice Monkey
   (rotinas da Alexa), Home Assistant, Tuya/Smart Life ou link. A lista também vai para o assistente
   ("Jarvis, liga a luz da sala", "Jarvis, modo descanso"). */
import { useCallback, useEffect, useState } from 'react';
import { Card, Group, Title, Text, Switch, Stack, Badge, Button, Modal, TextInput, Select, ActionIcon, Alert, SimpleGrid, Paper, Loader } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconBulb, IconPlug, IconDeviceTv, IconHome, IconPencil, IconTrash, IconPlus, IconInfoCircle, IconMoonStars, IconPlayerPlay } from '@tabler/icons-react';
import { useEngine, authHeaders } from './engine';

const ICONE: Record<string, any> = { luz: IconBulb, tomada: IconPlug, aparelho: IconDeviceTv, outro: IconHome };

export function useCasa() {
  const { w } = useEngine();
  const [list, setList] = useState<any[] | null>(null), [erro, setErro] = useState('');
  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/casa', { headers: authHeaders(), cache: 'no-store' }); const j = await r.json();
      if (!r.ok) throw new Error(r.status === 401 ? 'configure a chave em Ajustes' : j.error || 'HTTP ' + r.status);
      setList(j.dispositivos); setErro('');
      const nomes = j.dispositivos.map((d: any) => ({ nome: d.nome, comodo: d.comodo, estado: d.estado }));
      try { window.__casaDevices = nomes; if (w) w.__casaDevices = nomes; } catch {}
    } catch (e: any) { setErro(e.message); setList(l => l || []); }
  }, [w]);
  useEffect(() => { load(); }, [load]);
  // tempo real: outra tela, a Alexa ou o Jarvis mudaram um aparelho
  useEffect(() => { const f = () => load(); window.addEventListener('casa-mudou', f); return () => window.removeEventListener('casa-mudou', f); }, [load]);
  return { list, erro, load, setList };
}

export async function acionar(dispositivo: string, acao: string) {
  const r = await fetch('/api/casa/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ dispositivo, acao }) });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || 'HTTP ' + r.status);
  return j;
}

/* Card no painel Hoje */
export function CasaHoje() {
  const { go } = useEngine();
  const { list, erro, load, setList } = useCasa();
  const [busy, setBusy] = useState<string | null>(null);
  if (list && !list.length && !erro) return null;
  // otimista: o interruptor muda na hora; se o comando falhar, volta ao estado anterior
  const toggle = async (d: any, on: boolean) => {
    const antes = d.estado, novo = on ? 'ligado' : 'desligado';
    setList(l => (l || []).map(x => (x.id === d.id ? { ...x, estado: novo } : x)));
    setBusy(d.id);
    try { await acionar(d.id, on ? 'ligar' : 'desligar'); }
    catch (e: any) {
      setList(l => (l || []).map(x => (x.id === d.id ? { ...x, estado: antes } : x)));
      notifications.show({ color: 'red', message: `${d.nome}: não consegui ${on ? 'ligar' : 'desligar'} (${e.message})` });
    }
    setBusy(null);
  };
  return (
    <Card>
      <Group justify="space-between" mb="sm"><Title order={4}>Casa inteligente</Title><Button size="compact-xs" variant="subtle" onClick={() => go('ajustes')}>Aparelhos</Button></Group>
      {erro && <Text fz="sm" c="dimmed">Indisponível: {erro}</Text>}
      {!list ? <Loader size="sm" /> : (
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="xs">
          {list.map(d => { const I = ICONE[d.tipo] || IconHome; return (
            <Paper key={d.id} withBorder p="sm" radius="md">
              <Group justify="space-between" wrap="nowrap">
                <Group gap="sm" wrap="nowrap"><I size={22} color={d.estado === 'ligado' ? 'var(--mantine-color-yellow-6)' : 'var(--mantine-color-dimmed)'} />
                  <div><Text fw={600} fz="sm">{d.nome}</Text><Text fz="xs" c="dimmed">{d.comodo || 'sem cômodo'}{d.estado ? ' · ' + d.estado : ''}</Text></div></Group>
                <Group gap={6} wrap="nowrap">{busy === d.id && <Loader size={12} />}<Switch checked={d.estado === 'ligado'} onChange={e => toggle(d, e.currentTarget.checked)} aria-label={'Ligar ' + d.nome} /></Group>
              </Group>
            </Paper>); })}
        </SimpleGrid>
      )}
      <Text fz="xs" c="dimmed" mt="xs">Também por voz: "liga a luz da sala", "desliga o ventilador". O estado mostrado é o último comando enviado pelo app.</Text>
    </Card>
  );
}

const VAZIO = { id: '', nome: '', comodo: '', tipo: 'luz', provedor: 'voicemonkey', ref: '', comando: '', ligar_trigger: '', desligar_trigger: '', ligar_url: '', desligar_url: '', papel: null as string | null, alto_consumo: false };
const PAPEIS = [{ value: 'entrada', label: 'Luz da entrada (acende quando você chega)' }, { value: 'quarto', label: 'Luz do quarto (amanhecer simulado)' }, { value: 'escritorio', label: 'Luz do escritório (luz fria no modo foco)' }, { value: 'sensor', label: 'Sensor/alarme (arma quando você sai)' }];
const PROV = [{ value: 'voicemonkey', label: 'Alexa (Voice Monkey)' }, { value: 'homeassistant', label: 'Home Assistant' }, { value: 'tuya', label: 'Tuya / Smart Life' }, { value: 'link', label: 'Link (webhook)' }];
const PROV_NOME: Record<string, string> = Object.fromEntries(PROV.map(p => [p.value, p.label]));
const provDe = (d: any) => d.provedor || (d.ligar_trigger || d.desligar_trigger ? 'voicemonkey' : 'link');
const api = async (url: string, opts: any = {}) => {
  const r = await fetch(url, { ...opts, headers: { 'Content-Type': 'application/json', ...authHeaders() } });
  const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || 'HTTP ' + r.status); return j;
};

/* Cadastro em Ajustes */
export function CasaConfig() {
  const { list, erro, load } = useCasa();
  const [f, setF] = useState<any>(null), [monkeys, setMonkeys] = useState<any[] | null>(null), [saving, setSaving] = useState(false);
  const [ha, setHa] = useState<any[] | null>(null);
  useEffect(() => { if (f && f.provedor === 'homeassistant' && !ha) api('/api/smart-home/ha').then(j => setHa(j.entidades || [])).catch(() => setHa([])); }, [f, ha]);
  const set = (k: string) => (v: any) => setF((o: any) => ({ ...o, [k]: v }));
  const abrir = async (d?: any) => {
    setF(d ? { ...VAZIO, ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v ?? ''])), provedor: provDe(d) } : { ...VAZIO });
    if (!monkeys) { try { const r = await fetch('/api/casa/monkey', { headers: authHeaders() }); const j = await r.json(); setMonkeys(r.ok ? j.dispositivos : []); } catch { setMonkeys([]); } }
  };
  const salvar = async () => {
    setSaving(true);
    try { const r = await fetch('/api/casa', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify(f) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); setF(null); await load(); notifications.show({ message: 'Aparelho salvo' }); }
    catch (e: any) { notifications.show({ color: 'red', message: 'Não consegui salvar: ' + e.message }); }
    setSaving(false);
  };
  const apagar = async (id: string) => { await fetch('/api/casa?id=' + encodeURIComponent(id), { method: 'DELETE', headers: authHeaders() }); load(); };
  const opts = (monkeys || []).map(m => ({ value: m.id, label: `${m.nome}${m.tipo ? ' (' + m.tipo + ')' : ''}` }));
  const campoTrigger = (k: string, label: string) => opts.length
    ? <Select label={label} data={opts} value={f[k] || null} onChange={v => set(k)(v || '')} searchable clearable placeholder="Gatilho de rotina do Voice Monkey" />
    : <TextInput label={label} value={f[k]} onChange={e => set(k)(e.currentTarget.value)} placeholder="id do gatilho de rotina no Voice Monkey" />;
  return (
    <Card>
      <Group justify="space-between" mb="sm"><Title order={4}>Casa inteligente</Title><Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => abrir()}>Aparelho</Button></Group>
      {erro && <Alert color="orange" p="xs" mb="sm">{erro}</Alert>}
      <Stack gap={6}>
        {(list || []).map(d => (
          <Group key={d.id} justify="space-between" wrap="nowrap">
            <div><Text fz="sm" fw={600}>{d.nome}</Text><Text fz="xs" c="dimmed">{d.comodo || 'sem cômodo'} · {PROV_NOME[provDe(d)]}</Text></div>
            <Group gap={2}><ActionIcon variant="subtle" onClick={() => abrir(d)} aria-label={'Editar ' + d.nome}><IconPencil size={16} /></ActionIcon><ActionIcon variant="subtle" color="red" onClick={() => apagar(d.id)} aria-label={'Apagar ' + d.nome}><IconTrash size={16} /></ActionIcon></Group>
          </Group>))}
        {list && !list.length && <Text fz="sm" c="dimmed">Nenhum aparelho ainda.</Text>}
      </Stack>
      <Alert color="indigo" variant="light" icon={<IconInfoCircle size={16} />} p="xs" mt="sm">
        <b>Alexa:</b> no Voice Monkey, crie um gatilho de rotina para ligar e outro para desligar, e no app Alexa uma rotina para cada um. <b>Home Assistant:</b> cadastre HA_URL e HA_TOKEN na Vercel e escolha a entidade. <b>Tuya/Smart Life:</b> cadastre TUYA_CLIENT_ID, TUYA_CLIENT_SECRET e TUYA_REGION e informe o id do aparelho.
      </Alert>
      <Modal opened={!!f} onClose={() => setF(null)} title={<Text fw={700}>{f && f.id ? 'Editar aparelho' : 'Novo aparelho'}</Text>} centered>
        {f && <Stack gap="sm">
          <Group grow><TextInput label="Nome" placeholder="Luz" value={f.nome} onChange={e => set('nome')(e.currentTarget.value)} /><TextInput label="Cômodo" placeholder="Sala" value={f.comodo} onChange={e => set('comodo')(e.currentTarget.value)} /></Group>
          <Select label="Tipo" data={[{ value: 'luz', label: 'Luz' }, { value: 'tomada', label: 'Tomada' }, { value: 'aparelho', label: 'Aparelho' }, { value: 'outro', label: 'Outro' }]} value={f.tipo} onChange={v => set('tipo')(v || 'outro')} allowDeselect={false} />
          <Select label="Papel na automação" data={PAPEIS} value={f.papel || null} onChange={v => set('papel')(v)} clearable placeholder="Nenhum" />
          <Switch checked={!!f.alto_consumo} onChange={e => set('alto_consumo')(e.currentTarget.checked)} label="Alto consumo" description='Cafeteira, ferro de passar… desliga no modo ausente ("Jarvis, indo pra rua").' />
          <Select label="Como controlar" data={PROV} value={f.provedor} onChange={v => set('provedor')(v || 'voicemonkey')} allowDeselect={false} />
          {f.provedor === 'voicemonkey' && <>{campoTrigger('ligar_trigger', 'Gatilho para ligar')}{campoTrigger('desligar_trigger', 'Gatilho para desligar')}</>}
          {f.provedor === 'homeassistant' && (ha && ha.length
            ? <Select label="Entidade do Home Assistant" data={ha.map(e => ({ value: e.id, label: `${e.nome} (${e.id})` }))} value={f.ref || null} onChange={v => set('ref')(v || '')} searchable />
            : <TextInput label="Entidade do Home Assistant" placeholder="light.sala, switch.tomada_ventilador" value={f.ref} onChange={e => set('ref')(e.currentTarget.value.trim())} description={ha ? 'Cadastre HA_URL e HA_TOKEN na Vercel para escolher da lista.' : undefined} />)}
          {f.provedor === 'tuya' && <Group grow align="flex-start">
            <TextInput label="Id do aparelho (Tuya)" placeholder="ebf3…" value={f.ref} onChange={e => set('ref')(e.currentTarget.value.trim())} description="iot.tuya.com › Devices" />
            <TextInput label="Código do comando" placeholder="switch_1" value={f.comando} onChange={e => set('comando')(e.currentTarget.value.trim())} description="tomadas: switch_1; lâmpadas: switch_led" />
          </Group>}
          {f.provedor === 'link' && <>
            <TextInput label="Link para ligar" placeholder="https://…" value={f.ligar_url} onChange={e => set('ligar_url')(e.currentTarget.value)} />
            <TextInput label="Link para desligar" placeholder="https://…" value={f.desligar_url} onChange={e => set('desligar_url')(e.currentTarget.value)} />
          </>}
          <Group justify="flex-end"><Button variant="default" onClick={() => setF(null)}>Cancelar</Button><Button onClick={salvar} loading={saving} disabled={!f.nome.trim()}>Salvar</Button></Group>
        </Stack>}
      </Modal>
    </Card>
  );
}

/* Cenas ("modo descanso", "modo cinema"): vários aparelhos de uma vez + tema do app */
export function CenasConfig() {
  const { list } = useCasa();
  const [cenas, setCenas] = useState<any[] | null>(null), [f, setF] = useState<any>(null), [busy, setBusy] = useState('');
  const load = useCallback(() => api('/api/smart-home/cenas').then(j => setCenas(j.cenas || [])).catch(() => setCenas([])), []);
  useEffect(() => { load(); }, [load]);
  const devs = list || [];
  // modelo pronto: apaga as luzes principais, acende a luz indireta (abajur/luminária) e põe o app no escuro
  const descanso = () => setF({ nome: 'Descanso', tema: 'dark', acoes: devs.filter(d => d.tipo === 'luz' || /abajur|lumin|indireta|led/i.test(d.nome))
    .map(d => ({ dispositivo: d.id, acao: /abajur|lumin|indireta|led/i.test(d.nome) ? 'ligar' : 'desligar' })) });
  // modo foco: luz fria (6000 K) no escritório, para alta concentração
  const focoPreset = () => setF({ nome: 'Foco', tema: null, acoes: devs.filter(d => d.papel === 'escritorio' || (d.tipo === 'luz' && /escrit/i.test(d.comodo || ''))).map(d => ({ dispositivo: d.id, acao: 'ligar', kelvin: 6000, brilho: 100 })) });
  const acaoDe = (a: any) => (a.acao === 'ligar' && a.kelvin ? (a.kelvin >= 5000 ? 'fria' : 'quente') : a.acao);
  const setAcao = (i: number, v: string) => setF((o: any) => ({ ...o, acoes: o.acoes.map((a: any, j: number) => (j !== i ? a : v === 'fria' ? { ...a, acao: 'ligar', kelvin: 6000, brilho: 100 } : v === 'quente' ? { ...a, acao: 'ligar', kelvin: 2700 } : { dispositivo: a.dispositivo, acao: v })) }));
  const salvar = async () => { try { await api('/api/smart-home/cenas', { method: 'POST', body: JSON.stringify(f) }); setF(null); load(); notifications.show({ message: 'Cena salva' }); } catch (e: any) { notifications.show({ color: 'red', message: e.message }); } };
  const rodar = async (c: any) => {
    setBusy(c.id);
    try { const j = await api('/api/smart-home', { method: 'POST', body: JSON.stringify({ cena: c.id }) }); if (j.tema) window.dispatchEvent(new CustomEvent('jarvis-tema', { detail: j.tema })); notifications.show({ color: 'teal', message: j.msg }); }
    catch (e: any) { notifications.show({ color: 'red', message: e.message }); }
    setBusy('');
  };
  const setA = (i: number, k: string, v: any) => setF((o: any) => ({ ...o, acoes: o.acoes.map((a: any, j: number) => (j === i ? { ...a, [k]: v } : a)) }));
  return (
    <Card>
      <Group justify="space-between" mb="sm"><Title order={4}>Cenas</Title>
        <Group gap={6}>{cenas && !cenas.some(c => /descanso/i.test(c.nome)) && <Button size="xs" variant="light" leftSection={<IconMoonStars size={14} />} onClick={descanso}>Modo descanso</Button>}
          {cenas && !cenas.some(c => /foco/i.test(c.nome)) && <Button size="xs" variant="light" color="cyan" onClick={focoPreset}>Modo foco</Button>}
          <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setF({ nome: '', tema: null, acoes: [] })}>Cena</Button></Group></Group>
      <Stack gap={6}>
        {(cenas || []).map(c => (
          <Group key={c.id} justify="space-between" wrap="nowrap">
            <div><Text fz="sm" fw={600}>{c.nome}</Text><Text fz="xs" c="dimmed">{(c.acoes || []).length} ação(ões){c.tema ? ' · app ' + (c.tema === 'dark' ? 'escuro' : 'claro') : ''} · diga "Jarvis, modo {String(c.nome).toLowerCase().replace(/^modo\s+/, '')}"</Text></div>
            <Group gap={2} wrap="nowrap">
              <ActionIcon variant="light" color="teal" loading={busy === c.id} onClick={() => rodar(c)} aria-label={'Ativar ' + c.nome}><IconPlayerPlay size={16} /></ActionIcon>
              <ActionIcon variant="subtle" onClick={() => setF({ ...c })} aria-label={'Editar ' + c.nome}><IconPencil size={16} /></ActionIcon>
              <ActionIcon variant="subtle" color="red" onClick={async () => { await api('/api/smart-home/cenas?id=' + encodeURIComponent(c.id), { method: 'DELETE' }).catch(() => {}); load(); }} aria-label={'Apagar ' + c.nome}><IconTrash size={16} /></ActionIcon>
            </Group>
          </Group>))}
        {cenas && !cenas.length && <Text fz="sm" c="dimmed">Nenhuma cena ainda. Comece pelo "Modo descanso".</Text>}
      </Stack>
      <Modal opened={!!f} onClose={() => setF(null)} title={<Text fw={700}>{f && f.id ? 'Editar cena' : 'Nova cena'}</Text>} centered>
        {f && <Stack gap="sm">
          <TextInput label="Nome" placeholder="Descanso" value={f.nome} onChange={e => setF({ ...f, nome: e.currentTarget.value })} />
          <Select label="Tema do app" data={[{ value: 'dark', label: 'Escuro (modo noturno)' }, { value: 'light', label: 'Claro' }]} value={f.tema} onChange={v => setF({ ...f, tema: v })} clearable placeholder="Não mudar" />
          <Text fz="sm" fw={600}>Aparelhos</Text>
          {f.acoes.map((a: any, i: number) => (
            <Group key={i} gap="xs" wrap="nowrap">
              <Select style={{ flex: 1 }} data={devs.map(d => ({ value: d.id, label: d.nome + (d.comodo ? ' (' + d.comodo + ')' : '') }))} value={a.dispositivo} onChange={v => setA(i, 'dispositivo', v)} aria-label="Aparelho" />
              <Select w={150} data={[{ value: 'ligar', label: 'Ligar' }, { value: 'fria', label: 'Ligar luz fria' }, { value: 'quente', label: 'Ligar luz quente' }, { value: 'desligar', label: 'Desligar' }]} value={acaoDe(a)} onChange={v => setAcao(i, v || 'desligar')} allowDeselect={false} aria-label="Ação" />
              <ActionIcon variant="subtle" color="red" onClick={() => setF({ ...f, acoes: f.acoes.filter((_: any, j: number) => j !== i) })} aria-label="Tirar"><IconTrash size={16} /></ActionIcon>
            </Group>))}
          <Button variant="light" size="xs" leftSection={<IconPlus size={14} />} disabled={!devs.length} onClick={() => setF({ ...f, acoes: [...f.acoes, { dispositivo: devs[0] && devs[0].id, acao: 'desligar' }] })}>Aparelho</Button>
          <Group justify="flex-end"><Button variant="default" onClick={() => setF(null)}>Cancelar</Button><Button onClick={salvar} disabled={!f.nome.trim() || (!f.acoes.length && !f.tema)}>Salvar</Button></Group>
        </Stack>}
      </Modal>
    </Card>
  );
}
