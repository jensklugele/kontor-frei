-- kontor:nur-server
-- Kontor 3.2.53: Zugang von unterwegs.
-- 1. Entwurf: alle Platzhalter im Nummernformat ({JAHR}, {JJ}, {MONAT}, {NR}, {NR4} …). Bisher blieb {NR4} stehen,
--    und die Suche nach einer freien Nummer konnte endlos laufen.
-- 2. Notiz: Passt der Name zu mehreren Kunden, wird keiner fest eingetragen. Kontor fragt dann beim Entwurf nach.
-- Sonst unverändert gegenüber 0009 und 0010.
-- JK Soft · Jens Kutzscher, Leipzig

create or replace function rechnung.nummer_bauen(p_format text, p_jahr int, p_nr int, p_datum date)
returns text language plpgsql immutable set search_path = rechnung, public as $$
declare v text := coalesce(nullif(btrim(p_format), ''), '{JAHR}-{NR}'); m text;
begin
  if v !~ '\{NR\d?\}' then v := v || '-{NR}'; end if;   -- ohne Zähler gäbe es nur eine einzige Nummer
  v := replace(replace(replace(v, '{JAHR}', p_jahr::text), '{JJ}', right(p_jahr::text, 2)), '{MONAT}', to_char(p_datum, 'MM'));
  v := replace(v, '{NR}', p_nr::text);
  loop
    m := substring(v from '\{NR(\d)\}'); exit when m is null;
    v := replace(v, '{NR' || m || '}', lpad(p_nr::text, greatest(m::int, length(p_nr::text)), '0'));
  end loop;
  return v;
end $$;
revoke all on function rechnung.nummer_bauen(text,int,int,date) from public;

create or replace function rechnung.sprach_entwurf(p_kdnr text, p_positionen jsonb, p_betreff text, p_objekt text default null,
  p_von date default null, p_bis date default null, p_hinweis text default null)
returns jsonb language plpgsql security definer set search_path = rechnung, public as $$
declare
  k jsonb; f jsonb; fid int; heute date := (now() at time zone 'Europe/Berlin')::date; j int; n int; v_von date; v_bis date; v_nr text; p jsonb; d jsonb; satz numeric;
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
  -- Leistungszeitraum: fehlt „von“, gilt „bis“ (und umgekehrt); liegt „bis“ vor „von“, wird getauscht
  v_von := coalesce(p_von, p_bis, heute); v_bis := coalesce(p_bis, p_von, heute);
  if v_bis < v_von then v_von := least(p_von, p_bis); v_bis := greatest(p_von, p_bis); end if;
  select id, doc into fid, f from rechnung.firma order by id limit 1 for update;
  j := extract(year from heute);
  n := coalesce((f->'naechsteNr'->>j::text)::int, 1001);
  loop
    v_nr := rechnung.nummer_bauen(f->>'nummernFormat', j, n, heute);
    exit when not exists (select 1 from rechnung.rechnungen r where r.nr = v_nr);
    n := n + 1;
  end loop;
  satz := case when (f->'ust'->>'neuSatz') is not null and (f->'ust'->>'neuAb') is not null and v_bis >= (f->'ust'->>'neuAb')::date
               then (f->'ust'->>'neuSatz')::numeric else coalesce((f->'ust'->>'satz')::numeric, 19) end;
  d := jsonb_build_object('nr', v_nr, 'jahr', j, 'datum', heute, 'kdnr', p_kdnr,
    'empfaenger', coalesce(k->'adresse', jsonb_build_array(k->>'name')), 'email', coalesce(k->>'email',''),
    'objekt', coalesce(p_objekt, k->'objekte'->>0, ''), 'objektadresse', '',
    'betreff', p_betreff, 'von', v_von, 'bis', v_bis,
    'positionen', (select jsonb_agg(jsonb_build_object('text', trim(x->>'text'), 'menge', (x->>'menge')::numeric,
        'einheit', coalesce(nullif(x->>'einheit',''),'Stk.'), 'ep', round((x->>'ep')::numeric, 2))) from jsonb_array_elements(p_positionen) x),
    'status', 'entwurf', 'art', 'einzelrechnung', 'abschlag', false, 'ustSatz', satz,
    'einleitung', coalesce(f->>'einleitung',''), 'hinweis', coalesce(p_hinweis,''), 'quelle', 'Sprachzugang unterwegs');
  insert into rechnung.rechnungen(nr, doc) values (v_nr, d);
  update rechnung.firma set doc = jsonb_set(doc, array['naechsteNr', j::text], to_jsonb(n + 1), true) where id = fid;
  perform rechnung.protokollieren('Entwurf per Sprache angelegt', v_nr, jsonb_build_object('kdnr', p_kdnr, 'positionen', jsonb_array_length(p_positionen)));
  return d;
end $$;

revoke all on function rechnung.sprach_entwurf(text,jsonb,text,text,date,date,text) from public;

create or replace function rechnung.sprach_notiz(p_text text, p_kunde text default null, p_objekt text default null,
                                                 p_kdnr text default null, p_material numeric default null)
returns jsonb language plpgsql security definer set search_path = rechnung, public as $$
declare v jsonb; v_kdnr text := nullif(btrim(coalesce(p_kdnr, '')), ''); v_kunde text := btrim(coalesce(p_kunde, ''));
  v_t_nr text; v_t_name text; v_n int;
begin
  if coalesce(btrim(p_text), '') = '' then raise exception 'Die Notiz ist leer.'; end if;
  -- Kunde über die Kundennummer oder den Namen zuordnen, soweit eindeutig
  if v_kdnr is null and v_kunde <> '' then
    -- erst der genaue Name, sonst ein Teil davon – aber nur, wenn genau ein Kunde passt
    select min(k.kdnr), min(k.doc->>'name'), count(*) into v_t_nr, v_t_name, v_n from rechnung.kunden k where lower(btrim(k.doc->>'name')) = lower(v_kunde);
    if v_n = 0 then
      select min(k.kdnr), min(k.doc->>'name'), count(*) into v_t_nr, v_t_name, v_n from rechnung.kunden k where position(lower(v_kunde) in lower(k.doc->>'name')) > 0;
    end if;
    if v_n = 1 then v_kdnr := v_t_nr; v_kunde := v_t_name; end if;
  elsif v_kdnr is not null and v_kunde = '' then
    select coalesce(k.doc->>'name', '') into v_kunde from rechnung.kunden k where k.kdnr = v_kdnr;
  end if;
  insert into rechnung.spickzettel(text, kdnr, kunde, objekt, material, quelle)
    values (btrim(p_text), v_kdnr, coalesce(v_kunde, ''), btrim(coalesce(p_objekt, '')), p_material, 'unterwegs')
    returning jsonb_build_object('id', id, 'erstellt', erstellt, 'text', text, 'kdnr', kdnr, 'kunde', kunde,
      'objekt', objekt, 'material', material) into v;
  return v;
end $$;
revoke all on function rechnung.sprach_notiz(text,text,text,text,numeric) from public;
