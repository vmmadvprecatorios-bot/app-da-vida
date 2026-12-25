-- Saúde do sistema: só tamanhos e contagens (nenhum dado de ninguém). Banco e arquivos do projeto inteiro;
-- as linhas e os arquivos de cada área contam só os da própria pessoa.
create or replace function public.vida_saude() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare eu uuid := auth.uid(); t record; n bigint; linhas jsonb := '{}'::jsonb;
begin
  if eu is null then raise exception 'Entre no app para ver a saúde do sistema.' using errcode = '42501'; end if;
  for t in select c.table_name from information_schema.columns c join information_schema.tables x on x.table_schema = c.table_schema and x.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'user_id' and x.table_type = 'BASE TABLE' order by 1 loop
    execute format('select count(*) from public.%I where user_id = $1', t.table_name) into n using eu;
    linhas := linhas || jsonb_build_object(t.table_name, n);
  end loop;
  return jsonb_build_object(
    'agora', now(),
    'banco_bytes', pg_database_size(current_database()),
    'arquivos_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'meus_arquivos_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'arquivos' and (storage.foldername(name))[1] = eu::text),
    'meus_arquivos', (select count(*) from storage.objects where bucket_id = 'arquivos' and (storage.foldername(name))[1] = eu::text),
    'linhas', linhas,
    'conta', (select jsonb_build_object('criada_em', u.created_at, 'ultimo_login', u.last_sign_in_at, 'jeitos', coalesce(u.raw_app_meta_data->'providers', '[]'::jsonb)) from auth.users u where u.id = eu),
    'limites', jsonb_build_object('plano', 'gratuito', 'banco_mb', 500, 'arquivos_mb', 1024));
end $$;
revoke all on function public.vida_saude() from public, anon;
grant execute on function public.vida_saude() to authenticated;
