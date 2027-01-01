-- Grandes operações de opções: o que mais chamou atenção em cada pregão, pelos arquivos públicos da B3.
-- Dado de mercado, igual para todos: fica em privado e a tela lê por função. Nada aqui diz quem comprou ou quem vendeu, porque a fonte não diz.
-- Guarda só as opções que se destacaram no dia (até 240) e um resumo por ação, por 190 dias. Os contratos em aberto inteiros ficam só dos 2 últimos pregões.

-- Os critérios de cada pessoa. Sem linha, valem os padrões daqui.
create table public.op_grandes_regras(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),
  valor numeric(14,2) not null default 1000000 check(valor between 10000 and 1000000000),vezes numeric(6,2) not null default 3 check(vezes between 1.1 and 100),
  lote int not null default 10000 check(lote between 100 and 100000000),abertos int not null default 30 check(abertos between 1 and 1000),sinais int not null default 2 check(sinais between 1 and 5),
  avisar boolean not null default true,celular boolean not null default false,primary key(user_id,id));
alter table public.op_grandes_regras enable row level security;
revoke all on public.op_grandes_regras from public,anon,authenticated;
grant select,insert,update,delete on public.op_grandes_regras to authenticated;
create policy dono on public.op_grandes_regras for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- s e sv: fechamento e quantidade da ação no dia. ab: contratos em aberto no fim do dia, ab_antes: no pregão anterior. cob, trav e descob: a parte coberta, travada e descoberta. tit e lan: quantos titulares e lançadores
create table privado.op_gn(dia date not null,codigo text not null,raiz text not null,acao text not null,lado "char" not null,k real,venc date,estilo "char",
  qtd bigint not null,neg int not null,valor real not null,ultimo real,s real,sv bigint,vezes real,
  ab_antes bigint,ab bigint,cob bigint,trav bigint,descob bigint,tit int,lan int,primary key(dia,codigo));
-- maior_c e maior_p: a maior quantidade numa só opção, para saber o que é normal naquela ação. precos: código da ação para [fechamento, quantidade]
create table privado.op_gn_dias(dia date not null,raiz text not null,acao text not null,precos jsonb,qc bigint not null,vc real not null,qp bigint not null,vp real not null,maior_c bigint not null,maior_p bigint not null,primary key(dia,raiz));
-- Um registro por pregão lido: linhas é quantas opções tiveram negócio. Três tentativas sem sucesso num dia antigo e ele fica de fora
create table privado.op_gn_feitos(dia date primary key,linhas int,detalhe boolean not null default false,tentativas int not null default 0,em timestamptz);
create table privado.op_gn_abertos(dia date primary key,mapa jsonb not null);
create table privado.op_gn_busca(parte text primary key check(parte in('negocios','abertos','passado','cadastro')),dia date,feito_em timestamptz,tentado_em timestamptz,erro text);
insert into privado.op_gn_busca(parte) values('negocios'),('abertos'),('passado'),('cadastro');
do $$ declare t text; begin foreach t in array array['op_gn','op_gn_dias','op_gn_feitos','op_gn_abertos','op_gn_busca'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- ===== Leitura dos arquivos =====
-- Número com vírgula ou com ponto. O que não é número vira nulo.
create function privado.op_gn_num(p text) returns numeric language sql immutable set search_path='' as $$
  select case when x ~ '^-?\d{1,18}(\.\d{1,12})?$' then x::numeric end from(select case when position(',' in p)>0 then replace(replace(btrim(p),'.',''),',','.') else btrim(p) end x) z $$;
-- Baixa um arquivo público da B3 (um pedido pelo nome e um pela entrega). falha diz o motivo; espera=1 quando o arquivo só ainda não saiu.
create function privado.op_gn_baixar(p_arquivo text,p_dia date,p_ms int,p_max int) returns privado.mer_resposta language plpgsql set search_path='' as $$
declare r privado.mer_resposta; v_token text; d text:=to_char(p_dia,'DD/MM');
begin
  r:=privado.mer_http('https://arquivos.b3.com.br/api/download/requestname?fileName='||p_arquivo||'&date='||p_dia||'&recaptchaToken=','a B3 (arquivos)',12000,20000);
  if r.falha is not null then return r; end if;
  if r.status in(400,404) then r.falha:='A B3 ainda não publicou o arquivo de '||d||'.'; r.espera:=1; r.corpo:=null; return r; end if;
  if r.status<>200 then r.falha:='A B3 não entregou o arquivo de '||d||' (erro '||r.status||').'; r.corpo:=null; return r; end if;
  begin v_token:=r.corpo::jsonb->>'token'; exception when others then v_token:=null; end;
  if v_token is null or v_token !~ '^[A-Za-z0-9+/=_-]+$' or length(v_token) not between 20 and 4000 then r.falha:='A B3 respondeu de um jeito que o app não entende.'; r.corpo:=null; return r; end if;
  r:=privado.mer_http('https://arquivos.b3.com.br/api/download/?token='||replace(replace(replace(v_token,'+','%2B'),'/','%2F'),'=','%3D'),'a B3 (arquivos)',p_ms,p_max);
  if r.falha is null and r.status<>200 then r.falha:='A B3 não entregou o arquivo de '||d||' (erro '||r.status||').'; r.corpo:=null; end if;
  return r;
end $$;
-- O mês em que a opção vence, pela letra (A a L: direito de comprar, de janeiro a dezembro; M a X: de vender). Semanal: W1 a W5. O dia devolvido é a sexta-feira esperada.
create function privado.op_gn_mes(p_codigo text,p_dia date) returns date language plpgsql immutable set search_path='' as $$
declare m int:=(ascii(substr(p_codigo,5,1))-65)%12; w int:=coalesce((regexp_match(p_codigo,'W([1-5])$'))[1]::int,3); a int:=extract(year from p_dia); b date; v date;
begin for i in 0..1 loop b:=make_date(a+i,m+1,1); v:=b+((5-extract(isodow from b)::int+7)%7)+7*(w-1); if v>=p_dia then return v; end if; end loop; return v; end $$;
-- Quantas vezes o normal: contra a mediana da maior opção do mesmo lado daquela ação nos 21 pregões anteriores. Com menos de 10 pregões guardados, fica nulo.
create function privado.op_gn_normal(p_dia date) returns void language sql set search_path='' as $$
  with f as(select dia from privado.op_gn_feitos where dia<p_dia and linhas>0 order by dia desc limit 21),
  m as(select raiz,percentile_cont(.5) within group(order by maior_c) filter(where maior_c>0) c,percentile_cont(.5) within group(order by maior_p) filter(where maior_p>0) p,count(*) filter(where maior_c>0) nc,count(*) filter(where maior_p>0) np from privado.op_gn_dias join f using(dia) group by raiz)
  update privado.op_gn g set vezes=x.v from(select o.codigo,(select case when (select count(*) from f)>=10 and case o.lado when 'C' then nc else np end>=5 then o.qtd/nullif(case o.lado when 'C' then c else p end,0) end from m where m.raiz=o.raiz) v from privado.op_gn o where o.dia=p_dia) x where g.dia=p_dia and g.codigo=x.codigo $$;
-- Exercício e vencimento pela grade que o app já guarda. Fora dela fica sem exercício: o código não diz o valor.
create function privado.op_gn_ligar() returns int language plpgsql set search_path='' as $$
declare n int; begin
  with s as(select distinct on(e->>0) e->>0 cod,g.acao,g.vencimento,(e->>3)::real k,left(e->>2,1) est from privado.op_grades g,jsonb_array_elements(g.series) e where g.vencimento>=current_date-10 and g.acao in(select acao from privado.op_gn where k is null and dia>=current_date-10) order by e->>0,g.vencimento)
  update privado.op_gn o set k=s.k,venc=s.vencimento,estilo=nullif(s.est,'') from s where o.codigo=s.cod and o.acao=s.acao and o.k is null and o.dia>=current_date-10 and s.vencimento between o.dia and o.dia+1500;
  get diagnostics n=row_count; return n; end $$;
-- Lê os negócios de um pregão. Devolve nulo quando deu certo, ou o motivo. p_detalhe: guarda também as opções que se destacaram, não só o resumo por ação.
create function privado.op_gn_ler(p_dia date,p_detalhe boolean) returns privado.mer_resposta language plpgsql set search_path='' as $$
declare r privado.mer_resposta; i int; j int; h text[]; l1 text; n int; c int[]; x text;
begin
  r:=privado.op_gn_baixar('TradeInformationConsolidatedFile',p_dia,60000,12000000); if r.falha is not null then return r; end if;
  i:=position(chr(10) in r.corpo); l1:=btrim(left(r.corpo,greatest(i-1,0)),chr(13)||' '); j:=position(chr(10) in substr(r.corpo,i+1,2000));
  h:=string_to_array(btrim(substr(r.corpo,i+1,greatest(j-1,0)),chr(13)||' '),';');
  foreach x in array array['TckrSymb','ISIN','SgmtNm','LastPric','TradQty','FinInstrmQty','NtlFinVol'] loop c:=c||array_position(h,x); end loop;
  if l1 not like 'Status do Arquivo:%' or array_position(c,null) is not null then r.falha:='O arquivo de negócios da B3 mudou de formato.'; r.corpo:=null; return r; end if;
  if l1 !~* ':\s*Final' then r.falha:='A B3 ainda não fechou o arquivo de '||to_char(p_dia,'DD/MM')||'.'; r.espera:=1; r.corpo:=null; return r; end if;
  if position(chr(10)||p_dia||';' in r.corpo)=0 then r.falha:='A B3 mandou o arquivo de outro dia.'; r.corpo:=null; return r; end if;
  drop table if exists pg_temp.gn_l; create temp table gn_l on commit drop as
    select a[c[1]] cod,a[c[2]] isin,a[c[3]] seg,privado.op_gn_num(a[c[4]]) ult,privado.op_gn_num(a[c[5]])::int neg,privado.op_gn_num(a[c[6]])::bigint q,privado.op_gn_num(btrim(a[c[7]],chr(13)||' ')) v
    from(select string_to_array(l,';') a from string_to_table(r.corpo,chr(10)) l where l like p_dia||';%' and(l like '%;EQUITY CALL;%' or l like '%;EQUITY PUT;%' or l like '%;CASH;%')) z;
  r.corpo:=null; delete from gn_l where coalesce(neg,0)<=0 or coalesce(q,0)<=0 or v is null or cod is null or length(cod) not between 5 and 20;
  select count(*) into n from gn_l where seg<>'CASH'; if n=0 then r.falha:='O arquivo de '||to_char(p_dia,'DD/MM')||' veio sem as opções.'; return r; end if;
  -- a ação: o papel vem no ISIN da opção (BRPETR4...); fundo, índice e ação de fora: o mais negociado no dia com o mesmo começo
  drop table if exists pg_temp.gn_a; create temp table gn_a on commit drop as select left(cod,4) raiz,cod,ult,q,v,row_number() over(partition by left(cod,4) order by v desc) o from gn_l where seg='CASH' and cod ~ '^[A-Z][A-Z0-9]{3}\d{1,2}$';
  drop table if exists pg_temp.gn_o; create temp table gn_o on commit drop as
    select l.cod,left(l.cod,4) raiz,case when substr(l.isin,7,1) between '3' and '8' and substr(l.isin,3,4)=left(l.cod,4) then left(l.cod,4)||substr(l.isin,7,1) else coalesce(a.cod,left(l.cod,4)) end acao,
      case l.seg when 'EQUITY CALL' then 'C' else 'V' end::"char" lado,l.ult,l.neg,l.q,l.v from gn_l l left join gn_a a on a.raiz=left(l.cod,4) and a.o=1 where l.seg in('EQUITY CALL','EQUITY PUT') and l.cod ~ '^[A-Z][A-Z0-9]{3}[A-X][0-9]';
  delete from privado.op_gn_dias where dia=p_dia; delete from privado.op_gn where dia=p_dia;
  insert into privado.op_gn_dias select p_dia,o.raiz,(array_agg(o.acao order by o.v desc))[1],(select jsonb_object_agg(a.cod,jsonb_build_array(a.ult,a.q)) from gn_a a where a.raiz=o.raiz and a.o<=3),
    coalesce(sum(q) filter(where lado='C'),0),coalesce(sum(v) filter(where lado='C'),0),coalesce(sum(q) filter(where lado='V'),0),coalesce(sum(v) filter(where lado='V'),0),coalesce(max(q) filter(where lado='C'),0),coalesce(max(q) filter(where lado='V'),0) from gn_o o group by o.raiz;
  if p_detalhe then
    -- as de maior valor, as de lote muito grande e, por fim, as que têm quantidade igual, dobro ou metade de uma delas na mesma ação (podem ser a outra ponta)
    with b as(select *,row_number() over(order by v desc) rv,row_number() over(partition by(q/neg>=5000 and v>=50000) order by v desc) rl from gn_o),
    e as(select * from b where(rv<=140 and v>=100000) or(q/neg>=5000 and v>=50000 and rl<=60)),
    f as(select * from e union all(select b.* from b where v>=10000 and q>=50000 and not exists(select 1 from e where e.cod=b.cod) and exists(select 1 from e where e.raiz=b.raiz and e.q>=50000 and least(abs(b.q/e.q::numeric-1),abs(b.q/e.q::numeric-2)/2,abs(b.q/e.q::numeric-.5)*2)<=.01) order by v desc limit 40))
    insert into privado.op_gn(dia,codigo,raiz,acao,lado,qtd,neg,valor,ultimo,s,sv) select p_dia,f.cod,f.raiz,f.acao,f.lado,f.q,f.neg,f.v,f.ult,a.ult,a.q from f left join gn_a a on a.cod=f.acao;
  end if;
  insert into privado.op_gn_feitos as z values(p_dia,n,p_detalhe,1,clock_timestamp()) on conflict(dia) do update set linhas=excluded.linhas,detalhe=excluded.detalhe or z.detalhe,tentativas=z.tentativas+1,em=excluded.em;
  return r;
end $$;

-- ===== As rodadas (cada uma separada: uma não segura a outra) =====
create function privado.op_gn_anotar(p_parte text,p_dia date,p_erro text) returns void language sql set search_path='' as $$
  update privado.op_gn_busca set dia=case when p_erro is null then coalesce(p_dia,dia) else dia end,feito_em=case when p_erro is null then clock_timestamp() else feito_em end,tentado_em=clock_timestamp(),erro=p_erro where parte=p_parte $$;
-- O último pregão: tenta até a B3 fechar o arquivo.
create function privado.op_gn_negocios() returns text language plpgsql set search_path='' as $$
declare d date:=privado.op_ultimo_pregao(clock_timestamp()); r privado.mer_resposta;
begin
  if exists(select 1 from privado.op_gn_feitos where dia=d and linhas>0 and detalhe) then return 'já feito'; end if;
  r:=privado.op_gn_ler(d,true); if r.falha is null then perform privado.op_gn_ligar(); perform privado.op_gn_normal(d); end if;
  perform privado.op_gn_anotar('negocios',d,r.falha); return d||': '||coalesce(r.falha,'lido');
end $$;
-- Pregões passados, um por rodada, até 30: é deles que sai o "normal" de cada ação. Os 5 últimos entram com as opções; os outros, só com o resumo.
create function privado.op_gn_passado() returns text language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); u date:=privado.op_ultimo_pregao(t0); d date; r privado.mer_resposta; n int; x date;
begin
  select z.d,z.o into d,n from(select q.d,row_number() over(order by q.d desc) o from(select (u-g)::date d from generate_series(1,60) g) q where privado.op_util(q.d) limit 30) z left join privado.op_gn_feitos f on f.dia=z.d where f.dia is null or(f.linhas is null and f.tentativas<3) order by z.d desc limit 1;
  if d is null then return 'completo'; end if;
  r:=privado.op_gn_ler(d,n<=5); perform privado.op_gn_anotar('passado',d,r.falha);
  if r.falha is not null then insert into privado.op_gn_feitos as z values(d,null,false,1,t0) on conflict(dia) do update set tentativas=z.tentativas+1,em=t0; return d||': '||r.falha; end if;
  perform privado.op_gn_ligar(); for x in select distinct dia from privado.op_gn where dia>=d and dia<=d+45 loop perform privado.op_gn_normal(x); end loop; return d||': lido';
end $$;
-- Contratos em aberto: a parte das ações sai um pregão depois. Lê um dia por rodada, do mais antigo que falta para o mais novo, e compara com o pregão anterior.
create function privado.op_gn_abertos_ler() returns text language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; ds date[]:='{}'; d date:=v_hoje; a date; r privado.mer_resposta; h text[]; c int[]; x text; m jsonb; n int;
begin
  -- os 3 últimos pregões já terminados; o mais antigo só serve de comparação
  while cardinality(ds)<3 loop d:=d-1; if privado.op_util(d) then ds:=d||ds; end if; end loop;
  select min(q) into d from unnest(ds) q where q>coalesce((select max(dia) from privado.op_gn_abertos),'2000-01-01'); if d is null then return 'já feito'; end if;
  r:=privado.op_gn_baixar('DerivativesOpenPosition',d,60000,12000000);
  if r.falha is null then h:=string_to_array(btrim(left(r.corpo,position(chr(10) in r.corpo)-1),chr(13)||' '),';');
    foreach x in array array['TckrSymb','SgmtNm','TtlPos','CvrdQty','TtlBlckdPos','UcvrdQty','BrrwrQty','LndrQty'] loop c:=c||array_position(h,x); end loop;
    if h is null or array_position(c[1:3],null) is not null then r.falha:='O arquivo de posições da B3 mudou de formato.';
    elsif position(';EQUITY CALL;' in r.corpo)=0 or position(chr(10)||d||';' in r.corpo)=0 then r.falha:='A B3 ainda não publicou os contratos em aberto de '||to_char(d,'DD/MM')||'.'; end if; end if;
  if r.falha is not null then perform privado.op_gn_anotar('abertos',d,r.falha); return d||': '||r.falha; end if;
  drop table if exists pg_temp.gn_p; create temp table gn_p on commit drop as select w[c[1]] cod,sum(privado.op_gn_num(w[c[3]]))::bigint t,sum(privado.op_gn_num(w[c[4]]))::bigint cob,sum(privado.op_gn_num(w[c[5]]))::bigint trav,sum(privado.op_gn_num(w[c[6]]))::bigint descob,sum(privado.op_gn_num(w[c[7]]))::int tit,sum(privado.op_gn_num(btrim(w[c[8]],chr(13)||' ')))::int lan
    from(select string_to_array(l,';') w from string_to_table(r.corpo,chr(10)) l where l like d||';%' and(l like '%;EQUITY CALL;%' or l like '%;EQUITY PUT;%')) z group by 1;
  r.corpo:=null; select jsonb_object_agg(cod,t),count(*) into m,n from gn_p where t>0 and cod is not null; insert into privado.op_gn_abertos values(d,coalesce(m,'{}')) on conflict(dia) do update set mapa=excluded.mapa;
  a:=d; loop a:=a-1; exit when privado.op_util(a); end loop;
  update privado.op_gn g set ab=coalesce(p.t,0),cob=p.cob,trav=p.trav,descob=p.descob,tit=p.tit,lan=p.lan from privado.op_gn g2 left join gn_p p on p.cod=g2.codigo where g2.dia=d and g.dia=d and g.codigo=g2.codigo;
  update privado.op_gn g set ab_antes=coalesce((v.mapa->>g.codigo)::bigint,0) from privado.op_gn_abertos v where v.dia=a and g.dia=d;
  -- o dia seguinte pode já estar lido: a posição de antes dele é esta
  update privado.op_gn g set ab_antes=coalesce((m->>g.codigo)::bigint,0) where g.dia=(select min(q.dia) from privado.op_gn_feitos q where q.dia>d) and g.ab_antes is null and not exists(select 1 from generate_series(d+1,g.dia-1,interval '1 day') z where privado.op_util(z::date));
  delete from privado.op_gn_abertos where dia<a; perform privado.op_gn_anotar('abertos',d,null); return d||': '||n||' opções';
end $$;
-- Uma grade por rodada, só das que se destacaram e ainda estão sem exercício. Usa o mesmo limite de pedidos do radar e para bem antes dele.
create function privado.op_gn_grade() returns text language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; c record; b record;
begin
  if exists(select 1 from privado.op_fonte where id=1 and(pausa_ate>t0 or(dia=v_hoje and pedidos>=110))) then return null; end if;
  perform privado.op_gn_ligar();
  with f as(select g.acao,g.codigo,g.dia,g.valor,privado.op_gn_mes(g.codigo,g.dia) m from privado.op_gn g where g.k is null and g.acao ~ '^[A-Z][A-Z0-9]{3}\d{1,2}$' and g.dia=(select max(dia) from privado.op_gn)),
  q as(select f.*,a.acao tem,a.tentado_em,a.erro,(select (e->>'dia')::date from jsonb_array_elements(a.lista) e where (e->>'dia')::date between f.m-3 and f.m+3 order by abs((e->>'dia')::date-f.m) limit 1) v from f left join privado.op_acoes a on a.acao=f.acao where f.m>=v_hoje)
  select q.acao,case when q.tem is not null then q.v end venc into c from q left join privado.op_grades k on k.acao=q.acao and k.vencimento=q.v
    where(q.tem is null or(q.erro is not null and q.tentado_em<t0-interval '12 hours')) or(q.erro is null and q.v is not null and(k.acao is null or(k.tentado_em<t0-interval '12 hours' and coalesce(k.buscado_em,'2000-01-01')<q.dia+time '19:00'))) order by q.valor desc limit 1;
  if c.acao is null then return null; end if;
  select * into b from privado.op_buscar(c.acao,c.venc,t0); perform privado.op_gn_ligar(); return c.acao||coalesce(' '||c.venc,'')||coalesce(': '||b.erro,'');
end $$;
-- Cadastro de instrumentos da B3: uma tentativa por dia, para completar o que a grade não tem. Se a B3 não entregar, nada muda na tela.
create function privado.op_gn_cadastro() returns text language plpgsql set search_path='' as $$
declare d date:=(select max(dia) from privado.op_gn where k is null); r privado.mer_resposta; i int:=1; h text[]; c int[]; x text; n int;
begin
  if d is null or exists(select 1 from privado.op_gn_busca where parte='cadastro' and tentado_em>clock_timestamp()-interval '12 hours') then return null; end if;
  r:=privado.op_gn_baixar('InstrumentsConsolidatedFile',d,75000,45000000);
  if r.falha is null then
    if r.corpo like 'Status%' then i:=position(chr(10) in r.corpo)+1; end if; h:=string_to_array(btrim(split_part(substr(r.corpo,i,6000),chr(10),1),chr(13)||' '),';');
    foreach x in array array['TckrSymb','XprtnDt','ExrcPric','OptnStyle'] loop c:=c||array_position(h,x); end loop;
    if c[1] is null or c[2] is null or c[3] is null then r.falha:='O cadastro da B3 tem outro formato.'; else
      with q as(select w[c[1]] cod,substring(w[c[2]] from '^20\d\d-\d\d-\d\d')::date v,privado.op_gn_num(w[c[3]]) k,left(upper(w[c[4]]),1) e from(select string_to_array(l,';') w from string_to_table(r.corpo,chr(10)) l where l like '%;EQUITY %' or l like '%OPTION%') z where w[c[1]] in(select codigo from privado.op_gn where dia=d and k is null))
      update privado.op_gn g set k=q.k,venc=q.v,estilo=case when q.e in('A','E') then q.e::"char" end from q where g.dia=d and g.codigo=q.cod and g.k is null and q.k>0 and q.v>=d; get diagnostics n=row_count; end if; end if;
  perform privado.op_gn_anotar('cadastro',d,r.falha); return coalesce(r.falha,n||' completadas');
end $$;
create function privado.op_gn_limpar() returns void language sql set search_path='' as $$
  delete from privado.op_gn where dia<current_date-190; delete from privado.op_gn_dias where dia<current_date-190; delete from privado.op_gn_feitos where dia<current_date-190 $$;
-- Quando a próxima tentativa acontece (as mesmas horas do agendador, em Londres).
create function privado.op_gn_proxima(p_parte text,p_agora timestamptz) returns timestamptz language sql stable set search_path='' as $$
  select min(t) from generate_series(date_trunc('hour',p_agora),p_agora+interval '25 hours',interval '5 minutes') t,lateral(select extract(hour from t at time zone 'UTC')::int h,extract(minute from t)::int m) z
  where t>p_agora and case p_parte when 'negocios' then h in(0,1,2,10,11,12,13,22,23) and m in(5,25,45) when 'abertos' then h between 7 and 13 and m=35 end $$;

-- ===== Os sinais (um lugar só: a tela e o aviso contam igual) =====
-- regras: {valor, vezes, lote, abertos, sinais}. sim: os sinais que apareceram. de: quantos dava para conferir nesta opção (sem história ou sem os contratos em aberto, eles não contam contra nem a favor).
create function privado.op_gn_regras(p jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_object_agg(c,greatest(mn,least(mx,coalesce(case when jsonb_typeof(p->c)='number' then (p->>c)::numeric end,pd)))) from(values('valor',1000000::numeric,10000::numeric,1000000000::numeric),('vezes',3,1.1,100),('lote',10000,100,100000000),('abertos',30,1,1000),('sinais',2,1,5)) v(c,pd,mn,mx) $$;
create function privado.op_gn_sinais(g privado.op_gn,r jsonb,out sim text[],out de int) language sql immutable set search_path='' as $$
  select array_remove(array[case when g.valor>=(r->>'valor')::numeric then 'valor' end,case when g.vezes>=(r->>'vezes')::numeric then 'vezes' end,case when g.qtd/g.neg>=(r->>'lote')::numeric then 'lote' end,
    case when abs(g.ab-g.ab_antes)>=50000 and abs(g.ab-g.ab_antes)>=greatest(g.ab_antes,1)*(r->>'abertos')::numeric/100 then 'abertos' end,case when g.qtd>=50000 and g.qtd>g.ab_antes then 'giro' end],null),
    2+(g.vezes is not null)::int+(g.ab is not null and g.ab_antes is not null)::int+(g.ab_antes is not null)::int $$;

-- ===== O que a tela chama =====
-- Um pregão inteiro: as opções que se destacaram, o resumo por ação e a situação da fonte. Nada é buscado fora aqui.
create function public.op_grandes(p_dia date default null,p_regras jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); d date; r jsonb:=privado.op_gn_regras(p_regras); u date:=privado.op_ultimo_pregao(t0); v_itens jsonb; v_acoes jsonb; v_tot jsonb;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select max(dia) into d from privado.op_gn_feitos where detalhe and(p_dia is null or dia<=p_dia);
  select jsonb_agg(jsonb_build_object('codigo',g.codigo,'acao',g.acao,'lado',g.lado,'k',g.k::text::numeric,'venc',g.venc,'mes',case when g.venc is null then privado.op_gn_mes(g.codigo,g.dia) end,'estilo',g.estilo,'qtd',g.qtd,'neg',g.neg,'valor',round(g.valor::numeric,2),'ultimo',g.ultimo::text::numeric,'s',g.s::text::numeric,'sv',g.sv,'vezes',round(g.vezes::numeric,1),
      'ab_antes',g.ab_antes,'ab',g.ab,'cob',g.cob,'trav',g.trav,'descob',g.descob,'tit',g.tit,'lan',g.lan,'sim',z.sim,'de',z.de) order by g.valor desc) into v_itens from privado.op_gn g,lateral privado.op_gn_sinais(g,r) z where g.dia=d;
  with f as(select dia from privado.op_gn_feitos where dia<d and linhas>0 order by dia desc limit 21),n as(select count(*) q from f),
  m as(select raiz,percentile_cont(.5) within group(order by qc+qp) v from privado.op_gn_dias join f using(dia) group by raiz having count(*)>=5),
  a as(select x.acao,x.vc,x.vp,x.qc,x.qp,case when n.q>=10 then (x.qc+x.qp)/nullif(m.v,0) end vezes from n,privado.op_gn_dias x left join m using(raiz) where x.dia=d)
  select(select jsonb_agg(jsonb_build_object('acao',acao,'vc',round(vc::numeric),'vp',round(vp::numeric),'qc',qc,'qp',qp,'vezes',round(vezes::numeric,1)) order by vc+vp desc) from(select * from a where vc+vp>=100000 order by vc+vp desc limit 60) q),
    (select jsonb_build_object('vc',round(sum(vc)::numeric),'vp',round(sum(vp)::numeric),'qc',sum(qc),'qp',sum(qp)) from a) into v_acoes,v_tot;
  return jsonb_build_object('agora',t0,'dia',d,'ultimo',u,'regras',r,'itens',coalesce(v_itens,'[]'),'acoes',coalesce(v_acoes,'[]'),'total',v_tot,'selic',(select valor from public.inv_indices where serie=11 order by dia desc limit 1),
    'dias',(select coalesce(jsonb_agg(dia order by dia desc),'[]') from(select dia from privado.op_gn_feitos where detalhe order by dia desc limit 60) q),
    'historia',(select count(*) from privado.op_gn_feitos where dia<d and linhas>0),
    'falta',case when d is distinct from u then jsonb_build_object('erro',(select erro from privado.op_gn_busca where parte='negocios'),'em',(select tentado_em from privado.op_gn_busca where parte='negocios'),'proxima',privado.op_gn_proxima('negocios',t0)) end,
    'abertos',jsonb_build_object('tem',exists(select 1 from privado.op_gn where dia=d and ab is not null and ab_antes is not null),'erro',(select erro from privado.op_gn_busca where parte='abertos'),'em',(select tentado_em from privado.op_gn_busca where parte='abertos'),'proxima',privado.op_gn_proxima('abertos',t0)));
end $$;
-- O que a ação fez 5, 10 e 21 pregões depois. Um caso por ação, lado e pregão. Salto acima de 40% fica de fora (costuma ser desdobramento, e o arquivo não ajusta).
create function public.op_grandes_depois(p_regras jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb:=privado.op_gn_regras(p_regras); v_r jsonb;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  with f as(select dia,row_number() over(order by dia) n from privado.op_gn_feitos where linhas>0),
  c as(select distinct on(g.dia,g.acao,g.lado) g.dia,g.acao,g.raiz,g.lado,g.s,g.codigo from privado.op_gn g,lateral privado.op_gn_sinais(g,r) z where g.s>0 and cardinality(z.sim)>=(r->>'sinais')::int order by g.dia,g.acao,g.lado,g.valor desc),
  e as(select c.lado,h.p,(x.precos->c.acao->>0)::numeric/c.s::numeric-1 v from c join f on f.dia=c.dia cross join(values(5),(10),(21)) h(p) join f f2 on f2.n=f.n+h.p join privado.op_gn_dias x on x.dia=f2.dia and x.raiz=c.raiz),
  t as(select lado,p,count(*) n,count(*) filter(where v>0) subiu,round((percentile_cont(.5) within group(order by v))::numeric,4) meio from e where abs(v)<.4 group by lado,p)
  select jsonb_agg(jsonb_build_object('lado',lado,'p',p,'n',n,'subiu',subiu,'meio',meio) order by lado,p) into v_r from t;
  return jsonb_build_object('itens',coalesce(v_r,'[]'),'desde',(select min(dia) from privado.op_gn));
end $$;

-- ===== Aviso: um por dia, junto, só de ações da carteira e do Plano =====
create function privado.op_gn_avisar(p_agora timestamptz default clock_timestamp()) returns int language plpgsql set search_path='' as $$
declare d date:=(select max(dia) from privado.op_gn_feitos where detalhe); q record; c public.op_grandes_regras; r jsonb; t text; n int:=0; v_k int; l text[];
begin
  if d is distinct from privado.op_ultimo_pregao(p_agora) then return 0; end if;
  -- espera os contratos em aberto; às 9h20 de Brasília vai com o que tiver
  if not exists(select 1 from privado.op_gn where dia=d and ab is not null) and(p_agora at time zone 'America/Sao_Paulo')::time<'09:15' then return 0; end if;
  for q in select id from auth.users loop
    if exists(select 1 from public.avisos where user_id=q.id and chave='op:grandes:'||d) then continue; end if;
    select * into c from public.op_grandes_regras where user_id=q.id; if c.avisar=false then continue; end if; r:=privado.op_gn_regras(case when c.id is null then '{}' else to_jsonb(c) end);
    -- carteira: o que ainda tem quantidade (compras e bonificações menos vendas)
    l:=array(select privado.inv_codigo(a.ticker) from public.inv_ativos a where a.user_id=q.id and a.controle='cotas' and a.classe<>'cripto' and coalesce((select sum(case tipo when 'venda' then -quantidade else quantidade end) from public.inv_operacoes o where o.ativo_id=a.id and o.user_id=q.id),0)>0)||privado.inv_codigos_prev(q.id);
    if to_regclass('public.inv_aporte_escolhas') is not null then execute 'select $1||array(select privado.inv_codigo(codigo) from public.inv_aporte_escolhas where user_id=$2)' into l using l,q.id; end if;
    select string_agg(acao||': '||lado||coalesce(' a R$ '||replace(k::text::numeric::text,'.',','),'')||', '||sinais||' de '||de||' sinais',E'\n' order by o) filter(where o<=3),count(*) into t,v_k from(
      select g.acao,case g.lado when 'C' then 'direito de comprar' else 'direito de vender' end lado,g.k,cardinality(z.sim) sinais,z.de,row_number() over(order by cardinality(z.sim) desc,g.valor desc) o from(select distinct on(acao) g.* from privado.op_gn g,lateral privado.op_gn_sinais(g,r) y where g.dia=d and g.acao=any(l) and cardinality(y.sim)>=(r->>'sinais')::int order by acao,g.valor desc) h join privado.op_gn g on g.dia=h.dia and g.codigo=h.codigo,lateral privado.op_gn_sinais(g,r) z) x;
    if v_k>0 then perform privado.avisar_tela(q.id,'Grandes operações em '||v_k||case when v_k=1 then ' ação sua' else ' ações suas' end,t||case when v_k>3 then E'\n'||'e mais '||(v_k-3) else '' end,'opcoes:radar','op:grandes:'||d,p_so_sino=>not coalesce(c.celular,false)); n:=n+1; end if;
  end loop; return n;
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where(n.nspname='privado' and p.proname like 'op\_gn\_%') or(n.nspname='public' and p.proname in('op_grandes','op_grandes_depois'))
    loop execute format('revoke all on function %s from public,anon,authenticated',f); end loop; end $$;
grant execute on function public.op_grandes(date,jsonb),public.op_grandes_depois(jsonb) to authenticated;

-- Horas em Londres (Brasília + 3): os negócios a partir das 19h e, se faltar, de manhã; os contratos em aberto de madrugada e de manhã; os pregões passados de madrugada, um a cada 10 minutos.
select cron.schedule('opcoes-grandes-negocios','5,25,45 0-2,10-13,22,23 * * *',$c$set statement_timeout='100s'; select privado.op_gn_negocios()$c$);
select cron.schedule('opcoes-grandes-abertos','35 7-13 * * *',$c$set statement_timeout='100s'; select privado.op_gn_abertos_ler()$c$);
select cron.schedule('opcoes-grandes-passado','2-52/10 3-6 * * *',$c$set statement_timeout='100s'; select privado.op_gn_passado()$c$);
select cron.schedule('opcoes-grandes-grade','3-59/8 1-5,11 * * *',$c$set statement_timeout='20s'; select privado.op_gn_grade()$c$);
select cron.schedule('opcoes-grandes-cadastro','15 2,11 * * *',$c$set statement_timeout='100s'; select privado.op_gn_cadastro()$c$);
select cron.schedule('opcoes-grandes-aviso','20 11,12 * * *','select privado.op_gn_avisar()');
select cron.schedule('opcoes-grandes-limpeza','57 6 * * *','select privado.op_gn_limpar()');
