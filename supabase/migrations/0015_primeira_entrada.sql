-- Na primeira entrada de quem está na lista, o app já nasce com o nome e a cor escolhidos para a pessoa.
alter table privado.acesso_permitido add column if not exists cor text check (cor is null or cor ~ '^[a-z-]{2,20}$');
create or replace function privado.vida_primeira_entrada() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.preferencias(user_id, id, cor, nome)
  select new.id, 1, coalesce(a.cor, 'azul'), a.nome from privado.acesso_permitido a where a.email = lower(new.email)
  on conflict (user_id, id) do nothing;
  return new;
end $$;
revoke all on function privado.vida_primeira_entrada() from public, anon, authenticated;
drop trigger if exists vida_primeira_entrada on auth.users;
create trigger vida_primeira_entrada after insert on auth.users for each row execute function privado.vida_primeira_entrada();
-- Nomes de cor com hífen (temas fofinhos: fofo-menta, fofo-ceu...)
alter table public.preferencias drop constraint preferencias_cor_check, add constraint preferencias_cor_check check (cor ~ '^[a-z][a-z-]{1,19}$');
