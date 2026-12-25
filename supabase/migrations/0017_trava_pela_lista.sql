-- A trava do banco (0002) deixava existir só a 1ª conta. Agora segue a mesma lista de e-mails autorizados
-- do hook "before user created" (0014): continua havendo duas proteções, e as duas dizem a mesma coisa.
create or replace function privado.so_o_dono() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users) and not exists (select 1 from privado.acesso_permitido a where a.email = lower(new.email)) then
    raise exception 'Signups not allowed';
  end if;
  return new;
end $$;
