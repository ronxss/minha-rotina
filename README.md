# Minha Rotina — Next.js + React + TypeScript + Mantine

Rotina e agenda, dieta e marmitas, finanças e vendas da Claro, com nuvem (Supabase), clima de Uberlândia, assistente por voz (Jarvis), casa inteligente e Alexa (Voice Monkey v3).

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
    ├── casa/route.ts          GET/POST/DELETE  aparelhos da casa inteligente
    ├── casa/acao/route.ts     GET/POST  ligar/desligar pelo nome (Voice Monkey /trigger ou link)
    ├── push/…                 Web Push (notificações com o app fechado)
    └── health/route.ts        GET       diagnóstico
components/
├── App.tsx            AppShell: 4 abas (Hoje, Rotina & Agenda, Dietas & Marmitas, Finanças); Ajustes na engrenagem do topo
├── Hoje.tsx, HojeExtras.tsx   resumo, anéis, clima, linha do dia, recuperação, sequências, fechamento do dia
├── Rotina.tsx         agenda (editar tarefas), sono (CSV do Sleep Cycle), treino
├── Casa.tsx           casa inteligente: card no Hoje e cadastro em Ajustes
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
- **Comi diferente:** em cada refeição (Cardápio ou Linha do dia), "Comi outra coisa" registra o que foi comido de fato; a IA estima kcal, proteína, carboidrato e gordura pela descrição (números editáveis). Os totais do dia, o anel de proteína, a compensação e o estoque de marmitas (o pote volta ao estoque) passam a usar o que foi comido. Também por voz: "almocei 2 fatias de pizza". Sem IA disponível, o cálculo usa a tabela de alimentos do app (`public/legacy/alimentos.js`), sem internet e sem custo.
- **Sem ponto eletrônico:** a calculadora de ponto e o controle de jornada foram removidos do app, do motor e da nuvem.
- **Casa inteligente (Jarvis):** aparelhos na tabela `smart_devices`, ligados/desligados por gatilhos de rotina do Voice Monkey (Alexa) ou por link; pelo card, pela voz ("Jarvis, liga a luz da sala") ou pela IA (`controlar_dispositivo_casa`).
- **Fechamento do dia:** depois das 18h, 3 passos: gastos, checklist pendente e potes para tirar do freezer.
- **Sequências e relatório:** dias seguidos de água, treino e orçamento diário; relatório mensal para imprimir ou salvar em PDF (Ajustes).
- **Visual Bento Grid:** o Hoje é uma grade de blocos (2 colunas no celular, 4 no computador), com o mesmo estilo de cartão em todo o app e tema escuro ajustado.
- **Atualizações otimistas:** marcar tarefa, água, refeição ou ligar um aparelho muda a tela na hora; se o aparelho não responder, o botão volta e aparece o aviso.
- **Visual Jarvis:** relógio grande com clima no topo do Hoje, cartões de vidro (`backdrop-filter: blur`), brilho neon e animação ao concluir uma tarefa (respeita "reduzir movimento").
- **Tempo real:** celular, computador e TV se atualizam na hora (Supabase Realtime Broadcast). O aviso só diz "mudou", sem dados pessoais; cada tela busca o estado pela API protegida. Cenas também trocam o tema em todas as telas.
- **Jarvis proativo:** no agendador de push, avisa chuva forte nas próximas 2h em horário de rua ("Chefe, previsão de chuva forte… Sugiro focar nos pontos cobertos hoje") e estoque crítico de marmitas com o botão "Adicionar à lista" (cria a tarefa "Comprar: …" de hoje). `PROACTIVE_VOICE=true` também fala na Alexa.
- **Home Assistant, Tuya e cenas:** cada aparelho escolhe o provedor (Voice Monkey, Home Assistant, Tuya ou link). Cenas como "modo descanso" desligam/ligam vários aparelhos e trocam o tema do app; por voz ("Jarvis, modo descanso"), pela IA, pela Alexa ou por `/api/smart-home`. O Home Assistant/Tuya também avisa o app quando um aparelho muda fora dele (`POST /api/smart-home?webhook=1`), e `POST /api/ai {"mensagem":"…"}` faz o servidor executar `controlar_dispositivo_casa` sem o app aberto.
- **Memória de longo prazo:** "lembra que eu não como cebola" fica na tabela `jarvis_memoria` (busca em português) e entra no contexto da IA; gerenciável em Ajustes. "Como estão minhas vendas comparado ao mês passado?" compara o mês, até o mesmo dia, por ponto e por dia da semana (`analisar_vendas`).
- **Vendas em campo (sem ponto):** check-in por voz ou GPS ("Jarvis, cheguei no Santa Mônica para prospecção"), matriz de conversão por bairro (visitas, horas em campo, vendas por visita e por hora, melhor turno/dia), vendas feitas durante o check-in entram no ponto. Cartão em Finanças.
- **Meta dinâmica:** "para fechar a meta do mês você precisa de média 1,2 vendas por dia útil; hoje ainda falta 1 para o alvo diário", no resumo da manhã, tarde e noite e por voz.
- **Leads de instalação:** "venda 500 Mega para o João na Av. João Naves, instalação amanhã, telefone 34 9…" registra a venda e o lead; na véspera (18h) chega um push com a mensagem pronta para o WhatsApp do cliente confirmar a visita técnica.
- **Agenda elástica:** com o sono do Sleep Cycle, sono excelente puxa as tarefas de foco (estudar, planejar…) para a manhã e a burocracia (pagar, boleto, e-mail…) para depois do almoço; no modo recuperação, manhã leve e foco à tarde. "Manter horários originais" desfaz.
- **Modo foco:** "Jarvis, bloqueia distrações" pausa as notificações do app, aciona a cena "Foco" (luz fria 6000 K no escritório) e, pelo atalho, ativa o Não Perturbe do celular. "Reflexão: …" fica na memória.
- **Fechamento semanal:** domingo 20h, a Alexa/Fire Stick lê ~30 s (treinos, água, gasto com alimentação, bairro mais lucrativo) e a TV mostra; também em `/api/briefing?periodo=semana`.
- **Nutrição viva:** "o que tem no frio" (receitas com potes e compras já feitas, sem desperdício), lista de compras por corredor para o WhatsApp, +30 g de carboidrato complexo no dia seguinte a treino pesado (pernas/inferior), +300 ml de água com máxima acima de 30 °C, e "não gosto de brócolis cozido" tira o ingrediente do cardápio de marmitas para sempre.
- **Casa contextual:** modo ausente ("indo pra rua" ou cerca virtual do celular) desliga as tomadas de alto consumo e arma os sensores; retorno desarma, acende a luz da entrada e pergunta na TV se quer o briefing. Amanhecer simulado: luzes do quarto de 0 a 100% em 2700 K nos minutos antes do alarme.
- **Memória vetorial:** memórias e conversas ganham embedding (Gemini, grátis) e a busca é por significado (pgvector); sem isso, busca por palavras.
- **Painel de TV:** `/tv?key=…`, preto absoluto (OLED) com neon teal/índigo, Bento em alto contraste, escala com a tela do Silk (960×540 ou 1920×1080), margem contra corte de borda, sem rolagem, tela sempre acesa e leve deslocamento a cada 10 min.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `APP_SECRET_KEY` | Chave do app (`?key=`). `APP_TOKEN`, o nome antigo, também vale. |
| `SUPABASE_URL` | URL do projeto |
| `SUPABASE_SERVICE_ROLE_KEY` | Recomendada: chave secreta (`sb_secret_...` ou `service_role`) |
| `SUPABASE_ANON_KEY` | Alternativa, só com a policy opcional do `supabase.sql` (menos segura) |
| `ANTHROPIC_API_KEY` | Assistente e sugestões (`claude-haiku-4-5-20251001`, ou `ANTHROPIC_MODEL`) |
| `GEMINI_API_KEY` | Grátis (Google AI Studio). Usada quando a Anthropic não tem chave ou crédito; `AI_PROVIDER=gemini` usa sempre. Modelo: `GEMINI_MODEL` (padrão `gemini-flash-latest`) |
| `SUPABASE_ANON_KEY` (ou `SUPABASE_PUBLISHABLE_KEY`) | Também liga o **tempo real** (chave pública, usada só no canal de avisos) |
| `HA_URL`, `HA_TOKEN` | Opcional: Home Assistant (URL acessível pela internet + token de longa duração) |
| `TUYA_CLIENT_ID`, `TUYA_CLIENT_SECRET`, `TUYA_REGION` | Opcional: Tuya Cloud (região `us`, `eu`, `cn` ou `in`; padrão `us`) |
| `HA_ALARM_CODE` | Opcional: código do alarme do Home Assistant, se o painel pedir para armar/desarmar |
| `GEMINI_EMBED_MODEL` | Opcional: modelo de embedding da memória (padrão `gemini-embedding-001`; usa a mesma `GEMINI_API_KEY`) |
| `PROACTIVE_VOICE` | Opcional: `true` faz os avisos proativos também falarem na Alexa |
| `TOMTOM_API_KEY` | Opcional: trânsito ao vivo nos pontos de venda |
| `VOICE_MONKEY_TOKEN`, `VOICE_MONKEY_DEVICE_ID` | Alexa (`POST https://api-v3.voicemonkey.io/announce`) |

## Rodar localmente

```bash
npm install
```

```bash
npm run dev
```
