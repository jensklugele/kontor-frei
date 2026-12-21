-- kontor:vorhanden-wenn: to_regclass('rechnung.spickzettel') is not null
-- Kontor 3.2: Spickzettel – was am Tag gemacht wurde und noch abgerechnet werden muss (statt Zettel auf dem Schreibtisch).
-- JK Soft · Jens Kutzscher, Leipzig
-- Nur eine neue Tabelle; bestehende Tabellen und Daten bleiben unberührt.
-- rechnung_nr: Entwurf bzw. Rechnung, die aus dem Eintrag entstanden ist; erledigt_am: gesetzt beim Festschreiben (oder von Hand abgehakt).

create sequence if not exists rechnung.spickzettel_id_seq;

create table if not exists rechnung.spickzettel (
  id bigint default nextval('rechnung.spickzettel_id_seq'::regclass) not null primary key,
  erstellt timestamp with time zone default now() not null,
  text text not null,
  kdnr text,
  kunde text default ''::text not null,
  objekt text default ''::text not null,
  material numeric(12,2),
  rechnung_nr text,
  erledigt_am timestamp with time zone,
  quelle text default 'diktat'::text not null
);

create index if not exists spickzettel_offen on rechnung.spickzettel (erledigt_am, erstellt desc);

alter table rechnung.spickzettel enable row level security;
