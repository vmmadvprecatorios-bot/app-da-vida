-- Armazenamento da família: o total de verdade (banco e arquivos do projeto) dividido entre as pessoas com acesso.
-- Só nomes, tamanhos e contagens: nada do que cada um anotou. O espaço de cada tabela é repartido pelo tamanho das
-- linhas de cada pessoa; o resto do banco (estrutura do Supabase, índices de tabela vazia) fica à parte, então a soma bate.
create or replace function public.vida_familia() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare eu uuid := auth.uid(); t record; r record; de jsonb := '{}'::jsonb; ln jsonb := '{}'::jsonb; todo bigint; soma bigint; repartido bigint := 0;
begin
  if eu is null or not exists (select 1 from auth.users u join privado.acesso_permitido a on a.email = lower(u.email) where u.id = eu and a.tirado_em is null)
    then raise exception 'Entre no app para ver o armazenamento.' using errcode = '42501'; end if;
  for t in select c.oid, c.relname from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = c.oid and a.attname = 'user_id' and not a.attisdropped) loop
    todo := pg_catalog.pg_total_relation_size(t.oid);
    execute format('select coalesce(sum(pg_catalog.pg_column_size(x.*)), 0) from public.%I x', t.relname) into soma;
    continue when soma = 0;
    for r in execute format('select x.user_id::text u, count(*) n, sum(pg_catalog.pg_column_size(x.*)) s from public.%I x group by 1', t.relname) loop
      de := jsonb_set(de, array[r.u], to_jsonb(coalesce((de->>r.u)::bigint, 0) + (todo * r.s / soma)::bigint));
      ln := jsonb_set(ln, array[r.u], to_jsonb(coalesce((ln->>r.u)::bigint, 0) + r.n));
      repartido := repartido + (todo * r.s / soma)::bigint;
    end loop;
  end loop;
  return jsonb_build_object(
    'agora', now(),
    'banco_bytes', pg_catalog.pg_database_size(current_database()),
    'estrutura_bytes', greatest(0, pg_catalog.pg_database_size(current_database()) - repartido),
    'arquivos_bytes', (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o),
    'limites', jsonb_build_object('plano', 'gratuito', 'banco_mb', 500, 'arquivos_mb', 1024),
    'pessoas', coalesce((select jsonb_agg(p order by p.ordem) from (
      select coalesce(nullif(trim(pr.nome), ''), nullif(trim(a.nome), ''), 'Pessoa') nome, u.id = eu eu, a.tirado_em is not null sem_acesso,
        coalesce((de->>u.id::text)::bigint, 0) banco_bytes, coalesce((ln->>u.id::text)::bigint, 0) anotacoes,
        coalesce(f.b, 0) arquivos_bytes, coalesce(f.n, 0) arquivos, coalesce(f.fotos, 0) fotos,
        row_number() over (order by a.dono desc, a.criado_em, u.created_at) ordem
      from auth.users u join privado.acesso_permitido a on a.email = lower(u.email)
      left join public.preferencias pr on pr.user_id = u.id and pr.id = 1
      left join lateral (select sum((o.metadata->>'size')::bigint) b, count(*) n, count(*) filter (where o.metadata->>'mimetype' like 'image/%') fotos
        from storage.objects o where (storage.foldername(o.name))[1] = u.id::text) f on true) p), '[]'::jsonb));
end $$;
revoke all on function public.vida_familia() from public, anon;
grant execute on function public.vida_familia() to authenticated;
