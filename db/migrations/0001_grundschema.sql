-- kontor:vorhanden-wenn: to_regclass('rechnung.rechnungen') is not null and to_regclass('rechnung.protokoll') is not null
-- Kontor – Datenbankschema (Supabase / PostgreSQL)
-- Legt alle Tabellen, Funktionen und GoBD-Schutzregeln im Schema "rechnung" an. Enthält KEINE Daten.
-- Wird von Kontor bei der Einrichtung automatisch ausgeführt (nur in eine leere Datenbank).
set check_function_bodies = off;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net nicht verfügbar (z. B. eigener Server) – E-Mail-Versand über die Supabase-Funktion entfällt';
end $$;
create schema if not exists rechnung;

create sequence if not exists rechnung.kontoauszuege_id_seq;
create sequence if not exists rechnung.arbeitszeit_id_seq;
create sequence if not exists rechnung.backups_id_seq;

create table if not exists rechnung.arbeitszeit (
  id bigint default nextval('rechnung.arbeitszeit_id_seq'::regclass) not null,
  start timestamp with time zone default now() not null,
  ende timestamp with time zone,
  notiz text default ''::text,
  zuletzt timestamp with time zone,
  quelle text default 'manuell'::text
);

create table if not exists rechnung.backups (
  id bigint default nextval('rechnung.backups_id_seq'::regclass) not null,
  zeit timestamp with time zone default now() not null,
  ziel text not null,
  datei text,
  bytes bigint,
  sha256 text,
  info jsonb default '{}'::jsonb not null
);

create table if not exists rechnung.bausteine (
  id text not null,
  doc jsonb not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists rechnung.firma (
  id integer default 1 not null,
  doc jsonb not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists rechnung.kontoauszuege (
  id bigint default nextval('rechnung.kontoauszuege_id_seq'::regclass) not null,
  hash text not null,
  datei text,
  konto text,
  von date,
  bis date,
  anzahl integer,
  eingaenge integer,
  importiert_am timestamp with time zone default now() not null
);

create table if not exists rechnung.kunden (
  kdnr text not null,
  doc jsonb not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists rechnung.mailausgang (
  id bigint generated always as identity not null,
  erstellt timestamp with time zone default now() not null,
  nr text default ''::text not null,
  an text not null,
  betreff text not null,
  text text default ''::text not null,
  anhaenge jsonb default '[]'::jsonb not null,
  status text default 'freigegeben'::text not null,
  versuche integer default 0 not null,
  fehler text,
  message_id text,
  gesendet timestamp with time zone,
  html text
);

create table if not exists rechnung.programm_update (
  version text not null,
  erstellt timestamp with time zone default now() not null,
  plattform text default 'alle'::text not null,
  paket bytea not null,
  sha256 text not null,
  signatur text not null,
  hinweis text
);

create table if not exists rechnung.programm_version (
  id integer default 1 not null,
  version text not null,
  stand text not null,
  geaendert timestamp with time zone default now() not null
);

create table if not exists rechnung.protokoll (
  seq bigint not null,
  zeit timestamp with time zone default now() not null,
  aktion text not null,
  nr text default ''::text not null,
  details jsonb default '{}'::jsonb not null,
  prev text not null,
  hash text not null
);

create table if not exists rechnung.rechnungen (
  nr text not null,
  jahr integer,
  status text not null,
  art text,
  doc jsonb not null,
  festgeschrieben_am timestamp with time zone,
  db_hash text,
  xml text,
  xml_hash text,
  firma_snapshot jsonb,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

alter table rechnung.kontoauszuege add constraint kontoauszuege_hash_key UNIQUE (hash);
alter table rechnung.arbeitszeit add constraint arbeitszeit_pkey PRIMARY KEY (id);
alter table rechnung.backups add constraint backups_pkey PRIMARY KEY (id);
alter table rechnung.bausteine add constraint bausteine_pkey PRIMARY KEY (id);
alter table rechnung.firma add constraint firma_pkey PRIMARY KEY (id);
alter table rechnung.kontoauszuege add constraint kontoauszuege_pkey PRIMARY KEY (id);
alter table rechnung.kunden add constraint kunden_pkey PRIMARY KEY (kdnr);
alter table rechnung.mailausgang add constraint mailausgang_pkey PRIMARY KEY (id);
alter table rechnung.programm_update add constraint programm_update_pkey PRIMARY KEY (version);
alter table rechnung.programm_version add constraint programm_version_pkey PRIMARY KEY (id);
alter table rechnung.protokoll add constraint protokoll_pkey PRIMARY KEY (seq);
alter table rechnung.rechnungen add constraint rechnungen_pkey PRIMARY KEY (nr);
alter table rechnung.firma add constraint firma_id_check CHECK ((id = 1));
alter table rechnung.kunden add constraint kunden_kdnr_check CHECK ((kdnr ~ '^[A-Za-z0-9_-]+$'::text));
alter table rechnung.mailausgang add constraint mailausgang_status_check CHECK ((status = ANY (ARRAY['freigegeben'::text, 'in_arbeit'::text, 'gesendet'::text, 'fehler'::text])));
alter table rechnung.programm_version add constraint programm_version_id_check CHECK ((id = 1));
alter table rechnung.rechnungen add constraint rechnungen_status_check CHECK ((status = ANY (ARRAY['entwurf'::text, 'offen'::text, 'versendet'::text, 'bezahlt'::text, 'storniert'::text, 'archiv'::text])));
alter table rechnung.rechnungen add constraint rechnungen_nr_check CHECK ((nr ~ '^[A-Za-z0-9_.-]+$'::text));

CREATE INDEX rechnungen_jahr_idx ON rechnung.rechnungen USING btree (jahr);

CREATE OR REPLACE FUNCTION rechnung.az(p_aktion text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare offen rechnung.arbeitszeit;
begin
  -- verwaiste Sitzungen (Programm ohne Abmelden geschlossen) beim letzten Lebenszeichen beenden
  update rechnung.arbeitszeit set ende=greatest(start,coalesce(zuletzt,start)) where ende is null and coalesce(zuletzt,start) < now()-interval '3 minutes';
  select * into offen from rechnung.arbeitszeit where ende is null order by id desc limit 1;
  if p_aktion in ('start','auto') and offen.id is null then insert into rechnung.arbeitszeit(start,zuletzt,quelle) values (now(),now(),case when p_aktion='auto' then 'automatisch' else 'manuell' end);
  elsif p_aktion='stop' and offen.id is not null then update rechnung.arbeitszeit set ende=now(),zuletzt=now() where id=offen.id;
  elsif p_aktion='puls' and offen.id is not null then update rechnung.arbeitszeit set zuletzt=now() where id=offen.id;
  end if;
  if p_aktion='liste' then
    return (select jsonb_build_object('eintraege',coalesce(jsonb_agg(x order by x->>'start' desc),'[]'::jsonb),'jetzt',now()) from (
      select jsonb_build_object('id',id,'start',start,'ende',ende,'sek',extract(epoch from coalesce(ende,now())-start),'quelle',quelle) x
      from rechnung.arbeitszeit order by start desc limit 1000) q);
  end if;
  return (select jsonb_build_object(
    'laeuft_seit',(select start from rechnung.arbeitszeit where ende is null order by id desc limit 1),
    'heute_s',coalesce((select sum(extract(epoch from coalesce(ende,now())-start)) from rechnung.arbeitszeit where start >= date_trunc('day',now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin'),0),
    'woche_s',coalesce((select sum(extract(epoch from coalesce(ende,now())-start)) from rechnung.arbeitszeit where start >= date_trunc('week',now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin'),0),
    'monat_s',coalesce((select sum(extract(epoch from coalesce(ende,now())-start)) from rechnung.arbeitszeit where start >= date_trunc('month',now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin'),0),
    'jetzt',now()));
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.backup_merken(p_ziel text, p_datei text, p_bytes bigint, p_sha256 text, p_info jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE sql
AS $function$
  insert into rechnung.backups(ziel, datei, bytes, sha256, info) values (p_ziel, p_datei, p_bytes, p_sha256, coalesce(p_info, '{}'::jsonb))
  returning to_jsonb(backups.*)
$function$
;

CREATE OR REPLACE FUNCTION rechnung.beleg(p_nr text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object('nr', nr, 'xml', xml, 'xmlHash', xml_hash, 'firma', firma_snapshot, 'am', festgeschrieben_am)
  from rechnung.rechnungen where nr = p_nr and xml is not null
$function$
;

CREATE OR REPLACE FUNCTION rechnung.festschreiben(p_nr text, p_doc jsonb, p_xml text, p_firma jsonb, p_details jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  r rechnung.rechnungen; v_xh text; v_hash text; v_doc jsonb;
begin
  select * into r from rechnung.rechnungen where nr = p_nr for update;
  if not found then raise exception 'Rechnung % nicht gefunden', p_nr; end if;
  if r.status <> 'entwurf' then raise exception 'Rechnung % ist bereits festgeschrieben', p_nr; end if;
  if p_xml is null or length(p_xml) < 200 then raise exception 'E-Rechnungs-XML fehlt'; end if;
  v_xh := rechnung.sha256(p_xml);
  if p_doc->'festgeschrieben'->>'xmlHash' is distinct from v_xh then
    raise exception 'Prüfsumme der E-Rechnung stimmt nicht – bitte erneut versuchen';
  end if;
  v_doc := (p_doc - array['_id','_orig','_neu','_db']::text[]) || jsonb_build_object('status', 'offen', 'nr', p_nr);
  v_hash := rechnung.sha256(rechnung.inhalt(v_doc)::text);
  perform set_config('rechnung.festschreiben', 'on', true);
  update rechnung.rechnungen
     set doc = v_doc, festgeschrieben_am = now(), db_hash = v_hash, xml = p_xml, xml_hash = v_xh, firma_snapshot = p_firma
   where nr = p_nr returning * into r;
  perform set_config('rechnung.festschreiben', 'off', true);
  insert into rechnung.protokoll(aktion, nr, details)
    values ('festgeschrieben', p_nr, coalesce(p_details, '{}'::jsonb) || jsonb_build_object('hash', p_doc->'festgeschrieben'->>'hash', 'dbHash', v_hash, 'xmlHash', v_xh));
  return rechnung.row_doc(r);
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.inhalt(d jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select d - rechnung.statusfelder()
$function$
;

CREATE OR REPLACE FUNCTION rechnung.laden(p_teil text DEFAULT 'alles'::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'firma',     case when p_teil in ('alles','stamm') then (select doc from rechnung.firma where id = 1) end,
    'kunden',    case when p_teil in ('alles','stamm') then coalesce((select jsonb_agg(doc order by kdnr) from rechnung.kunden), '[]'::jsonb) end,
    'bausteine', case when p_teil in ('alles','stamm') then coalesce((select jsonb_agg(doc || jsonb_build_object('id', id) order by id) from rechnung.bausteine), '[]'::jsonb) end,
    'rechnungen',case when p_teil in ('alles','rechnungen') then coalesce((select jsonb_agg(rechnung.row_doc(r) order by r.nr) from rechnung.rechnungen r), '[]'::jsonb) end,
    'protokoll', case when p_teil in ('alles','protokoll') then coalesce((select jsonb_agg(to_jsonb(p) order by p.seq) from rechnung.protokoll p), '[]'::jsonb) end,
    'backups',   case when p_teil in ('alles','protokoll') then coalesce((select jsonb_agg(to_jsonb(b) order by b.id desc) from (select * from rechnung.backups order by id desc limit 20) b), '[]'::jsonb) end,
    'serverzeit', now())
$function$
;

CREATE OR REPLACE FUNCTION rechnung.loeschen(p_art text, p_id text)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
begin
  if p_art = 'kunden' then delete from rechnung.kunden where kdnr = p_id;
  elsif p_art = 'bausteine' then delete from rechnung.bausteine where id = p_id;
  elsif p_art = 'rechnungen' then
    delete from rechnung.rechnungen where nr = p_id;
    if found then insert into rechnung.protokoll(aktion, nr) values ('Entwurf gelöscht', p_id); end if;
  else raise exception 'Unbekannte Tabelle %', p_art;
  end if;
  return found;
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.mail_einreihen(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id bigint;
begin
  if coalesce(p->>'an','') !~ '^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+(\s*,\s*[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+)*$' then raise exception 'Ungültige Empfängeradresse'; end if;
  if coalesce(p->>'nr','')<>'' and not coalesce((p->>'erneut')::boolean,false) and exists (
       select 1 from rechnung.mailausgang m where m.nr=p->>'nr'
         and (m.status in ('freigegeben','in_arbeit') or (m.status='gesendet' and m.gesendet > now()-interval '30 minutes'))) then
    raise exception 'Doppelversand verhindert: Rechnung % wurde gerade eben schon gesendet oder ist noch unterwegs.', p->>'nr';
  end if;
  insert into rechnung.mailausgang(nr, an, betreff, text, html, anhaenge)
  values (coalesce(p->>'nr',''), p->>'an', coalesce(p->>'betreff',''), coalesce(p->>'text',''), nullif(p->>'html',''), coalesce(p->'anhaenge','[]'::jsonb))
  returning id into v_id;
  perform rechnung.protokollieren('Versand angestoßen', coalesce(p->>'nr',''), jsonb_build_object('an', p->>'an', 'mail_id', v_id, 'anhaenge', jsonb_array_length(coalesce(p->'anhaenge','[]'::jsonb))));
  perform rechnung.mail_wecken();
  return jsonb_build_object('id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.mail_liste()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'erstellt', erstellt, 'nr', nr, 'an', an, 'betreff', betreff, 'status', status, 'fehler', fehler, 'gesendet', gesendet) order by id desc), '[]'::jsonb)
  from (select * from rechnung.mailausgang order by id desc limit 200) m
$function$
;

CREATE OR REPLACE FUNCTION rechnung.mail_status(p_id bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('id', id, 'status', status, 'fehler', fehler, 'gesendet', gesendet, 'an', an, 'versuche', versuche)
  from rechnung.mailausgang where id = p_id
$function$
;

CREATE OR REPLACE FUNCTION rechnung.mail_wecken()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if to_regnamespace('net') is null then return; end if;
  perform net.http_post(
    url := 'https://__PROJEKT__.supabase.co/functions/v1/rechnung-mail',
    body := '{}'::jsonb,
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 60000);
exception when others then
  raise notice 'Versanddienst nicht erreichbar: %', sqlerrm;
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.p_hash(p_prev text, p_seq bigint, p_zeit timestamp with time zone, p_aktion text, p_nr text, p_details jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select rechnung.sha256(p_prev || '|' || p_seq || '|' || to_char(p_zeit at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') || '|' || p_aktion || '|' || p_nr || '|' || p_details::text)
$function$
;

CREATE OR REPLACE FUNCTION rechnung.protokollieren(p_aktion text, p_nr text, p_details jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE sql
AS $function$
  insert into rechnung.protokoll(aktion, nr, details) values (p_aktion, coalesce(p_nr, ''), coalesce(p_details, '{}'::jsonb))
  returning to_jsonb(protokoll.*)
$function$
;

CREATE OR REPLACE FUNCTION rechnung.pruefen()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare
  p record; v_prev text := repeat('0', 64); v_seq bigint := 0; fehler text[] := '{}'; n_p int := 0; n_r int := 0; r record;
begin
  for p in select * from rechnung.protokoll order by seq loop
    v_seq := v_seq + 1; n_p := n_p + 1;
    if p.seq <> v_seq then fehler := fehler || format('Protokoll: Lücke vor Eintrag %s', p.seq); v_seq := p.seq; end if;
    if p.prev <> v_prev then fehler := fehler || format('Protokoll: Verkettung bei Eintrag %s gebrochen', p.seq); end if;
    if p.hash <> rechnung.p_hash(p.prev, p.seq, p.zeit, p.aktion, p.nr, p.details) then
      fehler := fehler || format('Protokoll: Eintrag %s wurde verändert', p.seq);
    end if;
    v_prev := p.hash;
  end loop;
  for r in select * from rechnung.rechnungen where festgeschrieben_am is not null loop
    n_r := n_r + 1;
    if r.db_hash <> rechnung.sha256(rechnung.inhalt(r.doc)::text) then
      fehler := fehler || format('Rechnung %s: Inhalt weicht von der Festschreibung ab', r.nr);
    end if;
    if r.xml_hash <> rechnung.sha256(r.xml) then
      fehler := fehler || format('Rechnung %s: E-Rechnungs-XML wurde verändert', r.nr);
    end if;
    if not exists (select 1 from rechnung.protokoll q where q.aktion = 'festgeschrieben' and q.nr = r.nr and q.details->>'dbHash' = r.db_hash) then
      fehler := fehler || format('Rechnung %s: kein passender Protokolleintrag', r.nr);
    end if;
  end loop;
  for r in select * from rechnung.rechnungen where status in ('offen','versendet','bezahlt') and festgeschrieben_am is null loop
    fehler := fehler || format('Rechnung %s: Status %s ohne Festschreibung', r.nr, r.status);
  end loop;
  for r in select * from rechnung.rechnungen x where status = 'storniert'
           and not exists (select 1 from rechnung.rechnungen s where s.nr = x.doc->>'storniertDurch') loop
    fehler := fehler || format('Rechnung %s: Stornorechnung fehlt', r.nr);
  end loop;
  return jsonb_build_object('ok', cardinality(fehler) = 0, 'fehler', to_jsonb(fehler), 'protokoll', n_p, 'belege', n_r, 'geprueft', now());
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.restore_aktiv()
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(current_setting('rechnung.restore', true), '') = 'on'
$function$
;

CREATE OR REPLACE FUNCTION rechnung.row_doc(r rechnung.rechnungen)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select r.doc || jsonb_build_object('_db', jsonb_build_object('festgeschrieben_am', r.festgeschrieben_am, 'db_hash', r.db_hash, 'xml_hash', r.xml_hash, 'updated_at', r.updated_at))
$function$
;

CREATE OR REPLACE FUNCTION rechnung.sha256(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'extensions', 'pg_catalog'
AS $function$
  select encode(extensions.digest(convert_to(coalesce(t,''), 'UTF8'), 'sha256'), 'hex')
$function$
;

CREATE OR REPLACE FUNCTION rechnung.sicherung()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'format', 'hms-rechnung-backup', 'version', 1, 'erstellt', now(),
    'firma', (select to_jsonb(f) from rechnung.firma f where id = 1),
    'kunden', coalesce((select jsonb_agg(to_jsonb(k) order by kdnr) from rechnung.kunden k), '[]'::jsonb),
    'bausteine', coalesce((select jsonb_agg(to_jsonb(b) order by id) from rechnung.bausteine b), '[]'::jsonb),
    'rechnungen', coalesce((select jsonb_agg(to_jsonb(r) order by nr) from rechnung.rechnungen r), '[]'::jsonb),
    'protokoll', coalesce((select jsonb_agg(to_jsonb(p) order by seq) from rechnung.protokoll p), '[]'::jsonb))
$function$
;

CREATE OR REPLACE FUNCTION rechnung.speichern(p_art text, p_id text, p_doc jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare r rechnung.rechnungen;
begin
  p_doc := p_doc - array['_id','_orig','_neu','_db']::text[];
  if p_art = 'firma' then
    insert into rechnung.firma(id, doc) values (1, p_doc)
      on conflict (id) do update set doc = excluded.doc, updated_at = now();
    return p_doc;
  elsif p_art = 'kunden' then
    insert into rechnung.kunden(kdnr, doc) values (p_id, p_doc)
      on conflict (kdnr) do update set doc = excluded.doc, updated_at = now();
    return p_doc;
  elsif p_art = 'bausteine' then
    insert into rechnung.bausteine(id, doc) values (p_id, p_doc)
      on conflict (id) do update set doc = excluded.doc, updated_at = now();
    return p_doc || jsonb_build_object('id', p_id);
  elsif p_art = 'rechnungen' then
    update rechnung.rechnungen set doc = p_doc where nr = p_id returning * into r;
    if not found then
      insert into rechnung.rechnungen(nr, status, doc) values (p_id, coalesce(p_doc->>'status','entwurf'), p_doc)
        returning * into r;
    end if;
    return rechnung.row_doc(r);
  end if;
  raise exception 'Unbekannte Tabelle %', p_art;
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.status(p_nr text, p_status text, p_extra jsonb, p_aktion text, p_details jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare r rechnung.rechnungen;
begin
  update rechnung.rechnungen
     set doc = doc || coalesce(p_extra, '{}'::jsonb) || jsonb_build_object('status', p_status)
   where nr = p_nr returning * into r;
  if not found then raise exception 'Rechnung % nicht gefunden', p_nr; end if;
  insert into rechnung.protokoll(aktion, nr, details) values (p_aktion, p_nr, coalesce(p_details, '{}'::jsonb));
  return rechnung.row_doc(r);
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.statusfelder()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select array['status','storniertDurch','storniertAm','versendetAm','versendetAn','versandArt','bezahltAm','mailId','festgeschrieben','_id','_orig','_neu']::text[]
$function$
;

CREATE OR REPLACE FUNCTION rechnung.trg_kein_truncate()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  raise exception 'GoBD: % darf nicht geleert werden', tg_table_name;
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.trg_protokoll()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  l_seq bigint; l_hash text;
begin
  if tg_op <> 'INSERT' then
    raise exception 'GoBD: Das Protokoll kann nicht geändert oder gelöscht werden';
  end if;
  if rechnung.restore_aktiv() then
    return new;
  end if;
  perform pg_advisory_xact_lock(470131);
  select seq, hash into l_seq, l_hash from rechnung.protokoll order by seq desc limit 1;
  new.seq := coalesce(l_seq, 0) + 1;
  new.prev := coalesce(l_hash, repeat('0', 64));
  new.zeit := clock_timestamp();
  new.nr := coalesce(new.nr, '');
  new.details := coalesce(new.details, '{}'::jsonb);
  new.hash := rechnung.p_hash(new.prev, new.seq, new.zeit, new.aktion, new.nr, new.details);
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.trg_rechnungen()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  erlaubt text[];
begin
  if tg_op = 'DELETE' then
    if old.status <> 'entwurf' then
      raise exception 'GoBD: Rechnung % ist festgeschrieben bzw. archiviert und kann nicht gelöscht werden', old.nr;
    end if;
    return old;
  end if;

  new.doc := new.doc - array['_id','_orig','_neu']::text[];
  if new.doc->>'nr' is distinct from new.nr then
    new.doc := jsonb_set(new.doc, '{nr}', to_jsonb(new.nr));
  end if;
  new.status := coalesce(new.doc->>'status', 'entwurf');
  new.art := new.doc->>'art';
  new.jahr := nullif(new.doc->>'jahr', '')::int;
  new.updated_at := now();

  if rechnung.restore_aktiv() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status not in ('entwurf', 'archiv') then
      raise exception 'Neue Rechnungen können nur als Entwurf (oder Archivbeleg) angelegt werden';
    end if;
    if new.festgeschrieben_am is not null or new.xml is not null or new.db_hash is not null then
      raise exception 'Festschreiben nur über rechnung.festschreiben()';
    end if;
    return new;
  end if;

  if new.nr <> old.nr and old.status <> 'entwurf' then
    raise exception 'GoBD: Die Nummer der festgeschriebenen Rechnung % kann nicht geändert werden', old.nr;
  end if;

  if old.status = 'entwurf' then
    if new.status = 'entwurf' then
      if new.festgeschrieben_am is not null or new.xml is not null or new.db_hash is not null then
        raise exception 'Festschreiben nur über rechnung.festschreiben()';
      end if;
      return new;
    end if;
    if new.status = 'offen' and coalesce(current_setting('rechnung.festschreiben', true), '') = 'on' then
      return new;
    end if;
    raise exception 'Ein Entwurf wird nur über rechnung.festschreiben() endgültig (Rechnung %)', old.nr;
  end if;

  if rechnung.inhalt(new.doc) is distinct from rechnung.inhalt(old.doc) then
    raise exception 'GoBD: Rechnung % ist festgeschrieben – Inhalt und Beträge können nicht geändert werden. Korrektur nur per Storno.', old.nr;
  end if;
  if (new.doc->'festgeschrieben') is distinct from (old.doc->'festgeschrieben')
     or new.festgeschrieben_am is distinct from old.festgeschrieben_am
     or new.db_hash is distinct from old.db_hash
     or new.xml is distinct from old.xml
     or new.xml_hash is distinct from old.xml_hash
     or new.firma_snapshot is distinct from old.firma_snapshot then
    raise exception 'GoBD: Festschreibungsdaten der Rechnung % sind unveränderbar', old.nr;
  end if;

  erlaubt := case old.status
    when 'offen'     then array['offen','versendet','bezahlt','storniert']
    when 'versendet' then array['versendet','bezahlt','storniert']
    when 'bezahlt'   then array['bezahlt','storniert']
    when 'archiv'    then array['archiv','storniert']
    when 'storniert' then array['storniert']
    else array[]::text[] end;
  if not (new.status = any(erlaubt)) then
    raise exception 'Statuswechsel von % nach % ist nicht erlaubt (Rechnung %)', old.status, new.status, old.nr;
  end if;
  if new.status = 'storniert' and old.status <> 'storniert' then
    if not exists (select 1 from rechnung.rechnungen s
                   where s.nr = new.doc->>'storniertDurch' and s.art = 'storno'
                     and s.status <> 'entwurf' and s.doc->'bezug'->>'nr' = old.nr) then
      raise exception 'Stornieren nur mit festgeschriebener Stornorechnung (Rechnung %)', old.nr;
    end if;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION rechnung.trg_update_schutz()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if tg_op in ('UPDATE','DELETE') then
    raise exception 'Programm-Updates sind unveränderbar (Version %)', old.version;
  end if;
  return new;
end $function$
;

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
  perform set_config('rechnung.restore', 'off', true);
  insert into rechnung.protokoll(aktion, details) values ('wiederhergestellt', jsonb_build_object('sicherung_vom', p->>'erstellt'));
  return rechnung.pruefen();
end $function$
;

CREATE TRIGGER rechnungen_gobd BEFORE INSERT OR DELETE OR UPDATE ON rechnung.rechnungen FOR EACH ROW EXECUTE FUNCTION rechnung.trg_rechnungen();
CREATE TRIGGER protokoll_gobd BEFORE INSERT OR DELETE OR UPDATE ON rechnung.protokoll FOR EACH ROW EXECUTE FUNCTION rechnung.trg_protokoll();
CREATE TRIGGER rechnungen_kein_truncate BEFORE TRUNCATE ON rechnung.rechnungen FOR EACH STATEMENT EXECUTE FUNCTION rechnung.trg_kein_truncate();
CREATE TRIGGER protokoll_kein_truncate BEFORE TRUNCATE ON rechnung.protokoll FOR EACH STATEMENT EXECUTE FUNCTION rechnung.trg_kein_truncate();
CREATE TRIGGER update_schutz BEFORE DELETE OR UPDATE ON rechnung.programm_update FOR EACH ROW EXECUTE FUNCTION rechnung.trg_update_schutz();

alter table rechnung.mailausgang enable row level security;
alter table rechnung.arbeitszeit enable row level security;
alter table rechnung.programm_update enable row level security;
alter table rechnung.firma enable row level security;
alter table rechnung.kunden enable row level security;
alter table rechnung.bausteine enable row level security;
alter table rechnung.rechnungen enable row level security;
alter table rechnung.protokoll enable row level security;
alter table rechnung.backups enable row level security;

insert into rechnung.programm_version(id, version, stand) values (1, '__VERSION__', to_char(now() at time zone 'Europe/Berlin','DD.MM.YYYY')) on conflict (id) do nothing;
-- Abweichung zu schema.sql (2.0.9): Den Eintrag „Datenbank eingerichtet“ schreibt jetzt das Programm,
-- sobald feststeht, ob neu angefangen oder eine Sicherung wiederhergestellt wird. Sonst wäre
-- rechnung.wiederherstellen() in einer neu eingerichteten Datenbank nie möglich (Protokoll nie leer).
