-- Minha Rotina: estado completo do app numa única linha
--   data.S     = rotina, tarefas, finanças, sono, treino, vendas Claro, estoque de marmitas (correção), fechamento do dia
--   data.st    = dieta, marmitas, lista de compras, água
--   data.ponto = calculadora de ponto do dia + histórico do banco de horas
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

-- ─────────────────────────────────────────────────────────────────────────────
-- OPCIONAL, só se você quiser usar a SUPABASE_ANON_KEY no lugar da chave secreta.
-- Atenção: a anon key não é secreta; com esta policy, qualquer pessoa que a tenha
-- lê e altera seus dados (finanças, sono, rotina). Prefira a chave secreta.
--
-- grant select, insert, update on table public.app_state to anon;
-- create policy "app_state anon" on public.app_state
--   for all to anon using (id = 'ronaldo') with check (id = 'ronaldo');
