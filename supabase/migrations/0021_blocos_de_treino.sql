-- Blocos de treino que se alternam por data (26/12/2026). treino_fichas.bloco: a que bloco a ficha pertence (vazio = vale sempre).
-- preferencias.treino_blocos: {"inicio":"AAAA-MM-DD","semanas":4,"ordem":["A","B"]}; nulo = sem troca automática. A regra fica em src/regras.ts.
alter table public.treino_fichas add column if not exists bloco text check(bloco is null or length(btrim(bloco)) between 1 and 30);
alter table public.preferencias add column if not exists treino_blocos jsonb check(treino_blocos is null or(jsonb_typeof(treino_blocos)='object' and length(treino_blocos::text)<=1000));
