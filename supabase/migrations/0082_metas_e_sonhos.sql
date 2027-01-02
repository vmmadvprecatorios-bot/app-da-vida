-- METAS E SONHOS (02/01/2027): metas do ano, sonhos, resumo da semana e o aviso de domingo.
-- Cada pessoa só vê o que é dela. As tabelas sobem em filas separadas no app: por isso não há ligação obrigatória (foreign key) entre elas.
-- A fotografia da semana é montada no app. Daqui sai só o aviso de domingo, sem nenhum número dentro.
create table public.metas_areas(user_id uuid not null default auth.uid() references auth.users on delete cascade,codigo text not null check(length(codigo) between 1 and 40),
  nome text not null check(length(btrim(nome)) between 1 and 40),ordem int not null default 0,ativa boolean not null default true,primary key(user_id,codigo));

create table public.metas_sonhos(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null,
  titulo text not null check(length(btrim(titulo)) between 1 and 80),porque text check(length(porque)<=600),
  -- o caminho no lugar privado arquivos, sempre dentro da pasta da própria pessoa
  foto text check(foto like user_id::text||'/metas/%' and length(foto)<=160),
  simbolo text not null default 'estrela' check(length(simbolo)<=20),area text not null default 'pessoal' check(length(area)<=40),
  -- sem ano: um dia
  ano int check(ano between 2000 and 2150),custo numeric(14,2) check(custo>=0),guardado numeric(14,2) not null default 0 check(guardado>=0),
  realizado_em date,ordem int not null default 0,criado_em timestamptz not null default now(),primary key(user_id,id));

create table public.metas(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null,ano int not null check(ano between 2000 and 2150),
  area text not null check(length(area)<=40),titulo text not null check(length(btrim(titulo)) between 1 and 80),tipo text not null check(tipo in('numero','constancia','passos','feito')),
  -- de onde o app tira o número, e nulo quando a pessoa registra
  fonte text check(length(fonte)<=20),jeito text not null default 'soma' check(jeito in('soma','medida')),unidade text check(length(unidade)<=20),
  inicial numeric(14,2) not null default 0,alvo numeric(14,2) not null default 1,por text check(por in('semana','mes')),
  inicio date not null,prazo date not null,passos jsonb not null default '[]' check(jsonb_typeof(passos)='array' and jsonb_array_length(passos)<=40),
  sonho_id uuid,feito_em date,
  -- fechamento do ano: deu certo, fica onde parou ou passou para o ano seguinte
  fecho text check(fecho in('certo','fica','passa')),veio_de uuid,ordem int not null default 0,criado_em timestamptz not null default now(),
  primary key(user_id,id),check(prazo>=inicio),check(tipo<>'constancia' or por is not null));

create table public.metas_registros(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null,meta_id uuid not null,dia date not null,
  valor numeric(14,2) not null,obs text check(length(obs)<=200),primary key(user_id,id));

create table public.metas_semanas(user_id uuid not null default auth.uid() references auth.users on delete cascade,semana date not null check(extract(isodow from semana)=1),
  foto jsonb not null check(jsonb_typeof(foto)='object' and length(foto::text)<=20000),fechada boolean not null default false,em timestamptz not null default now(),primary key(user_id,semana));
-- o texto da semana fica separado da fotografia: refazer os números nunca mexe no que a pessoa escreveu
create table public.metas_diario(user_id uuid not null default auth.uid() references auth.users on delete cascade,semana date not null check(extract(isodow from semana)=1),
  texto text not null check(length(texto)<=2000),primary key(user_id,semana));
create table public.metas_focos(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null,semana date not null check(extract(isodow from semana)=1),
  texto text not null check(length(btrim(texto)) between 1 and 80),feito boolean not null default false,ordem int not null default 0,primary key(user_id,id));
create table public.metas_anos(user_id uuid not null default auth.uid() references auth.users on delete cascade,ano int not null check(ano between 2000 and 2150),
  texto text check(length(texto)<=2000),fechado_em date,primary key(user_id,ano));
create table public.metas_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),
  aviso_hora text not null default '19:00' check(aviso_hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),primary key(user_id,id));

create index metas_registros_meta on public.metas_registros(user_id,meta_id,dia);

do $$ declare t text; begin foreach t in array array['metas_areas','metas_sonhos','metas','metas_registros','metas_semanas','metas_diario','metas_focos','metas_anos','metas_config'] loop
  execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
end loop; end $$;

-- ---------- o aviso de domingo ----------
-- assunto novo nas escolhas da pessoa (o mesmo nome em src/avisos-escolhas.ts)
alter table public.avisos_config drop constraint avisos_config_sem_sino_check,drop constraint avisos_config_sem_celular_check;
alter table public.avisos_config add constraint avisos_config_sem_sino_check check(sem_sino <@ array['contas','compromissos','lembretes','rotina','investimentos','relatorios','opcoes','mercado','semana']),
  add constraint avisos_config_sem_celular_check check(sem_celular <@ array['contas','compromissos','lembretes','rotina','investimentos','relatorios','opcoes','mercado','semana']);

create or replace function privado.aviso_assunto(p_chave text,p_destino text) returns text language sql immutable set search_path='' as $$
  select case when p_chave like 'conta:%' then 'contas' when p_chave like 'comp:%' then 'compromissos' when p_chave like 'lemb:%' then 'lembretes' when p_chave like 'rot:%' then 'rotina' when p_chave like 'rel:%' then 'relatorios' when p_chave like 'semana:%' then 'semana'
    else case split_part(coalesce(p_destino,''),':',1) when 'opcoes' then 'opcoes' when 'mercado' then 'mercado' when 'investimentos' then 'investimentos' else 'outros' end end $$;

-- um aviso por semana, na hora escolhida. A folga de 5 horas cobre uma parada do agendador (e a hora perto da meia-noite)
create function privado.lembrar_semana(p_user uuid,p_agora timestamptz) returns void language plpgsql security definer set search_path='' as $$
declare l timestamp:=p_agora at time zone 'America/Maceio'; d date:=l::date-(extract(isodow from l)::int%7); h text; q timestamp;
begin
  select aviso_hora into h from public.metas_config where user_id=p_user and id=1; q:=d+coalesce(h,'19:00')::time;
  if l<q or l>q+interval '5 hours' then return; end if;
  perform privado.avisar_tela(p_user,'O resumo da semana está pronto','Veja como foi e escolha os focos da próxima.','metas:semana','semana:'||(d-6),null,null,(d+2)::timestamp at time zone 'America/Maceio',false,p_agora);
end $$;

create or replace function privado.lembrar(p_agora timestamptz default now()) returns void language plpgsql security definer set search_path='' as $$
declare s privado.lembra_estado; l timestamp:=p_agora at time zone 'America/Maceio'; v_manha boolean; u record; c public.avisos_config; a text; v_erro text;
begin
  select * into s from privado.lembra_estado where id=1 for update skip locked; if not found then return; end if;
  v_manha:=l::time>='08:00' and l::time<'12:00' and(s.dia is null or s.dia<l::date);
  for u in select id from auth.users where banned_until is null or banned_until<=p_agora loop
    c:=privado.avisos_regras(u.id);
    foreach a in array array['contas','compromissos','lembretes','rotina','semana'] loop
      continue when a=any(c.sem_sino);
      begin
        case a when 'contas' then if v_manha then perform privado.lembrar_contas(u.id,p_agora); end if; when 'compromissos' then perform privado.lembrar_compromissos(u.id,p_agora,c.antes,v_manha);
          when 'lembretes' then perform privado.lembrar_lembretes(u.id,p_agora,v_manha); when 'semana' then perform privado.lembrar_semana(u.id,p_agora); else perform privado.lembrar_rotina(u.id,p_agora,c); end case;
      exception when others then v_erro:=a||' (código '||sqlstate||')'; end;
    end loop;
  end loop;
  update privado.lembra_estado set rodou_em=p_agora,dia=case when v_manha and v_erro is null then l::date else dia end,erro=coalesce(v_erro,erro),erro_em=case when v_erro is null then erro_em else p_agora end where id=1;
end $$;
revoke all on function privado.lembrar_semana(uuid,timestamptz) from public,anon,authenticated;
