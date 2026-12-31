-- Nas crises (Investimentos > Evolução > Risco): os pagamentos de 2013 a 2022, que a segunda fonte não tem para os fundos (2018 a 03/2022) e não separa em dividendo e JCP para as ações.
-- O Status Invest devolve a história inteira numa resposta só, com o tipo de cada pagamento. Até aqui só se guardavam os últimos 6 anos (0054). O período antigo passa a ficar numa tabela à parte.
-- Nada do que inv_si, si e si_dias guardam ou devolvem muda: a média de 5 anos continua a mesma.
-- O ritmo também: 3 pedidos a cada 10 minutos, somando todas as filas, com as mesmas pausas quando o site recusa. Esta fila é a última. Resposta pedida por outra fila já deixa o período antigo guardado, sem pedido a mais.

-- dados: o mesmo formato de inv_si: [[data com direito,tipo,pagamento,valor por ação da época,valor por ação do dia da busca]]. Lista vazia: o site respondeu e não havia nada nesses anos.
-- Sem buscado_em e sem erro: o site não respondeu, e o papel continua na fila.
create table privado.inv_si_antigo(codigo text primary key,fundo boolean not null,dados jsonb,tentado_em timestamptz not null,buscado_em timestamptz,repetir_em timestamptz not null,erro text);
alter table privado.inv_si_antigo enable row level security; revoke all on privado.inv_si_antigo from public,anon,authenticated;

-- A mesma consulta da 0054, com a mesma conferência. p_so_antigo: guarda só o período antigo e não toca em inv_si.
drop function privado.inv_si_um(text,boolean);
create function privado.inv_si_um(p_codigo text,p_fundo boolean,p_so_antigo boolean default false) returns text language plpgsql set search_path='' as $$
declare r privado.mer_resposta; t0 timestamptz:=clock_timestamp(); x jsonb; v jsonb; a jsonb; v_erro text; v_ruins int;
begin
  if p_codigo !~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$' then return null; end if;
  r:=privado.mer_http('https://statusinvest.com.br/'||case when p_fundo then 'fii' else 'acao' end||'/companytickerprovents?ticker='||p_codigo||'&chartProventsType=2','o Status Invest',6000,400000);
  if r.falha is null and r.status in(401,403) then r.falha:='O Status Invest recusou a consulta (erro '||r.status||').'; r.espera:=604800;
  elsif r.falha is null and btrim(r.corpo) like '<%' then r.falha:='O Status Invest mandou uma página no lugar dos dados.'; r.espera:=86400; end if;
  if r.status=429 then r.espera:=greatest(86400,r.espera); end if;
  if r.falha is not null then update privado.inv_si_fonte set erro=r.falha,pausa_ate=t0+make_interval(secs=>greatest(1800,coalesce(r.espera,0))) where id=1;
    -- sem resposta: quem é da fila do período antigo vai para o fim dela, para um código só não prender os outros
    if p_so_antigo then insert into privado.inv_si_antigo as b(codigo,fundo,tentado_em,repetir_em) values(p_codigo,p_fundo,t0,t0+interval '1 day') on conflict(codigo) do update set tentado_em=excluded.tentado_em,repetir_em=excluded.repetir_em; end if;
    return r.falha; end if;
  begin
    x:=r.corpo::jsonb;
    if r.status<>200 or jsonb_typeof(x) is distinct from 'object' or coalesce(jsonb_array_length(x->'assetEarningsModels'),0)=0 then v_erro:='o Status Invest não tem os proventos deste código';
    elsif position(p_codigo in coalesce(x#>>'{helpers,earningsMainTextHelper}',''))=0 then v_erro:='o Status Invest respondeu com outro papel';
    else
      -- v é o valor por ação de hoje; ov, quando vem, é o da época. Sem ov, os dois são iguais.
      with l as(select privado.inv_data(e->>'ed') d,case when upper(e->>'et')='JCP' then 'jcp' when e->>'et' ilike 'REND%' then 'rendimento' else privado.inv_tipo_provento(e->>'et') end t,privado.inv_data(e->>'pd') pg,round(coalesce(nullif(e->>'ov','')::numeric,(e->>'v')::numeric),11) oval,round((e->>'v')::numeric,11) val from jsonb_array_elements(x->'assetEarningsModels') e)
      select count(*) filter(where d is null or not coalesce(oval>0 and oval<1e6 and val>0 and val<1e6,false)),jsonb_agg(jsonb_build_array(d,t,pg,oval,val) order by d,t,pg,oval) filter(where d>=make_date(extract(year from t0)::int-6,1,1) and d<=(t0+interval '1 year')::date),
        coalesce(jsonb_agg(jsonb_build_array(d,t,pg,oval,val) order by d,t,pg,oval) filter(where d between '2013-01-01' and '2022-12-31'),'[]') into v_ruins,v,a from l;
      if v_ruins>0 then v:=null; a:=null; v_erro:='o Status Invest mandou um provento sem data ou com valor estranho';
      elsif v is null then v_erro:='o Status Invest não tem proventos deste código nos últimos anos'; end if;
    end if;
  exception when others then v:=null; a:=null; v_erro:='a resposta do Status Invest veio de um jeito que o app não entende'; end;
  -- O período antigo é passado: o que deu certo não se troca, a não ser que tenha sido pedido de novo.
  insert into privado.inv_si_antigo as b(codigo,fundo,dados,tentado_em,buscado_em,repetir_em,erro) values(p_codigo,p_fundo,a,t0,case when a is not null then t0 end,t0+interval '30 days',case when a is null then v_erro end)
    on conflict(codigo) do update set fundo=excluded.fundo,dados=excluded.dados,tentado_em=excluded.tentado_em,buscado_em=excluded.buscado_em,repetir_em=excluded.repetir_em,erro=excluded.erro where b.buscado_em is null or p_so_antigo;
  -- daqui para baixo, igual à 0054; quem veio só pelo período antigo não encosta no que a tela já usa
  if not p_so_antigo then
    insert into privado.inv_si as b(codigo,fundo,dados,tentado_em,buscado_em,repetir_em,erro) values(p_codigo,p_fundo,v,t0,case when v_erro is null then t0 end,t0+interval '30 days',v_erro)
    on conflict(codigo) do update set fundo=excluded.fundo,dados=case when b.fundo=excluded.fundo then coalesce(excluded.dados,b.dados) else excluded.dados end,tentado_em=excluded.tentado_em,buscado_em=case when b.fundo=excluded.fundo then coalesce(excluded.buscado_em,b.buscado_em) else excluded.buscado_em end,repetir_em=excluded.repetir_em,erro=excluded.erro;
  end if;
  update privado.inv_si_fonte set erro=null,pausa_ate=null where id=1 and erro is not null;
  return null;
end $$;

-- Quem precisa do período antigo: os fundos e as ações da carteira de alguém que já estavam na bolsa no começo de 2021 (a crise mais nova compara 2021 com 2022). ETF fica de fora.
create function privado.inv_si_quem_antigo() returns table(codigo text,fundo boolean) language sql stable set search_path='' as $$
  with m as(select privado.inv_codigo(e.ticker) codigo,bool_or(e.classe='fii') fii from public.inv_ativos e where e.classe in('acoes','fii') and e.controle='cotas' group by 1)
  select m.codigo,m.fii or exists(select 1 from privado.inv_renda_extra x where x.codigo=m.codigo and x.tipo='fundo') or(m.codigo like '%11' and exists(select 1 from privado.rel_empresas x where x.raiz=left(m.codigo,4) and x.tipo='fundo'))
  from m left join privado.inv_passado p on p.codigo=m.codigo left join privado.inv_prev_bolsa b on b.codigo=m.codigo
  where m.codigo ~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$' and coalesce(p.desde,b.desde)<='2021-01-04' and not exists(select 1 from public.inv_ativos e where e.classe='etf' and privado.inv_codigo(e.ticker)=m.codigo) $$;

-- A mesma rodada da 0070, na mesma ordem. O que sobrar das vagas vai para o período antigo.
create or replace function privado.inv_si_rodada(p_max int default 3) returns int language plpgsql set search_path='' as $$
declare c record; n int:=0;
begin
  if not pg_try_advisory_xact_lock(hashtext('inv_si_rodada')) then return 0; end if;
  -- buscado só pelo dia e agora falta histórico: passa a valer para a conta também, sem perguntar de novo
  update privado.inv_si s set so_dia=false where s.so_dia and exists(select 1 from privado.inv_si_quer() q where q.codigo=s.codigo and q.fundo=s.fundo);
  if exists(select 1 from privado.inv_si_fonte where id=1 and pausa_ate>now()) then return 0; end if;
  for c in with z as(
      select q.codigo,q.fundo,false so_dia,0 vez,s.tentado_em from privado.inv_si_quer() q left join privado.inv_si s on s.codigo=q.codigo where s.codigo is null or s.repetir_em<=now() or s.fundo<>q.fundo
      union all select d.codigo,false,true,d.vez,s.tentado_em from privado.inv_si_quer_dia() d left join privado.inv_si s on s.codigo=d.codigo where not exists(select 1 from privado.inv_si_quer() q where q.codigo=d.codigo))
    select z.codigo,z.fundo,z.so_dia,z.vez,z.tentado_em from z
      union all select a.codigo,a.fundo,false,3,g.tentado_em from privado.inv_si_quem_antigo() a left join privado.inv_si_antigo g on g.codigo=a.codigo where (g.codigo is null or g.fundo<>a.fundo or(g.buscado_em is null and g.repetir_em<=now())) and not exists(select 1 from z where z.codigo=a.codigo)
    order by vez,tentado_em nulls first,codigo limit least(p_max,5) loop
    if n>0 then perform pg_sleep(2); end if;
    n:=n+1; exit when privado.inv_si_um(c.codigo,c.fundo,c.vez=3) is not null;
    if c.vez<3 then update privado.inv_si s set so_dia=c.so_dia where s.codigo=c.codigo and s.so_dia<>c.so_dia; end if;
  end loop;
  delete from privado.inv_si s where s.tentado_em<now()-interval '60 days' and not exists(select 1 from privado.inv_prev_bolsa b where b.codigo=s.codigo);
  delete from privado.inv_si_antigo s where s.tentado_em<now()-interval '60 days' and not exists(select 1 from privado.inv_prev_bolsa b where b.codigo=s.codigo) and not exists(select 1 from public.inv_ativos e where privado.inv_codigo(e.ticker)=s.codigo);
  return n;
end $$;

-- Para a tela do Risco: só leitura de dado público, nunca busca nada fora. espera: ainda está na fila. pausa_ate: o site recusou e a busca só volta depois disso.
create function public.inv_passado_antigo(p_codigos text[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  return jsonb_build_object('pausa_ate',(select f.pausa_ate from privado.inv_si_fonte f where f.id=1 and f.pausa_ate>now()),
    'itens',coalesce((select jsonb_object_agg(k.codigo,jsonb_build_object('dados',s.dados,'em',s.buscado_em,'erro',s.erro,'espera',q.codigo is not null and(s.codigo is null or s.fundo<>q.fundo or(s.buscado_em is null and s.erro is null))))
      from(select distinct privado.inv_codigo(x) codigo from unnest(p_codigos[1:100]) x) k left join privado.inv_si_antigo s on s.codigo=k.codigo left join privado.inv_si_quem_antigo() q on q.codigo=k.codigo where k.codigo is not null),'{}'::jsonb));
end $$;
revoke all on function privado.inv_si_um(text,boolean,boolean),privado.inv_si_quem_antigo(),privado.inv_si_rodada(int) from public,anon,authenticated;
revoke all on function public.inv_passado_antigo(text[]) from public,anon; grant execute on function public.inv_passado_antigo(text[]) to authenticated;
