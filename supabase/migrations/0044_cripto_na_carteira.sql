-- Cripto na carteira: transferência entre lugares (não é venda), valor exato em reais e moeda que trocou de código.
-- Entra no banco ANTES do app novo: a tela só manda estas colunas nos lançamentos de cripto.
-- destino_id: para onde foi. chegou: quanto chegou lá; a diferença para a quantidade é a taxa da rede, em moedas.
-- valor: o total em reais da compra ou da venda, sem a taxa. Existe porque milhões de moedas de fração de centavo, vezes um preço com 8 casas, não dão o centavo certo.
alter table public.inv_operacoes add column destino_id uuid, add column chegou numeric(20,8), add column valor numeric(16,2),
  add constraint inv_operacoes_destino foreign key(destino_id,user_id) references public.inv_instituicoes(id,user_id),
  drop constraint inv_operacoes_tipo_check, drop constraint inv_operacoes_check;
create index inv_operacoes_dest on public.inv_operacoes(destino_id,user_id) where destino_id is not null;
alter table public.inv_operacoes add constraint inv_operacoes_tipo_check check(tipo in('compra','venda','bonificacao','desdobramento','grupamento','ajuste','transferencia')),
  add constraint inv_operacoes_check check(case
    when tipo in('desdobramento','grupamento') then fator is not null and fator>1 and quantidade is null and preco is null
    when tipo='ajuste' then fator is null and quantidade is not null and quantidade>=0 and preco is null
    when tipo='transferencia' then fator is null and quantidade is not null and quantidade>0 and preco is null and custos=0 and chegou is not null and chegou>0 and chegou<=quantidade
    else fator is null and quantidade is not null and quantidade>0 and preco is not null and preco>=0 end),
  add constraint inv_operacoes_extras check((tipo='transferencia' or destino_id is null and chegou is null) and (valor is null or valor>=0 and tipo in('compra','venda')));
-- "BTC", "btcbrl" ou "BTC-BRL" viram BTC. Moeda que trocou de código, uma por uma, continua com preço pelo código novo (a mesma lista está em cotacoes.ts).
create or replace function privado.mer_moeda(p text) returns text language sql stable set search_path='' as $$
  select m.codigo from (select regexp_replace(upper(btrim(p)),'[-/ ]?BRL$','') c) x join privado.mer_pares m
    on m.codigo=x.c or m.codigo=case x.c when 'MATIC' then 'POL' when 'RNDR' then 'RENDER' end and not exists(select 1 from privado.mer_pares z where z.codigo=x.c) limit 1 $$;
revoke all on function privado.mer_moeda(text) from public,anon,authenticated;
