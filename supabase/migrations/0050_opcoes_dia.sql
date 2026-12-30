-- Opções: o negócio do dia vem da fonte só com a hora ("11:22:01"), sem a data. Sem o dia, o app tomava o preço novo por antigo
-- e quebrava ao abrir a opção. Agora a hora vira o pregão a que ela pertence: o último dia de bolsa em que essa hora já passou.
create or replace function privado.op_dia(p text,t timestamptz) returns date language plpgsql stable set search_path to '' as $function$
declare h timestamp:=t at time zone 'America/Sao_Paulo'; d date:=h::date;
begin
  if p !~ '^\d\d:\d\d' then return privado.op_data(p); end if;
  while not privado.op_util(d) or d+left(p,5)::time>h loop d:=d-1; end loop; return d;
exception when others then return null; end $function$;
revoke all on function privado.op_dia(text,timestamptz) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION privado.op_buscar(p_acao text, p_vencimento date, t0 timestamp with time zone, OUT erro text, OUT ocupado boolean)
 RETURNS record
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare f privado.op_fonte; r privado.mer_resposta; d jsonb; v_series jsonb; v_lista jsonb; v_venc date:=p_vencimento; v_base numeric; v_dia date; v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date;
begin
  ocupado:=not pg_try_advisory_xact_lock(hashtext('op_buscar')); if ocupado then return; end if;
  select * into f from privado.op_fonte where id=1;
  if f.pausa_ate>t0 then erro:=f.erro; return; end if;
  if f.ultimo_em>t0-interval '2 seconds' then ocupado:=true; return; end if;
  if f.dia=v_hoje and f.pedidos>=300 then erro:='O app já fez as 300 consultas de opções de hoje. Amanhã volta a buscar.'; return; end if;
  update privado.op_fonte set ultimo_em=t0,dia=v_hoje,pedidos=case when dia=v_hoje then pedidos else 0 end+1 where id=1;
  r:=privado.mer_http('https://opcoes.net.br/listaopcoes/completa?idAcao='||p_acao||'&cotacoes=true&listarVencimentos='||case when p_vencimento is null then 'true' else 'false&vencimentos='||p_vencimento end,'a fonte das opções (opcoes.net.br)',5000,600000);
  if r.falha is null and r.status<>200 then r.falha:='A fonte das opções (opcoes.net.br) recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
  if r.falha is null then begin
    d:=r.corpo::jsonb; if d->>'success' is distinct from 'true' or jsonb_typeof(d#>'{data,cotacoesOpcoes}') is distinct from 'array' then raise exception 'formato'; end if; d:=d->'data';
    if p_vencimento is null then
      select coalesce(jsonb_agg(jsonb_build_object('dia',x.dia,'mensal',x.mensal) order by x.dia),'[]'),min(x.dia) filter(where x.sel) into v_lista,v_venc
        from(select privado.op_data(e->>'value') dia,e#>>'{dataAttributes,m}'='1' mensal,e->>'selected'='true' sel from jsonb_array_elements(case when jsonb_typeof(d->'vencimentos')='array' then d->'vencimentos' else '[]' end) e limit 80) x where x.dia is not null;
      if v_lista='[]' and exists(select 1 from privado.op_acoes where acao=p_acao and lista<>'[]') then raise exception 'lista vazia'; end if;
      insert into privado.op_acoes as z(acao,lista,buscado_em,tentado_em) values(p_acao,v_lista,t0,t0) on conflict(acao) do update set lista=excluded.lista,buscado_em=t0,tentado_em=t0,erro=null;
    end if;
    -- só linha com código, exercício e tipo certos; preço zerado ou estranho vira vazio
    select coalesce(jsonb_agg(jsonb_build_array(x.cod,x.lado,x.estilo,x.k,x.p,x.n,x.vol,x.dia) order by x.k,x.lado),'[]'),max(x.dia) into v_series,v_dia
      from(select split_part(e->>0,'_',1) cod,case e->>2 when 'CALL' then 'C' when 'PUT' then 'V' end lado,case when e->>3 in('A','E') then e->>3 end estilo,privado.op_numero(e->5) k,case when privado.op_numero(e->8)>0 and privado.op_numero(e->8)<1e6 then privado.op_numero(e->8) end p,privado.op_numero(e->9) n,privado.op_numero(e->10) vol,privado.op_dia(e->>11,t0) dia
        from jsonb_array_elements(d->'cotacoesOpcoes') e limit 1500) x
      where x.cod ~ '^[A-Z][A-Z0-9]{3}[A-X][0-9]{1,4}(W[1-5]E?)?$' and x.lado is not null and x.estilo is not null and x.k>0 and x.k<1e6;
    -- preço da ação na fonte: exercício ÷ (1 + distância); a mediana tira o arredondamento
    select percentile_cont(0.5) within group(order by(privado.op_numero(e->5)/(1+privado.op_numero(e->6)))::float8)::numeric into v_base from jsonb_array_elements(d->'cotacoesOpcoes') e where privado.op_numero(e->6)>-0.5 and privado.op_numero(e->6)<1;
    if v_venc is not null and v_series<>'[]' then insert into privado.op_grades as z(acao,vencimento,series,base,base_dia,buscado_em,tentado_em) values(p_acao,v_venc,v_series,v_base,v_dia,t0,t0)
      on conflict(acao,vencimento) do update set series=excluded.series,base=excluded.base,base_dia=excluded.base_dia,buscado_em=t0,tentado_em=t0,erro=null;
    elsif p_vencimento is not null then erro:='A fonte não mostra opções deste vencimento.'; end if;
  exception when others then r.falha:='A fonte das opções (opcoes.net.br) mandou uma resposta que o app não entende.'; r.espera:=1800; end; end if;
  -- os 2 segundos contam do fim do pedido: nunca dois na mesma chamada, e a resposta ao app cabe em uns 5 segundos
  update privado.op_fonte set ultimo_em=clock_timestamp(),erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera) where id=1;
  erro:=coalesce(r.falha,erro);
  if erro is not null then
    if p_vencimento is null then insert into privado.op_acoes as z(acao,tentado_em,erro) values(p_acao,t0,erro) on conflict(acao) do update set tentado_em=t0,erro=excluded.erro;
    else insert into privado.op_grades as z(acao,vencimento,tentado_em,erro) values(p_acao,p_vencimento,t0,erro) on conflict(acao,vencimento) do update set tentado_em=t0,erro=excluded.erro; end if;
  end if;
end $function$;
-- as grades já guardadas: preço sem dia é do pregão que estava valendo quando a fonte foi lida
update privado.op_grades g set series=n.s,base_dia=greatest(g.base_dia,n.d) from(
  select x.acao,x.vencimento,jsonb_agg(case when e->>4 is not null and e->>7 is null then jsonb_set(e,'{7}',to_jsonb(privado.op_dia('10:00',x.buscado_em)::text)) else e end order by o) s,max(privado.op_dia('10:00',x.buscado_em)) d
  from privado.op_grades x cross join lateral jsonb_array_elements(x.series) with ordinality z(e,o)
  where exists(select 1 from jsonb_array_elements(x.series) y where y->>4 is not null and y->>7 is null) group by 1,2) n
where n.acao=g.acao and n.vencimento=g.vencimento;
