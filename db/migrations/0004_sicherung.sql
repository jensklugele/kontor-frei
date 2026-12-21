-- kontor:vorhanden-wenn: to_regprocedure('rechnung.sicherung_tabelle(text)') is not null
-- kontor:nur-server
-- Kontor 2.0.6: Lesefunktion für die Server-Sicherung (nur für die Rolle kontor_sicherung)
create or replace function rechnung.sicherung_tabelle(p_name text)
returns jsonb language plpgsql security definer set search_path = rechnung, pg_temp as $$
declare r jsonb;
begin
  if p_name not in ('rechnungen','kunden','firma','protokoll','bausteine','arbeitszeit','backups','jahresabschluss','kontoauszuege','mailausgang','programm_version') then
    raise exception 'Tabelle nicht freigegeben: %', p_name;
  end if;
  execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from rechnung.%I t', p_name) into r;
  return r;
end $$;
revoke all on function rechnung.sicherung_tabelle(text) from public, anon, authenticated;
-- Rolle (Passwort nur auf dem Server in /etc/hms-mail/kontor-sicherung.json):
-- create role kontor_sicherung login connection limit 2 password '…';
-- grant usage on schema rechnung to kontor_sicherung;
-- grant execute on function rechnung.sicherung_tabelle(text), rechnung.pruefen(), rechnung.protokollieren(text,text,jsonb) to kontor_sicherung;
