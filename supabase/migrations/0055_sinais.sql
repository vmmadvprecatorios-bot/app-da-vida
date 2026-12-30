-- Sinais de compra e de venda: os segmentos e os indicadores que a pessoa editou, o último sinal de cada papel e a linha do tempo das mudanças.
-- A conta é feita no aparelho, com os limites da pessoa; aqui só se guarda o resultado. Quem escreve a linha do tempo e põe o aviso no sino é o
-- banco (gatilho), uma vez por mudança: abrir o app de novo, ou em outro aparelho, com o mesmo sinal não muda nada e não avisa.

-- folga: quanto (em %) é preciso passar do limite para sair de um sinal. avisos: o interruptor de cada classe ({"cripto":false}); sem a chave, ligado.
-- "radar": também o que só acompanha (sem a chave, desligado).
create table public.inv_sinais_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id smallint not null default 1 check(id=1),
  folga numeric(4,2) not null default 2 check(folga between 0 and 20),avisos jsonb not null default '{}' check(jsonb_typeof(avisos)='object' and length(avisos::text)<=2000),primary key(user_id,id));

-- Segmentos da pessoa: criar, renomear, pôr em ordem e tirar da lista (ativo=false; destino diz para onde vão os papéis dele). Segmento sem linha aqui
-- vale como no ponto de partida da tela. de: segmento do ponto de partida de onde ele veio (o próprio ou o que foi copiado).
create table public.inv_sinais_segmentos(user_id uuid not null default auth.uid() references auth.users on delete cascade,id text not null check(id ~ '^[a-z0-9-]{2,40}$'),
  nome text not null check(length(btrim(nome)) between 1 and 40),grupo text not null check(grupo in('acoes','fii','etf','cripto','opcoes','rf')),de text not null check(de ~ '^[a-z0-9-]{2,40}$'),
  c smallint not null check(c between 1 and 9),v smallint not null check(v between 1 and 9),ordem int not null default 0,ativo boolean not null default true,destino text check(destino<>id),
  primary key(user_id,id),check(ativo or destino is not null));

-- Indicadores de cada segmento editado, com os limites. Segmento sem regra aqui usa as do ponto de partida.
create table public.inv_sinais_regras(user_id uuid not null default auth.uid() references auth.users on delete cascade,segmento text not null,indicador text not null check(indicador ~ '^[a-z0-9]{2,20}$'),
  liga boolean not null default true,compra numeric(12,4),venda numeric(12,4),obriga text not null default '' check(obriga in('','compra','ambos')),
  segue_meta boolean not null default false,ordem smallint not null default 0,primary key(user_id,segmento,indicador),
  foreign key(user_id,segmento) references public.inv_sinais_segmentos(user_id,id) on delete cascade);

-- Papel que a pessoa pôs à mão em outro segmento. Sem linha: vai pelo setor.
create table public.inv_sinais_papeis(user_id uuid not null default auth.uid() references auth.users on delete cascade,papel text not null check(length(papel) between 4 and 60),segmento text not null check(segmento ~ '^[a-z0-9-]{2,40}$'),primary key(user_id,papel));

-- O último sinal que valeu. Falta de dado não apaga nem muda o que está aqui.
create table public.inv_sinais(user_id uuid not null default auth.uid() references auth.users on delete cascade,papel text not null check(length(papel) between 4 and 60),
  nome text not null check(length(nome) between 1 and 60),grupo text not null check(grupo in('acoes','fii','etf','cripto','opcoes','rf')),
  sinal text not null check(sinal in('compra','neutro','venda')),porque text not null default '' check(length(porque)<=600),tenho boolean not null default true,
  -- a marca dos limites com que a conta foi feita: se ela mudou junto, quem mudou foi a pessoa, e não há o que avisar
  regua text not null default '' check(length(regua)<=40),desde timestamptz not null default now(),primary key(user_id,papel));

create table public.inv_sinais_historico(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,papel text not null,nome text not null,grupo text not null,
  de text not null,para text not null,porque text not null default '',motivo text not null,em timestamptz not null default now());
create index inv_sinais_historico_dono on public.inv_sinais_historico(user_id,em desc);

do $$ declare t text; begin foreach t in array array['inv_sinais_config','inv_sinais_segmentos','inv_sinais_regras','inv_sinais_papeis','inv_sinais','inv_sinais_historico'] loop
  execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from public,anon,authenticated',t);
  -- a linha do tempo a pessoa só lê: quem escreve é o gatilho
  if t='inv_sinais_historico' then execute format('grant select on public.%I to authenticated',t); execute format('create policy ler on public.%I for select to authenticated using(user_id=(select auth.uid()))',t);
  else execute format('grant select,insert,update,delete on public.%I to authenticated',t); execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t); end if;
end loop; end $$;

create function privado.inv_sinal_mudou() returns trigger language plpgsql security definer set search_path='' as $$
declare a jsonb; v_motivo text;
begin
  if tg_op='INSERT' then new.desde:=now(); return new; end if;
  v_motivo:=case when new.regua is distinct from old.regua then 'limites' else 'numeros' end;
  if new.sinal=old.sinal then new.desde:=old.desde; return new; end if;
  -- a hora é a do banco: o aparelho não escolhe
  new.desde:=now();
  insert into public.inv_sinais_historico(user_id,papel,nome,grupo,de,para,porque,motivo) values(new.user_id,new.papel,new.nome,new.grupo,old.sinal,new.sinal,new.porque,v_motivo);
  -- guarda as 500 mudanças mais novas de cada pessoa
  delete from public.inv_sinais_historico where id in(select id from public.inv_sinais_historico where user_id=new.user_id order by em desc,id desc offset 500);
  if v_motivo='limites' then return new; end if;
  select avisos into a from public.inv_sinais_config where user_id=new.user_id and id=1; a:=coalesce(a,'{}'::jsonb);
  if a->new.grupo='false'::jsonb or(not new.tenho and a->'radar' is distinct from 'true'::jsonb) then return new; end if;
  -- um aviso por mudança; o mesmo papel indo e voltando no mesmo dia não repete. Sem valor da pessoa: o aviso aparece na tela bloqueada.
  begin
    perform privado.avisar(new.user_id,new.nome||': '||case new.sinal when 'compra' then 'sinal de compra' when 'venda' then 'sinal de venda' else 'voltou ao neutro' end,
      case new.sinal when 'neutro' then 'Saiu do sinal de '||old.sinal||'. ' else '' end||'Sinal automático pelos seus limites. A decisão é sua.','investimentos:sinais',
      'inv:sinal:'||new.papel||':'||new.sinal||':'||(now() at time zone 'America/Sao_Paulo')::date);
  exception when others then raise warning 'aviso do sinal: %',sqlerrm; end;
  return new;
end $$;
revoke all on function privado.inv_sinal_mudou() from public,anon,authenticated;
create trigger inv_sinal_mudou before insert or update on public.inv_sinais for each row execute function privado.inv_sinal_mudou();

-- Para o sinal do que só se acompanha é preciso ter P/L, P/VP, ROE e dívida: a busca dos números passa a aceitar também as ações do radar da pessoa
-- e as do começo do radar (lista pública da 0051). O resto da função é o mesmo da 0042.
create or replace function public.rel_atualizar(p_codigos text[],p_numeros boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_cods text[]; r jsonb;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(cod) into v_cods from(select distinct privado.inv_codigo(c) cod from unnest(p_codigos[1:300]) c intersect
    (select privado.inv_codigo(ticker) from public.inv_ativos where user_id=v_uid and controle='cotas' and classe<>'cripto' union select privado.inv_codigo(codigo) from public.mer_lista where user_id=v_uid and mercado='bolsa'
      union select privado.inv_codigo(codigo) from public.inv_prev_ativos where user_id=v_uid union select unnest(privado.inv_radar_codigos()))) z where cod is not null;
  if v_cods is null then return jsonb_build_object('buscou',0,'novos',0,'ocupado',false,'faltam',0,'pausas','[]'::jsonb); end if;
  r:=privado.rel_buscar(v_cods,p_numeros,3800);
  return r||jsonb_build_object('pausas',coalesce((select jsonb_agg(jsonb_build_object('fonte',fonte,'erro',erro,'ate',pausa_ate)) from privado.rel_fontes where pausa_ate>now() and fonte<>'plantao'),'[]'::jsonb));
end $$;
