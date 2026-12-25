-- Agenda e rotina: compromissos, lembretes, rotina da semana e a leitura (só leitura) da agenda do SAGA pelo link .ics pessoal.
create table public.ag_tipos(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,nome text not null check(length(btrim(nome)) between 1 and 60),cor text not null check(cor in('azul','verde','ambar','vermelho','roxo','turquesa','cinza')),ordem int not null default 0,unique(id,user_id));
-- tipo_id sem chave estrangeira de propósito: sem internet, o compromisso pode subir antes do tipo novo; tipo que não existe vale como "sem tipo".
create table public.ag_eventos(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,titulo text not null check(length(btrim(titulo)) between 1 and 200),dia date not null,
  inicio text check(inicio ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),fim text check(fim ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),local text check(length(local)<=300),obs text check(length(obs)<=4000),tipo_id uuid,
  repete text not null default 'nao' check(repete in('nao','dia','semana','mes','ano')),repete_ate date,unique(id,user_id),
  check(fim is null or(inicio is not null and fim collate "C">inicio collate "C")),check(repete_ate is null or(repete<>'nao' and repete_ate>=dia)));
-- Uma data só de um compromisso: concluída ou pulada.
create table public.ag_datas(user_id uuid not null default auth.uid() references auth.users on delete cascade,evento_id uuid not null,dia date not null,situacao text not null check(situacao in('feito','pulado')),primary key(user_id,evento_id,dia),foreign key(evento_id,user_id) references public.ag_eventos(id,user_id) on delete cascade);
create table public.ag_lembretes(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,texto text not null check(length(btrim(texto)) between 1 and 500),dia date,hora text check(hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),feito_em date,unique(id,user_id),check(hora is null or dia is not null));
-- Rotina. dia_semana: 1 segunda ... 7 domingo. "ate" menor que "de" = termina no dia seguinte (ex.: dormir).
create table public.ag_blocos(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,dia_semana int not null check(dia_semana between 1 and 7),de text not null check(de ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),ate text not null check(ate ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),nome text not null check(length(btrim(nome)) between 1 and 120),obs text check(length(obs)<=2000),unique(id,user_id),check(de<>ate));
create table public.ag_bloco_dias(user_id uuid not null default auth.uid() references auth.users on delete cascade,dia date not null,bloco_id uuid not null,situacao text not null check(situacao in('planejado','concluido','parcial','deslocado','cancelado')),motivo text check(length(motivo)<=500),primary key(user_id,dia,bloco_id),foreign key(bloco_id,user_id) references public.ag_blocos(id,user_id) on delete cascade,check(situacao<>'deslocado' or coalesce(btrim(motivo),'')<>''));
create table public.ag_regras(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,texto text not null check(length(btrim(texto)) between 1 and 500),ordem int not null default 0,unique(id,user_id));
create table public.ag_prioridades(user_id uuid not null default auth.uid() references auth.users on delete cascade,dia date not null,numero int not null check(numero between 1 and 3),texto text not null check(length(texto)<=300),feito boolean not null default false,primary key(user_id,dia,numero));
-- Link pessoal da agenda do SAGA (um por pessoa). Só o endereço exato do SAGA é aceito.
create table public.ag_saga_link(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),link text not null check(link ~ '^https://fmoskdxgjulagedzjxxk\.supabase\.co/functions/v1/agenda-ics\?t=[A-Za-z0-9._~-]{16,200}$'),primary key(user_id,id));
do $$ declare t text; begin
 foreach t in array array['ag_tipos','ag_eventos','ag_datas','ag_lembretes','ag_blocos','ag_bloco_dias','ag_regras','ag_prioridades','ag_saga_link'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 end loop; end $$;

-- Última cópia do texto e hora da última busca: fora do alcance do app, só a função abaixo lê e grava.
create table privado.ag_saga_copia(user_id uuid primary key references auth.users on delete cascade,marca text,ics text,buscado_em timestamptz,tentado_em timestamptz,erro text);
alter table privado.ag_saga_copia enable row level security;
revoke all on privado.ag_saga_copia from public,anon,authenticated;
-- Tirou o link: a cópia sai junto (a hora da última busca fica, por causa do limite).
create function privado.ag_saga_tirou() returns trigger language plpgsql security definer set search_path='' as $$
begin update privado.ag_saga_copia set marca=null,ics=null,buscado_em=null,erro=null where user_id=old.user_id; return null; end $$;
revoke all on function privado.ag_saga_tirou() from public;
create trigger ag_saga_tirou after delete on public.ag_saga_link for each row execute function privado.ag_saga_tirou();

create extension if not exists http with schema extensions;
-- Busca o .ics do link da própria pessoa, no máximo uma vez a cada 5 minutos. Devolve {ics, buscado_em, proxima_em, erro}; nunca o link.
create function public.ag_saga_atualizar() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_link text; v_erro text; c privado.ag_saga_copia; r extensions.http_response;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select l.link into v_link from public.ag_saga_link l where l.user_id=v_uid;
  if v_link is null then return jsonb_build_object('erro','Nenhum link do SAGA guardado.'); end if;
  if v_link !~ '^https://fmoskdxgjulagedzjxxk\.supabase\.co/functions/v1/agenda-ics\?t=[A-Za-z0-9._~-]{16,200}$' then return jsonb_build_object('erro','O link guardado não é da agenda do SAGA.'); end if;
  insert into privado.ag_saga_copia(user_id) values(v_uid) on conflict do nothing;
  select * into c from privado.ag_saga_copia x where x.user_id=v_uid for update;
  -- trocou o link: o texto do link antigo não vale mais
  if c.marca is distinct from md5(v_link) then c.marca:=md5(v_link); c.ics:=null; c.buscado_em:=null; c.erro:=null; end if;
  if c.tentado_em is null or c.tentado_em<=clock_timestamp()-interval '5 minutes' then
    c.tentado_em:=clock_timestamp();
    begin
      perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS','3000');
      perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','6000');
      select * into r from extensions.http(('GET',v_link,null,null,null)::extensions.http_request);
      -- a extensão não deixa desligar o redirecionamento: se houve algum, a resposta é jogada fora
      if exists(select 1 from unnest(r.headers) h where lower(h.field)='location') then v_erro:='O SAGA mandou para outro endereço e a resposta foi recusada.';
      elsif r.status<>200 then v_erro:='O SAGA respondeu com o erro '||r.status||'.';
      elsif octet_length(coalesce(r.content,''))>2000000 then v_erro:='A agenda do SAGA veio grande demais (mais de 2 MB).';
      elsif coalesce(r.content,'') !~ '^\s*BEGIN:VCALENDAR' then v_erro:='O SAGA não devolveu uma agenda. Confira o link.';
      end if;
    exception when others then v_erro:='Não consegui falar com o SAGA ('||left(replace(sqlerrm,v_link,'link'),200)||').';
    end;
    perform extensions.http_reset_curlopt();
    c.erro:=v_erro;
    if v_erro is null then c.ics:=r.content; c.buscado_em:=c.tentado_em; end if;
  elsif c.ics is null and c.erro is null then
    v_erro:='O SAGA só é consultado uma vez a cada 5 minutos.';
  end if;
  update privado.ag_saga_copia x set marca=c.marca,ics=c.ics,buscado_em=c.buscado_em,tentado_em=c.tentado_em,erro=c.erro where x.user_id=v_uid;
  return jsonb_build_object('ics',c.ics,'buscado_em',c.buscado_em,'proxima_em',c.tentado_em+interval '5 minutes','erro',coalesce(c.erro,v_erro));
end $$;
revoke all on function public.ag_saga_atualizar() from public,anon;
grant execute on function public.ag_saga_atualizar() to authenticated;
-- A extensão http deixaria qualquer login pedir qualquer endereço em nome do banco: só as funções do próprio banco usam.
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_depend d on d.classid='pg_proc'::regclass and d.objid=p.oid and d.deptype='e' join pg_extension e on e.oid=d.refobjid and d.refclassid='pg_extension'::regclass where e.extname='http' loop
    execute format('revoke all on function %s from public,anon,authenticated',f);
  end loop; end $$;
