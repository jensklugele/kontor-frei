-- Kontor – Meine Geräte: Jeder Rechner hat einen eigenen Zugang zur Datenbank und lässt sich einzeln sperren.
-- kontor:nur-server
-- kontor:von-hand
-- Vorher meldeten sich alle Rechner mit dem Hauptpasswort (Eigentümer der Tabellen) an. Damit war keiner einzeln auszusperren.
-- Ein Rechner darf ab jetzt nur, was Kontor zum Arbeiten braucht: keine Tabellen ändern, keine Schutzregeln abschalten, keine anderen Daten im Projekt sehen.
-- Den Schlüssel erzeugt jeder Rechner selbst. Hier steht nur der Prüfwert dazu (SCRAM-SHA-256).

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'kontor_rechner') then create role kontor_rechner nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'kontor_anmeldung') then create role kontor_anmeldung nologin noinherit connection limit 6; end if;
end $$;

create table rechnung.geraete (
  id uuid primary key default gen_random_uuid(),
  rolle text not null unique check (rolle ~ '^kontor_g_[0-9a-f]{16}$'),
  name text not null check (length(name) between 1 and 40),
  art text not null check (art in ('win','mac','linux')),
  version text not null default '',
  pruefwert text,
  status text not null default 'wartet' check (status in ('wartet','frei','gesperrt','abgelehnt')),
  angefragt_am timestamptz not null default now(),
  freigegeben_am timestamptz, freigegeben_von text,
  gesperrt_am timestamptz, gesperrt_von text,
  zuletzt_am timestamptz
);
alter table rechnung.geraete enable row level security;
revoke all on rechnung.geraete from public, anon, authenticated;

create schema if not exists kontor_anmeldung;
revoke all on schema kontor_anmeldung from public, anon, authenticated;
create table if not exists kontor_anmeldung.tresor (id int primary key default 1 check (id = 1), paket text not null, geaendert timestamptz not null default now());
alter table kontor_anmeldung.tresor enable row level security;
revoke all on kontor_anmeldung.tresor from public, anon, authenticated;
drop function if exists kontor_anmeldung.holen();

/* Sechs Ziffern zum Vergleichen: stehen am neuen und am bekannten Rechner und entstehen aus dem Prüfwert */
create function rechnung.geraet_code(p text) returns text language sql immutable set search_path = '' as $$
  select lpad(((('x' || substr(encode(sha256(convert_to(p, 'UTF8')), 'hex'), 1, 12))::bit(48)::bigint) % 1000000)::text, 6, '0') $$;

create function rechnung.geraet_name(p text) returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(left(trim(regexp_replace(coalesce(p, ''), '[<>"[:cntrl:]]', '', 'g')), 40), ''), 'Rechner') $$;

/* Wer fragt? Freigegebener Rechner oder Eigentümer der Datenbank. Sonst Fehler statt leerer Liste: Ein gesperrter Rechner darf nie glauben, es gäbe keine Rechnungen. */
create function rechnung.geraet_frei() returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if session_user = 'postgres' or exists (select 1 from rechnung.geraete where rolle = session_user and status = 'frei') then return true; end if;
  raise exception 'Dieser Rechner ist für Kontor gesperrt' using errcode = '28000';
end $$;
create function rechnung.geraet_ich() returns text language sql stable security definer set search_path = '' as $$
  select case when session_user = 'postgres' then 'Hauptzugang' else (select name from rechnung.geraete where rolle = session_user) end $$;

/* Zugang anlegen. Nur intern: prüft den Prüfwert streng, weil er in einen Befehl eingesetzt wird */
create function rechnung.geraet_rolle_anlegen(p_rolle text, p_pruefwert text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_rolle !~ '^kontor_g_[0-9a-f]{16}$' or p_pruefwert !~ '^SCRAM-SHA-256\$[0-9]{4,6}:[A-Za-z0-9+/=]{20,60}\$[A-Za-z0-9+/=]{44}:[A-Za-z0-9+/=]{44}$' then raise exception 'Ungültiger Prüfwert'; end if;
  execute format('create role %I login inherit nocreatedb nocreaterole connection limit 8 password %L', p_rolle, p_pruefwert);
  execute format('grant kontor_rechner to %I', p_rolle);
  /* Diese beiden bleiben ihm auch gesperrt: anklopfen und erfahren, woran er ist */
  execute format('grant usage on schema kontor_anmeldung to %I', p_rolle);
  execute format('grant execute on function kontor_anmeldung.melden(text) to %I', p_rolle);
end $$;

/* Einen schon verbundenen Rechner umstellen. Geht nur mit dem Hauptzugang */
create function rechnung.geraet_eintragen(p_name text, p_art text, p_version text, p_pruefwert text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r text := 'kontor_g_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16); g uuid;
begin
  if session_user <> 'postgres' then raise exception 'Das geht nur mit dem Hauptzugang'; end if;
  insert into rechnung.geraete(rolle, name, art, version, status, freigegeben_am, freigegeben_von, zuletzt_am)
    values (r, rechnung.geraet_name(p_name), p_art, left(coalesce(p_version, ''), 20), 'frei', now(), 'Hauptzugang', now()) returning id into g;
  perform rechnung.geraet_rolle_anlegen(r, p_pruefwert);
  insert into rechnung.protokoll(aktion, nr, details) values ('Rechner eingetragen', '', jsonb_build_object('name', rechnung.geraet_name(p_name), 'von', 'Hauptzugang'));
  return jsonb_build_object('id', g, 'rolle', r);
end $$;

/* Lebenszeichen. Darf auch ein gesperrter Rechner aufrufen: So erfährt er, dass er gesperrt ist */
create function kontor_anmeldung.melden(p_version text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare g rechnung.geraete;
begin
  update rechnung.geraete set zuletzt_am = case when status = 'frei' then now() else zuletzt_am end, version = case when status = 'frei' then left(coalesce(p_version, version), 20) else version end
    where rolle = session_user returning * into g;
  if g.id is null then return jsonb_build_object('status', case when session_user = 'postgres' then 'hauptzugang' else 'unbekannt' end); end if;
  return jsonb_build_object('status', g.status, 'id', g.id, 'name', g.name);
end $$;

create function rechnung.geraete_liste() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform rechnung.geraet_frei();
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'art', art, 'version', version, 'status', status, 'code', case when status = 'wartet' then rechnung.geraet_code(pruefwert) end,
    'angefragt_am', angefragt_am, 'freigegeben_am', freigegeben_am, 'freigegeben_von', freigegeben_von, 'gesperrt_am', gesperrt_am, 'gesperrt_von', gesperrt_von, 'zuletzt_am', zuletzt_am, 'ich', rolle = session_user)
    order by (status = 'wartet') desc, (status = 'frei') desc, zuletzt_am desc nulls last) from rechnung.geraete where status <> 'abgelehnt' and not (status = 'wartet' and angefragt_am < now() - interval '1 day')), '[]'::jsonb);
end $$;

create function rechnung.geraet_entscheiden(p_id uuid, p_was text, p_name text default null) returns boolean language plpgsql security definer set search_path = '' as $$
declare g rechnung.geraete; wer text;
begin
  perform rechnung.geraet_frei(); wer := rechnung.geraet_ich();
  select * into g from rechnung.geraete where id = p_id for update; if g.id is null then raise exception 'Diesen Rechner gibt es nicht'; end if;
  if p_was = 'freigeben' then
    if g.status <> 'wartet' or g.angefragt_am < now() - interval '1 day' then raise exception 'Diese Anfrage ist nicht mehr offen'; end if;
    perform rechnung.geraet_rolle_anlegen(g.rolle, g.pruefwert);
    update rechnung.geraete set status = 'frei', pruefwert = null, freigegeben_am = now(), freigegeben_von = wer where id = p_id;
  elsif p_was = 'ablehnen' then
    if g.status <> 'wartet' then raise exception 'Diese Anfrage ist nicht mehr offen'; end if;
    update rechnung.geraete set status = 'abgelehnt', pruefwert = null, gesperrt_am = now(), gesperrt_von = wer where id = p_id;
  elsif p_was = 'sperren' then
    if g.rolle = session_user then raise exception 'Den Rechner, an dem du gerade sitzt, kannst du nicht sperren'; end if;
    if g.status <> 'frei' then raise exception 'Dieser Rechner ist nicht freigegeben'; end if;
    update rechnung.geraete set status = 'gesperrt', gesperrt_am = now(), gesperrt_von = wer where id = p_id;
    execute format('revoke kontor_rechner from %I', g.rolle);
  elsif p_was = 'entsperren' then
    if g.status <> 'gesperrt' then raise exception 'Dieser Rechner ist nicht gesperrt'; end if;
    update rechnung.geraete set status = 'frei', gesperrt_am = null, gesperrt_von = null where id = p_id;
    execute format('grant kontor_rechner to %I', g.rolle);
  elsif p_was = 'umbenennen' then
    update rechnung.geraete set name = rechnung.geraet_name(p_name) where id = p_id;
  else raise exception 'Unbekannter Befehl'; end if;
  insert into rechnung.protokoll(aktion, nr, details) values ('Rechner: ' || p_was, '', jsonb_build_object('name', g.name, 'von', wer) || case when p_was = 'umbenennen' then jsonb_build_object('neu', rechnung.geraet_name(p_name)) else '{}'::jsonb end);
  return true;
end $$;

/* ---------- Anmeldung eines neuen Rechners (Kennung und Kennwort). Er darf hier nur anklopfen ---------- */
create function kontor_anmeldung.anfragen(p_name text, p_art text, p_version text, p_pruefwert text) returns uuid language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  perform pg_advisory_xact_lock(470133);
  if (select count(*) from rechnung.geraete where status = 'wartet' and angefragt_am > now() - interval '1 day') >= 5 then raise exception 'Zu viele offene Anfragen. Bitte erst an einem bekannten Rechner entscheiden'; end if;
  if p_pruefwert !~ '^SCRAM-SHA-256\$[0-9]{4,6}:[A-Za-z0-9+/=]{20,60}\$[A-Za-z0-9+/=]{44}:[A-Za-z0-9+/=]{44}$' then raise exception 'Ungültiger Prüfwert'; end if;
  insert into rechnung.geraete(rolle, name, art, version, pruefwert) values ('kontor_g_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16), rechnung.geraet_name(p_name), p_art, left(coalesce(p_version, ''), 20), p_pruefwert) returning id into g;
  return g;
end $$;
/* Das verschlüsselte Paket gibt es erst nach der Freigabe */
create function kontor_anmeldung.stand(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('status', g.status, 'rolle', case when g.status = 'frei' then g.rolle end, 'paket', case when g.status = 'frei' then (select paket from kontor_anmeldung.tresor where id = 1) end) from rechnung.geraete g where g.id = p_id), '{"status":"unbekannt"}'::jsonb) $$;

create function rechnung.anmeldung_einrichten(p_pruefwert text, p_paket text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform rechnung.geraet_frei();
  if p_pruefwert !~ '^SCRAM-SHA-256\$[0-9]{4,6}:[A-Za-z0-9+/=]{20,60}\$[A-Za-z0-9+/=]{44}:[A-Za-z0-9+/=]{44}$' then raise exception 'Ungültiger Prüfwert'; end if;
  execute format('alter role kontor_anmeldung with login password %L', p_pruefwert);
  insert into kontor_anmeldung.tresor(id, paket) values (1, p_paket) on conflict (id) do update set paket = excluded.paket, geaendert = now();
  insert into rechnung.protokoll(aktion, nr, details) values ('Anmeldung von überall eingerichtet', '', jsonb_build_object('von', rechnung.geraet_ich()));
  return true;
end $$;
create function rechnung.anmeldung_ablegen(p_paket text) returns boolean language plpgsql security definer set search_path = '' as $$
begin perform rechnung.geraet_frei(); update kontor_anmeldung.tresor set paket = p_paket, geaendert = now() where id = 1; return found; end $$;
create function rechnung.anmeldung_aus() returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform rechnung.geraet_frei(); alter role kontor_anmeldung with nologin; delete from kontor_anmeldung.tresor;
  insert into rechnung.protokoll(aktion, nr, details) values ('Anmeldung von überall ausgeschaltet', '', jsonb_build_object('von', rechnung.geraet_ich())); return true;
end $$;

/* ---------- Rechte ---------- */
revoke all on function rechnung.geraet_code(text), rechnung.geraet_name(text), rechnung.geraet_frei(), rechnung.geraet_ich(), rechnung.geraet_rolle_anlegen(text,text), rechnung.geraet_eintragen(text,text,text,text), kontor_anmeldung.melden(text),
  rechnung.geraete_liste(), rechnung.geraet_entscheiden(uuid,text,text), rechnung.anmeldung_einrichten(text,text), rechnung.anmeldung_ablegen(text), rechnung.anmeldung_aus(), kontor_anmeldung.anfragen(text,text,text,text), kontor_anmeldung.stand(uuid) from public, anon, authenticated;
grant usage on schema kontor_anmeldung to kontor_anmeldung;
grant execute on function kontor_anmeldung.anfragen(text,text,text,text), kontor_anmeldung.stand(uuid) to kontor_anmeldung;

grant usage on schema rechnung to kontor_rechner;
/* Prüfsummen (pgcrypto) */
do $$ begin if exists (select 1 from pg_namespace where nspname = 'extensions') then grant usage on schema extensions to kontor_rechner; end if; end $$;
grant select on all tables in schema rechnung to kontor_rechner;
revoke all on rechnung.geraete from kontor_rechner;
grant insert, update, delete on rechnung.rechnungen, rechnung.kunden, rechnung.bausteine, rechnung.firma, rechnung.spickzettel, rechnung.vertragsdateien, rechnung.objektakten, rechnung.kontoauszuege, rechnung.arbeitszeit to kontor_rechner;
grant insert on rechnung.protokoll, rechnung.backups to kontor_rechner;
grant insert, update on rechnung.jahresabschluss to kontor_rechner;
grant usage, select on all sequences in schema rechnung to kontor_rechner;
do $$ declare f record; t record; begin
  /* Arbeitsfunktionen ja, Zurückspielen und Verwaltung nein */
  for f in select p.oid::regprocedure::text as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'rechnung'
    and p.proname not in ('wiederherstellen','geraet_rolle_anlegen','geraet_eintragen') and p.proname !~ '^sprach_' loop execute 'grant execute on function ' || f.sig || ' to kontor_rechner'; end loop;
  revoke execute on function rechnung.wiederherstellen(jsonb) from public;
  /* Jede Tabelle: nur freigegebene Rechner. Der Schalter zum Zurückspielen hebt den GoBD-Schutz auf, deshalb ist Schreiben damit für Rechner gesperrt */
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'rechnung' and c.relkind = 'r' and c.relname <> 'geraete' loop
    execute format('alter table rechnung.%I enable row level security', t.relname);
    execute format('create policy kontor_rechner on rechnung.%I for all to kontor_rechner using ((select rechnung.geraet_frei())) with check ((select rechnung.geraet_frei()) and not rechnung.restore_aktiv())', t.relname);
  end loop;
end $$;
