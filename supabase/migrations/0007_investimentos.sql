-- Investimentos: classes, bancos e corretoras, ativos, operações, aportes e resgates, preços por dia, proventos e o total guardado por dia.
create table public.inv_classes(user_id uuid not null default auth.uid() references auth.users on delete cascade,codigo text not null check(length(codigo) between 1 and 40),nome text not null check(length(nome) between 1 and 60),meta numeric(5,2) check(meta between 0 and 100),ordem int not null default 0,ativa boolean not null default true,primary key(user_id,codigo));
create table public.inv_instituicoes(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,nome text not null check(length(nome) between 1 and 120),unique(id,user_id));
-- controle: cotas = quantidade e preço (ações, FIIs, cripto); saldo = aportes, resgates e o saldo informado (renda fixa, fundos, conta)
create table public.inv_ativos(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,nome text not null check(length(nome) between 1 and 200),ticker text check(length(ticker) between 1 and 30),classe text not null,controle text not null check(controle in('cotas','saldo')),instituicao_id uuid,vencimento date,taxa text check(length(taxa)<=60),obs text check(length(obs)<=2000),unique(id,user_id),foreign key(user_id,classe) references public.inv_classes(user_id,codigo),foreign key(instituicao_id,user_id) references public.inv_instituicoes(id,user_id));
-- bonificação: preco = custo atribuído a cada ação recebida; desdobramento 1 para N e grupamento N para 1: fator = N
create table public.inv_operacoes(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,ativo_id uuid not null,dia date not null,tipo text not null check(tipo in('compra','venda','bonificacao','desdobramento','grupamento')),quantidade numeric(20,8),preco numeric(20,8),custos numeric(14,2) not null default 0 check(custos>=0),fator numeric(20,8),instituicao_id uuid,obs text check(length(obs)<=2000),unique(id,user_id),foreign key(ativo_id,user_id) references public.inv_ativos(id,user_id),foreign key(instituicao_id,user_id) references public.inv_instituicoes(id,user_id),
 check(case when tipo in('desdobramento','grupamento') then fator is not null and fator>1 and quantidade is null and preco is null else fator is null and quantidade is not null and quantidade>0 and preco is not null and preco>=0 end));
create table public.inv_movimentos(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,ativo_id uuid not null,dia date not null,tipo text not null check(tipo in('aporte','resgate')),valor numeric(14,2) not null check(valor>0),obs text check(length(obs)<=2000),unique(id,user_id),foreign key(ativo_id,user_id) references public.inv_ativos(id,user_id));
-- valor: preço de uma cota (controle cotas) ou o saldo inteiro (controle saldo)
create table public.inv_precos(user_id uuid not null default auth.uid() references auth.users on delete cascade,ativo_id uuid not null,dia date not null,valor numeric(20,8) not null check(valor>=0),primary key(user_id,ativo_id,dia),foreign key(ativo_id,user_id) references public.inv_ativos(id,user_id));
create table public.inv_proventos(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,ativo_id uuid not null,dia date not null,tipo text not null check(tipo in('dividendo','jcp','rendimento','juros','outros')),valor numeric(14,2) not null check(valor>0),obs text check(length(obs)<=2000),unique(id,user_id),foreign key(ativo_id,user_id) references public.inv_ativos(id,user_id));
create table public.inv_patrimonio(user_id uuid not null default auth.uid() references auth.users on delete cascade,dia date not null,total numeric(14,2) not null check(total>=0),primary key(user_id,dia));
create index inv_ativos_classe on public.inv_ativos(user_id,classe);
create index inv_ativos_inst on public.inv_ativos(instituicao_id,user_id);
create index inv_operacoes_ativo on public.inv_operacoes(ativo_id,user_id);
create index inv_operacoes_inst on public.inv_operacoes(instituicao_id,user_id);
create index inv_movimentos_ativo on public.inv_movimentos(ativo_id,user_id);
create index inv_precos_ativo on public.inv_precos(ativo_id,user_id);
create index inv_proventos_ativo on public.inv_proventos(ativo_id,user_id);
do $$ declare t text; begin
 foreach t in array array['inv_classes','inv_instituicoes','inv_ativos','inv_operacoes','inv_movimentos','inv_precos','inv_proventos','inv_patrimonio'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 end loop; end $$;
