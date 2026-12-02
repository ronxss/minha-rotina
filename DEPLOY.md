# Passo a passo: publicar, Alexa e Sleep Cycle

## 1. Supabase (banco)

1. Crie um projeto em https://supabase.com (região São Paulo, `sa-east-1`).
2. Abra **SQL Editor › New query**, cole o conteúdo de `supabase.sql` e clique em **Run**.
3. Em **Project Settings › Data API**, copie a **Project URL** (`SUPABASE_URL`).
4. Em **Project Settings › API Keys**, copie a chave **service_role** (`SUPABASE_SERVICE_ROLE_KEY`). Ela é secreta: vai só para a Vercel, nunca para o app nem para o GitHub.

## 2. GitHub

Crie um repositório **privado** vazio chamado `minha-rotina` em https://github.com/new (sem README). Depois, na pasta do projeto:

```bash
cd minha-rotina
```

```bash
git init -b main
```

```bash
git add .
```

```bash
git commit -m "Minha Rotina: PWA com Supabase, clima, pontos de venda e Alexa"
```

```bash
git remote add origin https://github.com/SEU_USUARIO/minha-rotina.git
```

```bash
git push -u origin main
```

## 3. Vercel (deploy + variáveis)

Gere uma chave aleatória para o `APP_TOKEN` e guarde:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

Instale a CLI e conecte o projeto:

```bash
npm i -g vercel
```

```bash
vercel login
```

```bash
vercel link
```

Cadastre cada variável em produção (a CLI pede o valor; cole e tecle Enter):

```bash
vercel env add APP_TOKEN production
```

```bash
vercel env add SUPABASE_URL production
```

```bash
vercel env add SUPABASE_SERVICE_ROLE_KEY production
```

```bash
vercel env add ANTHROPIC_API_KEY production
```

```bash
vercel env add TOMTOM_API_KEY production
```

```bash
vercel env add VOICE_MONKEY_TOKEN production
```

Só se a sua conta Voice Monkey mostrar um "Secret Token" (API v1):

```bash
vercel env add VOICE_MONKEY_SECRET production
```

Publique:

```bash
vercel --prod
```

Alternativa sem CLI: em https://vercel.com/new importe o repositório do GitHub, deixe **Framework Preset = Other**, abra **Environment Variables**, cadastre as mesmas variáveis e clique em **Deploy**. Cada `git push` na `main` publica de novo sozinho.

Teste (troque o domínio e a chave):

```bash
curl -H "Authorization: Bearer SUA_CHAVE" "https://minha-rotina.vercel.app/api/briefing?format=text"
```

### No celular

1. Abra `https://minha-rotina.vercel.app` no Chrome (Android) ou Safari (iPhone).
2. **Ajustes › Nuvem e Alexa**: cole o `APP_TOKEN` e toque em **Salvar chave e sincronizar**. O selo deve ficar verde ("sincronizado").
3. Instale: Android, menu ⋮ › **Instalar app**; iPhone, Compartilhar › **Adicionar à Tela de Início**.
4. Seus dados antigos: no app antigo, **Ajustes › Backup › Copiar backup**; no novo, cole em **Restaurar do texto abaixo**. Ele sobe para a nuvem em seguida.

## 4. Alexa

O envio da Alexa usa o **Voice Monkey** (texto → Alexa fala). Para disparar por voz, use o **URL Switch** do Virtual Smart Home (Alexa → chama o seu link).

### 4.1 Voice Monkey (a Alexa falar o resumo)

1. Entre em https://voicemonkey.io com a mesma conta Amazon da Alexa e ative a skill **Voice Monkey** no app Alexa.
2. No painel, crie o dispositivo/monkey **`iniciar-dia`** e siga a configuração de anúncios do painel, escolhendo onde a Alexa deve falar.
3. Copie o token da API para `VOICE_MONKEY_TOKEN` na Vercel (e o secret, se houver, para `VOICE_MONKEY_SECRET`) e rode `vercel --prod` de novo.
4. Teste no app: botão **Enviar para Alexa** no resumo.

Sobre o celular: anúncios saem com certeza em aparelhos Echo. Falar no app Alexa do celular depende do que a Amazon libera para o "Alexa neste telefone" na sua região; se não sair no celular, use um Echo ou o botão **Ouvir resumo** do próprio app, que fala no celular pelo navegador.

### 4.2 Gatilho por voz: "Alexa, iniciar dia"

1. Em https://www.virtualsmarthome.xyz, entre com a conta Amazon e crie um **URL Switch** chamado `Iniciar Dia`.
2. Em **On URL**, coloque (a chave vai no link porque esse serviço não envia cabeçalhos):
   `https://minha-rotina.vercel.app/api/briefing?trigger_alexa=true&token=SUA_CHAVE`
3. No app Alexa, ative a skill **URL Switch** e descubra dispositivos.
4. App Alexa › **Mais › Rotinas › +**:
   - **Quando isto acontecer**: Voz › `iniciar dia`
   - **Ação 1**: Casa inteligente › `Iniciar Dia` › Ligar
   - **Ação 2**: Aguardar 30 segundos
   - **Ação 3**: Casa inteligente › `Iniciar Dia` › Desligar (para poder ligar de novo amanhã)
5. Diga "Alexa, iniciar dia". Em cerca de 5 a 10 segundos, a Alexa fala o resumo com sono, treino, tarefas, contas, marmitas e descongelamento, clima e onde vender.

Opcional, sem voz: um Cron Job da Vercel pode chamar o resumo todo dia num horário fixo. Fale comigo se quiser.

## 5. Sleep Cycle automático

O endpoint é `POST https://minha-rotina.vercel.app/api/sleep` com o cabeçalho `Authorization: Bearer SUA_CHAVE` e o JSON `{"bed":"HH:MM","wake":"HH:MM","quality":85}`. Com `"alexa": true`, o mesmo atalho registra o sono **e** faz a Alexa falar o resumo.

### iPhone (Atalhos)

O Sleep Cycle grava o sono no app Saúde; o Atalhos lê de lá. O Saúde não guarda a "qualidade" do Sleep Cycle, então ela fica de fora (ou o atalho pergunta).

1. **Atalhos › Automação › Nova automação › App** › escolha **Sleep Cycle** › **Fechado** › **Executar imediatamente**.
2. Adicione as ações:
   1. **Encontrar Amostras de Saúde** onde Tipo = *Análise do Sono*, Data de Início *nos últimos 12 horas*, ordenar por Data de Início, crescente.
   2. **Obter Item da Lista** › Primeiro item → **Formatar Data** (Data de Início, formato personalizado `HH:mm`) → variável `Dormi`.
   3. **Obter Item da Lista** (das amostras) › Último item → **Formatar Data** (Data de Término, `HH:mm`) → variável `Acordei`.
   4. (Opcional) **Pedir Entrada** numérica "Qualidade do Sleep Cycle (%)" → variável `Qualidade`.
   5. **Obter Conteúdo do URL**: URL `https://minha-rotina.vercel.app/api/sleep`, Método **POST**, Cabeçalhos `Authorization` = `Bearer SUA_CHAVE`, Corpo da Solicitação **JSON** com `bed` = Dormi, `wake` = Acordei, `quality` = Qualidade, `alexa` = Booleano *Verdadeiro* (se quiser o resumo na Alexa).
3. Abra e feche o Sleep Cycle uma vez para testar e veja o card **Sono** do app.

### Android (MacroDroid)

O Sleep Cycle no Android não entrega os horários para outros apps, então o MacroDroid marca a hora em que você foi dormir e a hora em que desligou o alarme.

1. **Macro "Fui dormir"**: Gatilho *Alarme do Sleep Cycle iniciado* (Notificação recebida › app Sleep Cycle) ou *Carregador conectado* entre 20h e 2h → Ação *Definir variável* `dormi` = `{hour}:{minute}`.
2. **Macro "Acordei"**: Gatilho *Notificação removida/dispensada › Sleep Cycle* (o alarme) → Ação **Requisição HTTP**: método POST, URL `https://minha-rotina.vercel.app/api/sleep`, cabeçalho `Authorization: Bearer SUA_CHAVE`, tipo `application/json`, corpo:
   `{"bed":"{lv=dormi}","wake":"{hour}:{minute}","alexa":true}`
3. Se quiser a qualidade, adicione antes um *Diálogo de entrada* e inclua `"quality":{lv=qualidade}`.

Mesmo sem automação, o app continua aceitando o sono digitado no card **Sono** e a importação do CSV do Sleep Cycle, como no original.
