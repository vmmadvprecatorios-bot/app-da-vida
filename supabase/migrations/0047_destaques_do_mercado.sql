-- Destaques da lista (Mercado): o gráfico pequeno do dia de vários ativos numa chamada só.
-- Usa o mesmo guardado do gráfico grande (privado.mer_series, 1 dia de 5 em 5 minutos): abrir o ativo depois já acha o gráfico pronto.
-- Busca fora só o que falta ou está velho, um por vez, sem começar pedido que possa passar de 4 segundos no total. O resto fica para a próxima chamada (faltam).
-- mer_minis: só as falhas. pular_ate: a fonte principal acabou de falhar neste código, a próxima chamada vai direto à reserva; repetir_em: as duas falharam.
create table privado.mer_minis(mercado text not null check(mercado in('bolsa','cripto')),codigo text not null check(codigo ~ '^[A-Z0-9]{2,12}$'),pular_ate timestamptz,repetir_em timestamptz,erro text,em timestamptz not null,primary key(mercado,codigo));
alter table privado.mer_minis enable row level security; revoke all on privado.mer_minis from public,anon,authenticated;

create function public.mer_minis(p_mercado text,p_codigos text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; k privado.mer_series; f privado.mer_minis; a privado.mer_serie_r; b privado.mer_serie_r; c text; v_cods text[]; v_vence timestamptz; v_ms int; v_faltam int:=0; v_cheio boolean:=false;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_mercado is null or p_mercado not in('bolsa','cripto') then raise exception 'Este mercado não existe.' using errcode='22023'; end if;
  if cardinality(p_codigos)>12 then raise exception 'São no máximo 12 códigos por vez.' using errcode='22023'; end if;
  -- só código que a tela do Mercado também aceita, na ordem em que veio
  select array_agg(x.cod order by x.i) into v_cods from(select u.cod,min(u.i) i from unnest(p_codigos) with ordinality u(cod,i)
    where p_mercado='bolsa' and(u.cod='IBOV' or u.cod ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}B?$') or p_mercado='cripto' and exists(select 1 from privado.mer_pares q where q.codigo=u.cod) group by u.cod) x;
  select * into g from privado.mer_pregao(t0);
  -- no pregão (e na cripto) o desenho pequeno vale 5 minutos; com a bolsa fechada, o que veio depois do último fechamento
  v_vence:=case when p_mercado='cripto' or(g.buscar and not g.sem_pregao) then t0-interval '5 minutes' else g.fecho end;
  foreach c in array coalesce(v_cods,'{}') loop
    select * into k from privado.mer_series where mercado=p_mercado and codigo=c and periodo='dia' and intervalo='5' and not velas;
    continue when k.buscado_em>=v_vence or(k.erro is not null and k.repetir_em>t0);
    select * into f from privado.mer_minis where mercado=p_mercado and codigo=c;
    continue when f.repetir_em>t0;
    v_ms:=extract(epoch from clock_timestamp()-t0)*1000;
    -- 60 por minuto é o limite do gráfico grande: aqui para antes, para sobrar para ele
    v_cheio:=v_cheio or v_ms>1450 or(select count(*) from privado.mer_series where tentado_em>t0-interval '1 minute')>=45;
    if v_cheio or not pg_try_advisory_xact_lock(hashtext('mer_serie:'||concat_ws(':',p_mercado,c,'dia','5',false))) then v_faltam:=v_faltam+1; continue; end if;
    a:=null; b:=null;
    if f.pular_ate>t0 then a.erro:=f.erro; elsif p_mercado='cripto' then a:=privado.mer_serie_binance(c,'5',t0-interval '24 hours',t0); else a:=privado.mer_serie_b3(c,t0); end if;
    if a.pontos is null then
      v_ms:=extract(epoch from clock_timestamp()-t0)*1000;
      if v_ms>(case p_mercado when 'cripto' then 1700 else 450 end) then
        -- a reserva pode levar 3,5 segundos (cripto: 2,2): fica para o começo da próxima chamada
        insert into privado.mer_minis values(p_mercado,c,t0+interval '3 minutes',null,a.erro,t0) on conflict(mercado,codigo) do update set pular_ate=excluded.pular_ate,repetir_em=null,erro=excluded.erro,em=excluded.em;
        v_faltam:=v_faltam+1; continue;
      end if;
      if p_mercado='cripto' then b:=privado.mer_serie_mb(c,'5',t0-interval '24 hours',t0); else b:=privado.mer_serie_yahoo(c,'dia','5',t0-interval '24 hours',t0); end if;
      if b.pontos is null then
        insert into privado.mer_minis values(p_mercado,c,null,t0+make_interval(secs=>greatest(120,coalesce(a.espera,0),coalesce(b.espera,0))),concat_ws(' ',a.erro,b.erro),t0) on conflict(mercado,codigo) do update set pular_ate=null,repetir_em=excluded.repetir_em,erro=excluded.erro,em=excluded.em;
        continue;
      end if;
    end if;
    insert into privado.mer_series(mercado,codigo,periodo,intervalo,velas,pontos,anterior,dia,fonte,aviso,buscado_em,tentado_em,repetir_em,erro)
      select p_mercado,c,'dia','5',false,privado.mer_juntar(z.pontos,'5',z.fonte in('Binance','Mercado Bitcoin')),z.anterior,z.dia,z.fonte,case when a.pontos is null then a.erro||' O gráfico veio da reserva.' end,t0,t0,null,null from(select(case when a.pontos is null then b else a end).*) z
      on conflict(mercado,codigo,periodo,intervalo,velas) do update set pontos=excluded.pontos,anterior=excluded.anterior,dia=excluded.dia,fonte=excluded.fonte,aviso=excluded.aviso,buscado_em=excluded.buscado_em,tentado_em=excluded.tentado_em,repetir_em=null,erro=null;
    delete from privado.mer_minis where mercado=p_mercado and codigo=c;
  end loop;
  delete from privado.mer_minis where em<t0-interval '1 day';
  -- uns 40 pontos por ativo: [milissegundos, preço], sempre com o primeiro e o último
  return jsonb_build_object('faltam',v_faltam,'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',u.cod,'anterior',s.anterior,'dia',s.dia,'fonte',s.fonte,'em',s.buscado_em,'erro',coalesce(q.erro,s.erro),
      'espera',s.buscado_em is null and q.repetir_em is null and s.erro is null,
      'ini',case when s.dia is not null then(s.dia+time '10:00') at time zone 'America/Sao_Paulo' end,'fim',case when s.dia is not null then(s.dia+privado.mer_fim(s.dia)) at time zone 'America/Sao_Paulo' end,
      'pontos',coalesce((select jsonb_agg(jsonb_build_array(p.e->0,p.e->4) order by p.i) from jsonb_array_elements(s.pontos) with ordinality p(e,i) where p.i=1 or(jsonb_array_length(s.pontos)-p.i)%ceil(jsonb_array_length(s.pontos)/40.0)::int=0),'[]'::jsonb)) order by u.i)
    from unnest(v_cods) with ordinality u(cod,i) left join privado.mer_series s on s.mercado=p_mercado and s.codigo=u.cod and s.periodo='dia' and s.intervalo='5' and not s.velas left join privado.mer_minis q on q.mercado=p_mercado and q.codigo=u.cod),'[]'::jsonb));
end $$;
revoke all on function public.mer_minis(text,text[]) from public,anon,authenticated;
grant execute on function public.mer_minis(text,text[]) to authenticated;
