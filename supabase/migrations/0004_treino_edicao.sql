-- Treino, dieta e mobilidade editáveis pelo app. Nada é apagado.
-- A gravação do app é upsert on conflict (user_id,id): estas três só tinham a chave (id).
alter table public.dieta_refeicoes add constraint dieta_refeicoes_id_user_id_key unique(id,user_id);
alter table public.mobilidade add constraint mobilidade_id_user_id_key unique(id,user_id);
alter table public.notas_saude add constraint notas_saude_id_user_id_key unique(id,user_id);
-- Ficha criada (ou que volta para a lista) depois das outras entra na sequência empatada com a menos feita,
-- em vez de ser sugerida muitas vezes seguidas até alcançar as antigas. Não conta como treino feito.
alter table public.treino_fichas add column feitas_antes int not null default 0 check(feitas_antes>=0);
