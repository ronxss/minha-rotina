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
| `TOMTOM_API_KEY` | opcional |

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

## 5. Alexa ("Alexa, bom dia") e Fire TV

O app fala na Alexa pelo **Voice Monkey v3**. O link pronto, com teste e passo a passo, está em **Ajustes › Integração de Voz & Alexa**.

1. **Fazer a Alexa falar (uma vez só):** em voicemonkey.io, crie um alto-falante (Speaker) e copie o id para `VOICE_MONKEY_DEVICE_ID` e o token para `VOICE_MONKEY_TOKEN`. No app Alexa, ative a skill **Voice Monkey** e crie a rotina:
   - **Quando:** Casa inteligente › Alexa Voice Monkey v3 › VM Speakers › seu alto-falante
   - **Ação:** Skills › Voice Monkey (ou Personalizado: "abrir Voice Monkey")
   - **De:** o aparelho que vai falar (Fire TV Stick ou Echo)
2. **Disparar o resumo** com o link `https://SEU-APP.vercel.app/api/alexa-action?key=SUA_CHAVE`, que responde `{ "success": true, "speech": "…" }`:
   - **Atalho no celular:** abra o link no Chrome › ⋮ › Adicionar à tela inicial ("Bom dia").
   - **Ao desligar o alarme:** use o webhook do item 4 com `auto_briefing=true`.
   - **Rotina "Alexa, bom dia":** a Alexa não abre links sozinha. É preciso uma skill de URL (como a URL Switch), que hoje não está na loja da Alexa no Brasil. Se uma ficar disponível na sua conta, crie a rotina **Quando:** Voz › "bom dia" → **Ação:** ligar o interruptor de URL com o link acima → aguardar 30 s → desligar o interruptor.
3. **Fire TV com a TV desligada:** o Fire TV usa o som da TV. Se a TV estiver desligada, o anúncio não sai. Ative o HDMI-CEC na TV e no Fire TV, ou, se a TV tem skill da Alexa, coloque "Ligar a TV" + "Aguardar 15 s" antes da ação do Voice Monkey na rotina.

## 6. Painel na TV (Fire TV Stick)

1. No Fire TV, abra o navegador **Silk** (instale pela loja da Amazon, se não tiver).
2. Digite `https://SEU-APP.vercel.app/tv?key=SUA_CHAVE` e adicione aos favoritos. A chave fica salva na TV.
3. O painel mostra relógio, clima de Uberlândia, próxima refeição, água e o checklist de hoje, e se atualiza sozinho a cada minuto.

## 7. Atalho de voz na tela inicial

Instale o app e mantenha o ícone pressionado: há o atalho **Falar comando** (`/?mic=1`), que abre o app já ouvindo.

## 8. Notificações com o app fechado (Web Push)

1. **Vercel › Settings › Environment Variables:** cadastre `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` (os valores estão no seu `.env.local`; para gerar novas: `npx web-push generate-vapid-keys`) e faça **Redeploy**.
2. **Supabase:** em **Database › Extensions**, ative **pg_cron** e **pg_net**. Depois, no **SQL Editor**, rode (trocando o endereço e a chave):

```sql
select cron.schedule(
  'minha-rotina-lembretes', '* * * * *',
  $$ select net.http_get(url := 'https://SEU-APP.vercel.app/api/push/tick?key=SUA_CHAVE', timeout_milliseconds := 30000) $$
);
```

3. **No celular (Chrome no Android):** abra o app › **Ajustes › Notificações com o app fechado › Ativar neste aparelho** e aceite a permissão. Toque em **Enviar teste** e feche o app: a notificação deve chegar. No iPhone, só funciona com o app adicionado à Tela de Início.
4. Para conferir o agendador: `https://SEU-APP.vercel.app/api/push/tick?key=SUA_CHAVE` mostra os aparelhos inscritos e o que foi enviado naquele minuto. Para parar: `select cron.unschedule('minha-rotina-lembretes');`

## 9. Casa inteligente (Jarvis)

1. Rode o `supabase.sql` de novo (cria a tabela `smart_devices`; o que já existe não muda).
2. Para cada aparelho, no **Voice Monkey** crie dois **gatilhos de rotina** (Routine Triggers), um para ligar e outro para desligar.
3. No **app Alexa**, crie uma rotina para cada gatilho: **Quando:** Casa inteligente › Alexa Voice Monkey v3 › o gatilho → **Ação:** Casa inteligente › o aparelho › Ligar (ou Desligar).
4. No app: **Ajustes (engrenagem) › Casa inteligente › + Aparelho**: nome, cômodo e os dois gatilhos (a lista vem do Voice Monkey). Quem usa Home Assistant/IFTTT pode colocar links de ligar/desligar no lugar dos gatilhos.
5. Use pelo card **Casa inteligente** no Hoje, pela voz ("Jarvis, liga a luz da sala") ou pela Alexa: `https://SEU-APP.vercel.app/api/alexa-action?key=SUA_CHAVE&action=casa&dispositivo=luz%20da%20sala&estado=ligar`.

## 10. IA grátis (Google Gemini)

Sem crédito na Anthropic, o app usa o Gemini, que tem camada gratuita:

1. Abra **aistudio.google.com**, entre com sua conta Google e clique em **Get API key › Create API key**.
2. Na Vercel, cadastre `GEMINI_API_KEY` com essa chave (Production e Preview) e faça **Redeploy**.
3. Confira em `https://SEU-APP.vercel.app/api/health?key=SUA_CHAVE`: deve aparecer `"gemini": "ok (...)"`.

Para usar só o Gemini mesmo com crédito na Anthropic, cadastre também `AI_PROVIDER` = `gemini`. Sem nenhuma IA, o cálculo de macros usa a tabela de alimentos do app.

## 11. Tempo real, Jarvis proativo, Home Assistant/Tuya, cenas e memória

1. Rode o `supabase.sql` de novo (adiciona colunas em `smart_devices` e cria `smart_scenes` e `jarvis_memoria`; o que já existe não muda).
2. **Tempo real:** Supabase › Project Settings › API Keys, copie a chave **anon/publishable** e cadastre `SUPABASE_ANON_KEY` na Vercel. Mantenha também a `SUPABASE_SERVICE_ROLE_KEY` (o servidor continua usando a secreta). Um ponto verde no topo do app indica "ao vivo".
3. **Avisos proativos** (chuva e estoque) saem pelo mesmo agendador do item 8; nada a configurar. Para ouvir também na Alexa: `PROACTIVE_VOICE` = `true`.
4. **Home Assistant:** no HA, Perfil › Segurança › **Token de acesso de longa duração**. Cadastre `HA_URL` (ex.: `https://sua-casa.duckdns.org` ou a URL do Nabu Casa) e `HA_TOKEN`. No app, em Casa inteligente › + Aparelho › provedor Home Assistant, escolha a entidade (`light.sala`, `switch.ventilador`, `scene.…`).
5. **Tuya:** em iot.tuya.com crie um projeto Cloud, vincule o app Smart Life (Devices › Link App Account) e copie Access ID/Secret para `TUYA_CLIENT_ID`/`TUYA_CLIENT_SECRET` (e `TUYA_REGION`, ex. `us` para a América). No app, provedor Tuya, informe o Device ID e o comando (`switch_1`, ou `switch_led` para lâmpadas).
6. **Cenas:** Ajustes › Cenas › "Modo descanso" já vem sugerida: escolha o que desliga, o que liga e o tema. Use "Jarvis, modo descanso", a IA, a Alexa (`/api/alexa-action?key=SUA_CHAVE&action=cena&nome=descanso`) ou `POST /api/smart-home {"cena":"descanso"}`.
7. **Memória:** Ajustes › Memória do Jarvis, ou por voz: "lembra que…", "o que você sabe sobre…", "esquece…".
8. **Estado vindo do Home Assistant** (alguém ligou no interruptor ou pelo app do HA): no `configuration.yaml` do HA:

   ```yaml
   rest_command:
     minha_rotina_estado:
       url: "https://SEU-APP.vercel.app/api/smart-home?webhook=1&key=SUA_CHAVE"
       method: POST
       content_type: "application/json"
       payload: '{"entity_id": "{{ entity_id }}", "state": "{{ state }}"}'
   automation:
     - alias: Avisar Minha Rotina
       trigger:
         - platform: state
           entity_id: [light.sala, switch.ventilador]
       action:
         - service: rest_command.minha_rotina_estado
           data:
             entity_id: "{{ trigger.entity_id }}"
             state: "{{ trigger.to_state.state }}"
   ```

   Para Tuya (via Node-RED/IFTTT), envie `{"devId":"…","status":[{"code":"switch_1","value":true}]}` para a mesma URL. O app e a TV atualizam na hora.
9. **Jarvis sem o app aberto** (Atalhos do iPhone, MacroDroid): `POST https://SEU-APP.vercel.app/api/ai?key=SUA_CHAVE` com `{"mensagem":"liga a luz da sala"}` responde `{"resposta":"…"}`. O próprio servidor aciona aparelhos e cenas; use a resposta numa ação "Falar texto".

## 12. Jarvis v3: vendas em campo, rotina adaptativa, casa contextual e memória vetorial

1. Rode o `supabase.sql` de novo. Ele ativa a extensão **vector** (se falhar, ative em Database › Extensions › vector e rode de novo), cria `jarvis_log` e a função `jarvis_buscar`, e adiciona `papel`/`alto_consumo` em `smart_devices`.
2. A memória por significado usa a mesma `GEMINI_API_KEY` (grátis). Sem ela, a busca continua por palavras.
3. **Casa inteligente** (Ajustes): em cada aparelho, marque o **papel** (entrada, quarto, escritório, sensor/alarme) e **alto consumo** (cafeteira, ferro). Crie a cena **Foco** (botão "Modo foco": luz fria no escritório).
4. **Amanhecer simulado** (Ajustes › Jarvis): horário do alarme do Sleep Cycle e dias. Funciona pelo agendador do item 8 (pg_cron), mesmo sem notificações ativas.
5. **Atalhos do celular**, todos com `POST https://SEU-APP.vercel.app/api/ai?key=SUA_CHAVE&formato=texto` (a resposta é a frase para "Falar texto"):
   - **Check-in com GPS:** Atalhos do iPhone: "Obter localização atual" → "Obter conteúdo de URL" com JSON `{"mensagem":"cheguei para prospecção","lat":…,"lng":…}`. MacroDroid: ação HTTP POST com `{"mensagem":"cheguei para prospecção","lat":"[lat]","lng":"[lon]"}`. Também por voz: "cheguei no Santa Mônica para prospecção".
   - **Ditado livre:** "Ditar texto" → POST com o texto puro (Content-Type text/plain) → "Falar texto" com a resposta. Ex.: "venda 500 mega para o João na Av. João Naves, instalação amanhã".
   - **Modo foco:** sem `formato=texto`, a resposta traz `"dnd": {"minutos": 50}`; no Atalhos use "Definir foco › Não perturbe até…", no MacroDroid "Modo Não Perturbe".
6. **Cerca virtual (ausente/retorno):** MacroDroid › gatilho "Localização (geofence)" saindo/entrando de casa (ou de Uberlândia) → HTTP GET `https://SEU-APP.vercel.app/api/smart-home?key=SUA_CHAVE&modo=ausente` (ou `modo=retorno`). No iPhone: Automação pessoal › "Sair"/"Chegar" → "Obter conteúdo de URL" com a mesma URL. Ao voltar, a TV pergunta se quer o briefing.
7. **Fechamento semanal na TV:** deixe o `/tv` aberto no Fire Stick; domingo 20h a Alexa fala e a TV mostra. Para ouvir agora: Ajustes › Jarvis › "Ouvir agora na Alexa", ou `/api/briefing?key=SUA_CHAVE&periodo=semana&trigger_alexa=true`.
