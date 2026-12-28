-- Dólar digital: o preço de USDT e USDC em dólar, para o quadro do Mercado dizer quanto cada uma se afasta de 1 dólar. Só duas linhas na lista da 0046
-- (mesma busca, mesma pausa, no máximo de 5 em 5 minutos; de hora em hora no fim de semana). Sem ela o quadro funciona: a conta é feita pelo dólar comercial.
insert into privado.mer_mundo(codigo,nome,simbolo,moeda,un) values('USDT','USDT em dólar','USDT-USD','USD','USD'),('USDC','USDC em dólar','USDC-USD','USD','USD') on conflict do nothing;
