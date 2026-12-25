-- Mais escolhas de aparência que acompanham a conta, como no SAGA: tamanho da letra, metalizado, fundo do vidro e vidro mais fosco.
alter table public.preferencias
  add column letra text not null default 'normal' check (letra in ('normal','grande','maior')),
  add column metal boolean not null default false,
  add column fundo text not null default 'montanhas' check (fundo in ('montanhas','grade','liso','foto')),
  add column fosco boolean not null default false;
