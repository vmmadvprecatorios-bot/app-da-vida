-- Como o app chama a pessoa na tela Hoje (o app agora serve a mais de uma pessoa, cada uma com os seus dados).
alter table public.preferencias add column nome text check (nome is null or char_length(nome) between 1 and 40);
