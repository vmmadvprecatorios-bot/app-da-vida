-- Metalizado por cor, como no SAGA (26/12/2026): lista das cores com o acabamento ligado. Nulo = conta que ainda não mexeu (vale a coluna metal).
alter table public.preferencias add column if not exists metal_cores text[] check(metal_cores is null or cardinality(metal_cores)<=60);
