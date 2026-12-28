-- Ligação automática com corretoras e bancos pelo Pluggy Passport (uso pessoal, grátis, só leitura). Primeira parte: guardar o acesso, ligar uma conta e ler o que ela traz.
-- O acesso (código e chave) fica no cofre do banco e nunca volta para a tela. Quem fala com o Pluggy é o banco, nunca o navegador. O app só lê: nada aqui compra, vende ou transfere.
-- O que chega fica guardado como veio (privado.lig_dados), sem mexer na carteira.
create table privado.lig_acesso(user_id uuid primary key references auth.users on delete cascade,segredo uuid not null,fim text not null,token text,token_ate timestamptz,gravado_em timestamptz not null default now());
create table privado.lig_dados(user_id uuid not null references auth.users on delete cascade,item_id uuid not null,investimentos jsonb not null default '[]',movimentos jsonb not null default '{}',em timestamptz not null default now(),primary key(user_id,item_id));
do $$ declare t text; begin foreach t in array array['lig_acesso','lig_dados'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;
create table public.lig_contas(user_id uuid not null references auth.users on delete cascade,item_id uuid not null,nome text not null,situacao text,atualizado_em timestamptz,lido_em timestamptz,itens int not null default 0,erro text,criado_em timestamptz not null default now(),primary key(user_id,item_id));
alter table public.lig_contas enable row level security;
revoke all on public.lig_contas from public,anon,authenticated;
grant select on public.lig_contas to authenticated;
create policy dono on public.lig_contas for select to authenticated using(user_id=(select auth.uid()));

-- Apagou o acesso (ou a pessoa saiu do app): a chave sai do cofre junto.
create function privado.lig_acesso_sai() returns trigger language plpgsql security definer set search_path='' as $$ begin delete from vault.secrets where id=old.segredo; return null; end $$;
create trigger lig_acesso_sai after delete on privado.lig_acesso for each row execute function privado.lig_acesso_sai();

-- Um pedido ao Pluggy. Só para o endereço dele, com tempo e tamanho limitados. O erro nunca leva a chave.
create function privado.lig_http(p_caminho text,p_token text default null,p_corpo text default null) returns jsonb language plpgsql set search_path='' as $$
declare r extensions.http_response; f text; j jsonb;
begin
  begin
    perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS','1500'); perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','5000');
    select * into r from extensions.http((case when p_corpo is null then 'GET' else 'POST' end,'https://api.pluggy.ai/'||p_caminho,case when p_token is not null then array[extensions.http_header('X-API-KEY',p_token)] end,case when p_corpo is not null then 'application/json' end,p_corpo)::extensions.http_request);
  exception when others then f:=case when sqlerrm ~* 'timed? ?out' then 'O Pluggy demorou demais para responder. Tente de novo.' else 'Não consegui falar com o Pluggy agora. Tente de novo em alguns minutos.' end; end;
  perform extensions.http_reset_curlopt();
  if f is not null then return jsonb_build_object('falha',f,'status',0); end if;
  if exists(select 1 from unnest(r.headers) h where lower(h.field)='location') then return jsonb_build_object('falha','O Pluggy mandou para outro endereço e a resposta foi recusada.','status',r.status); end if;
  if r.status=429 then return jsonb_build_object('falha','O Pluggy pediu para esperar: consultas demais (erro 429). Tente de novo mais tarde.','status',429); end if;
  if r.status>=500 then return jsonb_build_object('falha','O Pluggy está com problema agora (erro '||r.status||').','status',r.status); end if;
  if octet_length(coalesce(r.content,''))>4000000 then return jsonb_build_object('falha','O Pluggy mandou uma resposta grande demais, que foi recusada.','status',r.status); end if;
  begin j:=nullif(r.content,'')::jsonb; exception when others then return jsonb_build_object('falha','O Pluggy respondeu de um jeito que o app não entende (erro '||r.status||').','status',r.status); end;
  if r.status not between 200 and 299 then return jsonb_build_object('falha','O Pluggy recusou o pedido (erro '||r.status||').','status',r.status); end if;
  return jsonb_build_object('status',r.status,'corpo',j);
end $$;
-- Troca o código e a chave por uma senha provisória, que vale 2 horas (usa por 100 minutos).
create function privado.lig_token(p_uid uuid,p_novo boolean default false,out token text,out falha text) language plpgsql set search_path='' as $$
declare a privado.lig_acesso; s jsonb; r jsonb;
begin
  select * into a from privado.lig_acesso where user_id=p_uid for update;
  if not found then falha:='Falta guardar o acesso do Pluggy.'; return; end if;
  if not p_novo and a.token is not null and a.token_ate>now() then token:=a.token; return; end if;
  select decrypted_secret::jsonb into s from vault.decrypted_secrets where id=a.segredo;
  r:=privado.lig_http('auth',null,jsonb_build_object('clientId',s->>'id','clientSecret',s->>'chave')::text);
  falha:=case when (r->>'status')::int in(400,401,403) then 'O Pluggy não aceitou mais o acesso guardado (erro '||(r->>'status')||'). Gere uma chave nova lá e guarde aqui.' else r->>'falha' end;
  if falha is not null then return; end if;
  token:=r#>>'{corpo,apiKey}'; if token is null then falha:='O Pluggy respondeu sem liberar a entrada.'; return; end if;
  update privado.lig_acesso set token=lig_token.token,token_ate=now()+interval '100 minutes' where user_id=p_uid;
end $$;
create function privado.lig_pedir(p_uid uuid,p_caminho text) returns jsonb language plpgsql set search_path='' as $$
declare t record; r jsonb;
begin
  select * into t from privado.lig_token(p_uid); if t.falha is not null then return jsonb_build_object('falha',t.falha,'status',0); end if;
  r:=privado.lig_http(p_caminho,t.token);
  if (r->>'status')::int in(401,403) then
    select * into t from privado.lig_token(p_uid,true); if t.falha is not null then return jsonb_build_object('falha',t.falha,'status',0); end if;
    r:=privado.lig_http(p_caminho,t.token);
  end if;
  return r;
end $$;

-- ===== O que a tela chama =====
-- Confere o acesso no Pluggy antes de guardar. Vazio nos dois: apaga o acesso e o que foi lido.
create function public.lig_acesso_gravar(p_id text,p_chave text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); i text:=lower(btrim(coalesce(p_id,''))); k text:=btrim(coalesce(p_chave,'')); r jsonb; s uuid; c text;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if i='' and k='' then delete from privado.lig_acesso where user_id=v_uid; delete from privado.lig_dados where user_id=v_uid; delete from public.lig_contas where user_id=v_uid; return jsonb_build_object('erro',null); end if;
  if i !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return jsonb_build_object('erro','O Client ID não está completo. Copie de novo, sem espaços.'); end if;
  if length(k) not between 16 and 300 or k !~ '^[A-Za-z0-9._~+/=-]+$' then return jsonb_build_object('erro','O Client Secret não está completo. Copie de novo, sem espaços.'); end if;
  r:=privado.lig_http('auth',null,jsonb_build_object('clientId',i,'clientSecret',k)::text);
  if (r->>'status')::int in(400,401,403) then return jsonb_build_object('erro','O Pluggy não aceitou este acesso (erro '||(r->>'status')||'). Confira se o Client ID e o Client Secret são do mesmo acesso.'); end if;
  if r->>'falha' is not null then return jsonb_build_object('erro',r->>'falha'); end if;
  if r#>>'{corpo,apiKey}' is null then return jsonb_build_object('erro','O Pluggy respondeu sem liberar a entrada.'); end if;
  c:=jsonb_build_object('id',i,'chave',k)::text;
  select segredo into s from privado.lig_acesso where user_id=v_uid for update;
  if s is null then s:=vault.create_secret(c,'pluggy_'||v_uid,'App da Vida: acesso do Pluggy'); else perform vault.update_secret(s,c); end if;
  insert into privado.lig_acesso(user_id,segredo,fim,token,token_ate) values(v_uid,s,right(i,4),r#>>'{corpo,apiKey}',now()+interval '100 minutes')
    on conflict(user_id) do update set fim=excluded.fim,token=excluded.token,token_ate=excluded.token_ate,gravado_em=now();
  return jsonb_build_object('erro',null);
end $$;
create function public.lig_situacao() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('fim',(select fim from privado.lig_acesso where user_id=auth.uid()),'contas',coalesce((select jsonb_agg(jsonb_build_object('id',item_id,'nome',nome,'situacao',situacao,'atualizado_em',atualizado_em,'lido_em',lido_em,'itens',itens,'erro',erro) order by criado_em) from public.lig_contas where user_id=auth.uid()),'[]'::jsonb)) $$;
-- Lê uma conta: a situação dela e os investimentos, página por página. Uma leitura com falha não apaga a anterior.
create function public.lig_ler(p_item text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_item uuid; i jsonb; r jsonb; l jsonb:='[]'; n int:=1; t int:=1; e text;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if lower(btrim(coalesce(p_item,''))) !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return jsonb_build_object('erro','O código da conexão não está completo. Copie de novo, sem espaços.'); end if;
  v_item:=btrim(p_item)::uuid;
  if not exists(select 1 from public.lig_contas where user_id=v_uid and item_id=v_item) and (select count(*) from public.lig_contas where user_id=v_uid)>=10 then return jsonb_build_object('erro','Já há 10 contas ligadas.'); end if;
  i:=privado.lig_pedir(v_uid,'items/'||v_item); e:=i->>'falha';
  if (i->>'status')::int in(400,404) then return jsonb_build_object('erro','O Pluggy não conhece este código. Use o que aparece em Conexões na API, com a situação Disponível na API.'); end if;
  while e is null and n<=t and n<=10 loop
    r:=privado.lig_pedir(v_uid,'investments?itemId='||v_item||'&pageSize=500&page='||n); e:=r->>'falha';
    if e is null then l:=l||coalesce(r#>'{corpo,results}','[]'); t:=least(coalesce((r#>>'{corpo,totalPages}')::int,1),10); n:=n+1; end if;
  end loop;
  if e is not null then update public.lig_contas set erro=e where user_id=v_uid and item_id=v_item; return jsonb_build_object('erro',e); end if;
  insert into privado.lig_dados as d(user_id,item_id,investimentos) values(v_uid,v_item,l) on conflict(user_id,item_id) do update set investimentos=excluded.investimentos,em=now();
  insert into public.lig_contas(user_id,item_id,nome,situacao,atualizado_em,lido_em,itens) values(v_uid,v_item,left(coalesce(i#>>'{corpo,connector,name}','Conta ligada'),80),i#>>'{corpo,status}',(i#>>'{corpo,lastUpdatedAt}')::timestamptz,now(),jsonb_array_length(l))
    on conflict(user_id,item_id) do update set nome=excluded.nome,situacao=excluded.situacao,atualizado_em=excluded.atualizado_em,lido_em=excluded.lido_em,itens=excluded.itens,erro=null;
  return jsonb_build_object('erro',null,'itens',jsonb_array_length(l));
end $$;
create function public.lig_tirar(p_item uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  delete from privado.lig_dados where user_id=auth.uid() and item_id=p_item; delete from public.lig_contas where user_id=auth.uid() and item_id=p_item;
end $$;
revoke all on function privado.lig_acesso_sai(),privado.lig_http(text,text,text),privado.lig_token(uuid,boolean),privado.lig_pedir(uuid,text) from public,anon,authenticated;
revoke all on function public.lig_acesso_gravar(text,text),public.lig_situacao(),public.lig_ler(text),public.lig_tirar(uuid) from public,anon;
grant execute on function public.lig_acesso_gravar(text,text),public.lig_situacao(),public.lig_ler(text),public.lig_tirar(uuid) to authenticated;
