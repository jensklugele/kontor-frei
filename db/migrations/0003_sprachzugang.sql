-- kontor:vorhanden-wenn: to_regprocedure('rechnung.sprach_kunden(text)') is not null
-- kontor:nur-server
-- Kontor 1.9.4: Sprachzugang von unterwegs (über den Kontor-Server und Claude)
-- Nur LESEN und ENTWÜRFE ANLEGEN. Kein Festschreiben, kein Versand – das bleibt beim Nutzer in Kontor.
-- Nur für den Server-Betrieb (Supabase/eigener PostgreSQL), nicht für den lokalen Betrieb.

create or replace function rechnung.sprach_kunden(p_suche text)
returns jsonb language sql stable security definer set search_path = rechnung, public as $$
  select coalesce(jsonb_agg(x order by x->>'name'), '[]'::jsonb) from (
    select jsonb_build_object('kdnr', k.kdnr, 'name', k.doc->>'name', 'adresse', k.doc->'adresse', 'email', k.doc->>'email', 'objekte', k.doc->'objekte') x
    from rechnung.kunden k
    where p_suche is null or p_suche = '' or k.kdnr = p_suche
       or (k.doc->>'name') ilike '%' || p_suche || '%'
       or (k.doc->>'objekte') ilike '%' || p_suche || '%'
       or (k.doc->>'verwaltung') ilike '%' || p_suche || '%'
    limit 25) s;
$$;

create or replace function rechnung.sprach_rechnungen(p_status text default null, p_kdnr text default null, p_limit int default 20)
returns jsonb language sql stable security definer set search_path = rechnung, public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select jsonb_build_object('nr', r.nr, 'status', r.status, 'datum', r.doc->>'datum', 'kdnr', r.doc->>'kdnr',
      'empfaenger', r.doc->'empfaenger'->>0, 'betreff', r.doc->>'betreff', 'objekt', r.doc->>'objekt',
      'netto', (select round(coalesce(sum((p->>'menge')::numeric * (p->>'ep')::numeric),0),2) from jsonb_array_elements(coalesce(r.doc->'positionen','[]'::jsonb)) p),
      'ust_satz', coalesce((r.doc->>'ustSatz')::numeric, 19), 'abschlag', coalesce((r.doc->>'abschlag')::boolean,false),
      'mahnstufe', jsonb_array_length(coalesce(r.doc->'mahnungen','[]'::jsonb))) x
    from rechnung.rechnungen r
    where (p_status is null or r.status = any(string_to_array(p_status, ',')))
      and (p_kdnr is null or r.doc->>'kdnr' = p_kdnr)
    order by r.created_at desc limit greatest(1, least(coalesce(p_limit,20), 100))) s;
$$;

create or replace function rechnung.sprach_rechnung(p_nr text)
returns jsonb language sql stable security definer set search_path = rechnung, public as $$
  select r.doc - 'festgeschrieben' || jsonb_build_object('status', r.status) from rechnung.rechnungen r where r.nr = p_nr;
$$;

create or replace function rechnung.sprach_entwurf(p_kdnr text, p_positionen jsonb, p_betreff text, p_objekt text default null,
  p_von date default null, p_bis date default null, p_hinweis text default null)
returns jsonb language plpgsql security definer set search_path = rechnung, public as $$
declare
  k jsonb; f jsonb; fid int; heute date := (now() at time zone 'Europe/Berlin')::date; j int; n int; v_nr text; p jsonb; d jsonb; satz numeric;
begin
  select doc into k from rechnung.kunden where kdnr = p_kdnr;
  if k is null then raise exception 'Kunde % nicht gefunden', p_kdnr; end if;
  if jsonb_typeof(p_positionen) <> 'array' or jsonb_array_length(p_positionen) not between 1 and 30 then
    raise exception 'Bitte 1 bis 30 Positionen angeben'; end if;
  for p in select * from jsonb_array_elements(p_positionen) loop
    if coalesce(trim(p->>'text'),'') = '' then raise exception 'Jede Position braucht einen Text'; end if;
    if (p->>'menge')::numeric <= 0 or abs((p->>'ep')::numeric) > 100000 then raise exception 'Menge oder Einzelpreis unplausibel: %', p; end if;
  end loop;
  if coalesce(trim(p_betreff),'') = '' then raise exception 'Bitte einen Betreff angeben'; end if;
  select id, doc into fid, f from rechnung.firma order by id limit 1 for update;
  j := extract(year from heute);
  n := coalesce((f->'naechsteNr'->>j::text)::int, 1001);
  loop
    v_nr := replace(replace(coalesce(f->>'nummernFormat','{JAHR}-{NR}'), '{JAHR}', j::text), '{NR}', n::text);
    exit when not exists (select 1 from rechnung.rechnungen r where r.nr = v_nr);
    n := n + 1;
  end loop;
  satz := case when (f->'ust'->>'neuSatz') is not null and (f->'ust'->>'neuAb') is not null and coalesce(p_bis, heute) >= (f->'ust'->>'neuAb')::date
               then (f->'ust'->>'neuSatz')::numeric else coalesce((f->'ust'->>'satz')::numeric, 19) end;
  d := jsonb_build_object('nr', v_nr, 'jahr', j, 'datum', heute, 'kdnr', p_kdnr,
    'empfaenger', coalesce(k->'adresse', jsonb_build_array(k->>'name')), 'email', coalesce(k->>'email',''),
    'objekt', coalesce(p_objekt, k->'objekte'->>0, ''), 'objektadresse', '',
    'betreff', p_betreff, 'von', coalesce(p_von, heute), 'bis', coalesce(p_bis, p_von, heute),
    'positionen', (select jsonb_agg(jsonb_build_object('text', trim(x->>'text'), 'menge', (x->>'menge')::numeric,
        'einheit', coalesce(nullif(x->>'einheit',''),'Stk.'), 'ep', round((x->>'ep')::numeric, 2))) from jsonb_array_elements(p_positionen) x),
    'status', 'entwurf', 'art', 'einzelrechnung', 'abschlag', false, 'ustSatz', satz,
    'einleitung', coalesce(f->>'einleitung',''), 'hinweis', coalesce(p_hinweis,''), 'quelle', 'Sprachzugang unterwegs');
  insert into rechnung.rechnungen(nr, doc) values (v_nr, d);
  update rechnung.firma set doc = jsonb_set(doc, array['naechsteNr', j::text], to_jsonb(n + 1), true) where id = fid;
  perform rechnung.protokollieren('Entwurf per Sprache angelegt', v_nr, jsonb_build_object('kdnr', p_kdnr, 'positionen', jsonb_array_length(p_positionen)));
  return d;
end $$;

revoke all on function rechnung.sprach_kunden(text), rechnung.sprach_rechnungen(text,text,int), rechnung.sprach_rechnung(text),
  rechnung.sprach_entwurf(text,jsonb,text,text,date,date,text) from public;

-- Eigene Rolle mit minimalen Rechten für den Kontor-Server. PASSWORT durch ein langes Zufallspasswort ersetzen
-- (z. B. python3 -c "import secrets;print(secrets.token_urlsafe(30))") und nur in /etc/hms-mail/kontor.json auf dem Server ablegen.
-- create role kontor_sprache login password 'PASSWORT' connection limit 3;
-- alter role kontor_sprache set statement_timeout = '15s';
-- grant usage on schema rechnung to kontor_sprache;
-- grant execute on function rechnung.sprach_kunden(text), rechnung.sprach_rechnungen(text,text,int), rechnung.sprach_rechnung(text),
--   rechnung.sprach_entwurf(text,jsonb,text,text,date,date,text) to kontor_sprache;
