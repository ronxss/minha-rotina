# Guia rápido: publicar, variáveis e disparo automático ao desligar o alarme

Troque `SEU-APP.vercel.app` pelo endereço do seu projeto e `SUA_CHAVE` pela sua `APP_SECRET_KEY`.

## 1. Supabase

1. Abra **SQL Editor › New query**, cole o conteúdo de `supabase.sql` e clique em **Run**. Se a tabela já existe, nada é apagado.
2. Em **Project Settings › API Keys**, copie a chave secreta (`sb_secret_...` ou `service_role`).

## 2. GitHub

O repositório `ronxss/minha-rotina` já existe. Para baixar no computador e enviar mudanças:

```bash
git clone https://github.com/ronxss/minha-rotina.git
```

```bash
cd minha-rotina
```

```bash
git add . && git commit -m "minha mudança" && git push
```

## 3. Vercel

1. O projeto passou a ser Next.js. Em **Settings › Build and Deployment › Framework Preset**, escolha **Next.js** e deixe **Build Command**, **Output Directory** e **Install Command** sem valor personalizado. O `vercel.json` já informa `"framework": "nextjs"`.
2. Em **Settings › Environment Variables**, confira estas variáveis em **Production** e **Preview**:

| Variável | Valor |
|---|---|
| `APP_SECRET_KEY` | sua chave (pode ser a mesma `APP_TOKEN` de antes; a antiga também continua aceita) |
| `SUPABASE_URL` | `https://dzhlozcvzfapeqrxiyog.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | chave secreta do Supabase (recomendado) |
| `SUPABASE_ANON_KEY` | só se não usar a secreta; exige a policy opcional do `supabase.sql` |
| `TOMTOM_API_KEY` | chave da TomTom |
| `VOICE_MONKEY_TOKEN` | token da API v3 |
| `VOICE_MONKEY_DEVICE_ID` | `bom-dia-hw2gs` |
| `ANTHROPIC_API_KEY` | chave `sk-ant-api03-...` com créditos |

Pela linha de comando, o mesmo fica assim (a CLI pede o valor):

```bash
vercel env add APP_SECRET_KEY production
```

3. Em **Deployments**, clique em **⋯ › Redeploy** no deploy mais recente.
4. Confira: `https://SEU-APP.vercel.app/api/health?key=SUA_CHAVE` deve mostrar `"chave": "ok"`, `"supabase": "ok (com dados)"` e `"anthropic": "ok (chave válida)"`.
5. No celular: abra o app, vá em **Ajustes › Nuvem e Alexa**, cole a chave e toque em **Salvar chave e sincronizar**. Instale: Android, menu ⋮ › **Instalar app**; iPhone, Compartilhar › **Adicionar à Tela de Início**.

## 4. Disparo automático ao desligar o alarme

Endereço da automação (registra o sono e já faz a Alexa falar o resumo da manhã):

```
https://SEU-APP.vercel.app/api/sleep?key=SUA_CHAVE&auto_briefing=true
```

Método **POST**, corpo JSON: `{"wake":"05:12","bed":"23:10","quality":85}`. Se mandar o corpo vazio `{}`, o app usa a hora atual como hora de acordar.

### iPhone (Atalhos)

1. **Atalhos › Automação › + › Aplicativo**, escolha **Sleep Cycle**, marque **For Fechado** e **Executar Imediatamente**. Se você usa o alarme do app Relógio, escolha **Alarme › For Interrompido**.
2. Ações:
   1. **Encontrar Amostras de Saúde** — Tipo *Análise do Sono*, Data de Início *nas últimas 12 horas*, ordenar por Data de Início.
   2. **Obter Item da Lista** (primeiro) → **Formatar Data** com a Data de Início no formato `HH:mm` → variável `Dormi`.
   3. **Obter Item da Lista** (último) → **Formatar Data** com a Data de Término no formato `HH:mm` → variável `Acordei`.
   4. **Obter Conteúdo do URL** — URL acima, Método **POST**, Corpo **JSON**: `wake` = Acordei, `bed` = Dormi. A qualidade do Sleep Cycle não vai para o app Saúde; se quiser enviá-la, adicione antes **Pedir Entrada** e o campo `quality`.
3. Desligue o alarme do Sleep Cycle e feche o app: a Alexa fala o resumo e o card de sono atualiza.

### Android (MacroDroid)

1. **Macro "Fui dormir"**: gatilho *Carregador conectado* entre 20h e 2h (ou *Notificação do Sleep Cycle*) → ação *Definir variável* `dormi` = `{hour}:{minute}`.
2. **Macro "Acordei"**: gatilho *Notificação removida › Sleep Cycle* (o alarme) ou *Aplicativo fechado › Sleep Cycle* → ação **Requisição HTTP**: POST, URL acima, tipo `application/json`, corpo `{"bed":"{lv=dormi}","wake":"{hour}:{minute}"}`.

## 5. Alexa

- **Voice Monkey:** ative a skill Voice Monkey no app Alexa e confira se o dispositivo `bom-dia-hw2gs` anuncia no Echo desejado. Teste no app com o botão **Enviar p/ Alexa**.
- **Rotinas por voz:** em virtualsmarthome.xyz, crie um **URL Switch** para cada ação, com **On URL**:

| Frase da rotina | On URL |
|---|---|
| "Alexa, iniciar dia" | `https://SEU-APP.vercel.app/api/alexa-action?key=SUA_CHAVE&action=briefing` |
| "Alexa, acordei" | `https://SEU-APP.vercel.app/api/alexa-action?key=SUA_CHAVE&action=wake` |
| "Alexa, bater o ponto" | `https://SEU-APP.vercel.app/api/alexa-action?key=SUA_CHAVE&action=punch` |
| "Alexa, bebi água" | `https://SEU-APP.vercel.app/api/alexa-action?key=SUA_CHAVE&action=water&amount=1` |

No app Alexa, ative a skill **URL Switch**, descubra os dispositivos e crie as rotinas: **Quando** (voz) → ligar o switch → aguardar 30 s → desligar o switch.

## 6. Atalho de voz na tela inicial

Instale o app e mantenha o ícone pressionado: há o atalho **Falar comando** (`/?mic=1`), que abre o app já ouvindo.
