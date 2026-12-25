-- Quem pode criar conta no app: só os e-mails da lista (a lista fica só no banco, nunca no repositório).
-- O Supabase chama esta função antes de criar qualquer conta (hook "before user created"); fora da lista, recusa.
create table if not exists privado.acesso_permitido(email text primary key check (email = lower(email)), nome text, criado_em timestamptz not null default now());
alter table privado.acesso_permitido enable row level security;
revoke all on privado.acesso_permitido from public, anon, authenticated;
grant usage on schema privado to supabase_auth_admin;
grant select on privado.acesso_permitido to supabase_auth_admin;
create policy so_o_auth on privado.acesso_permitido for select to supabase_auth_admin using (true);
create or replace function public.vida_antes_de_criar(event jsonb) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if exists (select 1 from privado.acesso_permitido a where a.email = lower(event->'user'->>'email')) then return '{}'::jsonb; end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Este e-mail não tem acesso ao app.'));
end $$;
revoke all on function public.vida_antes_de_criar(jsonb) from public, anon, authenticated;
grant execute on function public.vida_antes_de_criar(jsonb) to supabase_auth_admin;
