-- Investimentos: a planilha de Posição da B3 manda na quantidade. "ajuste" põe a quantidade certa sem mexer no que foi pago
-- (desdobramento, grupamento, troca de código...); quantidade 0: o ativo saiu da carteira.
alter table public.inv_operacoes drop constraint inv_operacoes_tipo_check, drop constraint inv_operacoes_check;
alter table public.inv_operacoes add constraint inv_operacoes_tipo_check check(tipo in('compra','venda','bonificacao','desdobramento','grupamento','ajuste')),
  add constraint inv_operacoes_check check(case
    when tipo in('desdobramento','grupamento') then fator is not null and fator>1 and quantidade is null and preco is null
    when tipo='ajuste' then fator is null and quantidade is not null and quantidade>=0 and preco is null
    else fator is null and quantidade is not null and quantidade>0 and preco is not null and preco>=0 end);
-- Recomeçar os investimentos do zero: apaga só o que é da própria pessoa (as regras de cada tabela continuam valendo). As classes e metas ficam.
create function public.inv_recomecar(p_confirma text) returns int language plpgsql security invoker set search_path='' as $$
declare v_uid uuid:=auth.uid(); n int;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_confirma is distinct from 'APAGAR' then raise exception 'Falta confirmar.'; end if;
  select count(*) into n from public.inv_ativos where user_id=v_uid;
  delete from public.inv_operacoes where user_id=v_uid; delete from public.inv_movimentos where user_id=v_uid; delete from public.inv_precos where user_id=v_uid;
  delete from public.inv_proventos where user_id=v_uid; delete from public.inv_patrimonio where user_id=v_uid; delete from public.inv_ativos where user_id=v_uid; delete from public.inv_instituicoes where user_id=v_uid;
  return n;
end $$;
revoke all on function public.inv_recomecar(text) from public,anon; grant execute on function public.inv_recomecar(text) to authenticated;
