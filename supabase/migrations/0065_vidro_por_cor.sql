-- Normal ou Vidro passa a ser de cada cor: {"azul":true,"rubi":false,"*":true}, onde "*" é a versão das cores em que a pessoa nunca mexeu. Nula = ainda não escolheu.
alter table public.preferencias add column if not exists vidro_cores jsonb check(vidro_cores is null or (jsonb_typeof(vidro_cores)='object' and length(vidro_cores::text)<=6000));
