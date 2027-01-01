-- Avisos de contas a pagar, compromissos, lembretes e rotina, e a escolha do que chega no sino e no celular.
-- Tudo nasce num agendador só, de 5 em 5 minutos, que lê o que já está guardado. Nenhum gatilho nas tabelas da pessoa: se o aviso falhar, gravar uma conta
-- ou um compromisso continua igual. Horários sempre de Maceió (o banco roda em UTC). O ciclo nunca avisa.

-- Uma linha por pessoa, criada só quando ela muda algo. Sem linha, valem os padrões daqui (privado.avisos_regras).
create table public.avisos_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),
  -- assuntos que a pessoa desligou. Desligado no sino também não vai ao celular
  sem_sino text[] not null default '{rotina}' check(sem_sino <@ array['contas','compromissos','lembretes','rotina','investimentos','relatorios','opcoes','mercado']),
  -- relatórios das empresas podem ser muitos num dia: no celular começam desligados
  sem_celular text[] not null default '{relatorios,rotina}' check(sem_celular <@ array['contas','compromissos','lembretes','rotina','investimentos','relatorios','opcoes','mercado']),
  -- minutos antes do compromisso
  antes int not null default 30 check(antes in(0,10,15,30,60,120,1440)),
  quieto boolean not null default true,
  quieto_de text not null default '22:00' check(quieto_de ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  quieto_ate text not null default '07:00' check(quieto_ate ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  -- mostrar nomes de contas, compromissos, lembretes e rotina na tela bloqueada
  nomes boolean not null default false,
  primary key(user_id,id));
alter table public.avisos_config enable row level security;
revoke all on public.avisos_config from public,anon,authenticated;
grant select,insert,update,delete on public.avisos_config to authenticated;
create policy dono on public.avisos_config for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create function privado.avisos_regras(p_user uuid) returns public.avisos_config language plpgsql stable security definer set search_path='' as $$
declare c public.avisos_config;
begin
  select * into c from public.avisos_config where user_id=p_user and id=1;
  if not found then c.user_id:=p_user; c.id:=1; c.sem_sino:='{rotina}'; c.sem_celular:='{relatorios,rotina}'; c.antes:=30; c.quieto:=true; c.quieto_de:='22:00'; c.quieto_ate:='07:00'; c.nomes:=false; end if;
  return c;
end $$;

-- De que assunto é o aviso. Assunto novo, sem chavinha, devolve "outros" e sempre passa.
create function privado.aviso_assunto(p_chave text,p_destino text) returns text language sql immutable set search_path='' as $$
  select case when p_chave like 'conta:%' then 'contas' when p_chave like 'comp:%' then 'compromissos' when p_chave like 'lemb:%' then 'lembretes' when p_chave like 'rot:%' then 'rotina' when p_chave like 'rel:%' then 'relatorios'
    else case split_part(coalesce(p_destino,''),':',1) when 'opcoes' then 'opcoes' when 'mercado' then 'mercado' when 'investimentos' then 'investimentos' else 'outros' end end $$;

-- Dentro do "não incomodar"? Devolve a hora em que ele acaba; fora dele, nulo. Começo igual ao fim = desligado.
create function privado.aviso_quieto_ate(p_de text,p_ate text,p_agora timestamptz) returns timestamptz language sql immutable set search_path='' as $$
  select case when p_de=p_ate then null when p_de::time<p_ate::time then case when h>=p_de::time and h<p_ate::time then(d+p_ate::time) at time zone 'America/Maceio' end
    when h>=p_de::time then(d+1+p_ate::time) at time zone 'America/Maceio' when h<p_ate::time then(d+p_ate::time) at time zone 'America/Maceio' end
  from(select l::time h,l::date d from(select p_agora at time zone 'America/Maceio' l) x) y $$;

-- Na fila do aparelho: até quando ainda vale enviar e, se for o caso, o texto discreto da tela bloqueada (no lugar do que está no sino).
alter table privado.push_fila add vale_ate timestamptz,add titulo text check(length(titulo) between 1 and 80),add texto text check(length(texto)<=240);

-- Como privado.avisar, com o que só os lembretes precisam. p_tela: título e texto discretos da tela bloqueada. p_evento: a hora do compromisso (se ela vem antes do
-- fim do "não incomodar", chega na hora mesmo assim). p_vale: depois disso não adianta mais enviar. p_so_sino: nunca vai ao aparelho.
-- p_saude: é da saúde, e a tela bloqueada fica discreta mesmo para quem escolheu ver os nomes.
create function privado.avisar_tela(p_user uuid,p_titulo text,p_texto text,p_destino text,p_chave text,p_tela text[] default null,p_evento timestamptz default null,p_vale timestamptz default null,p_so_sino boolean default false,p_agora timestamptz default now(),p_saude boolean default false) returns uuid
language plpgsql security definer set search_path='' as $$
declare v uuid; k text:=coalesce(nullif(btrim(p_chave),''),gen_random_uuid()::text); d text:=lower(ltrim(btrim(coalesce(p_destino,'')),'#')); c public.avisos_config; a text; q timestamptz; fora boolean:=false; celular boolean:=not p_so_sino; t text[]; dinheiro text:='(R\$|US\$|€)\s*[0-9][0-9.,]*|[0-9][0-9.,]*\s*(mil\s+)?reais';
begin
  if not exists(select 1 from auth.users where id=p_user) then return null; end if;
  if length(k)>160 then k:=left(k,120)||':'||md5(k); end if;
  if d !~ '^[a-z0-9_-]{1,40}(:[a-z0-9_-]{1,40})?$' then d:='painel'; end if;
  -- as escolhas nunca podem impedir um aviso: se a leitura falhar, vale como antes
  begin c:=privado.avisos_regras(p_user); a:=privado.aviso_assunto(k,d); fora:=a=any(c.sem_sino); celular:=celular and not fora and a<>all(c.sem_celular);
    if celular and c.quieto then q:=privado.aviso_quieto_ate(c.quieto_de,c.quieto_ate,p_agora); if q>=p_evento then q:=null; elsif q>=p_vale then celular:=false; end if; end if;
    t:=array[left(coalesce(nullif(btrim(p_titulo),''),'Aviso'),80),left(btrim(coalesce(p_texto,'')),240)];
    if p_tela is not null and(p_saude or not c.nomes) then t:=array[left(p_tela[1],80),left(p_tela[2],240)]; elsif a in('contas','compromissos','lembretes','rotina') then t:=array[left(regexp_replace(t[1],dinheiro,'(valor no app)','gi'),80),left(regexp_replace(t[2],dinheiro,'(valor no app)','gi'),240)]; else t:=null; end if;
  exception when others then t:=p_tela; update privado.push_config set erro=left(sqlerrm,300),erro_em=now() where id=1; end;
  -- desligado no sino: entra já apagado, para a chave ficar usada (ligar de novo não despeja avisos velhos) e quem chamou receber o aviso de volta como sempre
  insert into public.avisos(user_id,titulo,texto,destino,chave,apagado,lido_em) values(p_user,left(coalesce(nullif(btrim(p_titulo),''),'Aviso'),80),left(btrim(coalesce(p_texto,'')),240),d,k,fora,case when fora then now() end)
    on conflict(user_id,chave) do nothing returning id into v;
  if v is null then select id into v from public.avisos where user_id=p_user and chave=k; return v; end if;
  if not celular then return v; end if;
  begin
    insert into privado.push_fila(aparelho_id,aviso_id,proxima_em,vale_ate,titulo,texto) select id,v,coalesce(q,now()),p_vale,nullif(t[1],''),t[2] from privado.push_aparelhos where user_id=p_user;
    if found and q is null then perform privado.push_acordar(); end if;
  exception when others then
    begin update privado.push_config set erro=left(sqlerrm,300),erro_em=now() where id=1; exception when others then null; end;
  end;
  return v;
end $$;
-- A porta de sempre continua igual para quem já chama; agora respeita as escolhas da pessoa.
create or replace function privado.avisar(p_user uuid,p_titulo text,p_texto text,p_destino text,p_chave text) returns uuid language sql security definer set search_path='' as $$
  select privado.avisar_tela(p_user,p_titulo,p_texto,p_destino,p_chave) $$;

-- Igual à 0034, com duas diferenças: o que passou da hora não é mais enviado, e vale o texto discreto quando há um.
create or replace function public.push_pegar(p_segredo text,p_limite int default 50) returns jsonb language plpgsql security definer set search_path='' as $$
declare c privado.push_config; r jsonb;
begin
  if not privado.push_segredo_ok(p_segredo) then return jsonb_build_object('autorizado',false); end if;
  select * into c from privado.push_config where id=1;
  -- já lido ou apagado no app, conta sem acesso ou compromisso que já passou: não incomoda mais o aparelho
  delete from privado.push_fila f where f.situacao in('pendente','enviando') and(f.vale_ate<now() or exists(select 1 from public.avisos v where v.id=f.aviso_id and(v.lido_em is not null or v.apagado))
    or exists(select 1 from privado.push_aparelhos a join auth.users u on u.id=a.user_id where a.id=f.aparelho_id and u.banned_until>now()));
  update privado.push_fila set situacao='erro',terminado_em=now(),erro=coalesce(erro,'A função que envia não respondeu.') where situacao in('pendente','enviando') and(criado_em<now()-interval '24 hours' or(tentativas>=4 and proxima_em<=now()));
  if c.publica is null or not c.ligado then return jsonb_build_object('autorizado',true,'publica',c.publica,'itens','[]'::jsonb); end if;
  with pega as(select id from privado.push_fila where situacao in('pendente','enviando') and proxima_em<=now() order by id limit least(greatest(p_limite,0),100) for update skip locked),
    foi as(update privado.push_fila f set situacao='enviando',tentativas=f.tentativas+1,proxima_em=now()+interval '2 minutes' from pega where f.id=pega.id returning f.id,f.aparelho_id,f.aviso_id,f.titulo,f.texto)
  select jsonb_agg(jsonb_build_object('id',foi.id,'endpoint',a.endpoint,'p256dh',a.p256dh,'auth',a.auth,'aviso',foi.aviso_id,'titulo',coalesce(foi.titulo,v.titulo,'App da Vida'),
    'texto',coalesce(foi.texto,v.texto,'Teste: os avisos chegam neste aparelho.'),'destino',coalesce(v.destino,'mais:preferencias'))) into r
    from foi join privado.push_aparelhos a on a.id=foi.aparelho_id left join public.avisos v on v.id=foi.aviso_id;
  return jsonb_build_object('autorizado',true,'publica',c.publica,'privada',case when r is not null then(select decrypted_secret from vault.decrypted_secrets where name='avisar_aparelho_vapid') end,'itens',coalesce(r,'[]'::jsonb));
end $$;

-- ===== O que avisa =====
-- O que se repete cai neste dia? Mês e ano contam sempre da data original: dia 31 vira o último dia do mês curto (a mesma conta do app).
create function privado.cai_em(p_dia date,p_repete text,p_ate date,p_d date) returns boolean language sql immutable set search_path='' as $$
  select p_d>=p_dia and(p_ate is null or p_d<=p_ate) and case p_repete when 'nao' then p_d=p_dia when 'dia' then true when 'semana' then(p_d-p_dia)%7=0
    when 'mes' then p_d=(p_dia+make_interval(months=>m))::date when 'ano' then extract(month from p_d)=extract(month from p_dia) and p_d=(p_dia+make_interval(months=>m))::date else false end
  from(select((extract(year from p_d)-extract(year from p_dia))*12+extract(month from p_d)-extract(month from p_dia))::int m) x $$;
-- "Luz", "Luz e Água", "Luz, Água e mais 3"
create function privado.aviso_nomes(p text[]) returns text language sql immutable set search_path='' as $$
  select case coalesce(cardinality(p),0) when 0 then '' when 1 then left(p[1],70) when 2 then left(p[1],50)||' e '||left(p[2],50) else left(p[1],35)||', '||left(p[2],35)||' e mais '||(cardinality(p)-2) end $$;

-- Contas sem pagar que vencem num dia, só as da própria pessoa: as previstas (o mês pago tem um lançamento ligado a ela; o mês pulado não conta) e as faturas com saldo.
-- Quem usa as finanças mês a mês: as linhas de saída com dia marcado e ainda não pagas.
create function privado.contas_do_dia(p_user uuid,p_dia date) returns text[] language sql stable security definer set search_path='' as $$
  with mes as(select date_trunc('month',p_dia)::date m,exists(select 1 from public.orc_config where user_id=p_user) orc), todas as(
    select p.descricao n from public.fin_previstos p,mes where not orc and p.user_id=p_user and p.tipo='saida' and privado.cai_em(p.vence,case when p.repete then 'mes' else 'nao' end,case when p.repete then p.ate end,p_dia) and to_char(m,'YYYY-MM-DD')<>all(p.pulados)
      and not exists(select 1 from public.fin_lancamentos l where l.user_id=p_user and l.previsto_id=p.id and(not p.repete or l.previsto_mes=m))
    union all select 'Fatura '||c.nome from public.fin_contas c,mes where not orc and c.user_id=p_user and c.tipo='cartao' and c.vence is not null and p_dia=m+least(c.vence,extract(day from m+interval '1 month -1 day')::int)-1
      and coalesce((select sum(case l.tipo when 'entrada' then -l.valor else l.valor end) from public.fin_lancamentos l where l.user_id=p_user and l.conta_id=c.id and l.fatura=m and l.tipo<>'transferencia'),0)
        >coalesce((select sum(l.valor) from public.fin_lancamentos l where l.user_id=p_user and l.destino_id=c.id and l.fatura=m),0)
    union all select o.descricao from public.orc_lancamentos o,mes where orc and o.user_id=p_user and o.dia=p_dia and o.secao<>'entrada' and not o.feito)
  select coalesce(array_agg(n order by n),'{}') from todas $$;

-- 8h: um aviso só com o que vence hoje, amanhã e o que venceu ontem. Vencida não insiste nos dias seguintes.
create function privado.lembrar_contas(p_user uuid,p_agora timestamptz) returns void language plpgsql security definer set search_path='' as $$
declare h date:=(p_agora at time zone 'America/Maceio')::date; o text[]:=privado.contas_do_dia(p_user,h-1); j text[]:=privado.contas_do_dia(p_user,h); a text[]:=privado.contas_do_dia(p_user,h+1); no int:=cardinality(o); nj int:=cardinality(j); na int:=cardinality(a); t text; x text[]; y text[];
begin
  if no+nj+na=0 then return; end if;
  t:=case when nj>0 then case nj when 1 then '1 conta vence hoje' else nj||' contas vencem hoje' end when na>0 then case na when 1 then '1 conta vence amanhã' else na||' contas vencem amanhã' end
    else case no when 1 then '1 conta venceu ontem' else no||' contas venceram ontem' end end;
  x:=array_remove(array[case when nj>0 then privado.aviso_nomes(j)||'.' end,case when na>0 then case when nj>0 then 'Amanhã: ' else '' end||privado.aviso_nomes(a)||'.' end,case when no>0 then case when nj+na>0 then 'Venceu ontem: ' else '' end||privado.aviso_nomes(o)||'. Sem pagamento anotado.' end],null);
  y:=array_remove(array[case when nj>0 and na>0 then 'Mais '||na||' amanhã.' end,case when no>0 and nj+na>0 then no||case no when 1 then ' venceu' else ' venceram' end||' ontem.' end,case when no>0 then 'Sem pagamento anotado.' end,'Toque para ver.'],null);
  perform privado.avisar_tela(p_user,t,array_to_string(x,' '),'financas:pagar','conta:'||h,array[t,array_to_string(y,' ')],null,(h+1)::timestamp at time zone 'America/Maceio',false,p_agora);
end $$;

-- Compromissos com hora: tantos minutos antes, e no máximo 10 minutos depois de começar (agendador atrasado não manda aviso velho). A chave leva o dia e a hora:
-- mudou o horário, avisa o novo; apagou, pulou ou concluiu aquela data, não avisa.
create function privado.lembrar_compromissos(p_user uuid,p_agora timestamptz,p_antes int,p_manha boolean) returns void language plpgsql security definer set search_path='' as $$
declare l timestamp:=p_agora at time zone 'America/Maceio'; h date:=l::date; e record; v_ini timestamptz; n text[]; v_saude boolean; t text;
begin
  for e in select v.*,d::date cai,exists(select 1 from public.ag_tipos k where k.user_id=p_user and k.id=v.tipo_id and k.nome ~* 'sa[uú]de|m[eé]dic|consulta') saude from public.ag_eventos v,generate_series(h-1,h+1+p_antes/1440,interval '1 day') d
    where v.user_id=p_user and v.inicio is not null and v.dia<=d::date and(d::date+v.inicio::time)-make_interval(mins=>p_antes)<=l and l<=(d::date+v.inicio::time)+interval '10 minutes' and privado.cai_em(v.dia,v.repete,v.repete_ate,d::date)
      and not exists(select 1 from public.ag_datas x where x.user_id=p_user and x.evento_id=v.id and x.dia=d::date) order by d,v.inicio loop
    v_ini:=(e.cai+e.inicio::time) at time zone 'America/Maceio'; t:=case when e.cai=h then '' when e.cai=h+1 then 'amanhã ' else '' end;
    perform privado.avisar_tela(p_user,e.titulo,case when e.cai=h then 'Hoje' when e.cai=h+1 then 'Amanhã' else to_char(e.cai,'DD/MM') end||case when e.fim is null then ' às '||e.inicio else ', das '||e.inicio||' às '||e.fim end||'.'||coalesce(' '||nullif(btrim(left(e.local,120)),''),''),
      'agenda:agenda','comp:'||e.id||':'||e.cai||':'||e.inicio,array['Compromisso '||t||'às '||e.inicio,'Toque para ver qual é.'],v_ini,greatest(v_ini,p_agora)+interval '10 minutes',false,p_agora,e.saude);
  end loop;
  if not p_manha then return; end if;
  -- dia inteiro: às 8h, um aviso só
  select array_agg(v.titulo order by v.titulo) into n from public.ag_eventos v where v.user_id=p_user and v.inicio is null and v.dia<=h and privado.cai_em(v.dia,v.repete,v.repete_ate,h) and not exists(select 1 from public.ag_datas x where x.user_id=p_user and x.evento_id=v.id and x.dia=h);
  if n is null then return; end if;
  select exists(select 1 from public.ag_eventos v join public.ag_tipos k on k.user_id=p_user and k.id=v.tipo_id where v.user_id=p_user and v.inicio is null and v.dia<=h and privado.cai_em(v.dia,v.repete,v.repete_ate,h) and k.nome ~* 'sa[uú]de|m[eé]dic|consulta') into v_saude;
  t:=case cardinality(n) when 1 then '1 compromisso hoje' else cardinality(n)||' compromissos hoje' end;
  perform privado.avisar_tela(p_user,case cardinality(n) when 1 then n[1] else t end,case cardinality(n) when 1 then 'Hoje, o dia todo.' else privado.aviso_nomes(n)||'.' end,'agenda:agenda','comp:dia:'||h,array[t,'O dia todo. Toque para ver.'],null,(h+1)::timestamp at time zone 'America/Maceio',false,p_agora,v_saude);
end $$;

-- Lembretes: com hora, na hora (até 1 hora depois, se o agendador atrasar); só com o dia, juntos às 8h. Atrasado não insiste.
create function privado.lembrar_lembretes(p_user uuid,p_agora timestamptz,p_manha boolean) returns void language plpgsql security definer set search_path='' as $$
declare l timestamp:=p_agora at time zone 'America/Maceio'; h date:=l::date; e record; n text[]; t text;
begin
  for e in select * from public.ag_lembretes where user_id=p_user and feito_em is null and hora is not null and dia between h-1 and h and dia+hora::time<=l and l<=dia+hora::time+interval '60 minutes' loop
    perform privado.avisar_tela(p_user,e.texto,'Lembrete das '||e.hora||'.','agenda:lembretes','lemb:'||e.id||':'||e.dia||':'||e.hora,array['Lembrete das '||e.hora,'Toque para ver.'],p_agora,p_agora+interval '60 minutes',false,p_agora);
  end loop;
  if not p_manha then return; end if;
  select array_agg(btrim(texto) order by texto) into n from public.ag_lembretes where user_id=p_user and feito_em is null and hora is null and dia=h;
  if n is null then return; end if;
  t:=case cardinality(n) when 1 then '1 lembrete para hoje' else cardinality(n)||' lembretes para hoje' end;
  perform privado.avisar_tela(p_user,t,privado.aviso_nomes(n)||'.','agenda:lembretes','lemb:dia:'||h,array[t,'Toque para ver.'],null,(h+1)::timestamp at time zone 'America/Maceio',false,p_agora);
end $$;

-- Rotina (começa desligada): quando o bloco começa. Dentro do "não incomodar" fica só no sino (ex.: dormir).
create function privado.lembrar_rotina(p_user uuid,p_agora timestamptz,c public.avisos_config) returns void language plpgsql security definer set search_path='' as $$
declare l timestamp:=p_agora at time zone 'America/Maceio'; e record;
begin
  for e in select b.*,d::date cai from generate_series(l::date-1,l::date,interval '1 day') d join public.ag_blocos b on b.user_id=p_user and b.dia_semana=extract(isodow from d)
    where d::date+b.de::time<=l and l<=d::date+b.de::time+interval '15 minutes' and not exists(select 1 from public.ag_bloco_dias x where x.user_id=p_user and x.bloco_id=b.id and x.dia=d::date and x.situacao in('concluido','cancelado','deslocado')) loop
    perform privado.avisar_tela(p_user,e.nome,'Da rotina: das '||e.de||' às '||e.ate||'.','agenda:rotina','rot:'||e.id||':'||e.cai,array['Rotina das '||e.de,'Toque para ver.'],null,p_agora+interval '30 minutes',c.quieto and privado.aviso_quieto_ate(c.quieto_de,c.quieto_ate,p_agora) is not null,p_agora);
  end loop;
end $$;

create index ag_eventos_dia on public.ag_eventos(user_id,dia);
create index ag_lembretes_dia on public.ag_lembretes(user_id,dia) where feito_em is null;
create index ag_blocos_semana on public.ag_blocos(user_id,dia_semana);

-- O agendador: uma linha só diz quando rodou, se as 8h de hoje já foram e o último erro.
create table privado.lembra_estado(id int primary key default 1 check(id=1),dia date,rodou_em timestamptz,erro text,erro_em timestamptz);
insert into privado.lembra_estado default values;
alter table privado.lembra_estado enable row level security;
revoke all on privado.lembra_estado from public,anon,authenticated;
-- As 8h valem até o meio-dia: se o banco parou de manhã, avisa quando voltar; à tarde, não manda mais. O erro de um assunto ou de uma pessoa não atrapalha os outros.
create function privado.lembrar(p_agora timestamptz default now()) returns void language plpgsql security definer set search_path='' as $$
declare s privado.lembra_estado; l timestamp:=p_agora at time zone 'America/Maceio'; v_manha boolean; u record; c public.avisos_config; a text; v_erro text;
begin
  select * into s from privado.lembra_estado where id=1 for update skip locked; if not found then return; end if;
  v_manha:=l::time>='08:00' and l::time<'12:00' and(s.dia is null or s.dia<l::date);
  for u in select id from auth.users where banned_until is null or banned_until<=p_agora loop
    c:=privado.avisos_regras(u.id);
    foreach a in array array['contas','compromissos','lembretes','rotina'] loop
      continue when a=any(c.sem_sino);
      begin
        case a when 'contas' then if v_manha then perform privado.lembrar_contas(u.id,p_agora); end if; when 'compromissos' then perform privado.lembrar_compromissos(u.id,p_agora,c.antes,v_manha);
          when 'lembretes' then perform privado.lembrar_lembretes(u.id,p_agora,v_manha); else perform privado.lembrar_rotina(u.id,p_agora,c); end case;
      exception when others then v_erro:=a||' (código '||sqlstate||')'; end;
    end loop;
  end loop;
  update privado.lembra_estado set rodou_em=p_agora,dia=case when v_manha and v_erro is null then l::date else dia end,erro=coalesce(v_erro,erro),erro_em=case when v_erro is null then erro_em else p_agora end where id=1;
end $$;
-- Para a tela dizer se os lembretes pararam ou falharam. Nada de ninguém aqui: só a hora e o assunto.
create function public.avisos_situacao() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('rodou_em',rodou_em,'parado',coalesce(rodou_em<now()-interval '30 minutes',false),'erro',case when erro_em>now()-interval '24 hours' then erro end,'erro_em',erro_em) from privado.lembra_estado where id=1 and auth.uid() is not null $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='privado' and p.proname in('avisos_regras','aviso_assunto','aviso_quieto_ate','avisar_tela','avisar','cai_em','aviso_nomes','contas_do_dia','lembrar_contas','lembrar_compromissos','lembrar_lembretes','lembrar_rotina','lembrar') loop
    execute format('revoke all on function %s from public,anon,authenticated',f); end loop; end $$;
revoke all on function public.avisos_situacao() from public,anon; grant execute on function public.avisos_situacao() to authenticated;
revoke all on function public.push_pegar(text,int) from public,anon,authenticated; grant execute on function public.push_pegar(text,int) to service_role;

select cron.schedule('avisos-lembrar','*/5 * * * *','select privado.lembrar()');
