'use client';
import { useState } from 'react';
import { Card, Title, Text, Button, Group, Select, Stack, NumberInput } from '@mantine/core';
import { IconPrinter } from '@tabler/icons-react';
import { useEngine, brl } from './engine';

const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
const dur = (m: number | null) => (m == null ? '—' : Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'));

function html(r: any, banco: any, nome: string) {
  const row = (a: string, b: string) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório ${esc(r.rotulo)}</title>
<style>body{font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1a1b1e;max-width:760px;margin:32px auto;padding:0 20px}
h1{color:#364fc7;margin:0}h2{color:#364fc7;font-size:17px;margin:24px 0 6px;border-bottom:2px solid #dbe4ff;padding-bottom:4px}
table{width:100%;border-collapse:collapse}td{padding:6px 4px;border-bottom:1px solid #e9ecef}td:last-child{text-align:right;font-weight:600}
.sub{color:#868e96}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px}.k{border:1px solid #dee2e6;border-radius:8px;padding:10px}.k b{display:block;font-size:20px;color:#364fc7}
@media print{button{display:none}body{margin:0}}</style></head><body>
<button onclick="print()" style="float:right;padding:8px 14px;border-radius:8px;border:0;background:#4c6ef5;color:#fff;font-weight:600">Imprimir / salvar PDF</button>
<h1>Resumo de ${esc(r.rotulo)}</h1><div class="sub">${esc(nome)} · ${r.dias} dia(s) do mês · gerado em ${new Date().toLocaleString('pt-BR')}</div>
<div class="grid"><div class="k">Sono médio<b>${dur(r.sono.mediaMin)}</b>${r.sono.noites} noites</div><div class="k">Treinos<b>${r.treino.feitos}/${r.treino.planejados}</b>feitos/planejados</div><div class="k">Água na meta<b>${r.agua.diasNaMeta}/${r.agua.dias}</b>dias</div>
<div class="k">Entradas<b>${brl(r.financas.entradas)}</b></div><div class="k">Saídas<b>${brl(r.financas.saidas)}</b></div><div class="k">Vendas Claro<b>${r.vendas.n}${r.vendas.meta ? '/' + r.vendas.meta : ''}</b>${r.vendas.comissao ? 'comissão ' + brl(r.vendas.comissao) : ''}</div></div>
<h2>Sono</h2><table>${row('Noites registradas', String(r.sono.noites))}${row('Duração média', dur(r.sono.mediaMin))}${row('Qualidade média', r.sono.mediaQual != null ? r.sono.mediaQual + '%' : '—')}${row('Noites com menos de 6h', String(r.sono.curtas))}</table>
<h2>Finanças</h2><table>${row('Entradas', brl(r.financas.entradas))}${row('Saídas', brl(r.financas.saidas))}${row('Saldo', brl(r.financas.entradas - r.financas.saidas))}${r.financas.categorias.map(([c, v]: any) => row('  ' + c, brl(v))).join('')}</table>
<h2>Vendas Claro</h2><table>${row('Vendas no mês', String(r.vendas.n))}${row('Meta', r.vendas.meta ? String(r.vendas.meta) : '—')}${row('Comissão estimada', r.vendas.comissao ? brl(r.vendas.comissao) : '—')}${r.vendas.porPonto.map(([p, n]: any) => row('  ' + p, String(n))).join('')}</table>
<h2>Ponto</h2><table>${row('Dias no banco de horas', String(banco.dias.length))}${row('Saldo do mês', banco.saldoTxt)}</table>
<h2>Sequências atuais</h2><table>${row('Água', r.streaks.agua + ' dia(s)')}${row('Treino', r.streaks.treino + ' dia(s)')}${row('Orçamento diário', r.streaks.limiteDia ? r.streaks.orcamento + ' dia(s)' : 'sem limite definido')}</table>
</body></html>`;
}

export default function Relatorio() {
  const { w } = useEngine();
  const M = w.__manha, S = M.getState();
  const meses = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const v = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); return { value: v, label: d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) }; });
  const [mes, setMes] = useState(meses[0].value);
  const abrir = () => {
    const r = M.report(mes), b = w.__pontoApi.banco(mes);
    let nome = ''; try { nome = w.__dieta.name(); } catch {}
    const url = URL.createObjectURL(new Blob([html(r, b, nome)], { type: 'text/html' }));
    window.open(url, '_blank');
  };
  return (
    <Card>
      <Title order={4} mb="sm">Relatório mensal</Title>
      <Stack gap="sm">
        <Text fz="sm" c="dimmed">Sono, treinos, água, finanças, vendas Claro, banco de horas e sequências do mês, numa página pronta para imprimir ou salvar em PDF.</Text>
        <Group align="flex-end"><Select label="Mês" data={meses} value={mes} onChange={v => setMes(v || meses[0].value)} allowDeselect={false} style={{ flex: 1 }} />
          <Button leftSection={<IconPrinter size={16} />} onClick={abrir}>Exportar / imprimir</Button></Group>
        <NumberInput label="Limite de gasto por dia (para a sequência de orçamento)" description="0 desliga a sequência" defaultValue={S.cfg.limiteDia || 0} min={0} decimalScale={2} decimalSeparator="," prefix="R$ "
          onBlur={e => M.setCfg('limiteDia', String(e.currentTarget.value).replace(/[^\d,.]/g, '').replace(',', '.'))} />
      </Stack>
    </Card>
  );
}
