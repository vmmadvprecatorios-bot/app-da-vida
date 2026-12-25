-- Subir treino e dieta de um arquivo. Cada dieta usada fica guardada inteira aqui (conteudo) e pode voltar a ser usada; de treino, fica só o arquivo original.
-- conteudo da dieta: {"tipos":[...],"refeicoes":[...],"notas":[...]}. do treino: {"fichas":[ids criados]}. Só arquivo guardado: {}.
create table public.saude_planos(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,tipo text not null check(tipo in('treino','dieta')),nome text not null check(length(nome) between 1 and 120),criado_em date not null default current_date,guardado_em date,em_uso boolean not null default false,conteudo jsonb not null default '{}' check(jsonb_typeof(conteudo)='object'),arquivo text check(length(arquivo)<=300 and arquivo like user_id::text||'/%'),arquivo_nome text check(length(arquivo_nome)<=200),unique(id,user_id),check(not em_uso or tipo='dieta'));
create index on public.saude_planos(user_id,tipo);
alter table public.saude_planos enable row level security;
revoke all on public.saude_planos from anon;
grant select,insert,update,delete on public.saude_planos to authenticated;
create policy dono on public.saude_planos for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- O lugar privado passa a aceitar também Excel, Word e texto, até 15 MB. Continua fechado: só o dono alcança a própria pasta.
update storage.buckets set file_size_limit=15728640,allowed_mime_types=array['image/jpeg','application/pdf','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/csv','text/plain'] where id='arquivos';
