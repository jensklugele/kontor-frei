-- kontor:vorhanden-wenn: (rechnung.sicherung() ? 'spickzettel')
-- Kontor 3.2: Die Sicherungsdatei nimmt die Arbeitsnotizen (Tabelle rechnung.spickzettel) mit,
-- und die Wiederherstellung spielt sie wieder ein. Vorher fehlten sie in jeder Sicherung.
-- JK Soft · Jens Kutzscher, Leipzig
-- Aendert nur die beiden Funktionen, keine Daten. Aeltere Sicherungsdateien ohne diesen Teil bleiben einspielbar.

CREATE OR REPLACE FUNCTION rechnung.sicherung()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'format', 'hms-rechnung-backup', 'version', 2, 'erstellt', now(),
    'firma', (select to_jsonb(f) from rechnung.firma f where id = 1),
    'kunden', coalesce((select jsonb_agg(to_jsonb(k) order by kdnr) from rechnung.kunden k), '[]'::jsonb),
    'bausteine', coalesce((select jsonb_agg(to_jsonb(b) order by id) from rechnung.bausteine b), '[]'::jsonb),
    'rechnungen', coalesce((select jsonb_agg(to_jsonb(r) order by nr) from rechnung.rechnungen r), '[]'::jsonb),
    'protokoll', coalesce((select jsonb_agg(to_jsonb(p) order by seq) from rechnung.protokoll p), '[]'::jsonb),
    'jahresabschluss', coalesce((select jsonb_agg(to_jsonb(j) order by jahr) from rechnung.jahresabschluss j), '[]'::jsonb),
    'kontoauszuege', coalesce((select jsonb_agg(to_jsonb(a) order by id) from rechnung.kontoauszuege a), '[]'::jsonb),
    'arbeitszeit', coalesce((select jsonb_agg(to_jsonb(z) order by id) from rechnung.arbeitszeit z), '[]'::jsonb),
    'spickzettel', coalesce((select jsonb_agg(to_jsonb(s) order by id) from rechnung.spickzettel s), '[]'::jsonb))
$function$;

CREATE OR REPLACE FUNCTION rechnung.wiederherstellen(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
begin
  if p->>'format' is distinct from 'hms-rechnung-backup' then raise exception 'Keine HMS-Sicherung'; end if;
  if exists (select 1 from rechnung.rechnungen) or exists (select 1 from rechnung.protokoll) then
    raise exception 'Wiederherstellen nur in eine leere Datenbank';
  end if;
  perform set_config('rechnung.restore', 'on', true);
  insert into rechnung.firma select * from jsonb_populate_record(null::rechnung.firma, p->'firma') where p->'firma' is not null and p->'firma' <> 'null'::jsonb;
  insert into rechnung.kunden select * from jsonb_populate_recordset(null::rechnung.kunden, p->'kunden');
  insert into rechnung.bausteine select * from jsonb_populate_recordset(null::rechnung.bausteine, p->'bausteine');
  insert into rechnung.rechnungen select * from jsonb_populate_recordset(null::rechnung.rechnungen, p->'rechnungen');
  insert into rechnung.protokoll select * from jsonb_populate_recordset(null::rechnung.protokoll, p->'protokoll');
  if jsonb_typeof(p->'jahresabschluss') = 'array' then
    insert into rechnung.jahresabschluss select * from jsonb_populate_recordset(null::rechnung.jahresabschluss, p->'jahresabschluss') on conflict (jahr) do nothing;
  end if;
  if jsonb_typeof(p->'kontoauszuege') = 'array' then
    insert into rechnung.kontoauszuege select * from jsonb_populate_recordset(null::rechnung.kontoauszuege, p->'kontoauszuege') on conflict do nothing;
    perform setval('rechnung.kontoauszuege_id_seq', greatest(1, coalesce((select max(id) from rechnung.kontoauszuege), 0)));
  end if;
  if jsonb_typeof(p->'arbeitszeit') = 'array' then
    insert into rechnung.arbeitszeit select * from jsonb_populate_recordset(null::rechnung.arbeitszeit, p->'arbeitszeit') on conflict do nothing;
    perform setval('rechnung.arbeitszeit_id_seq', greatest(1, coalesce((select max(id) from rechnung.arbeitszeit), 0)));
  end if;
  if jsonb_typeof(p->'spickzettel') = 'array' and to_regclass('rechnung.spickzettel') is not null then
    insert into rechnung.spickzettel select * from jsonb_populate_recordset(null::rechnung.spickzettel, p->'spickzettel') on conflict do nothing;
    perform setval('rechnung.spickzettel_id_seq', greatest(1, coalesce((select max(id) from rechnung.spickzettel), 0)));
  end if;
  perform set_config('rechnung.restore', 'off', true);
  insert into rechnung.protokoll(aktion, details) values ('wiederhergestellt', jsonb_build_object('sicherung_vom', p->>'erstellt'));
  return rechnung.pruefen();
end $function$;
