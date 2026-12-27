-- Avisos do app: qualquer módulo avisa a pessoa por privado.avisar(); o aviso entra no sino e, se ela ligou, chega no aparelho mesmo com o app
-- fechado (Web Push com VAPID, sem serviço pago). O banco põe na fila e chama a função avisar-aparelho, que cifra e envia.
-- Nenhuma chave aparece aqui: o segredo nasce no cofre (vault) agora e o par VAPID é criado pela própria função, na 1ª chamada "preparar".
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table public.avisos(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,quando timestamptz not null default now(),
  titulo text not null check(length(titulo) between 1 and 80),texto text not null default '' check(length(texto)<=240),destino text not null default 'painel' check(destino ~ '^[a-z0-9_-]{1,40}(:[a-z0-9_-]{1,40})?$'),
  chave text not null check(length(chave)<=160),lido_em timestamptz,apagado boolean not null default false,unique(id,user_id),unique(user_id,chave));
create index avisos_quando on public.avisos(user_id,quando desc);
alter table public.avisos enable row level security;
revoke all on public.avisos from public,anon,authenticated;
-- A pessoa lê os dela e só marca como lido ou apagado; criar e tirar de vez é só com o banco.
grant select,update(lido_em,apagado) on public.avisos to authenticated;
create policy ler on public.avisos for select to authenticated using((select auth.uid())=user_id);
create policy marcar on public.avisos for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);

-- Aparelhos ligados, fila de envio e configuração: fora do alcance do app (o endereço do aparelho é secreto).
create table privado.push_config(id int primary key default 1 check(id=1),ligado boolean not null default true,url text not null,publica text,erro text,erro_em timestamptz);
insert into privado.push_config(url) values('https://xeofdznibekjqyozasvk.supabase.co/functions/v1/avisar-aparelho');
-- Só os serviços de aviso dos navegadores: Google, Mozilla, Microsoft e Apple.
create function privado.push_endereco_ok(p text) returns boolean language sql immutable set search_path='' as $$
  select coalesce(length(p)<=1000 and p ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)/[!-~]+$',false) $$;
create table privado.push_aparelhos(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,endpoint text not null unique check(privado.push_endereco_ok(endpoint)),
  p256dh text not null check(p256dh ~ '^[A-Za-z0-9_-]{87}$'),auth text not null check(auth ~ '^[A-Za-z0-9_-]{22}$'),nome text not null check(length(nome) between 1 and 60),
  criado_em timestamptz not null default now(),ultimo_em timestamptz,erro text,erro_em timestamptz);
create index push_aparelhos_dono on privado.push_aparelhos(user_id);
create table privado.push_fila(id bigint generated always as identity primary key,aparelho_id uuid not null references privado.push_aparelhos on delete cascade,
  aviso_id uuid references public.avisos on delete cascade,situacao text not null default 'pendente' check(situacao in('pendente','enviando','enviado','erro')),
  tentativas int not null default 0,proxima_em timestamptz not null default now(),erro text,criado_em timestamptz not null default now(),terminado_em timestamptz,unique(aparelho_id,aviso_id));
create index push_fila_espera on privado.push_fila(proxima_em) where situacao in('pendente','enviando');
create index push_fila_aviso on privado.push_fila(aviso_id);
do $$ declare t text; begin foreach t in array array['push_config','push_aparelhos','push_fila'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- Segredo entre o banco e a função: nasce aqui no servidor, direto no cofre, sem ser mostrado.
do $$ begin if not exists(select 1 from vault.secrets where name='avisar_aparelho_segredo') then
  perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'avisar_aparelho_segredo','App da Vida: o banco se identifica para a função avisar-aparelho'); end if; end $$;
create function privado.push_segredo_ok(p text) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select sha256(convert_to(decrypted_secret,'UTF8'))=sha256(convert_to(p,'UTF8')) from vault.decrypted_secrets where name='avisar_aparelho_segredo'),false) $$;

-- Chama a função quando há algo na hora de enviar (ou para criar as chaves). O pedido só sai depois que o banco grava tudo. Nunca dá erro para quem chamou.
create function privado.push_acordar(p_preparar boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare c privado.push_config;
begin
  select * into c from privado.push_config where id=1;
  if not p_preparar and(not c.ligado or c.publica is null or coalesce(current_setting('vida.push_chamou',true),'')='1'
    or not exists(select 1 from privado.push_fila where situacao in('pendente','enviando') and proxima_em<=now())) then return; end if;
  perform net.http_post(url:=c.url,body:=jsonb_build_object('acao',case when p_preparar then 'preparar' else 'enviar' end),
    headers:=jsonb_build_object('Content-Type','application/json','x-vida-chave',(select decrypted_secret from vault.decrypted_secrets where name='avisar_aparelho_segredo')),timeout_milliseconds:=30000);
  perform set_config('vida.push_chamou','1',true);
exception when others then
  begin update privado.push_config set erro=left(sqlerrm,300),erro_em=now() where id=1; exception when others then null; end;
end $$;

-- A PORTA ÚNICA dos avisos. p_destino = tela do app ("mercado") ou tela e parte ("mercado:alarmes"). A mesma chave não avisa duas vezes
-- (devolve o aviso que já existe): ponha nela o que o torna único, ex.: 'mercado:alarme:<id>:2026-12-27'. Sem chave, avisa sempre.
-- O texto aparece na tela bloqueada do celular: nunca saldo, patrimônio ou outro valor da pessoa.
create function privado.avisar(p_user uuid,p_titulo text,p_texto text,p_destino text,p_chave text) returns uuid language plpgsql security definer set search_path='' as $$
declare v uuid; k text:=coalesce(nullif(btrim(p_chave),''),gen_random_uuid()::text); d text:=lower(ltrim(btrim(coalesce(p_destino,'')),'#'));
begin
  if not exists(select 1 from auth.users where id=p_user) then return null; end if;
  if length(k)>160 then k:=left(k,120)||':'||md5(k); end if;
  if d !~ '^[a-z0-9_-]{1,40}(:[a-z0-9_-]{1,40})?$' then d:='painel'; end if;
  insert into public.avisos(user_id,titulo,texto,destino,chave) values(p_user,left(coalesce(nullif(btrim(p_titulo),''),'Aviso'),80),left(btrim(coalesce(p_texto,'')),240),d,k)
    on conflict(user_id,chave) do nothing returning id into v;
  if v is null then select id into v from public.avisos where user_id=p_user and chave=k; return v; end if;
  begin
    insert into privado.push_fila(aparelho_id,aviso_id) select id,v from privado.push_aparelhos where user_id=p_user;
    if found then perform privado.push_acordar(); end if;
  exception when others then
    begin update privado.push_config set erro=left(sqlerrm,300),erro_em=now() where id=1; exception when others then null; end;
  end;
  return v;
end $$;

-- ===== O que a tela chama (cada pessoa só mexe nos aparelhos dela) =====
create function public.push_chave_publica() returns text language sql stable security definer set search_path='' as $$ select publica from privado.push_config where id=1 and ligado and auth.uid() is not null $$;
create function public.push_ligar(p_endpoint text,p_p256dh text,p_auth text,p_nome text) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v uuid;
begin
  if u is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if not privado.push_endereco_ok(p_endpoint) then raise exception 'Este navegador usa um serviço de avisos que o app não conhece. Use o Chrome, o Edge, o Firefox ou o Safari.' using errcode='22023'; end if;
  if coalesce(p_p256dh,'') !~ '^[A-Za-z0-9_-]{87}$' or coalesce(p_auth,'') !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'O navegador não entregou as chaves do aparelho. Desligue e ligue de novo.' using errcode='22023'; end if;
  -- o mesmo navegador com outra conta: passa a ser só de quem está agora
  delete from privado.push_aparelhos where endpoint=p_endpoint and user_id<>u;
  if (select count(*) from privado.push_aparelhos where user_id=u and endpoint<>p_endpoint)>=10 then raise exception 'Já há 10 aparelhos ligados. Desligue um que não usa mais.' using errcode='22023'; end if;
  insert into privado.push_aparelhos as a(user_id,endpoint,p256dh,auth,nome) values(u,p_endpoint,p_p256dh,p_auth,left(coalesce(nullif(btrim(p_nome),''),'Aparelho'),60))
    on conflict(endpoint) do update set p256dh=excluded.p256dh,auth=excluded.auth,nome=excluded.nome,erro=null,erro_em=null where a.user_id=u returning id into v;
  return v;
end $$;
create function public.push_desligar(p_id uuid) returns void language sql security definer set search_path='' as $$ delete from privado.push_aparelhos where id=p_id and user_id=auth.uid() $$;
-- Os aparelhos da pessoa, sem o endereço secreto; "teste" = como foi o último teste (10 minutos).
create function public.push_meus(p_endpoint text default null) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'nome',a.nome,'este',a.endpoint=p_endpoint,'criado_em',a.criado_em,'ultimo_em',a.ultimo_em,'erro',a.erro,'erro_em',a.erro_em,
    'teste',(select jsonb_build_object('id',f.id,'situacao',f.situacao,'erro',f.erro) from privado.push_fila f where f.aparelho_id=a.id and f.aviso_id is null and f.criado_em>now()-interval '10 minutes' order by f.id desc limit 1)) order by a.criado_em),'[]'::jsonb)
  from privado.push_aparelhos a where a.user_id=auth.uid() $$;
create function public.push_teste() returns int language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); n int;
begin
  if u is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if exists(select 1 from privado.push_fila f join privado.push_aparelhos a on a.id=f.aparelho_id where a.user_id=u and f.aviso_id is null and f.criado_em>now()-interval '10 seconds') then raise exception 'O teste acabou de sair. Espere 10 segundos.' using errcode='22023'; end if;
  insert into privado.push_fila(aparelho_id) select id from privado.push_aparelhos where user_id=u;
  get diagnostics n=row_count;
  if n=0 then raise exception 'Nenhum aparelho está ligado.' using errcode='22023'; end if;
  perform privado.push_acordar(); return n;
end $$;

-- ===== O que só a função avisar-aparelho chama (chave de serviço E o segredo do cofre) =====
-- Guarda o par VAPID uma vez só: a privada vai para o cofre e nunca é trocada (trocar desligaria todos os aparelhos).
create function public.push_vapid_guardar(p_segredo text,p_publica text,p_privada text) returns boolean language plpgsql security definer set search_path='' as $$
declare c privado.push_config; s uuid;
begin
  if not privado.push_segredo_ok(p_segredo) then raise exception 'Sem autorização.' using errcode='42501'; end if;
  select * into c from privado.push_config where id=1 for update;
  if c.publica is not null then return false; end if;
  if p_publica !~ '^[A-Za-z0-9_-]{87}$' or (p_privada::jsonb)->>'d' is null then raise exception 'Chaves em formato errado.' using errcode='22023'; end if;
  select id into s from vault.secrets where name='avisar_aparelho_vapid';
  if s is null then perform vault.create_secret(p_privada,'avisar_aparelho_vapid','App da Vida: chave privada dos avisos no aparelho'); else perform vault.update_secret(s,p_privada); end if;
  update privado.push_config set publica=p_publica,erro=null,erro_em=null where id=1;
  return true;
end $$;
-- Entrega à função o que está na hora de enviar (cada item a uma chamada só) e as chaves.
create function public.push_pegar(p_segredo text,p_limite int default 50) returns jsonb language plpgsql security definer set search_path='' as $$
declare c privado.push_config; r jsonb;
begin
  if not privado.push_segredo_ok(p_segredo) then return jsonb_build_object('autorizado',false); end if;
  select * into c from privado.push_config where id=1;
  -- já lido ou apagado no app, ou conta sem acesso: não incomoda mais o aparelho
  delete from privado.push_fila f where f.situacao in('pendente','enviando') and(exists(select 1 from public.avisos v where v.id=f.aviso_id and(v.lido_em is not null or v.apagado))
    or exists(select 1 from privado.push_aparelhos a join auth.users u on u.id=a.user_id where a.id=f.aparelho_id and u.banned_until>now()));
  update privado.push_fila set situacao='erro',terminado_em=now(),erro=coalesce(erro,'A função que envia não respondeu.') where situacao in('pendente','enviando') and(criado_em<now()-interval '24 hours' or(tentativas>=4 and proxima_em<=now()));
  if c.publica is null or not c.ligado then return jsonb_build_object('autorizado',true,'publica',c.publica,'itens','[]'::jsonb); end if;
  with pega as(select id from privado.push_fila where situacao in('pendente','enviando') and proxima_em<=now() order by id limit least(greatest(p_limite,0),100) for update skip locked),
    foi as(update privado.push_fila f set situacao='enviando',tentativas=f.tentativas+1,proxima_em=now()+interval '2 minutes' from pega where f.id=pega.id returning f.id,f.aparelho_id,f.aviso_id)
  select jsonb_agg(jsonb_build_object('id',foi.id,'endpoint',a.endpoint,'p256dh',a.p256dh,'auth',a.auth,'aviso',foi.aviso_id,'titulo',coalesce(v.titulo,'App da Vida'),
    'texto',coalesce(v.texto,'Teste: os avisos chegam neste aparelho.'),'destino',coalesce(v.destino,'mais:preferencias'))) into r
    from foi join privado.push_aparelhos a on a.id=foi.aparelho_id left join public.avisos v on v.id=foi.aviso_id;
  return jsonb_build_object('autorizado',true,'publica',c.publica,'privada',case when r is not null then(select decrypted_secret from vault.decrypted_secrets where name='avisar_aparelho_vapid') end,'itens',coalesce(r,'[]'::jsonb));
end $$;
-- Resultado de cada envio: 404/410 = o aparelho saiu, sai da lista; erro passageiro tenta de novo em 1, 5 e 15 minutos; o resto fica à vista.
create function public.push_resultado(p_segredo text,p_itens jsonb) returns void language plpgsql security definer set search_path='' as $$
declare x record; f privado.push_fila; v_erro text;
begin
  if not privado.push_segredo_ok(p_segredo) then raise exception 'Sem autorização.' using errcode='42501'; end if;
  for x in select * from jsonb_to_recordset(p_itens) as t(id bigint,status int,erro text) loop
    select * into f from privado.push_fila where id=x.id and situacao='enviando'; continue when not found;
    if x.status between 200 and 299 then
      update privado.push_fila set situacao='enviado',terminado_em=now(),erro=null where id=f.id;
      update privado.push_aparelhos set ultimo_em=now(),erro=null,erro_em=null where id=f.aparelho_id;
    elsif x.status in(404,410) then delete from privado.push_aparelhos where id=f.aparelho_id;
    else
      v_erro:=left(coalesce(nullif(x.erro,''),'O serviço de avisos recusou.')||case when x.status>0 then ' (código '||x.status||')' else '' end,300);
      if f.tentativas<4 and(x.status=0 or x.status=429 or x.status>=500) then
        update privado.push_fila set situacao='pendente',erro=v_erro,proxima_em=now()+(array[interval '1 minute',interval '5 minutes',interval '15 minutes'])[f.tentativas] where id=f.id;
      else update privado.push_fila set situacao='erro',erro=v_erro,terminado_em=now() where id=f.id; end if;
      update privado.push_aparelhos set erro=v_erro,erro_em=now() where id=f.aparelho_id;
    end if;
  end loop;
end $$;

-- Limpeza de toda madrugada: lidos e apagados com mais de 90 dias, fila terminada e o diário dos agendadores com mais de 7.
create function privado.avisos_limpar() returns void language plpgsql security definer set search_path='' as $$
begin
  delete from public.avisos where(lido_em is not null or apagado) and quando<now()-interval '90 days' and coalesce(lido_em,quando)<now()-interval '90 days';
  delete from privado.push_fila where terminado_em<now()-interval '7 days';
  begin delete from cron.job_run_details where end_time<now()-interval '7 days'; exception when others then null; end;
end $$;

revoke all on function privado.push_endereco_ok(text),privado.push_segredo_ok(text),privado.push_acordar(boolean),privado.avisar(uuid,text,text,text,text),privado.avisos_limpar() from public,anon,authenticated;
revoke all on function public.push_chave_publica(),public.push_ligar(text,text,text,text),public.push_desligar(uuid),public.push_meus(text),public.push_teste() from public,anon;
grant execute on function public.push_chave_publica(),public.push_ligar(text,text,text,text),public.push_desligar(uuid),public.push_meus(text),public.push_teste() to authenticated;
revoke all on function public.push_vapid_guardar(text,text,text),public.push_pegar(text,int),public.push_resultado(text,jsonb) from public,anon,authenticated;
grant execute on function public.push_vapid_guardar(text,text,text),public.push_pegar(text,int),public.push_resultado(text,jsonb) to service_role;

-- De minuto em minuto, só se algo ficou para trás na fila; e a limpeza às 3h40 de Maceió.
select cron.schedule('avisos-aparelho','* * * * *','select privado.push_acordar()');
select cron.schedule('avisos-limpeza','40 6 * * *','select privado.avisos_limpar()');
