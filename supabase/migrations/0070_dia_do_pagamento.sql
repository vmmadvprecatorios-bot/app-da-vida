-- Renda mês a mês: o dia em que cada ação pagou. A lista antiga da B3 só diz a data com direito, e a renda se conta pelo mês em que o dinheiro cai.
-- O Status Invest mostra esse dia. Até aqui o banco só perguntava pelos papéis em que as fontes discordam (0054). Agora, quando essa fila acaba, pergunta também pelas ações da carteira e pelas do radar que têm provento sem dia.
-- O ritmo é o mesmo: 3 a cada 10 minutos, com as mesmas pausas quando o site recusa. Só o código do papel sai do banco.
-- O que vem só pelo dia fica marcado (so_dia) e chega à tela com outro nome (si_dias): nenhuma soma, média de 5 anos nem texto que já usava "si" muda.
alter table privado.inv_si add so_dia boolean not null default false;

-- Ações sem o dia de algum pagamento dos últimos 5 anos e ainda sem dados do site. vez: 1 carteira, 2 radar e previdenciária. Fundo e ETF ficam de fora. Espera o histórico da B3 chegar, como a fila principal.
create function privado.inv_si_quer_dia() returns table(codigo text,vez int) language sql stable set search_path='' as $$
  with a as(select make_date(extract(year from now() at time zone 'America/Sao_Paulo')::int-5,1,1) ini),
  m as(select privado.inv_codigo(e.ticker) codigo,1 vez from public.inv_ativos e where e.classe='acoes' and e.controle='cotas' union all select p.codigo,2 from public.inv_prev_ativos p union all select r,2 from unnest(privado.inv_radar_codigos()) r)
  select m.codigo,min(m.vez) from m,a where m.codigo ~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$'
    and exists(select 1 from public.inv_anunciados n where n.codigo=m.codigo and n.tipo in('dividendo','jcp') and n.pagamento is null and n.data_com between a.ini and current_date-30)
    and not exists(select 1 from public.inv_ativos e where e.classe in('fii','etf') and privado.inv_codigo(e.ticker)=m.codigo)
    and not exists(select 1 from privado.inv_renda_extra x where x.codigo=m.codigo and x.tipo='fundo')
    and not exists(select 1 from privado.rel_empresas x where x.raiz=left(m.codigo,4) and x.tipo='fundo')
    and not exists(select 1 from privado.inv_si s where s.codigo=m.codigo and (s.dados is not null or s.repetir_em>now()))
  group by m.codigo $$;

-- A mesma rodada da 0054, na mesma ordem. O que sobrar das 3 vagas vai para quem só precisa do dia.
create or replace function privado.inv_si_rodada(p_max int default 3) returns int language plpgsql set search_path='' as $$
declare c record; n int:=0;
begin
  if not pg_try_advisory_xact_lock(hashtext('inv_si_rodada')) then return 0; end if;
  -- buscado só pelo dia e agora falta histórico: passa a valer para a conta também, sem perguntar de novo
  update privado.inv_si s set so_dia=false where s.so_dia and exists(select 1 from privado.inv_si_quer() q where q.codigo=s.codigo and q.fundo=s.fundo);
  if exists(select 1 from privado.inv_si_fonte where id=1 and pausa_ate>now()) then return 0; end if;
  for c in select z.codigo,z.fundo,z.so_dia from(
      select q.codigo,q.fundo,false so_dia,0 vez,s.tentado_em from privado.inv_si_quer() q left join privado.inv_si s on s.codigo=q.codigo where s.codigo is null or s.repetir_em<=now() or s.fundo<>q.fundo
      union all select d.codigo,false,true,d.vez,s.tentado_em from privado.inv_si_quer_dia() d left join privado.inv_si s on s.codigo=d.codigo where not exists(select 1 from privado.inv_si_quer() q where q.codigo=d.codigo)) z
    order by z.vez,z.tentado_em nulls first,z.codigo limit least(p_max,5) loop
    if n>0 then perform pg_sleep(2); end if;
    n:=n+1; exit when privado.inv_si_um(c.codigo,c.fundo) is not null;
    update privado.inv_si s set so_dia=c.so_dia where s.codigo=c.codigo and s.so_dia<>c.so_dia;
  end loop;
  delete from privado.inv_si s where s.tentado_em<now()-interval '60 days' and not exists(select 1 from privado.inv_prev_bolsa b where b.codigo=s.codigo);
  return n;
end $$;

-- O que vai junto de cada papel. si continua igual; si_dias é novo e só serve para saber o dia.
create or replace function privado.inv_si_de(p_codigo text) returns jsonb language sql stable set search_path='' as $$
  select coalesce((select case when s.so_dia then jsonb_strip_nulls(jsonb_build_object('si_dias',s.dados)) else jsonb_build_object('si',s.dados,'si_em',s.buscado_em,'si_erro',s.erro) end from privado.inv_si s where s.codigo=p_codigo),'{}'::jsonb) $$;
revoke all on function privado.inv_si_quer_dia(),privado.inv_si_rodada(int),privado.inv_si_de(text) from public,anon,authenticated;
