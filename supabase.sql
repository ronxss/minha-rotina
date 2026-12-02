-- Minha Rotina: estado completo do app (S = rotina/finanças/sono/treino, st = dieta/marmitas)
create table if not exists public.app_state (
  id          text primary key,
  data        jsonb       not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- Segurança: RLS ligado e NENHUMA policy => as chaves anon/publishable não leem nem escrevem.
-- Só as funções da Vercel acessam, com a service role key (que ignora RLS).
alter table public.app_state enable row level security;
revoke all on table public.app_state from anon, authenticated;

-- Linha inicial (o app preenche na primeira sincronização)
insert into public.app_state (id, data) values ('ronaldo', '{}'::jsonb)
on conflict (id) do nothing;
