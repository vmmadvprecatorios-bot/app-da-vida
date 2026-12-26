-- Letra em 3 tamanhos: pequena, normal e grande ("maior" virou "grande"; continua aceita por causa de aparelho com a versão antiga).
alter table public.preferencias drop constraint if exists preferencias_letra_check;
alter table public.preferencias add constraint preferencias_letra_check check (letra in ('pequena','normal','grande','maior'));
update public.preferencias set letra = 'grande' where letra = 'maior';
