# Minha Rotina — app web (PWA) na Vercel

Rotina da manhã, agenda, finanças, sono/treino, dieta e marmitas, ponto, clima, pontos de venda da Claro em Uberlândia e resumo falado pela Alexa.

## Estrutura

```
minha-rotina/
├── public/                 ← site estático (servido pela Vercel)
│   ├── index.html          ← o "Minha Rotina.html" original + ganchos para nuvem, IA, clima e Alexa
│   ├── cloud.js            ← sincronização (Supabase), IA (/api/ai), ditado por voz, card de clima, botão Alexa
│   ├── briefing-extra.js   ← partes extras do resumo (marmitas, descongelar, clima, vendas); roda no app e no servidor
│   ├── manifest.json, sw.js, icons/   ← PWA instalável
├── api/                    ← funções serverless da Vercel
│   ├── state.js            ← GET/POST /api/state      (estado completo no Supabase)
│   ├── sleep.js            ← POST /api/sleep          (webhook do Sleep Cycle)
│   ├── city-intel.js       ← GET /api/city-intel      (Open-Meteo + TomTom)
│   ├── briefing.js         ← GET /api/briefing        (resumo matinal; ?trigger_alexa=true)
│   └── ai.js               ← POST /api/ai             (Anthropic)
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
- `GET /api/briefing` · `?format=text` · `?trigger_alexa=true`
- `POST /api/ai` com `{ "messages": [...], "tools"?: [...], "stream"?: true }`

## Teste local rápido

```bash
npm install
npm test
```

`npm test` gera o resumo do servidor com um estado de exemplo (não precisa de Supabase). Para rodar o app completo localmente use `npx vercel dev` com um `.env.local` baseado no `.env.example`.
