-- Ligação com bancos, segunda parte: contas, cartão e gastos dos últimos 12 meses. Continua só lendo: nada entra nas Finanças por aqui.
-- Do que o Pluggy manda ficam só os campos que o app usa: documento, nome e conta de quem pagou ou recebeu não são guardados.
alter table privado.lig_dados add column contas jsonb not null default '[]',add column gastos jsonb not null default '[]',add column faturas jsonb not null default '[]',add column gastos_em timestamptz,add column andando jsonb;
alter table public.lig_contas add column contas int not null default 0,add column cartoes int not null default 0,add column gastos int not null default 0,add column gastos_em timestamptz;

-- Um passo por chamada (uma página de cada vez), para caber no tempo do banco. A tela chama até "falta" ser falso. A leitura anterior só é trocada no fim.
create function public.lig_ler_gastos(p_item uuid,p_comeco boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); d privado.lig_dados; a jsonb; c jsonb; r jsonb; e text; v_prox text;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select * into d from privado.lig_dados where user_id=v_uid and item_id=p_item for update; if not found then return jsonb_build_object('erro','Ligue a conta primeiro.'); end if;
  a:=d.andando;
  if p_comeco or a is null then
    r:=privado.lig_pedir(v_uid,'accounts?itemId='||p_item); e:=r->>'falha';
    if e is null then a:=jsonb_build_object('i',0,'n',0,'gastos','[]'::jsonb,'faturas','[]'::jsonb,'contas',coalesce((select jsonb_agg(jsonb_build_object('id',x->>'id','tipo',x->>'type','subtipo',x->>'subtype','nome',coalesce(x->>'marketingName',x->>'name'),'fim',right(regexp_replace(x->>'number','\D','','g'),4),'saldo',x->'balance','moeda',x->>'currencyCode',
      'fecha',x#>>'{creditData,balanceCloseDate}','vence',x#>>'{creditData,balanceDueDate}','limite',x#>'{creditData,creditLimit}')) from jsonb_array_elements(coalesce(r#>'{corpo,results}','[]')) x),'[]')); end if;
  end if;
  while e is null and (a->>'i')::int<jsonb_array_length(a->'contas') and clock_timestamp()-t0<interval '2500 milliseconds' loop
    c:=a->'contas'->(a->>'i')::int;
    r:=privado.lig_pedir(v_uid,'v2/transactions?accountId='||(c->>'id')||'&dateFrom='||to_char(now() at time zone 'America/Sao_Paulo'-interval '12 months','YYYY-MM-DD')||coalesce('&after='||(a->>'depois'),'')); e:=r->>'falha'; exit when e is not null;
    a:=jsonb_set(a,'{gastos}',(a->'gastos')||coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',x->>'id','conta',c->>'id','data',x->>'date','descricao',coalesce(x->>'description',x->>'descriptionRaw'),'tipo',x->>'type','valor',coalesce(nullif(x->'amountInAccountCurrency','null'),x->'amount'),'moeda',x->>'currencyCode','situacao',x->>'status','categoria',x->>'category','loja',coalesce(x#>>'{merchant,name}',x#>>'{merchant,businessName}'),
      'parcela',x#>'{creditCardMetadata,installmentNumber}','parcelas',x#>'{creditCardMetadata,totalInstallments}','total',x#>'{creditCardMetadata,totalAmount}','compra',x#>>'{creditCardMetadata,purchaseDate}','fatura',x#>>'{creditCardMetadata,billId}','fatura_prevista',x#>>'{creditCardMetadata,billForecastDate}','taxa',x#>>'{creditCardMetadata,feeType}','meio',x#>>'{paymentData,paymentMethod}'))) from jsonb_array_elements(coalesce(r#>'{corpo,results}','[]')) x),'[]'));
    v_prox:=substring(r#>>'{corpo,next}' from '[?&]after=([^&]+)'); a:=jsonb_set(a,'{n}',to_jsonb((a->>'n')::int+1));
    if v_prox is not null and (a->>'n')::int<20 then a:=a||jsonb_build_object('depois',v_prox); else
      if c->>'tipo'='CREDIT' then
        r:=privado.lig_pedir(v_uid,'bills?accountId='||(c->>'id')||'&pageSize=50');
        -- sem as faturas dá para seguir: os gastos trazem a data prevista
        if r->>'falha' is null then a:=jsonb_set(a,'{faturas}',(a->'faturas')||coalesce((select jsonb_agg(jsonb_build_object('id',x->>'id','conta',c->>'id','vence',x->>'dueDate','total',x->'totalAmount')) from jsonb_array_elements(coalesce(r#>'{corpo,results}','[]')) x),'[]')); end if;
      end if;
      a:=(a-'depois')||jsonb_build_object('i',(a->>'i')::int+1,'n',0);
    end if;
  end loop;
  if e is not null then update privado.lig_dados set andando=null where user_id=v_uid and item_id=p_item; update public.lig_contas set erro=e where user_id=v_uid and item_id=p_item; return jsonb_build_object('erro',e); end if;
  if (a->>'i')::int<jsonb_array_length(a->'contas') then update privado.lig_dados set andando=a where user_id=v_uid and item_id=p_item; return jsonb_build_object('erro',null,'falta',true,'lidos',jsonb_array_length(a->'gastos')); end if;
  update privado.lig_dados set contas=a->'contas',gastos=a->'gastos',faturas=a->'faturas',gastos_em=now(),andando=null where user_id=v_uid and item_id=p_item;
  update public.lig_contas set contas=(select count(*) from jsonb_array_elements(a->'contas') x where x->>'tipo'<>'CREDIT'),cartoes=(select count(*) from jsonb_array_elements(a->'contas') x where x->>'tipo'='CREDIT'),gastos=jsonb_array_length(a->'gastos'),gastos_em=now(),erro=null where user_id=v_uid and item_id=p_item;
  return jsonb_build_object('erro',null,'falta',false,'lidos',jsonb_array_length(a->'gastos'));
end $$;
create or replace function public.lig_situacao() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('fim',(select fim from privado.lig_acesso where user_id=auth.uid()),'contas',coalesce((select jsonb_agg(jsonb_build_object('id',item_id,'nome',nome,'situacao',situacao,'atualizado_em',atualizado_em,'lido_em',lido_em,'itens',itens,'contas',contas,'cartoes',cartoes,'gastos',gastos,'gastos_em',gastos_em,'erro',erro) order by criado_em) from public.lig_contas where user_id=auth.uid()),'[]'::jsonb)) $$;
revoke all on function public.lig_ler_gastos(uuid,boolean) from public,anon; grant execute on function public.lig_ler_gastos(uuid,boolean) to authenticated;
