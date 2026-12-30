-- Notícias do mercado: só título, fonte, hora e link das manchetes que os próprios sites oferecem em RSS. O texto da matéria nunca é lido, guardado nem mostrado.
-- Quem busca é o banco, uma vez para o app inteiro: cada fonte de 20 em 20 minutos; a de cada empresa, de 2 em 2 horas e só com o código dela (nada da pessoa sai daqui).
-- Fontes: Agência Brasil (uso livre com crédito), Banco Central, InfoMoney e Google Notícias (uso pessoal, não comercial). Positiva ou negativa é conta da tela, pelo título.
create table privado.mer_noticias(id text primary key check(id ~ '^[a-z]{2,8}(:[A-Z0-9]{4,7})?$'),grupo text not null check(grupo in('brasil','mundo','bolsa','cripto','juros','empresas')),quem text not null,url text not null check(url ~ '^https://'),ordem int not null default 100,
  dados jsonb,buscado_em timestamptz,tentado_em timestamptz,repetir_em timestamptz,erro text,visto_em timestamptz not null default now());
insert into privado.mer_noticias(id,grupo,quem,url,ordem) values
  ('agencia','brasil','a Agência Brasil','https://agenciabrasil.ebc.com.br/rss/economia/feed.xml',1),
  ('fora','mundo','a Agência Brasil','https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml',2),
  ('info','brasil','o InfoMoney','https://www.infomoney.com.br/feed/',3),
  ('bc','brasil','o Banco Central','https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias?ano=',4),
  ('gbolsa','bolsa','o Google Notícias','https://news.google.com/rss/search?q=ibovespa%20when%3A2d&hl=pt-BR&gl=BR&ceid=BR:pt-419',5),
  ('gcripto','cripto','o Google Notícias','https://news.google.com/rss/search?q=(bitcoin%20OR%20criptomoedas)%20when%3A2d&hl=pt-BR&gl=BR&ceid=BR:pt-419',6),
  ('gjuros','juros','o Google Notícias','https://news.google.com/rss/search?q=(selic%20OR%20copom%20OR%20%22juros%20futuros%22)%20when%3A3d&hl=pt-BR&gl=BR&ceid=BR:pt-419',7),
  ('gmundo','mundo','o Google Notícias','https://news.google.com/rss/search?q=(%22Fed%22%20OR%20%22Wall%20Street%22%20OR%20petr%C3%B3leo%20OR%20%22bolsas%20da%20%C3%81sia%22)%20when%3A2d&hl=pt-BR&gl=BR&ceid=BR:pt-419',8);
-- Como a imprensa chama as empresas mais negociadas (fato público). Sem nome aqui, a busca é só pelo código.
create table privado.mer_noticias_nomes(raiz text primary key check(raiz ~ '^[A-Z0-9]{4}$'),nome text not null check(nome ~ '^[A-Za-zÀ-ú0-9& ]{2,40}$'));
insert into privado.mer_noticias_nomes select split_part(x,'=',1),split_part(x,'=',2) from unnest(string_to_array('PETR=Petrobras,VALE=Vale,ITUB=Itaú,ITSA=Itaúsa,BBDC=Bradesco,BBAS=Banco do Brasil,SANB=Santander Brasil,BPAC=BTG Pactual,B3SA=B3,ABEV=Ambev,WEGE=WEG,ELET=Eletrobras,AXIA=Axia Energia,CMIG=Cemig,CPLE=Copel,TAEE=Taesa,EGIE=Engie Brasil,EQTL=Equatorial,CPFE=CPFL,ENEV=Eneva,SBSP=Sabesp,SAPR=Sanepar,CSMG=Copasa,BBSE=BB Seguridade,CXSE=Caixa Seguridade,PSSA=Porto Seguro,VIVT=Telefônica Brasil,TIMS=TIM Brasil,SUZB=Suzano,KLBN=Klabin,GGBR=Gerdau,CSNA=CSN,USIM=Usiminas,PRIO=PRIO,VBBR=Vibra Energia,UGPA=Ultrapar,CSAN=Cosan,RAIZ=Raízen,MGLU=Magazine Luiza,LREN=Lojas Renner,ASAI=Assaí,JBSS=JBS,MBRF=MBRF,RENT=Localiza,RDOR=Rede D Or,HAPV=Hapvida,FLRY=Fleury,RADL=RD Saúde,HYPE=Hypera,CYRE=Cyrela,MRVE=MRV,EMBR=Embraer,EMBJ=Embraer,AZUL=Azul,TOTS=Totvs,RAIL=Rumo Logística,MOTV=Motiva,MULT=Multiplan,ALOS=Allos,ISAE=ISA Energia',',')) x;
do $$ declare t text; begin foreach t in array array['mer_noticias','mer_noticias_nomes'] loop execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- Texto de uma parte do RSS: sem CDATA, sem marca de página e com os acentos escritos em código já trocados. O &amp; é o último, para nada virar marca de página de novo.
create function privado.mer_noticia_texto(p text) returns text language plpgsql immutable set search_path='' as $$
declare v text:=p; m text[]; n int:=0;
begin
  v:=regexp_replace(replace(replace(coalesce(v,''),'<![CDATA[',''),']]>',''),'<[^>]*>','','g'); v:=replace(v,'&amp;#','&#');
  while n<40 loop m:=regexp_match(v,'&#(x?)([0-9a-fA-F]{2,6});'); exit when m is null; n:=n+1;
    v:=replace(v,'&#'||m[1]||m[2]||';',case when m[1]='' and m[2] ~ '^[0-9]+$' and m[2]::int between 32 and 65535 and m[2]::int not between 55296 and 57343 then chr(m[2]::int) when m[1]='x' and length(m[2])<=4 and ('x'||lpad(m[2],8,'0'))::bit(32)::int between 32 and 55295 then chr(('x'||lpad(m[2],8,'0'))::bit(32)::int) else ' ' end); end loop;
  v:=replace(replace(replace(replace(replace(replace(v,'&nbsp;',' '),'&quot;','"'),'&apos;',''''),'&lt;','<'),'&gt;','>'),'&amp;','&');
  return btrim(regexp_replace(v,'[\s\u00a0]+',' ','g'));
end $$;
-- Tira do RSS (ou do Atom, do Banco Central) até 30 manchetes: [título, fonte, hora, link]. Link que não é https fica de fora.
create function privado.mer_noticias_ler(p_corpo text,p_quem text,t0 timestamptz) returns jsonb language plpgsql set search_path='' as $$
declare v text; l jsonb:='[]'; t text; f text; h timestamptz; u text; n int:=0;
begin
  for v in select x from regexp_split_to_table(p_corpo,'<(?:item|entry)[ >]') with ordinality a(x,i) where i>1 order by i loop
    exit when n>=30; t:=privado.mer_noticia_texto(substring(v from '<title[^>]*?>(.*?)</title>'));
    u:=btrim(coalesce(privado.mer_noticia_texto(substring(v from '<link>(.*?)</link>')),'')); if u='' then u:=coalesce(replace(substring(v from '<link[^>]*?href="([^"]*?)"'),'&amp;','&'),''); end if;
    u:=regexp_replace(u,'^(https://[^/]+)/{2,}','\1/');
    f:=privado.mer_noticia_texto(substring(v from '<source[^>]*?>(.*?)</source>')); if f='' then f:=p_quem; elsif right(t,length(f)+3)=' - '||f then t:=left(t,length(t)-length(f)-3); end if;
    begin h:=coalesce(substring(v from '<pubDate>(.*?)</pubDate>'),substring(v from '<published>(.*?)</published>'),substring(v from '<updated>(.*?)</updated>'))::timestamptz; exception when others then h:=null; end;
    if length(t)<12 or u !~ '^https://[A-Za-z0-9.-]+(/|$)' or length(u)>1200 or h is null or h<t0-interval '30 days' or h>t0+interval '1 hour' then continue; end if;
    n:=n+1; l:=l||jsonb_build_array(jsonb_build_object('t',left(t,240),'f',left(f,60),'h',h,'u',u));
  end loop;
  return l;
end $$;

-- O que a tela chama, com os códigos da bolsa que ela quer ver (no máximo 20). Uma parte de cada vez: 'faltam' pede para chamar de novo.
create function public.mer_noticias(p_codigos text[] default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); k privado.mer_noticias; r privado.mer_resposta; x jsonb; l text[]; v_faltam int:=0; v_ocupado boolean; v_quem text; v_hora int; v_google timestamptz; v_url text;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(u) into l from(select distinct u from unnest(p_codigos) u where u ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$' limit 20) s;
  v_ocupado:=not pg_try_advisory_xact_lock(hashtext('mer_noticias'));
  if not v_ocupado then
    insert into privado.mer_noticias as n(id,grupo,quem,url) select 'emp:'||u,'empresas','o Google Notícias','https://news.google.com/rss/search?q=(%22'||u||'%22'||coalesce('%20OR%20'||extensions.urlencode('"'||(select nome from privado.mer_noticias_nomes where raiz=left(u,4))||'" ações'),'')||')%20when%3A7d&hl=pt-BR&gl=BR&ceid=BR:pt-419' from unnest(l) u
      on conflict(id) do update set visto_em=t0,url=excluded.url where n.visto_em<t0-interval '1 hour' or n.url<>excluded.url;
    delete from privado.mer_noticias where grupo='empresas' and visto_em<t0-interval '10 days';
    -- o Google atende todos pelo mesmo endereço: recusou um, os outros esperam; e no máximo 90 consultas por hora para o app inteiro
    select max(repetir_em) into v_google from privado.mer_noticias where url like 'https://news.google.com/%' and erro ~ 'erro (403|429|503)' and repetir_em>t0;
    select count(*) into v_hora from privado.mer_noticias where url like 'https://news.google.com/%' and tentado_em>t0-interval '1 hour';
    for k in select * from privado.mer_noticias where grupo<>'empresas' or id=any(select 'emp:'||u from unnest(l) u) order by tentado_em is not null,ordem,tentado_em loop
      continue when case when k.erro is not null then t0<k.repetir_em when k.tentado_em is null then false else k.tentado_em>t0-case k.grupo when 'empresas' then interval '2 hours' else interval '20 minutes' end end;
      continue when k.url like 'https://news.google.com/%' and(v_google is not null or v_hora>=90);
      if clock_timestamp()-t0>interval '3 seconds' then v_faltam:=v_faltam+1; continue; end if;
      v_quem:=upper(left(k.quem,1))||substr(k.quem,2); x:=null; k.erro:=null; v_url:=k.url||case when k.id='bc' then extract(year from t0 at time zone 'America/Sao_Paulo')::text else '' end;
      perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
      r:=privado.mer_http(v_url,k.quem,2500,1500000); if k.url like 'https://news.google.com/%' then v_hora:=v_hora+1; end if;
      k.erro:=coalesce(r.falha,case when r.status<>200 then v_quem||' recusou a consulta (erro '||r.status||').' end);
      if k.erro is null then begin
        if r.corpo !~ '<(rss|feed)[ >]' then k.erro:=v_quem||' não mandou uma lista de notícias.';
        else x:=privado.mer_noticias_ler(r.corpo,regexp_replace(k.quem,'^[oa] ',''),t0); end if;
      exception when others then x:=null; k.erro:='A resposta d'||k.quem||' veio de um jeito que o app não entende.'; end; end if;
      if k.erro ~ 'erro (403|429|503)' and k.url like 'https://news.google.com/%' then v_google:=t0; end if;
      -- falhou: as manchetes que já tinham vindo continuam, com o motivo
      update privado.mer_noticias z set tentado_em=t0,dados=coalesce(x,z.dados),buscado_em=case when x is null then z.buscado_em else t0 end,erro=case when x is null then k.erro end,repetir_em=case when x is null then t0+make_interval(secs=>greatest(300,least(21600,coalesce(r.espera,1800)))) end where z.id=k.id;
    end loop;
  end if;
  return jsonb_build_object('ocupado',v_ocupado,'faltam',v_faltam,'agora',t0,'fontes',(select jsonb_agg(jsonb_build_object('id',z.id,'grupo',z.grupo,'quem',z.quem,'codigo',nullif(split_part(z.id,':',2),''),'em',z.buscado_em,'erro',z.erro,'itens',coalesce(z.dados,'[]'::jsonb)) order by z.ordem,z.id) from privado.mer_noticias z where z.grupo<>'empresas' or z.id=any(select 'emp:'||u from unnest(l) u)));
end $$;
revoke all on function privado.mer_noticia_texto(text),privado.mer_noticias_ler(text,text,timestamptz),public.mer_noticias(text[]) from public,anon,authenticated;
grant execute on function public.mer_noticias(text[]) to authenticated;
