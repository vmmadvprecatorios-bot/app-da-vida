-- Previdenciária: (1) setores editáveis; (2) proventos que faltam nos 5 anos.
-- (2) Quando B3, Yahoo e Fundamentus não completam o histórico de um papel, o banco procura no Status Invest (site aberto, não oficial).
-- Só pergunta pelo que está faltando, poucos por rodada, e guarda à parte: nada do que veio da B3 é trocado. Quem junta os dois é a tela, ano por ano, sem somar o mesmo pagamento duas vezes.
-- Se o site recusar (401, 403 ou 429), a busca para e espera; nada de insistir nem de contornar. Só o código do papel sai do banco.

-- ===== Os setores da previdenciária são da pessoa =====
-- Só guarda o que ela mudou: quem nunca editou não tem linha nenhuma e vê os cinco setores de sempre (mais Outros), que ficam no código.
-- vai_para preenchido: saiu da lista, e as ações dele (as postas à mão e as que a B3 põe) aparecem no outro. Trazer de volta é só esvaziar.
create table public.inv_prev_setores(user_id uuid not null default auth.uid() references auth.users on delete cascade,id text not null check(id ~ '^[a-z0-9-]{1,40}$'),
  nome text not null check(length(btrim(nome)) between 1 and 30),ordem smallint not null default 0,vai_para text check(vai_para ~ '^[a-z0-9-]{1,40}$' and vai_para<>id),primary key(user_id,id));
alter table public.inv_prev_setores enable row level security;
revoke all on public.inv_prev_setores from public,anon,authenticated;
grant select,insert,update,delete on public.inv_prev_setores to authenticated;
create policy dono on public.inv_prev_setores for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- o setor posto à mão numa ação passa a aceitar os setores da pessoa; os de antes continuam valendo como estão
alter table public.inv_prev_ativos drop constraint inv_prev_ativos_grupo_check,add constraint inv_prev_ativos_grupo_check check(grupo ~ '^[a-z0-9-]{1,40}$');

-- ===== Status Invest =====
-- Dado público, igual para todos, fora do alcance do app (ele lê pela função).
-- dados: [[data com direito,tipo,pagamento,valor por ação da época,o mesmo já ajustado pelos desdobramentos que o site conhece]]
create table privado.inv_si(codigo text primary key,fundo boolean not null,dados jsonb,tentado_em timestamptz not null,buscado_em timestamptz,repetir_em timestamptz not null,erro text);
create table privado.inv_si_fonte(id int primary key default 1 check(id=1),pausa_ate timestamptz,erro text);
insert into privado.inv_si_fonte(id) values(1);
alter table privado.inv_si enable row level security; alter table privado.inv_si_fonte enable row level security; revoke all on privado.inv_si,privado.inv_si_fonte from public,anon,authenticated;

-- Um papel. Devolve o motivo quando o SITE recusou (quem chama para); nulo quando deu para seguir. O que já havia fica quando a consulta falha.
create function privado.inv_si_um(p_codigo text,p_fundo boolean) returns text language plpgsql set search_path='' as $$
declare r privado.mer_resposta; t0 timestamptz:=clock_timestamp(); x jsonb; v jsonb; v_erro text; v_ruins int;
begin
  if p_codigo !~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$' then return null; end if;
  r:=privado.mer_http('https://statusinvest.com.br/'||case when p_fundo then 'fii' else 'acao' end||'/companytickerprovents?ticker='||p_codigo||'&chartProventsType=2','o Status Invest',6000,400000);
  if r.falha is null and r.status in(401,403) then r.falha:='O Status Invest recusou a consulta (erro '||r.status||').'; r.espera:=604800;
  elsif r.falha is null and btrim(r.corpo) like '<%' then r.falha:='O Status Invest mandou uma página no lugar dos dados.'; r.espera:=86400; end if;
  if r.status=429 then r.espera:=greatest(86400,r.espera); end if;
  if r.falha is not null then update privado.inv_si_fonte set erro=r.falha,pausa_ate=t0+make_interval(secs=>greatest(1800,coalesce(r.espera,0))) where id=1; return r.falha; end if;
  begin
    x:=r.corpo::jsonb;
    if r.status<>200 or jsonb_typeof(x) is distinct from 'object' or coalesce(jsonb_array_length(x->'assetEarningsModels'),0)=0 then v_erro:='o Status Invest não tem os proventos deste código';
    elsif position(p_codigo in coalesce(x#>>'{helpers,earningsMainTextHelper}',''))=0 then v_erro:='o Status Invest respondeu com outro papel';
    else
      -- v é o valor por ação de hoje; ov, quando vem, é o da época. Sem ov, os dois são iguais.
      with l as(select privado.inv_data(e->>'ed') d,case when upper(e->>'et')='JCP' then 'jcp' when e->>'et' ilike 'REND%' then 'rendimento' else privado.inv_tipo_provento(e->>'et') end t,privado.inv_data(e->>'pd') pg,round(coalesce(nullif(e->>'ov','')::numeric,(e->>'v')::numeric),11) oval,round((e->>'v')::numeric,11) val from jsonb_array_elements(x->'assetEarningsModels') e)
      select count(*) filter(where d is null or not coalesce(oval>0 and oval<1e6 and val>0 and val<1e6,false)),jsonb_agg(jsonb_build_array(d,t,pg,oval,val) order by d,t,pg,oval) filter(where d>=make_date(extract(year from t0)::int-6,1,1) and d<=(t0+interval '1 year')::date) into v_ruins,v from l;
      if v_ruins>0 then v:=null; v_erro:='o Status Invest mandou um provento sem data ou com valor estranho';
      elsif v is null then v_erro:='o Status Invest não tem proventos deste código nos últimos anos'; end if;
    end if;
  exception when others then v:=null; v_erro:='a resposta do Status Invest veio de um jeito que o app não entende'; end;
  insert into privado.inv_si as b(codigo,fundo,dados,tentado_em,buscado_em,repetir_em,erro) values(p_codigo,p_fundo,v,t0,case when v_erro is null then t0 end,t0+interval '30 days',v_erro)
    on conflict(codigo) do update set fundo=excluded.fundo,dados=case when b.fundo=excluded.fundo then coalesce(excluded.dados,b.dados) else excluded.dados end,tentado_em=excluded.tentado_em,buscado_em=case when b.fundo=excluded.fundo then coalesce(excluded.buscado_em,b.buscado_em) else excluded.buscado_em end,repetir_em=excluded.repetir_em,erro=excluded.erro;
  update privado.inv_si_fonte set erro=null,pausa_ate=null where id=1 and erro is not null;
  return null;
end $$;

-- Quem está com o histórico pela metade. Espera a B3 terminar a vez dela; ETF fica de fora (guarda os dividendos na cota).
-- Ação: nada de dividendo nem JCP em 5 anos, ou um ano com menos de 70% do que a segunda fonte mostra (a mesma régua da tela). Fundo: a Fundamentus já respondeu que não tem.
create function privado.inv_si_quer() returns table(codigo text,fundo boolean) language sql stable set search_path='' as $$
  with a as(select extract(year from now() at time zone 'America/Sao_Paulo')::int hoje),
  c as(select b.codigo,b.fatores,coalesce(b.pagos,'[]') pagos,d.codigo is not null fundo,d.dados is null and d.erro is not null sem_fundo from privado.inv_prev_bolsa b left join privado.inv_renda_extra d on d.codigo=b.codigo and d.tipo='fundo'
    where b.fatores is not null and b.codigo ~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$' and not exists(select 1 from public.inv_ativos e where e.classe='etf' and privado.inv_codigo(e.ticker)=b.codigo)),
  pronta as(select c.* from c where not c.fundo and (exists(select 1 from privado.inv_historico_busca h where h.raiz=left(c.codigo,4) and (h.buscado_em is not null or h.erro is not null)) or exists(select 1 from privado.inv_prev_pedidos p where p.codigo=c.codigo and p.pedido_em<now()-interval '1 hour'))
    and not exists(select 1 from public.inv_ativos e where e.classe='fii' and privado.inv_codigo(e.ticker)=c.codigo)),
  -- a segunda fonte, dia a dia; o que falta por serem parcelas iguais (a lista antiga da B3 guarda uma vez só) a tela resolve sozinha
  y as(select p.codigo,(g->>0)::date ex,(g->>1)::numeric v from pronta p,jsonb_array_elements(p.pagos) g),
  n as(select p.codigo,n.data_ex ex,extract(year from n.data_com) ano,n.valor_cota/coalesce((select exp(sum(ln((f->>1)::numeric))) from jsonb_array_elements(p.fatores) f where (f->>0)::date>n.data_com and (f->>0)::date<=current_date),1) v from pronta p join public.inv_anunciados n on n.codigo=p.codigo),
  d as(select y.codigo,extract(year from y.ex)-case when y.ex<=privado.b3_proximo(make_date(extract(year from y.ex)::int-1,12,31)) then 1 else 0 end ano,y.v,y.v-(select coalesce(sum(n.v),0) from n where n.codigo=y.codigo and n.ex=y.ex) falta,y.ex from y),
  la as(select d.codigo,d.ano,sum(d.v) la,coalesce(sum(d.falta) filter(where exists(select 1 from n where n.codigo=d.codigo and n.ex=d.ex and round(d.falta/n.v) between 1 and 3 and abs(d.falta/n.v-round(d.falta/n.v))<=0.01)),0) iguais from d group by 1,2),
  anos as(select la.codigo,la.la,la.iguais+(select coalesce(sum(n.v),0) from n where n.codigo=la.codigo and n.ano=la.ano) aqui from la,a where la.ano between a.hoje-5 and a.hoje-1)
  select c.codigo,true from c where c.fundo and c.sem_fundo
  union select anos.codigo,false from anos where la>0 and aqui<la*0.7
  union select p.codigo,false from pronta p,a where not exists(select 1 from public.inv_anunciados n where n.codigo=p.codigo and n.tipo in('dividendo','jcp') and n.data_com>=make_date(a.hoje-5,1,1)) $$;

-- De tempos em tempos, no máximo p_max papéis, com pausa entre um e outro. O mesmo papel só volta depois de 30 dias, e só se continuar faltando.
create function privado.inv_si_rodada(p_max int default 3) returns int language plpgsql set search_path='' as $$
declare c record; n int:=0;
begin
  if exists(select 1 from privado.inv_si_fonte where id=1 and pausa_ate>now()) or not pg_try_advisory_xact_lock(hashtext('inv_si_rodada')) then return 0; end if;
  for c in select q.codigo,q.fundo from privado.inv_si_quer() q left join privado.inv_si s on s.codigo=q.codigo where s.codigo is null or s.repetir_em<=now() or s.fundo<>q.fundo order by s.tentado_em nulls first,q.codigo limit least(p_max,5) loop
    if n>0 then perform pg_sleep(2); end if;
    n:=n+1; exit when privado.inv_si_um(c.codigo,c.fundo) is not null;
  end loop;
  delete from privado.inv_si s where s.tentado_em<now()-interval '60 days' and not exists(select 1 from privado.inv_prev_bolsa b where b.codigo=s.codigo);
  return n;
end $$;

-- O que vai junto de cada papel nas funções que a tela já chama.
create function privado.inv_si_de(p_codigo text) returns jsonb language sql stable set search_path='' as $$
  select coalesce((select jsonb_build_object('si',s.dados,'si_em',s.buscado_em,'si_erro',s.erro) from privado.inv_si s where s.codigo=p_codigo),'{}'::jsonb) $$;

-- As mesmas da 0041 e da 0051, com o Status Invest junto de cada papel e o aviso de quando ele está em pausa.
create or replace function public.inv_prev_atualizar() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); v_ano int:=extract(year from(t0 at time zone 'America/Sao_Paulo'))::int; v_cods text[]; q record; f privado.inv_prev_fonte; c text;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select coalesce(array_agg(codigo),'{}') into v_cods from(select codigo from public.inv_prev_ativos where user_id=v_uid order by codigo limit 60) z;
  select * into q from privado.inv_prev_buscar(v_cods,interval '1 hour',interval '2500 milliseconds');
  -- histórico de proventos de quem ninguém tem na carteira: pede a quem cuida dele (0040); se não existir ou falhar, a tela diz que o histórico está incompleto
  if to_regprocedure('public.inv_proventos_pedir(text)') is not null then
    for c in select k from unnest(v_cods) k left join privado.inv_prev_pedidos p on p.codigo=k where p.codigo is null or p.pedido_em<t0-interval '12 hours' order by p.pedido_em nulls first,k loop
      if clock_timestamp()-t0>interval '2500 milliseconds' then q.faltam:=q.faltam+1; continue; end if;
      insert into privado.inv_prev_pedidos values(c,t0) on conflict(codigo) do update set pedido_em=excluded.pedido_em;
      begin execute 'select public.inv_proventos_pedir($1)' using c; exception when others then null; end;
    end loop;
  end if;
  select * into f from privado.inv_prev_fonte where id=1;
  return jsonb_build_object('ocupado',q.ocupado,'buscou',q.buscou,'faltam',q.faltam,'erro',case when f.pausa_ate>t0 then f.erro end,'pausa_ate',case when f.pausa_ate>t0 then f.pausa_ate end,
    'si_pausa',(select jsonb_build_object('erro',s.erro,'ate',s.pausa_ate) from privado.inv_si_fonte s where s.id=1 and s.pausa_ate>t0),
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',k,'nome',b.nome,'preco',b.preco,'hora',b.hora,'desde',b.desde,'fatores',b.fatores,'pagos',b.pagos,'em',b.buscado_em,'erro',b.erro,'setor',e.setor,'subsetor',e.subsetor,'segmento',e.segmento)||privado.inv_si_de(k) order by k)
      from unnest(v_cods) k left join privado.inv_prev_bolsa b on b.codigo=k left join public.inv_empresas e on e.codigo=k),'[]'::jsonb),
    'anunciados',coalesce((select jsonb_agg(jsonb_build_object('codigo',a.codigo,'tipo',a.tipo,'data_com',a.data_com,'pagamento',a.pagamento,'valor_cota',a.valor_cota,'aprovado_em',a.aprovado_em,'historico',to_jsonb(a)->'historico') order by a.codigo,a.data_com,a.tipo,a.valor_cota)
      from public.inv_anunciados a where a.codigo=any(v_cods) and a.data_com>=make_date(v_ano-5,1,1)),'[]'::jsonb));
end $$;
create or replace function public.inv_renda_atualizar(p_codigos text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); v_ano int:=extract(year from(t0 at time zone 'America/Sao_Paulo'))::int; v_meus text[]; v_cods text[]; v_fii text[]; v_emp text[]; q record; e record; f privado.inv_prev_fonte; g record; c text; v_falta int:=0;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select coalesce(array_agg(distinct k),'{}') into v_meus from(select privado.inv_codigo(ticker) k from public.inv_ativos where user_id=v_uid and controle='cotas' and classe<>'cripto' union select privado.inv_codigo(codigo) from public.mer_lista where user_id=v_uid and mercado='bolsa' union select codigo from public.inv_prev_ativos where user_id=v_uid) z where k ~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$';
  select coalesce(array_agg(k),'{}') into v_cods from(select distinct privado.inv_codigo(x) k from unnest(p_codigos[1:60]) x) z where k=any(v_meus||privado.inv_radar_codigos());
  select coalesce(array_agg(k),'{}') into v_fii from unnest(v_cods) k where k like '%11' and (exists(select 1 from public.inv_ativos where user_id=v_uid and classe='fii' and privado.inv_codigo(ticker)=k) or exists(select 1 from privado.rel_empresas where raiz=left(k,4) and tipo='fundo'));
  select coalesce(array_agg(k),'{}') into v_emp from unnest(v_cods) k where k=any(v_meus) and not k=any(v_fii) and not exists(select 1 from public.inv_ativos where user_id=v_uid and classe='etf' and privado.inv_codigo(ticker)=k);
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
revoke all on function privado.inv_si_um(text,boolean),privado.inv_si_quer(),privado.inv_si_rodada(int),privado.inv_si_de(text) from public,anon,authenticated;
revoke all on function public.inv_prev_atualizar(),public.inv_renda_atualizar(text[]) from public,anon; grant execute on function public.inv_prev_atualizar(),public.inv_renda_atualizar(text[]) to authenticated;
select cron.schedule('investimentos-status-invest','4-59/10 * * * *',$c$set statement_timeout='40s'; select privado.inv_si_rodada()$c$);
