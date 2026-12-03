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
--   1711 select net.http_get(url := 'https://SEU-APP.vercel.app/api/push/tick?key=SUA_CHAVE', timeout_milliseconds := 30000) 1711
-- );
--
-- Para parar: select cron.unschedule('minha-rotina-lembretes');
