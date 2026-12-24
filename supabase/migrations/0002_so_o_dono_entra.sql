-- Cadastro fechado: depois do primeiro usuário (o dono), ninguém mais cria conta.
create schema if not exists privado;
revoke all on schema privado from public;
create or replace function privado.so_o_dono() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from auth.users) then raise exception 'Signups not allowed'; end if;
  return new;
end $$;
revoke all on function privado.so_o_dono() from public;
create trigger so_o_dono before insert on auth.users for each row execute function privado.so_o_dono();
