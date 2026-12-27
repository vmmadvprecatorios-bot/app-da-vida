-- Como no SAGA (27/12/2026): fundo Cidade, véu da foto, galeria de imagens de fundo, nome completo e telefone no perfil,
-- e o Armazenamento por área, por tipo e por local, com o plano e os limites guardados.
alter table public.preferencias drop constraint if exists preferencias_fundo_check;
alter table public.preferencias add constraint preferencias_fundo_check check(fundo in('montanhas','cidade','grade','liso','foto'));
alter table public.preferencias add column if not exists veu text not null default 'nenhum' check(veu in('nenhum','leve','forte'));
alter table public.preferencias add column if not exists fundo_img text check(char_length(fundo_img)<=200);
alter table public.preferencias add column if not exists nome_completo text check(char_length(nome_completo)<=120);
alter table public.preferencias add column if not exists telefone text check(char_length(telefone)<=20);
create table if not exists privado.armazenamento_plano(id int primary key default 1 check(id=1),plano text not null default 'gratuito' check(plano in('gratuito','pro','personalizado')),banco_mb int not null default 500 check(banco_mb between 1 and 10000000),arquivos_mb int not null default 1024 check(arquivos_mb between 1 and 100000000));
alter table privado.armazenamento_plano enable row level security;
insert into privado.armazenamento_plano(id) values(1) on conflict do nothing;
create or replace function privado.vida_limites() returns jsonb language sql stable security definer set search_path='' as $$ select jsonb_build_object('plano',plano,'banco_mb',banco_mb,'arquivos_mb',arquivos_mb) from privado.armazenamento_plano where id=1 $$;
-- Só tamanhos e contagens. O ciclo entra junto de "Treino e saúde": ninguém vê que ele existe na conta do outro.
create or replace function public.vida_armazenamento() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare eu uuid := auth.uid(); bd bigint; g jsonb; som bigint;
begin
  if eu is null or not exists(select 1 from auth.users u join privado.acesso_permitido a on a.email=lower(u.email) where u.id=eu and a.tirado_em is null)
    then raise exception 'Entre no app para ver o armazenamento.' using errcode='42501'; end if;
  bd := pg_catalog.pg_database_size(current_database());
  select coalesce(jsonb_agg(jsonb_build_object('grupo',x.grupo,'bytes',x.b) order by x.b desc),'[]'::jsonb),coalesce(sum(x.b),0) into g,som from(
    select case when c.relname like 'ag\_%' then 'Agenda e lembretes' when c.relname like 'fin\_%' or c.relname like 'orc\_%' then 'Finanças' when c.relname like 'inv\_%' then 'Investimentos'
      when c.relname like 'cmp\_%' then 'Compras' when c.relname like 'ir\_%' then 'Imposto de renda' when c.relname like 'dieta\_%' then 'Dieta' when c.relname='preferencias' then 'Perfil e aparência' else 'Treino e saúde' end grupo,
      sum(pg_catalog.pg_total_relation_size(c.oid))::bigint b
    from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' group by 1) x;
  return jsonb_build_object('agora',now(),'dono',privado.vida_sou_dono(),'limites',privado.vida_limites(),
    'banco',jsonb_build_object('bytes',bd,'grupos',g||jsonb_build_array(jsonb_build_object('grupo','Sistema do banco','bytes',greatest(0,bd-som)))),
    'arquivos',jsonb_build_object('bytes',(select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects),
      'tipos',(select coalesce(jsonb_agg(jsonb_build_object('tipo',t.tipo,'bytes',t.b,'quantos',t.n) order by t.b desc),'[]'::jsonb) from(select case when metadata->>'mimetype' like 'image/%' then 'Fotos e imagens' when metadata->>'mimetype'='application/pdf' then 'PDF' else 'Outros documentos' end tipo,sum((metadata->>'size')::bigint) b,count(*) n from storage.objects group by 1) t),
      'lugares',(select coalesce(jsonb_agg(jsonb_build_object('lugar',l.lugar,'bytes',l.b,'quantos',l.n) order by l.b desc),'[]'::jsonb) from(select case (storage.foldername(name))[2] when 'perfil' then 'Perfil e fundos' when 'financas' then 'Comprovantes das finanças' when 'imposto' then 'Documentos do imposto' when 'investimentos' then 'Investimentos' when 'agenda' then 'Agenda' else 'Treino, dieta e evolução' end lugar,sum((metadata->>'size')::bigint) b,count(*) n from storage.objects group by 1) l)));
end $$;
create or replace function public.vida_armazenamento_limites(p_plano text,p_banco_mb int,p_arquivos_mb int) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not privado.vida_sou_dono() then raise exception 'Só o dono do app muda os limites.' using errcode='42501'; end if;
  update privado.armazenamento_plano set plano=p_plano,banco_mb=p_banco_mb,arquivos_mb=p_arquivos_mb where id=1; return privado.vida_limites();
end $$;
revoke all on function privado.vida_limites() from public,anon,authenticated;
revoke all on function public.vida_armazenamento() from public,anon; grant execute on function public.vida_armazenamento() to authenticated;
revoke all on function public.vida_armazenamento_limites(text,int,int) from public,anon; grant execute on function public.vida_armazenamento_limites(text,int,int) to authenticated;
-- Saúde do sistema e a divisão por pessoa usam os mesmos limites.
do $$ declare f text; d text; begin foreach f in array array['vida_familia','vida_saude'] loop
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=f;
  execute replace(d,$x$jsonb_build_object('plano', 'gratuito', 'banco_mb', 500, 'arquivos_mb', 1024)$x$,'privado.vida_limites()'); end loop; end $$;
