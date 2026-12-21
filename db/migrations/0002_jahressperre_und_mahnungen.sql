-- kontor:vorhanden-wenn: to_regprocedure('rechnung.jahre_abschliessen()') is not null and 'mahnungen' = any(rechnung.statusfelder())
-- Kontor 1.9.1: automatische Jahressperre (31.01., ab 01.02. 00:00 Uhr Berlin), Jahresabschluss, Mahnungen
-- Wird von Kontor beim Start automatisch eingespielt, falls sie fehlt. Hier nur zur Dokumentation.
create or replace function rechnung.jahr_stichtag(p_jahr int) returns timestamptz language sql stable as $$ select make_timestamptz(p_jahr + 1, 2, 1, 0, 0, 0, 'Europe/Berlin') $$;
create or replace function rechnung.jahr_gesperrt(p_jahr int) returns boolean language sql stable as $$ select p_jahr is not null and now() >= rechnung.jahr_stichtag(p_jahr) $$;
create or replace function rechnung.belegjahr(d jsonb) returns int language sql immutable as $$ select case when d->>'datum' ~ '^\d{4}-' then substr(d->>'datum', 1, 4)::int end $$;
create table if not exists rechnung.jahresabschluss (jahr int primary key, gesperrt_ab timestamptz not null, erfasst_am timestamptz not null default now(), art text not null default 'automatisch', anzahl int not null, belege_hash text not null, datei text, datei_sha256 text, datei_bytes bigint, datei_am timestamptz);
alter table rechnung.jahresabschluss enable row level security;
create or replace function rechnung.trg_jahresabschluss() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'GoBD: Der Jahresabschluss % kann nicht gelöscht werden', old.jahr; end if;
  if tg_op = 'UPDATE' then
    if new.jahr <> old.jahr or new.gesperrt_ab <> old.gesperrt_ab or new.erfasst_am <> old.erfasst_am or new.art <> old.art or new.anzahl <> old.anzahl or new.belege_hash <> old.belege_hash then
      raise exception 'GoBD: Der Jahresabschluss % ist unveränderbar', old.jahr; end if;
    if old.datei is not null and (new.datei is distinct from old.datei or new.datei_sha256 is distinct from old.datei_sha256) then
      raise exception 'Die Abschlussdatei für % ist bereits hinterlegt', old.jahr; end if;
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists jahresabschluss_gobd on rechnung.jahresabschluss;
create trigger jahresabschluss_gobd before update or delete on rechnung.jahresabschluss for each row execute function rechnung.trg_jahresabschluss();
drop trigger if exists jahresabschluss_kein_truncate on rechnung.jahresabschluss;
create trigger jahresabschluss_kein_truncate before truncate on rechnung.jahresabschluss for each statement execute function rechnung.trg_kein_truncate();
create or replace function rechnung.trg_jahressperre() returns trigger language plpgsql as $$
declare j int;
begin
  if rechnung.restore_aktiv() then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'entwurf' and new.status <> 'entwurf' then
    j := rechnung.belegjahr(new.doc);
    if rechnung.jahr_gesperrt(j) then
      raise exception 'Das Jahr % ist abgeschlossen (automatische Sperre seit 01.02.%). Rechnung % bitte mit aktuellem Rechnungsdatum ausstellen.', j, j + 1, new.nr; end if;
  end if;
  return new;
end $$;
drop trigger if exists rechnungen_jahressperre on rechnung.rechnungen;
create trigger rechnungen_jahressperre before update on rechnung.rechnungen for each row execute function rechnung.trg_jahressperre();
create or replace function rechnung.jahre_abschliessen() returns jsonb language plpgsql as $$
declare y int; n int; h text;
begin
  perform pg_advisory_xact_lock(470132);
  for y in select distinct rechnung.belegjahr(doc) from rechnung.rechnungen where status <> 'entwurf' and rechnung.belegjahr(doc) is not null order by 1 loop
    if rechnung.jahr_gesperrt(y) and not exists (select 1 from rechnung.jahresabschluss where jahr = y) then
      select count(*), rechnung.sha256(string_agg(r.nr || ':' || coalesce(r.db_hash, rechnung.sha256(rechnung.inhalt(r.doc)::text)), '|' order by r.nr))
        into n, h from rechnung.rechnungen r where r.status <> 'entwurf' and rechnung.belegjahr(r.doc) = y;
      insert into rechnung.jahresabschluss(jahr, gesperrt_ab, anzahl, belege_hash) values (y, rechnung.jahr_stichtag(y), n, h);
      insert into rechnung.protokoll(aktion, nr, details) values ('Jahr abgeschlossen', y::text, jsonb_build_object('art', 'automatisch', 'stichtag', to_char(rechnung.jahr_stichtag(y) at time zone 'Europe/Berlin', 'DD.MM.YYYY HH24:MI'), 'belege', n, 'pruefsumme', h));
    end if;
  end loop;
  return coalesce((select jsonb_agg(to_jsonb(j) order by j.jahr) from rechnung.jahresabschluss j), '[]'::jsonb);
end $$;
create or replace function rechnung.jahresabschluss_datei(p_jahr int, p_datei text, p_sha256 text, p_bytes bigint) returns jsonb language plpgsql as $$
declare r rechnung.jahresabschluss;
begin
  update rechnung.jahresabschluss set datei = p_datei, datei_sha256 = p_sha256, datei_bytes = p_bytes, datei_am = now() where jahr = p_jahr and datei is null returning * into r;
  if found then insert into rechnung.protokoll(aktion, nr, details) values ('Abschlussdatei abgelegt', p_jahr::text, jsonb_build_object('datei', p_datei, 'sha256', p_sha256, 'bytes', p_bytes)); end if;
  return to_jsonb(r);
end $$;
create or replace function rechnung.statusfelder() returns text[] language sql immutable as $$
  select array['status','storniertDurch','storniertAm','versendetAm','versendetAn','versandArt','bezahltAm','mailId','festgeschrieben','mahnungen','_id','_orig','_neu']::text[] $$;
