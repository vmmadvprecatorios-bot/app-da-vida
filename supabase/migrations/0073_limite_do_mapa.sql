-- Mapa da meta: até quanto do preço de hoje um ativo pode contar de dividendo por ano. Preço que despencou faz a média de 5 anos parecer enorme, e isso costuma não se repetir.
-- Só vale para a conta do mapa: sinais, médias e a Renda mês a mês não mudam.
-- Vazio: 12% ao ano, o padrão do app.
alter table public.inv_mapa_config add teto_paga numeric check(teto_paga between 1 and 100);
