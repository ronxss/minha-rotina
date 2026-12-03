'use client';
/* Memória do Jarvis em Ajustes: o que ele lembra (preferências, metas, restrições, fatos de vendas).
   Também se ensina por voz: "Jarvis, lembra que eu não como cebola". */
import { useCallback, useEffect, useState } from 'react';
import { Card, Title, Text, Group, TextInput, Button, Stack, Badge, ActionIcon, Select } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconTrash, IconBrain } from '@tabler/icons-react';
import { authHeaders } from './engine';

const TIPOS = [{ value: 'preferencia', label: 'Preferência' }, { value: 'meta', label: 'Meta' }, { value: 'restricao', label: 'Restrição' }, { value: 'venda', label: 'Vendas' }, { value: 'fato', label: 'Fato' }];
const COR: Record<string, string> = { preferencia: 'grape', meta: 'teal', restricao: 'red', venda: 'indigo', fato: 'gray' };

export default function Memoria() {
  const [lista, setLista] = useState<any[] | null>(null), [erro, setErro] = useState(''), [txt, setTxt] = useState(''), [tipo, setTipo] = useState('fato'), [q, setQ] = useState('');
  const api = async (u: string, o: any = {}) => { const r = await fetch(u, { ...o, headers: { 'Content-Type': 'application/json', ...authHeaders() } }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j; };
  const load = useCallback(async (busca = '') => { try { const j = await api('/api/memoria?limite=50' + (busca ? '&q=' + encodeURIComponent(busca) : '')); setLista(j.memorias); setErro(''); } catch (e: any) { setErro(e.message); setLista([]); } }, []);
  useEffect(() => { load(); }, [load]);
  const add = async () => {
    const t = txt.trim(); if (!t) return;
    const tmp = { id: 'tmp' + Date.now(), texto: t, tipo, criado_em: new Date().toISOString() };
    setLista(l => [tmp, ...(l || [])]); setTxt(''); // otimista
    try { const j = await api('/api/memoria', { method: 'POST', body: JSON.stringify({ texto: t, tipo }) }); setLista(l => (l || []).map(m => (m.id === tmp.id ? j.memoria : m))); }
    catch (e: any) { setLista(l => (l || []).filter(m => m.id !== tmp.id)); setTxt(t); notifications.show({ color: 'red', message: 'Não consegui salvar: ' + e.message }); }
  };
  const del = async (m: any) => {
    setLista(l => (l || []).filter(x => x.id !== m.id)); // otimista
    try { await api('/api/memoria?id=' + encodeURIComponent(m.id), { method: 'DELETE' }); } catch { setLista(l => [m, ...(l || [])]); }
  };
  return (
    <Card>
      <Group gap={8} mb={4}><IconBrain size={20} color="var(--neon)" /><Title order={4}>Memória do Jarvis</Title></Group>
      <Text fz="sm" c="dimmed" mb="sm">O que o assistente lembra entre conversas. Por voz: "Jarvis, lembra que minha meta de vendas é 25".</Text>
      {erro && <Text fz="sm" c="orange" mb="xs">{/jarvis_memoria|does not exist|42P01/.test(erro) ? 'Rode o supabase.sql de novo para criar a tabela jarvis_memoria.' : erro}</Text>}
      <Group gap="xs" align="flex-end" mb="sm" wrap="nowrap">
        <TextInput style={{ flex: 1 }} placeholder="Ex.: não gosto de peixe no jantar" value={txt} onChange={e => setTxt(e.currentTarget.value)} onKeyDown={e => e.key === 'Enter' && add()} aria-label="Nova memória" />
        <Select w={130} data={TIPOS} value={tipo} onChange={v => setTipo(v || 'fato')} allowDeselect={false} aria-label="Tipo" />
        <Button onClick={add} disabled={!txt.trim()}>Lembrar</Button>
      </Group>
      <TextInput size="xs" mb="xs" placeholder="Buscar na memória…" value={q} onChange={e => { setQ(e.currentTarget.value); load(e.currentTarget.value); }} aria-label="Buscar na memória" />
      <Stack gap={6}>
        {(lista || []).map(m => (
          <Group key={m.id} justify="space-between" wrap="nowrap" className="fade-in">
            <Group gap="xs" wrap="nowrap"><Badge size="xs" variant="light" color={COR[m.tipo] || 'gray'}>{(TIPOS.find(t => t.value === m.tipo) || TIPOS[4]).label}</Badge><Text fz="sm">{m.texto}</Text></Group>
            <ActionIcon variant="subtle" color="red" onClick={() => del(m)} aria-label="Esquecer"><IconTrash size={15} /></ActionIcon>
          </Group>))}
        {lista && !lista.length && !erro && <Text fz="sm" c="dimmed">{q ? 'Nada encontrado.' : 'Nada salvo ainda.'}</Text>}
      </Stack>
    </Card>
  );
}
