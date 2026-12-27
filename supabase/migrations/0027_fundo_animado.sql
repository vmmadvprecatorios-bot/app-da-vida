-- Fundo animado do Vidro (26/12/2026), como no SAGA: qual efeito, a intensidade e a velocidade. Nasce parado.
alter table public.preferencias add column if not exists efeito text not null default 'nenhum' check(efeito in('nenhum','brasas','rede','circuito','chuva','estrelas','galaxia','constelacao'));
alter table public.preferencias add column if not exists forca smallint not null default 1 check(forca between 1 and 3);
alter table public.preferencias add column if not exists ritmo smallint not null default 1 check(ritmo between 1 and 3);
