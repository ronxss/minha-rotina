'use client';
/* Casa inteligente: aparelhos cadastrados em Ajustes, ligados/desligados pelo Voice Monkey (rotinas da Alexa)
   ou por link. A lista também vai para o assistente ("Jarvis, liga a luz da sala"). */
import { useCallback, useEffect, useState } from 'react';
import { Card, Group, Title, Text, Switch, Stack, Badge, Button, Modal, TextInput, Select, ActionIcon, Alert, SimpleGrid, Paper, Loader } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconBulb, IconPlug, IconDeviceTv, IconHome, IconPencil, IconTrash, IconPlus, IconInfoCircle } from '@tabler/icons-react';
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

const VAZIO = { id: '', nome: '', comodo: '', tipo: 'luz', ligar_trigger: '', desligar_trigger: '', ligar_url: '', desligar_url: '' };

/* Cadastro em Ajustes */
export function CasaConfig() {
  const { list, erro, load } = useCasa();
  const [f, setF] = useState<any>(null), [monkeys, setMonkeys] = useState<any[] | null>(null), [saving, setSaving] = useState(false);
  const set = (k: string) => (v: any) => setF((o: any) => ({ ...o, [k]: v }));
  const abrir = async (d?: any) => {
    setF(d ? { ...VAZIO, ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v ?? ''])) } : { ...VAZIO });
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
            <div><Text fz="sm" fw={600}>{d.nome}</Text><Text fz="xs" c="dimmed">{d.comodo || 'sem cômodo'} · {d.ligar_trigger || d.desligar_trigger ? 'Voice Monkey' : 'link'}</Text></div>
            <Group gap={2}><ActionIcon variant="subtle" onClick={() => abrir(d)} aria-label={'Editar ' + d.nome}><IconPencil size={16} /></ActionIcon><ActionIcon variant="subtle" color="red" onClick={() => apagar(d.id)} aria-label={'Apagar ' + d.nome}><IconTrash size={16} /></ActionIcon></Group>
          </Group>))}
        {list && !list.length && <Text fz="sm" c="dimmed">Nenhum aparelho ainda.</Text>}
      </Stack>
      <Alert color="indigo" variant="light" icon={<IconInfoCircle size={16} />} p="xs" mt="sm">
        Como funciona: no Voice Monkey, crie um <b>gatilho de rotina</b> para ligar e outro para desligar. No app Alexa, crie uma rotina para cada um (Quando: Casa inteligente › Alexa Voice Monkey v3 › gatilho → Ação: ligar ou desligar o aparelho). Aqui, escolha os dois gatilhos.
      </Alert>
      <Modal opened={!!f} onClose={() => setF(null)} title={<Text fw={700}>{f && f.id ? 'Editar aparelho' : 'Novo aparelho'}</Text>} centered>
        {f && <Stack gap="sm">
          <Group grow><TextInput label="Nome" placeholder="Luz" value={f.nome} onChange={e => set('nome')(e.currentTarget.value)} /><TextInput label="Cômodo" placeholder="Sala" value={f.comodo} onChange={e => set('comodo')(e.currentTarget.value)} /></Group>
          <Select label="Tipo" data={[{ value: 'luz', label: 'Luz' }, { value: 'tomada', label: 'Tomada' }, { value: 'aparelho', label: 'Aparelho' }, { value: 'outro', label: 'Outro' }]} value={f.tipo} onChange={v => set('tipo')(v || 'outro')} allowDeselect={false} />
          {campoTrigger('ligar_trigger', 'Gatilho para ligar')}
          {campoTrigger('desligar_trigger', 'Gatilho para desligar')}
          <Text fz="xs" c="dimmed">Ou, em vez do Voice Monkey, links (webhooks) para ligar e desligar:</Text>
          <TextInput label="Link para ligar" placeholder="https://…" value={f.ligar_url} onChange={e => set('ligar_url')(e.currentTarget.value)} />
          <TextInput label="Link para desligar" placeholder="https://…" value={f.desligar_url} onChange={e => set('desligar_url')(e.currentTarget.value)} />
          <Group justify="flex-end"><Button variant="default" onClick={() => setF(null)}>Cancelar</Button><Button onClick={salvar} loading={saving} disabled={!f.nome.trim()}>Salvar</Button></Group>
        </Stack>}
      </Modal>
    </Card>
  );
}
