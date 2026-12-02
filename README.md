# Minha Rotina — Next.js + Mantine

Rotina da manhã, ponto, dieta e marmitas, finanças e vendas da Claro, com nuvem (Supabase), clima e movimento de Uberlândia, assistente por voz e Alexa.

## Como o projeto está organizado

```
minha-rotina/
├── app/
│   ├── layout.jsx, page.jsx, globals.css     ← página única (PWA)
│   └── api/
│       ├── state/route.js         GET/POST  estado completo no Supabase (com junção de mudanças)
│       ├── sleep/route.js         POST      webhook do Sleep Cycle (?auto_briefing=true → Alexa)
│       ├── city-intel/route.js    GET       Open-Meteo + TomTom: clima e 2 melhores pontos de venda
│       ├── briefing/route.js      GET/POST  resumo por horário (?trigger_alexa=true → Voice Monkey v3)
│       ├── ai/route.js            POST      Anthropic com tool calling (assistente, cardápio, compras extras)
│       ├── alexa-action/route.ts  GET/POST  Alexa: resumo falado (padrão) e ações rápidas, via Voice Monkey v3
│       └── health/route.js        GET       diagnóstico
├── components/                    ← interface Mantine
│   ├── App.jsx        AppShell: menu inferior no celular, lateral no computador
│   ├── Hoje.jsx       destaque + resumo, RingProgress, Clima & Movimento, Timeline do dia
│   ├── RotinaPonto.jsx  calculadora de ponto, agenda, sono (CSV do Sleep Cycle), treino
│   ├── Dieta.jsx      água, proteína, próxima refeição + módulo de dieta original
│   ├── Financas.jsx   vendas Claro, lançar, resumo do mês, contas, lançamentos
│   ├── Ajustes.jsx    nuvem, voz, lembretes, aparência, backup
│   ├── Voice.jsx      microfone flutuante (Affix), ditado pt-BR, ?mic=1
│   └── engine.jsx, theme.js, Providers.jsx
├── lib/               ← servidor: Supabase, clima/TomTom, Voice Monkey, resumo, chave de acesso
├── public/
│   ├── legacy/engine.html   ← o arquivo original "Minha Rotina.html" (motor de regras)
│   ├── legacy/cloud.js, actions.js, briefing-extra.js
│   └── manifest.json, sw.js, icons/
├── supabase.sql
└── next.config.mjs, vercel.json, package.json
```

### Por que o arquivo original continua no projeto

As regras de negócio (geração do plano da dieta, macros, porções, potes e sessões de marmita, lista de compras e preços, finanças, calculadora de ponto com as regras da CLT, importação do CSV do Sleep Cycle) estão em cerca de 1.700 linhas do arquivo original. Para manter 100% delas sem reescrever nenhuma fórmula:

- **No navegador**, `public/legacy/engine.html` roda num iframe invisível e a interface Mantine lê e chama as funções dele. A aba Dieta & Marmitas mostra o módulo original de dieta (cardápio, marmitas, compras, ajustes) dentro da nova interface.
- **No servidor**, o mesmo arquivo roda no jsdom para o resumo da Alexa e para as ações (`/api/briefing`, `/api/sleep`, `/api/alexa-action`). Assim o que a Alexa fala é igual ao que o app mostra.
- A interface clássica completa continua acessível em `/legacy/engine.html`.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `APP_SECRET_KEY` | Chave do app. Vai no app (Ajustes › Nuvem) e nos links (`?key=`). `APP_TOKEN`, o nome antigo, também é aceito. |
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | **Recomendada.** Chave secreta (`service_role` ou `sb_secret_...`). |
| `SUPABASE_ANON_KEY` | Alternativa, só com a policy opcional do `supabase.sql` (menos segura). |
| `ANTHROPIC_API_KEY` | Assistente, cardápio e sugestões (modelo `claude-haiku-4-5-20251001`, ou `ANTHROPIC_MODEL`) |
| `TOMTOM_API_KEY` | Trânsito ao vivo nos 5 pontos. Sem ela, os pontos são estimados pelo horário. |
| `VOICE_MONKEY_TOKEN`, `VOICE_MONKEY_DEVICE_ID` | Alexa (Voice Monkey API v3, `POST https://api-v3.voicemonkey.io/announce`) |

## Rotas

Todas, exceto `/api/city-intel` e `/api/health`, pedem a chave (`?key=`, `?token=` ou `Authorization: Bearer`).

- `GET|POST /api/state` — `{ data: { S, st, ponto }, base_at }`; responde 409 se a nuvem mudou, e o app junta as versões.
- `POST /api/sleep?key=…[&auto_briefing=true]` — `{ "wake": "HH:MM", "bed": "HH:MM", "quality": 85 }`. Sem `wake`, usa a hora atual.
- `GET /api/city-intel` — clima, chuva nas próximas 8 h e os 2 melhores pontos (5º dia útil, dias 15, 20 e 30 em destaque).
- `GET|POST /api/briefing?key=…[&trigger_alexa=true][&periodo=manha|tarde|noite][&format=text]`
- `POST /api/ai` — `{ messages, tools?, stream? }`
- `GET|POST /api/alexa-action?key=…` — sem `action`, monta o resumo, deixa o texto natural para fala e envia ao Voice Monkey v3; responde `{ "success": true, "speech": "…" }`. Também `action=wake|punch|water|meal|sale|gym|command&text=…`; `&silent=1` não fala.
- O card **Ajustes › Integração de Voz & Alexa** mostra esse link pronto para copiar, um botão de teste e o passo a passo.
- `GET /api/health?key=…`

## Resumo por horário

- **Manhã (4h–11h):** sono, treino sugerido (pela hora em que acordou e lotação da academia), tarefas, contas, marmitas do dia, clima e os 2 melhores pontos de venda.
- **Tarde (11h–18h):** saída prevista no ponto, próxima refeição, água que falta, movimento comercial e alerta de chuva.
- **Noite (18h–4h):** potes para descongelar para amanhã, gastos de hoje, metas e checklist do dia.

## Voz

Microfone flutuante em todas as telas (`/?mic=1` já abre ouvindo). Comandos comuns funcionam sem IA, direto no aparelho: "bati o ponto agora", "bebi 500ml de água", "dormi meia-noite e acordei às 5h30", "comprei o frango e a banana", "vou jantar fora hoje", "treinei, academia vazia", "gastei 30 no mercado", "vendi um plano fibra de 500 mega no Terminal Central". O resto vai para a IA com as ferramentas `registrar_ponto`, `registrar_sono`, `gerenciar_dieta_agua`, `marcar_compra`, `gerenciar_tarefa`, `gerenciar_treino` e `lancar_financas_e_vendas`.

## Rodar localmente

```bash
npm install
```

```bash
npm run dev
```

`npm test` gera o resumo do servidor com dados de exemplo, sem precisar do Supabase.
