-- Oportunidades (Investimentos > Sugestões): a lista de fundos que a pessoa acompanha sem ter, e a última hora (comprar, vender, esperar) de cada ativo dela.
-- A conta é feita no aparelho, pelas metas e limites da pessoa; aqui só se guarda o resultado. O aviso no sino sai do gatilho, uma vez por mudança. Nada envia ordem.

-- Por cima da lista do começo (privado.inv_oport_inicio): o que ela acrescentou e o que tirou (fora=true).
create table public.inv_oport_fundos(user_id uuid not null default auth.uid() references auth.users on delete cascade,codigo text not null check(codigo ~ '^[A-Z][A-Z0-9]{3}11$'),
  segmento text not null check(segmento in('logistica','shoppings','lajes','papel','agro','hibridos')),fora boolean not null default false,primary key(user_id,codigo));

create table public.inv_oportunidades(user_id uuid not null default auth.uid() references auth.users on delete cascade,papel text not null check(length(papel) between 4 and 60),
  nome text not null check(length(nome) between 1 and 60),grupo text not null check(grupo in('acoes','fii','etf','cripto','opcoes','rf')),
  hora text not null check(hora in('comprar','vender','esperar')),porque text not null default '' check(length(porque)<=600),
  -- a marca das metas, das regras e da quantidade: se ela mudou junto, quem mudou foi a pessoa, e não há o que avisar
  regua text not null default '' check(length(regua)<=40),desde timestamptz not null default now(),
  -- último aviso de cada lado (só o gatilho escreve)
  comprar_em timestamptz,vender_em timestamptz,primary key(user_id,papel));

do $$ declare t text; begin
  foreach t in array array['inv_oport_fundos','inv_oportunidades'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
  end loop; end $$;

create function privado.inv_oportunidade_mudou() returns trigger language plpgsql security definer set search_path='' as $$
declare a jsonb; v_lado text; v_ultimo timestamptz; v_hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if tg_op='INSERT' then new.desde:=now(); new.comprar_em:=null; new.vender_em:=null; return new; end if;
  -- a hora e os avisos são os do banco: o aparelho não escolhe
  new.comprar_em:=old.comprar_em; new.vender_em:=old.vender_em; new.desde:=case when new.hora=old.hora then old.desde else now() end;
  if new.hora=old.hora or new.hora='esperar' or new.regua is distinct from old.regua then return new; end if;
  -- o mesmo interruptor da aba Sinais vale aqui
  select avisos into a from public.inv_sinais_config where user_id=new.user_id and id=1;
  if coalesce(a,'{}'::jsonb)->new.grupo='false'::jsonb then return new; end if;
  -- o mesmo lado não repete em 7 dias
  v_ultimo:=case new.hora when 'comprar' then new.comprar_em else new.vender_em end; if v_ultimo>now()-interval '7 days' then return new; end if;
  -- o aviso da mudança de sinal (0055) dos últimos 3 dias já disse isto
  v_lado:=case new.hora when 'comprar' then 'compra' else 'venda' end;
  if exists(select 1 from public.avisos where user_id=new.user_id and chave in(select 'inv:sinal:'||new.papel||':'||v_lado||':'||(v_hoje-i) from generate_series(0,2) i)) then
    if new.hora='comprar' then new.comprar_em:=now(); else new.vender_em:=now(); end if; return new; end if;
  -- sem valor da pessoa: o aviso aparece na tela bloqueada
  begin
    perform privado.avisar(new.user_id,new.nome||': hora de '||new.hora,'Pelas suas metas e limites. A decisão é sua: o app não envia ordem.','investimentos:sugestoes','inv:hora:'||new.papel||':'||new.hora||':'||v_hoje);
    if new.hora='comprar' then new.comprar_em:=now(); else new.vender_em:=now(); end if;
  exception when others then raise warning 'aviso da oportunidade: %',sqlerrm; end;
  return new;
end $$;
revoke all on function privado.inv_oportunidade_mudou() from public,anon,authenticated;
create trigger inv_oportunidade_mudou before insert or update on public.inv_oportunidades for each row execute function privado.inv_oportunidade_mudou();

-- Lista pública do começo, igual à de oportunidades.ts (a troca entre as duas é conferida em testes/oportunidades.cjs).
create function privado.inv_oport_inicio() returns text[] language sql immutable set search_path='' as $$
  select array['HGLG11','BTLG11','XPLG11','XPML11','VISC11','HGBS11','PVBI11','HGRE11','KNCR11','KNIP11','MXRF11','CPTS11','VCRA11','BTAG11','SNAG11','KNRI11','TRXF11','GARE11'] $$;
create function privado.inv_oport_codigos(p_user uuid) returns text[] language sql stable set search_path='' as $$
  select privado.inv_oport_inicio()||coalesce((select array_agg(codigo) from(select codigo from public.inv_oport_fundos where user_id=p_user and not fora order by codigo limit 60) z),'{}') $$;
revoke all on function privado.inv_oport_inicio(),privado.inv_oport_codigos(uuid) from public,anon,authenticated;

-- A busca dos números passa a aceitar também estes fundos, e a tratá-los como fundo. O resto das duas funções é o mesmo da 0057 e da 0055.
create or replace function public.inv_renda_atualizar(p_codigos text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); v_ano int:=extract(year from(t0 at time zone 'America/Sao_Paulo'))::int; v_meus text[]; v_cods text[]; v_fii text[]; v_emp text[]; v_oport text[]; q record; e record; f privado.inv_prev_fonte; g record; c text; v_falta int:=0;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select coalesce(array_agg(distinct k),'{}') into v_meus from(select privado.inv_codigo(ticker) k from public.inv_ativos where user_id=v_uid and controle='cotas' and classe<>'cripto' union select privado.inv_codigo(codigo) from public.mer_lista where user_id=v_uid and mercado='bolsa' union select codigo from public.inv_prev_ativos where user_id=v_uid) z where k ~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$';
  v_oport:=privado.inv_oport_codigos(v_uid);
  select coalesce(array_agg(k),'{}') into v_cods from(select distinct privado.inv_codigo(x) k from unnest(p_codigos[1:60]) x) z where k=any(v_meus||privado.inv_radar_codigos()||v_oport);
  select coalesce(array_agg(k),'{}') into v_fii from unnest(v_cods) k where k like '%11' and (k=any(v_oport) or exists(select 1 from public.inv_ativos where user_id=v_uid and classe='fii' and privado.inv_codigo(ticker)=k) or exists(select 1 from privado.rel_empresas where raiz=left(k,4) and tipo='fundo'));
  select coalesce(array_agg(k),'{}') into v_emp from unnest(v_cods) k where not k=any(v_fii) and not exists(select 1 from public.inv_ativos where user_id=v_uid and classe='etf' and privado.inv_codigo(ticker)=k);
  select * into q from privado.inv_prev_buscar(v_cods,interval '6 hours',interval '2 seconds');
  select * into e from privado.inv_renda_buscar(v_emp,v_fii,greatest(interval '0',interval '3500 milliseconds'-(clock_timestamp()-t0)));
  -- histórico de dividendos na B3 de quem ainda não tem: pede a quem cuida dele (0040)
  for c in select k from unnest(v_cods) k left join privado.inv_prev_pedidos p on p.codigo=k where not k=any(v_fii) and (p.codigo is null or p.pedido_em<t0-interval '12 hours') order by p.pedido_em nulls first,k loop
    if clock_timestamp()-t0>interval '5 seconds' then v_falta:=v_falta+1; continue; end if;
    insert into privado.inv_prev_pedidos values(c,t0) on conflict(codigo) do update set pedido_em=excluded.pedido_em;
    begin perform public.inv_proventos_pedir(c); exception when others then null; end;
  end loop;
  select * into f from privado.inv_prev_fonte where id=1; select erro,pausa_ate into g from privado.rel_fontes where fonte='fundamentus';
  return jsonb_build_object('ocupado',q.ocupado,'buscou',q.buscou+e.buscou,'faltam',q.faltam+e.faltam+v_falta,
    'pausas',(select coalesce(jsonb_agg(jsonb_build_object('fonte',n,'erro',m,'ate',a)),'[]') from(values('yahoo',f.erro,f.pausa_ate),('fundamentus',g.erro,g.pausa_ate),('Status Invest',(select s.erro from privado.inv_si_fonte s where s.id=1),(select s.pausa_ate from privado.inv_si_fonte s where s.id=1))) z(n,m,a) where a>t0),
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',k,'nome',b.nome,'preco',b.preco,'hora',b.hora,'desde',b.desde,'fatores',b.fatores,'pagos',b.pagos,'em',b.buscado_em,'erro',b.erro,'setor',i.setor,'subsetor',i.subsetor,'segmento',i.segmento,
        'lucros',l.dados,'lucros_em',l.buscado_em,'lucros_erro',l.erro,'fundo',d.dados,'fundo_em',d.buscado_em,'fundo_erro',d.erro)||privado.inv_si_de(k) order by k)
      from unnest(v_cods) k left join privado.inv_prev_bolsa b on b.codigo=k left join public.inv_empresas i on i.codigo=k left join privado.inv_renda_extra l on l.codigo=k and l.tipo='lucros' left join privado.inv_renda_extra d on d.codigo=k and d.tipo='fundo'),'[]'::jsonb),
    'anunciados',coalesce((select jsonb_agg(jsonb_build_object('codigo',a.codigo,'tipo',a.tipo,'data_com',a.data_com,'pagamento',a.pagamento,'valor_cota',a.valor_cota,'aprovado_em',a.aprovado_em,'historico',to_jsonb(a)->'historico') order by a.codigo,a.data_com,a.tipo,a.valor_cota)
      from public.inv_anunciados a where a.codigo=any(v_cods) and a.data_com>=make_date(v_ano-5,1,1)),'[]'::jsonb));
end $$;

create or replace function public.rel_atualizar(p_codigos text[],p_numeros boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_cods text[]; r jsonb;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(cod) into v_cods from(select distinct privado.inv_codigo(c) cod from unnest(p_codigos[1:300]) c intersect
    (select privado.inv_codigo(ticker) from public.inv_ativos where user_id=v_uid and controle='cotas' and classe<>'cripto' union select privado.inv_codigo(codigo) from public.mer_lista where user_id=v_uid and mercado='bolsa'
      union select privado.inv_codigo(codigo) from public.inv_prev_ativos where user_id=v_uid union select unnest(privado.inv_radar_codigos()||privado.inv_oport_codigos(v_uid)))) z where cod is not null;
  if v_cods is null then return jsonb_build_object('buscou',0,'novos',0,'ocupado',false,'faltam',0,'pausas','[]'::jsonb); end if;
  r:=privado.rel_buscar(v_cods,p_numeros,3800);
  return r||jsonb_build_object('pausas',coalesce((select jsonb_agg(jsonb_build_object('fonte',fonte,'erro',erro,'ate',pausa_ate)) from privado.rel_fontes where pausa_ate>now() and fonte<>'plantao'),'[]'::jsonb));
end $$;
