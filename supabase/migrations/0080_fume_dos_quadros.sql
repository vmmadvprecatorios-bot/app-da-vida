-- Fumê dos quadros: de 0 (cheios) a 100 (bem fumê), um número só por pessoa. Nula = ainda não escolheu (o app usa 50). A RLS e as permissões da tabela preferencias já valem para a coluna.
alter table public.preferencias add column if not exists fume smallint check(fume is null or fume between 0 and 100);
