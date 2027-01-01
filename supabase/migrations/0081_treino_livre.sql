-- Treino livre: montado na hora, em qualquer lugar. Os exercícios, as séries e as cargas ficam nas tabelas de sempre, numa ficha própria fora da sequência.
-- Aqui fica só o que é do dia (ordem, lugar e se valeu no lugar da ficha), os lugares e as ligações feitas à mão.
-- Sem ligação presa às fichas e aos exercícios, de propósito: o app grava estas tabelas numa fila separada, e a ordem de chegada não pode perder nada.
create table public.treino_livres(user_id uuid not null default auth.uid() references auth.users on delete cascade,dia date not null check(dia between '1900-01-01' and '2199-12-31'),
  lugar_id uuid,
  -- a ordem do dia: [{"id": exercício, "de": exercício da ficha que ele substituiu, se veio de uma}]
  itens jsonb not null default '[]' check(jsonb_typeof(itens)='array' and jsonb_array_length(itens)<=60 and length(itens::text)<=9000),
  -- a ficha que era a do dia: dela vem a dieta e, com vale = ficha, é ela que anda na sequência
  ficha_id uuid,
  vale text check(vale in('ficha','extra')),
  feito boolean not null default false,
  check(vale is distinct from 'ficha' or ficha_id is not null),
  primary key(user_id,dia));
-- Onde se treina e o que existe lá. Tirar da lista é ativo = false: os treinos feitos continuam com o nome do lugar
create table public.treino_lugares(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null,
  nome text not null check(length(btrim(nome)) between 1 and 40),
  equipamentos text[] not null default '{}' check(cardinality(equipamentos)<=30 and length(array_to_string(equipamentos,','))<=600),
  ordem int not null default 0,
  ativo boolean not null default true,
  primary key(user_id,id));
-- A pessoa disse que um exercício do treino livre é (ou não é) o mesmo de uma ficha. Sem linha, vale o nome
create table public.treino_ligacoes(user_id uuid not null default auth.uid() references auth.users on delete cascade,
  exercicio_id uuid not null,
  com_id uuid not null check(com_id<>exercicio_id),
  igual boolean not null,
  primary key(user_id,exercicio_id,com_id));
do $$ declare t text; begin foreach t in array array['treino_livres','treino_lugares','treino_ligacoes'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
end loop; end $$;
