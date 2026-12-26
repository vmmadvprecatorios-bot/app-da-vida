-- Itens de "Marcar o dia" de cada pessoa (25/12/2026). Nulo = a lista padrão do app.
-- Cada conta tem a própria rotina (ex.: Café/Pré-treino/Jantar de um, Shake/Lanche/Noite de outra).
alter table public.preferencias add column if not exists itens_dia text[]
  check (itens_dia is null or (array_length(itens_dia, 1) between 1 and 15 and array_position(itens_dia, null) is null));
