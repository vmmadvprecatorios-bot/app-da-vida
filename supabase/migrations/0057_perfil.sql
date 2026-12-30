-- Perfil da empresa: teto projetado pelo lucro, histórico de cada indicador e comparação de 2 a 4 empresas.
-- A conta é feita no aparelho. Aqui ficam só as escolhas da pessoa e o que falta guardar de público (dívida e espaço vazio de cada balanço).

-- margem: quanto a pessoa quer que o preço fique abaixo do teto, em %. comparar: os últimos códigos comparados. linhas: o que aparece na comparação, na ordem dela (nulo: tudo).
create table public.inv_perfil_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id smallint not null default 1 check(id=1),
  margem numeric(4,1) not null default 10 check(margem between 0 and 80),comparar text[] not null default '{}' check(cardinality(comparar)<=4 and length(comparar::text)<=60),
  linhas text[] check(cardinality(linhas) between 1 and 30 and length(linhas::text)<=600),primary key(user_id,id));

-- A parte do lucro que a pessoa quer usar na projeção de uma ação, em %. Sem linha aqui, vale a média dos anos.
create table public.inv_perfil_papeis(user_id uuid not null default auth.uid() references auth.users on delete cascade,codigo text not null check(codigo ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$'),
  parte numeric(5,2) not null check(parte>0 and parte<=100),primary key(user_id,codigo));

do $$ declare t text; begin foreach t in array array['inv_perfil_config','inv_perfil_papeis'] loop
  execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from public,anon,authenticated',t); execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
end loop; end $$;

-- Um retrato a mais por balanço, com o que a fonte só mostra do último: dívida, valor da empresa e, nos fundos, o espaço vazio e o patrimônio da cota.
-- Entra na mesma lista que a tela já lê (inv_indicadores), com a fonte 'papel'. Dado público, sem nada de pessoa.
alter table privado.rel_historia drop constraint rel_historia_fonte_check, add constraint rel_historia_fonte_check check(fonte in('b3','fundamentus','papel'));
create function privado.rel_retratar() returns trigger language plpgsql security definer set search_path='' as $$
declare v_fim date; v jsonb;
begin
  begin
    v_fim:=privado.inv_data(coalesce(new.dados->>'Últ balanço processado',new.dados->>'Relatório'));
    select jsonb_object_agg(key,value) into v from jsonb_each(new.dados) where key in('Dív. Líquida','EV / EBITDA','Valor da firma','Vacância Média','VP/Cota','Patrim Líquido');
    if v_fim is not null and v is not null then
      insert into privado.rel_historia as r(raiz,fim,fonte,dados) values(left(new.codigo,4),v_fim,'papel',v) on conflict(raiz,fim,fonte) do update set dados=excluded.dados,em=now() where r.dados is distinct from excluded.dados; end if;
  -- o retrato é um extra: se ele falhar, a busca dos números continua valendo
  exception when others then raise warning 'retrato de %: %',new.codigo,sqlerrm; end;
  return null;
end $$;
revoke all on function privado.rel_retratar() from public,anon,authenticated;
create trigger rel_retratar after insert or update on privado.rel_papeis for each row execute function privado.rel_retratar();
-- começa com o que já está guardado
update privado.rel_papeis set em=em;

-- Para comparar com o setor e ver o perfil do que só se acompanha, os trimestres e anos (receita e lucro) passam a vir também para as ações do começo do Radar
-- (25 empresas conhecidas, uma busca por semana de cada uma). O resto da função é o mesmo da 0054.
create or replace function public.inv_renda_atualizar(p_codigos text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); v_ano int:=extract(year from(t0 at time zone 'America/Sao_Paulo'))::int; v_meus text[]; v_cods text[]; v_fii text[]; v_emp text[]; q record; e record; f privado.inv_prev_fonte; g record; c text; v_falta int:=0;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select coalesce(array_agg(distinct k),'{}') into v_meus from(select privado.inv_codigo(ticker) k from public.inv_ativos where user_id=v_uid and controle='cotas' and classe<>'cripto' union select privado.inv_codigo(codigo) from public.mer_lista where user_id=v_uid and mercado='bolsa' union select codigo from public.inv_prev_ativos where user_id=v_uid) z where k ~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$';
  select coalesce(array_agg(k),'{}') into v_cods from(select distinct privado.inv_codigo(x) k from unnest(p_codigos[1:60]) x) z where k=any(v_meus||privado.inv_radar_codigos());
  select coalesce(array_agg(k),'{}') into v_fii from unnest(v_cods) k where k like '%11' and (exists(select 1 from public.inv_ativos where user_id=v_uid and classe='fii' and privado.inv_codigo(ticker)=k) or exists(select 1 from privado.rel_empresas where raiz=left(k,4) and tipo='fundo'));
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
