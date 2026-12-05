-- Minha Rotina: estado completo do app numa única linha
--   data.S     = rotina, tarefas, finanças, sono, treino, vendas Claro, estoque de marmitas (correção), fechamento do dia
--   data.st    = dieta, marmitas, lista de compras, água
create table if not exists public.app_state (
  id          text primary key,
  data        jsonb       not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- Segurança: RLS ligado e nenhuma policy. Só o servidor (Vercel) acessa, com a chave secreta
-- (SUPABASE_SERVICE_ROLE_KEY ou sb_secret_...), que ignora o RLS.
alter table public.app_state enable row level security;
revoke all on table public.app_state from anon, authenticated;

insert into public.app_state (id, data) values ('ronaldo', '{}'::jsonb)
on conflict (id) do nothing;

-- Casa inteligente: aparelhos ligados/desligados pelo Voice Monkey (rotinas da Alexa) ou por link
create table if not exists public.smart_devices (
  id                text primary key,
  nome              text not null,
  comodo            text,
  tipo              text not null default 'outro',   -- luz | tomada | aparelho | outro
  ligar_trigger     text,                             -- id do gatilho de rotina no Voice Monkey
  desligar_trigger  text,
  ligar_url         text,                             -- ou um link (webhook) para ligar/desligar
  desligar_url      text,
  estado            text,                             -- último comando enviado: ligado | desligado
  atualizado_em     timestamptz not null default now()
);
alter table public.smart_devices enable row level security;
revoke all on table public.smart_devices from anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- OPCIONAL, só se você quiser usar a SUPABASE_ANON_KEY no lugar da chave secreta.
-- Atenção: a anon key não é secreta; com esta policy, qualquer pessoa que a tenha
-- lê e altera seus dados (finanças, sono, rotina). Prefira a chave secreta.
--
-- grant select, insert, update on table public.app_state to anon;
-- create policy "app_state anon" on public.app_state
--   for all to anon using (id in ('ronaldo', 'ronaldo:push')) with check (id in ('ronaldo', 'ronaldo:push'));
-- grant select, insert, update, delete on table public.smart_devices to anon;
-- create policy "smart_devices anon" on public.smart_devices for all to anon using (true) with check (true);

-- ─────────────────────────────────────────────────────────────────────────────
-- Notificações com o app fechado: chama o app a cada minuto para enviar os lembretes.
-- 1) Ative as extensões pg_cron e pg_net (Dashboard › Database › Extensions, ou Integrations › Cron).
-- 2) Troque SEU-APP e SUA_CHAVE e rode:
--
-- select cron.schedule(
--   'minha-rotina-lembretes', '* * * * *',
--   $$ select net.http_get(url := 'https://SEU-APP.vercel.app/api/push/tick?key=SUA_CHAVE', timeout_milliseconds := 30000) $$
-- );
--
-- Para parar: select cron.unschedule('minha-rotina-lembretes');

-- ─────────────────────────────────────────────────────────────────────────────
-- Casa inteligente: provedores (Home Assistant, Tuya) e cenas ("modo descanso")
alter table public.smart_devices add column if not exists provedor text;   -- voicemonkey | homeassistant | tuya | link
alter table public.smart_devices add column if not exists ref text;        -- entidade do HA (light.sala) ou id do aparelho na Tuya
alter table public.smart_devices add column if not exists comando text;    -- Tuya: código do comando (padrão switch_1)

create table if not exists public.smart_scenes (
  id            text primary key,
  nome          text not null,
  acoes         jsonb not null default '[]'::jsonb,   -- [{ "dispositivo": "<id>", "acao": "ligar" | "desligar" }]
  tema          text,                                -- dark | light (troca o tema do app em todas as telas)
  atualizado_em timestamptz not null default now()
);
alter table public.smart_scenes enable row level security;
revoke all on table public.smart_scenes from anon, authenticated;

-- Memória de longo prazo do Jarvis (preferências, metas, fatos), com busca em português
create table if not exists public.jarvis_memoria (
  id         uuid primary key default gen_random_uuid(),
  texto      text not null,
  tipo       text not null default 'fato',         -- preferencia | meta | fato | restricao | venda
  criado_em  timestamptz not null default now(),
  busca      tsvector generated always as (to_tsvector('portuguese', coalesce(tipo, '') || ' ' || texto)) stored
);
create index if not exists jarvis_memoria_busca on public.jarvis_memoria using gin (busca);
alter table public.jarvis_memoria enable row level security;
revoke all on table public.jarvis_memoria from anon, authenticated;

-- Tempo real: nada a criar. O app usa o canal Broadcast do Supabase Realtime (sem dados pessoais no aviso);
-- basta cadastrar SUPABASE_ANON_KEY (chave pública) na Vercel.

-- ─────────────────────────────────────────────────────────────────────────────
-- Jarvis v3: automação contextual da casa e memória vetorial (RAG pessoal)
-- Papel de cada aparelho: entrada (acende ao chegar) | quarto (simulação de amanhecer) | escritorio (luz de foco) | sensor (arma ao sair)
alter table public.smart_devices add column if not exists papel text;
alter table public.smart_devices add column if not exists alto_consumo boolean not null default false;  -- desliga no modo ausente

-- Busca por significado: vetores de 768 dimensões (embedding gratuito do Gemini).
-- Se a linha abaixo falhar, ative a extensão "vector" em Database › Extensions e rode de novo.
create extension if not exists vector with schema extensions;
alter table public.jarvis_memoria add column if not exists embedding extensions.vector(768);
create index if not exists jarvis_memoria_vetor on public.jarvis_memoria using hnsw (embedding extensions.vector_cosine_ops);

-- Log das conversas com o Jarvis (pergunta → resposta), também com vetor
create table if not exists public.jarvis_log (
  id         uuid primary key default gen_random_uuid(),
  pergunta   text not null,
  resposta   text,
  origem     text,                                   -- app | atalho | alexa
  criado_em  timestamptz not null default now(),
  embedding  extensions.vector(768)
);
create index if not exists jarvis_log_vetor on public.jarvis_log using hnsw (embedding extensions.vector_cosine_ops);
create index if not exists jarvis_log_data on public.jarvis_log (criado_em desc);
alter table public.jarvis_log enable row level security;
revoke all on table public.jarvis_log from anon, authenticated;

-- Busca semântica nas memórias e nas conversas (só o servidor chama, com a chave secreta)
create or replace function public.jarvis_buscar(consulta extensions.vector(768), limite int default 8)
returns table (id uuid, fonte text, texto text, tipo text, criado_em timestamptz, similaridade double precision)
language sql stable set search_path = public, extensions as $$
  select * from (
    select m.id, 'memoria'::text, m.texto, m.tipo, m.criado_em, 1 - (m.embedding <=> consulta)
      from public.jarvis_memoria m where m.embedding is not null
    union all
    select l.id, 'conversa'::text, l.pergunta || ' → ' || coalesce(l.resposta, ''), 'interacao'::text, l.criado_em, 1 - (l.embedding <=> consulta)
      from public.jarvis_log l where l.embedding is not null
  ) x order by 6 desc limit greatest(1, least(limite, 50));
$$;
revoke all on function public.jarvis_buscar(extensions.vector, int) from public, anon, authenticated;
