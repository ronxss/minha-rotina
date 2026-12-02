# Minha Rotina — app web (PWA) na Vercel

Rotina da manhã, agenda, finanças, sono/treino, dieta e marmitas, ponto, clima, pontos de venda da Claro em Uberlândia e resumo falado pela Alexa.

## Estrutura

```
minha-rotina/
├── public/                 ← site estático (servido pela Vercel)
│   ├── index.html          ← o "Minha Rotina.html" original + ganchos para nuvem, IA, clima e Alexa
│   ├── cloud.js            ← sincronização (Supabase), IA (/api/ai), ditado por voz, card de clima, botão Alexa
│   ├── briefing-extra.js   ← partes extras do resumo (marmitas, descongelar, ponto, água, clima, vendas)
│   ├── actions.js          ← comandos de voz/texto, ferramentas da IA e botão flutuante de microfone
│   ├── manifest.json, sw.js, icons/   ← PWA instalável
├── api/                    ← funções serverless da Vercel
│   ├── state.js            ← GET/POST /api/state      (estado completo no Supabase)
│   ├── sleep.js            ← POST /api/sleep          (webhook do Sleep Cycle)
│   ├── city-intel.js       ← GET /api/city-intel      (Open-Meteo + TomTom)
│   ├── briefing.js         ← GET /api/briefing        (resumo matinal; ?trigger_alexa=true)
│   ├── ai.js               ← POST /api/ai             (Anthropic)
│   ├── alexa-action.js     ← GET/POST /api/alexa-action (ações rápidas para rotinas da Alexa)
│   └── health.js           ← GET /api/health          (diagnóstico)
├── lib/                    ← código compartilhado das funções
├── supabase.sql            ← cria a tabela app_state
├── vercel.json, package.json, .env.example
```

O resumo do servidor (`/api/briefing`) roda o **próprio `index.html`** num DOM virtual (jsdom) com o estado salvo na nuvem e chama a mesma função `summary()` do app. Por isso o texto da Alexa é idêntico ao do botão "Ouvir resumo", sem duplicar regras de sono, treino, tarefas, contas e dieta.

## Variáveis de ambiente

| Variável | Obrigatória | O que é |
|---|---|---|
| `APP_TOKEN` | sim | Chave que protege suas rotas. Você digita no app (Ajustes › Nuvem e Alexa) e usa nos atalhos. |
| `SUPABASE_URL` | sim | Supabase › Project Settings › Data API › Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | sim | Supabase › Project Settings › API Keys › `service_role` (secreta, só na Vercel) |
| `ANTHROPIC_API_KEY` | para IA | console.anthropic.com › API Keys |
| `ANTHROPIC_MODEL` | não | Padrão `claude-haiku-4-5-20251001` |
| `TOMTOM_API_KEY` | recomendada | developer.tomtom.com (plano gratuito). Sem ela, os pontos de venda são estimados pelo horário. |
| `VOICE_MONKEY_TOKEN` | para Alexa | Token da API v3 do Voice Monkey |
| `VOICE_MONKEY_DEVICE_ID` | para Alexa | Id do dispositivo no Voice Monkey (`bom-dia-hw2gs`) |
| `VOICE_MONKEY_VOICE` | não | Voz do anúncio (opcional) |

A Alexa é acionada com `POST https://api-v3.voicemonkey.io/announce` e o JSON `{ token, device, speech }`.

## Rotas da API

Todas, exceto `/api/city-intel`, exigem a chave: `Authorization: Bearer SUA_CHAVE` (ou `?token=SUA_CHAVE`).

- `GET /api/state` · `POST /api/state` com `{ "S": {...}, "st": {...} }`
- `POST /api/sleep` com `{ "bed": "23:10", "wake": "05:12", "quality": 85 }`. Opcionais: `"date": "AAAA-MM-DD"`, `"minutes": 362`, `"alexa": true` (registra o sono e já manda a Alexa falar o resumo).
- `GET /api/city-intel` (cache de 10 min na Vercel; `?fresh=1` força atualização)
- `GET /api/briefing` · `?format=text` · `?trigger_alexa=true` · `?periodo=manha|tarde|noite` (padrão: pelo horário)
- `GET|POST /api/alexa-action?key=SUA_CHAVE&action=...` — `wake`, `punch` (`&type=entrada|saida_almoco|volta_almoco|saida`), `water` (`&amount=2` ou `&ml=500`), `meal` (`&meal=almoco`), `sale` (`&plano=...&ponto=...`), `gym` (`&crowd=vazia|ok|cheia`), `command` (`&text=bebi 2 copos de água`), `briefing`. Confirma em voz pelo Voice Monkey (`&silent=1` para não falar).
- `GET /api/health?token=SUA_CHAVE` — diagnóstico das variáveis, Supabase e Anthropic
- `POST /api/ai` com `{ "messages": [...], "tools"?: [...], "stream"?: true }`

## Comandos de voz

O botão de microfone flutuante aparece em todas as abas (ou abra `/?mic=1` para já começar ouvindo). Os comandos mais comuns funcionam **sem IA**, direto no aparelho: ponto ("bati o ponto agora", "saí para o almoço"), água ("bebi 2 copos de água", "bebi 500ml"), sono ("dormi meia-noite e acordei às 5h30"), compras ("comprei o frango e a banana"), refeições ("almocei", "vou jantar fora hoje"), treino ("treinei, academia vazia", "adiar o treino para sábado"), dinheiro ("gastei 30 no mercado", "recebi 200 de pix"), tarefas ("adicionar tarefa comprar ração às 18h") e vendas ("vendi um plano fibra de 500 mega no Terminal Central"). O resto vai para a IA, que usa as mesmas ações como ferramentas.

## Resumo por horário

- Manhã (4h–11h): sono, treino, tarefas, contas, marmitas do dia, clima e os 2 pontos de maior movimento.
- Tarde (11h–18h): saída prevista no ponto, próxima refeição, água que falta, pontos de movimento e alerta de chuva.
- Noite (18h–4h): potes para descongelar, gastos de hoje, metas do dia (tarefas, vendas, água).

## Teste local rápido

```bash
npm install
npm test
```

`npm test` gera o resumo do servidor com um estado de exemplo (não precisa de Supabase). Para rodar o app completo localmente use `npx vercel dev` com um `.env.local` baseado no `.env.example`.
