-- kontor:nur-server
-- Kontor 3.2.28: Leistungszeitraum bei Entwürfen von unterwegs nie mehr vertauscht.
-- Bisher wurde ein fehlendes „von“ mit dem heutigen Tag gefüllt – kam nur „bis“ (in der Vergangenheit),
-- lag „bis“ vor „von“ und die Rechnung ließ sich nicht festschreiben. Jetzt: fehlendes Datum = das andere,
-- vertauschte Angaben werden getauscht. Sonst unverändert gegenüber 0003.
-- JK Soft · Jens Kutzscher, Leipzig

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
    v_nr := replace(replace(coalesce(f->>'nummernFormat','{JAHR}-{NR}'), '{JAHR}', j::text), '{NR}', n::text);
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
