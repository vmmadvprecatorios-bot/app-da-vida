-- O cartão ligado pelo Pluggy lança sozinho nas Finanças. O banco lê o Pluggy a cada 6 horas; o app, ao abrir, transforma o que é novo em lançamento.
-- vistos: o que já foi lançado um dia. Se a pessoa apagou um deles, ele não volta. O lançamento usa o mesmo código do Pluggy, então nunca entra duas vezes.
create table public.lig_cartoes(user_id uuid not null default auth.uid() references auth.users on delete cascade,conta text not null check(length(conta) between 1 and 80),fin_conta uuid not null,ligado boolean not null default true,vistos jsonb not null default '[]' check(jsonb_typeof(vistos)='array' and pg_column_size(vistos)<=1000000),lido_em timestamptz,primary key(user_id,conta),
  foreign key(user_id,fin_conta) references public.fin_contas(user_id,id) on delete cascade);
alter table public.lig_cartoes enable row level security;
revoke all on public.lig_cartoes from public,anon,authenticated;
grant select,insert,update,delete on public.lig_cartoes to authenticated;
create policy dono on public.lig_cartoes for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- Só os cartões, com os gastos e as faturas. p_desde: nada mudou depois disso, volta vazio.
create function public.lig_gastos_cartao(p_desde timestamptz default null) returns jsonb language sql stable security definer set search_path='' as $$
  select case when count(*)=0 then null else jsonb_agg(jsonb_build_object('conta',c->>'id','nome',c->>'nome','fim',c->>'fim','em',d.gastos_em,
    'gastos',coalesce((select jsonb_agg(g-'conta') from jsonb_array_elements(d.gastos) g where g->>'conta'=c->>'id'),'[]'::jsonb),
    'faturas',coalesce((select jsonb_agg(f-'conta') from jsonb_array_elements(d.faturas) f where f->>'conta'=c->>'id'),'[]'::jsonb))) end
  from privado.lig_dados d,jsonb_array_elements(d.contas) c where d.user_id=auth.uid() and c->>'tipo'='CREDIT' and d.gastos_em is not null and(p_desde is null or d.gastos_em>p_desde) $$;

-- Agendador: lê de novo cada conta, uma por vez, como se fosse a própria pessoa. Falha fica anotada na conta e a leitura anterior continua valendo.
create function privado.lig_rodada() returns void language plpgsql set search_path='' as $$
declare c record; r jsonb; i int;
begin
  for c in select user_id,item_id from public.lig_contas order by lido_em nulls first limit 40 loop
    begin
      perform set_config('request.jwt.claims',jsonb_build_object('sub',c.user_id,'role','authenticated')::text,true);
      r:=public.lig_ler(c.item_id::text);
      if r->>'erro' is null then
        r:=public.lig_ler_gastos(c.item_id,true); i:=0;
        while r->>'erro' is null and (r->>'falta')::boolean and i<80 loop r:=public.lig_ler_gastos(c.item_id); i:=i+1; end loop;
      end if;
    exception when others then update public.lig_contas set erro='A leitura automática falhou: '||left(sqlerrm,150) where user_id=c.user_id and item_id=c.item_id; end;
  end loop;
  perform set_config('request.jwt.claims','',true);
end $$;
revoke all on function privado.lig_rodada() from public,anon,authenticated;
revoke all on function public.lig_gastos_cartao(timestamptz) from public,anon; grant execute on function public.lig_gastos_cartao(timestamptz) to authenticated;
select cron.schedule('ligacoes-leitura','17 */6 * * *',$c$set statement_timeout='300s'; select privado.lig_rodada()$c$);
