-- Investimentos: cada importação da B3 fica anotada (quando, arquivos, quantas linhas e o que mexeu) e pode ser desfeita.
-- lote: a importação que trouxe a linha. Linha antiga, digitada à mão ou gravada por um aparelho com o app antigo fica com nulo e continua valendo.
-- Sem chave estrangeira de propósito: o lote é só uma etiqueta, e a falta dele nunca pode fazer o banco recusar uma compra ou um provento que esperava na fila.
create table public.inv_importacoes(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,em timestamptz not null default now(),arquivos jsonb not null default '[]' check(jsonb_typeof(arquivos)='array'),linhas int not null default 0 check(linhas>=0),fez jsonb not null default '{}' check(jsonb_typeof(fez)='object' and pg_column_size(fez)<=1000000),unique(id,user_id));
create index inv_importacoes_dono on public.inv_importacoes(user_id,em);
alter table public.inv_importacoes enable row level security;
revoke all on public.inv_importacoes from anon;
grant select,insert,update,delete on public.inv_importacoes to authenticated;
create policy dono on public.inv_importacoes for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- era: como a linha veio da planilha, quando a pessoa editou depois (importar o mesmo arquivo de novo não traz a linha outra vez)
alter table public.inv_operacoes add column lote uuid, add column era text check(length(era)<=200);
alter table public.inv_proventos add column lote uuid, add column era text check(length(era)<=200);
-- setor escolhido à mão; nulo: vale o da bolsa
alter table public.inv_ativos add column setor text check(length(setor) between 1 and 60);
-- Recomeçar do zero apaga também a lista de importações. Parte da versão da 0035: esta migração entra no banco depois da 0033, 0034 e 0035.
create or replace function public.inv_recomecar(p_confirma text) returns int language plpgsql security invoker set search_path='' as $$
declare v_uid uuid:=auth.uid(); n int;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_confirma is distinct from 'APAGAR' then raise exception 'Falta confirmar.'; end if;
  select count(*) into n from public.inv_ativos where user_id=v_uid;
  delete from public.inv_anuncios_marcas where user_id=v_uid;
  delete from public.inv_operacoes where user_id=v_uid; delete from public.inv_movimentos where user_id=v_uid; delete from public.inv_precos where user_id=v_uid;
  delete from public.inv_proventos where user_id=v_uid; delete from public.inv_patrimonio where user_id=v_uid; delete from public.inv_ativos where user_id=v_uid; delete from public.inv_instituicoes where user_id=v_uid;
  delete from public.inv_importacoes where user_id=v_uid;
  return n;
end $$;
revoke all on function public.inv_recomecar(text) from public,anon; grant execute on function public.inv_recomecar(text) to authenticated;
