-- App da Vida · Finanças: lançamentos, categorias, contas e cartões, contas a pagar e o que o app aprendeu.
-- A chave é (user_id,id): as sugestões do app (categorias, conta principal) têm id fixo e viram linha só quando usadas.
create table public.fin_categorias(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null default gen_random_uuid(),nome text not null check(length(trim(nome)) between 1 and 60),tipo text not null check(tipo in('saida','entrada')),limite numeric(14,2) check(limite>0),ordem int not null default 0,ativo boolean not null default true,primary key(user_id,id));
create table public.fin_contas(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null default gen_random_uuid(),nome text not null check(length(trim(nome)) between 1 and 60),tipo text not null check(tipo in('conta','dinheiro','cartao')),saldo_inicial numeric(14,2) not null default 0,saldo_em date,fecha int check(fecha between 1 and 31),vence int check(vence between 1 and 31),ordem int not null default 0,ativo boolean not null default true,primary key(user_id,id),check(tipo<>'cartao' or (fecha is not null and vence is not null)));
create table public.fin_previstos(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null default gen_random_uuid(),descricao text not null check(length(trim(descricao)) between 1 and 200),tipo text not null check(tipo in('saida','entrada')),valor numeric(14,2) check(valor>0),vence date not null,repete boolean not null default false,ate date,pulados text[] not null default '{}',categoria_id uuid,conta_id uuid,primary key(user_id,id),foreign key(user_id,categoria_id) references public.fin_categorias(user_id,id) on delete set null(categoria_id),foreign key(user_id,conta_id) references public.fin_contas(user_id,id) on delete set null(conta_id));
create table public.fin_lancamentos(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null default gen_random_uuid(),dia date not null,tipo text not null check(tipo in('saida','entrada','transferencia')),valor numeric(14,2) not null check(valor>0),descricao text not null check(length(trim(descricao)) between 1 and 200),categoria_id uuid,conta_id uuid,destino_id uuid,fatura date check(extract(day from fatura)=1),grupo uuid,parcela int,parcelas int,previsto_id uuid,previsto_mes date check(extract(day from previsto_mes)=1),ir_tipo text check(ir_tipo in('saude','educacao','previdencia','pensao','doacao','livro_caixa','rendimento')),arquivo text,banco_id text,criado_em timestamptz not null default now(),primary key(user_id,id),
 check((parcela is null)=(parcelas is null) and (parcelas is null or (parcelas between 2 and 72 and parcela between 1 and parcelas))),
 check(case when tipo='transferencia' then categoria_id is null and ir_tipo is null and (conta_id is null or destino_id is null or conta_id<>destino_id) else destino_id is null end),
 foreign key(user_id,categoria_id) references public.fin_categorias(user_id,id) on delete set null(categoria_id),
 foreign key(user_id,conta_id) references public.fin_contas(user_id,id) on delete set null(conta_id),
 foreign key(user_id,destino_id) references public.fin_contas(user_id,id) on delete set null(destino_id),
 foreign key(user_id,previsto_id) references public.fin_previstos(user_id,id) on delete set null(previsto_id));
create index fin_lancamentos_dia on public.fin_lancamentos(user_id,dia);
create index fin_lancamentos_categoria on public.fin_lancamentos(user_id,categoria_id);
create index fin_lancamentos_conta on public.fin_lancamentos(user_id,conta_id);
create index fin_lancamentos_destino on public.fin_lancamentos(user_id,destino_id);
-- a mesma conta do mês não é paga duas vezes e a mesma linha do extrato não entra duas vezes
create unique index fin_lancamentos_previsto on public.fin_lancamentos(user_id,previsto_id,previsto_mes) where previsto_id is not null;
create unique index fin_lancamentos_banco on public.fin_lancamentos(user_id,conta_id,banco_id) where banco_id is not null;
create index fin_previstos_categoria on public.fin_previstos(user_id,categoria_id);
create index fin_previstos_conta on public.fin_previstos(user_id,conta_id);
create table public.fin_aprendidas(user_id uuid not null default auth.uid() references auth.users on delete cascade,chave text not null check(length(chave) between 1 and 120),tipo text not null check(tipo in('saida','entrada')),categoria_id uuid not null,primary key(user_id,chave,tipo),foreign key(user_id,categoria_id) references public.fin_categorias(user_id,id) on delete cascade);
create index fin_aprendidas_categoria on public.fin_aprendidas(user_id,categoria_id);
do $$ declare t text; begin
 foreach t in array array['fin_categorias','fin_contas','fin_previstos','fin_lancamentos','fin_aprendidas'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 end loop; end $$;
