-- Convites: o DONO do app (marcado na lista) dá acesso a outra pessoa pela tela. Cada convite entra na lista de
-- e-mails autorizados (0014) e já cria a conta confirmada com uma senha provisória, mostrada UMA vez para o dono
-- mandar à pessoa (ela troca em Ajustes > Senha). Tirar o acesso tira da lista, bloqueia a conta e derruba as
-- sessões, sem apagar nada; devolver desfaz. Só o dono chama essas funções (conferido por dentro).
alter table privado.acesso_permitido add column if not exists dono boolean not null default false,
  add column if not exists convidado_por uuid, add column if not exists tirado_em timestamptz;
update privado.acesso_permitido set dono = true where email = (select u.email from auth.users u order by u.created_at limit 1);

create or replace function privado.vida_sou_dono() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.acesso_permitido a join auth.users u on lower(u.email) = a.email where u.id = auth.uid() and a.dono and a.tirado_em is null)
$$;
revoke all on function privado.vida_sou_dono() from public, anon, authenticated;

create or replace function public.vida_dono() returns boolean language sql stable security definer set search_path = '' as $$ select privado.vida_sou_dono() $$;
revoke all on function public.vida_dono() from public, anon; grant execute on function public.vida_dono() to authenticated;

-- senha provisória fácil de ditar: palavra + 6 algarismos (sem 0 e 1, que confundem com O e l)
create or replace function privado.vida_senha_provisoria() returns text language plpgsql volatile security definer set search_path = '' as $$
declare w text[] := array['Cereja','Morango','Lavanda','Limonada','Pessego','Amora','Canela','Jasmim']; b bytea := extensions.gen_random_bytes(7); s text := ''; i int;
begin
  for i in 1..6 loop s := s || substr('23456789', (get_byte(b, i) % 8) + 1, 1); end loop;
  return w[(get_byte(b, 0) % 8) + 1] || s;
end $$;
revoke all on function privado.vida_senha_provisoria() from public, anon, authenticated;

create or replace function public.vida_convites() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.vida_sou_dono() then raise exception 'Só o dono do app vê e convida pessoas.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email', a.email, 'nome', a.nome, 'cor', a.cor, 'dono', a.dono, 'convidado_em', a.criado_em, 'tirado_em', a.tirado_em,
      'tem_conta', u.id is not null, 'ultimo_login', u.last_sign_in_at, 'jeitos', coalesce(u.raw_app_meta_data->'providers', '[]'::jsonb), 'eu', u.id = auth.uid()) order by a.dono desc, a.criado_em)
    from privado.acesso_permitido a left join auth.users u on lower(u.email) = a.email), '[]'::jsonb);
end $$;
revoke all on function public.vida_convites() from public, anon; grant execute on function public.vida_convites() to authenticated;

create or replace function public.vida_convidar(p_email text, p_nome text, p_cor text default 'azul') returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare e text := lower(trim(p_email)); n text := nullif(trim(p_nome), ''); c text := coalesce(nullif(p_cor, ''), 'azul'); uid uuid; pw text;
begin
  if not privado.vida_sou_dono() then raise exception 'Só o dono do app convida pessoas.' using errcode = '42501'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido: confira o endereço.' using errcode = '22023'; end if;
  if n is null or char_length(n) > 40 then raise exception 'Escreva o nome da pessoa (até 40 letras).' using errcode = '22023'; end if;
  if c !~ '^[a-z][a-z-]{1,19}$' then raise exception 'Cor inválida.' using errcode = '22023'; end if;
  insert into privado.acesso_permitido(email, nome, cor, convidado_por) values (e, n, c, auth.uid())
    on conflict (email) do update set nome = excluded.nome, cor = excluded.cor, tirado_em = null;
  select id into uid from auth.users where lower(email) = e;
  if uid is not null then
    update auth.users set banned_until = null where id = uid;
    return jsonb_build_object('email', e, 'ja_tinha_conta', true);
  end if;
  pw := privado.vida_senha_provisoria(); uid := gen_random_uuid();
  insert into auth.users(instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', e, extensions.crypt(pw, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', n, 'email_verified', true), now(), now(), '', '', '', '', '', '', '', '');
  insert into auth.identities(id, provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (gen_random_uuid(), uid::text, uid, jsonb_build_object('sub', uid::text, 'email', e, 'email_verified', true, 'phone_verified', false), 'email', now(), now());
  return jsonb_build_object('email', e, 'ja_tinha_conta', false, 'senha', pw);
end $$;
revoke all on function public.vida_convidar(text, text, text) from public, anon; grant execute on function public.vida_convidar(text, text, text) to authenticated;

create or replace function public.vida_nova_senha(p_email text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare e text := lower(trim(p_email)); uid uuid; pw text;
begin
  if not privado.vida_sou_dono() then raise exception 'Só o dono do app troca a senha de outra pessoa.' using errcode = '42501'; end if;
  select u.id into uid from auth.users u join privado.acesso_permitido a on a.email = lower(u.email) where lower(u.email) = e and a.tirado_em is null;
  if uid is null then raise exception 'Essa pessoa não tem conta ativa no app.' using errcode = '22023'; end if;
  if uid = auth.uid() then raise exception 'A sua senha o senhor troca em Ajustes > Senha.' using errcode = '22023'; end if;
  pw := privado.vida_senha_provisoria();
  update auth.users set encrypted_password = extensions.crypt(pw, extensions.gen_salt('bf')), updated_at = now() where id = uid;
  return jsonb_build_object('email', e, 'senha', pw);
end $$;
revoke all on function public.vida_nova_senha(text) from public, anon; grant execute on function public.vida_nova_senha(text) to authenticated;

create or replace function public.vida_acesso(p_email text, p_ativo boolean) returns void language plpgsql volatile security definer set search_path = '' as $$
declare e text := lower(trim(p_email)); uid uuid;
begin
  if not privado.vida_sou_dono() then raise exception 'Só o dono do app tira ou devolve o acesso.' using errcode = '42501'; end if;
  if exists (select 1 from privado.acesso_permitido where email = e and dono) then raise exception 'O acesso do dono não pode ser tirado.' using errcode = '22023'; end if;
  update privado.acesso_permitido set tirado_em = case when p_ativo then null else now() end where email = e;
  if not found then raise exception 'Esse e-mail não está na lista.' using errcode = '22023'; end if;
  select id into uid from auth.users where lower(email) = e;
  if uid is not null then
    update auth.users set banned_until = case when p_ativo then null else 'infinity'::timestamptz end where id = uid;
    if not p_ativo then delete from auth.refresh_tokens where user_id = uid::text; delete from auth.sessions where user_id = uid; end if;
  end if;
end $$;
revoke all on function public.vida_acesso(text, boolean) from public, anon; grant execute on function public.vida_acesso(text, boolean) to authenticated;

-- quem teve o acesso tirado não volta a criar conta pela lista
create or replace function public.vida_antes_de_criar(event jsonb) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if exists (select 1 from privado.acesso_permitido a where a.email = lower(event->'user'->>'email') and a.tirado_em is null) then return '{}'::jsonb; end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Este e-mail não tem acesso ao app.'));
end $$;
create or replace function privado.so_o_dono() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users) and not exists (select 1 from privado.acesso_permitido a where a.email = lower(new.email) and a.tirado_em is null) then
    raise exception 'Signups not allowed';
  end if;
  return new;
end $$;
