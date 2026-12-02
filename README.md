# Minha Rotina — Next.js + React + TypeScript + Mantine

Rotina, agenda e ponto, dieta e marmitas, finanças e vendas da Claro, com nuvem (Supabase), clima de Uberlândia, assistente por voz e Alexa (Voice Monkey v3).

## Estrutura

```
app/
├── layout.tsx, page.tsx, globals.css       página principal (PWA)
├── tv/page.tsx                             painel para a TV (Fire TV Stick / Silk)
└── api/
    ├── state/route.ts         GET/POST  estado completo no Supabase (com junção de mudanças)
    ├── sleep/route.ts         GET/POST  webhook do Sleep Cycle (?auto_briefing=true → Alexa)
    ├── weather/route.ts       GET       clima de Uberlândia (Open-Meteo)
    ├── city-intel/route.ts    GET       clima + 2 melhores pontos de venda (TomTom)
    ├── briefing/route.ts      GET/POST  resumo por horário (?trigger_alexa=true → Voice Monkey v3)
    ├── alexa-action/route.ts  GET/POST  Alexa: resumo falado (padrão) e ações rápidas
    ├── ai/route.ts            POST      Anthropic com tool calling
    ├── tv/route.ts            GET       dados do painel de TV
    └── health/route.ts        GET       diagnóstico
components/
├── App.tsx            AppShell: 5 abas (Hoje, Agenda & Ponto, Dietas & Marmitas, Finanças, Ajustes)
├── Hoje.tsx, HojeExtras.tsx   resumo, anéis, clima, linha do dia, recuperação, sequências, fechamento do dia
├── RotinaPonto.tsx    ponto + banco de horas, agenda, sono (CSV do Sleep Cycle), treino
├── Dieta.tsx + dieta/ Cardapio, Marmitas (estoque de potes), Compras, AjustesDieta — tudo em Mantine
├── Financas.tsx       vendas Claro, lançamentos, resumo do mês, contas
├── Ajustes.tsx, AlexaCard.tsx, Relatorio.tsx   nuvem, voz, Alexa, relatório mensal, backup
├── Voice.tsx          microfone flutuante (Affix), ditado pt-BR, ?mic=1
└── engine.tsx, theme.ts, Providers.tsx
lib/                   servidor (JavaScript): Supabase, clima/TomTom, Voice Monkey, resumo, texto para fala
public/legacy/         motor de regras: o arquivo original + ações de voz + partes do resumo
types/global.d.ts      tipos das funções trocadas entre a interface e o motor
```

### Como as regras originais foram mantidas

Os cálculos do arquivo original (plano da dieta, macros, porções, potes e sessões de marmita, lista de compras e preços, finanças, calculadora de ponto com as regras da CLT, importação do CSV do Sleep Cycle) continuam em `public/legacy/engine.html`, sem fórmulas reescritas:

- **No navegador**, ele roda num iframe invisível. A interface Mantine lê os dados e chama as ações dele. As telas da dieta (Cardápio, Marmitas, Compras, Ajustes) foram redesenhadas em Mantine: o motor devolve os dados que cada tela original calculava, e o React só desenha. Dentro do app, o Shadow DOM e o tema verde/vermelho não são mais criados.
- **No servidor**, o mesmo arquivo roda no jsdom para o resumo da Alexa, as ações por voz e o painel de TV.
- A interface clássica continua em `/legacy/engine.html`.

## Novidades

- **Modo recuperação:** sono abaixo de 5h30 ou qualidade abaixo de 50% liga um aviso no Hoje, sugere treino leve (ou adiar) e soma +500 ml à meta de água do dia (no app, no resumo e na TV).
- **Estoque de marmitas:** potes feitos nos preparos − marmitas marcadas como feitas (manual ou por voz), com correção manual e aviso quando restam 2 potes ou menos antes do próximo preparo.
- **Compensação de refeição livre:** ao marcar "comer fora", mostra quanto de proteína falta e quanto somar em cada refeição restante, e quantas calorias mirar na refeição fora.
- **Banco de horas:** cada saída registrada entra no saldo do mês; avisos 10 min antes do fim da jornada e com 1h40 de hora extra.
- **Fechamento do dia:** depois das 18h, 3 passos: gastos, checklist pendente e potes para tirar do freezer.
- **Sequências e relatório:** dias seguidos de água, treino e orçamento diário; relatório mensal para imprimir ou salvar em PDF (Ajustes).
- **Painel de TV:** `/tv?key=…`, alto contraste, fontes grandes, atualiza sozinho.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `APP_SECRET_KEY` | Chave do app (`?key=`). `APP_TOKEN`, o nome antigo, também vale. |
| `SUPABASE_URL` | URL do projeto |
| `SUPABASE_SERVICE_ROLE_KEY` | Recomendada: chave secreta (`sb_secret_...` ou `service_role`) |
| `SUPABASE_ANON_KEY` | Alternativa, só com a policy opcional do `supabase.sql` (menos segura) |
| `ANTHROPIC_API_KEY` | Assistente e sugestões (`claude-haiku-4-5-20251001`, ou `ANTHROPIC_MODEL`) |
| `TOMTOM_API_KEY` | Opcional: trânsito ao vivo nos pontos de venda |
| `VOICE_MONKEY_TOKEN`, `VOICE_MONKEY_DEVICE_ID` | Alexa (`POST https://api-v3.voicemonkey.io/announce`) |

## Rodar localmente

```bash
npm install
```

```bash
npm run dev
```
