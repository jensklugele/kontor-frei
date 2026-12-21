-- kontor:vorhanden-wenn: to_regprocedure('rechnung.zahlung_zuruecknehmen(text,jsonb)') is not null
-- Kontor 3.0: Zahlungseingang abhaken und zurücknehmen (Übersicht „Erwartete Zahlungseingänge“).
-- JK Soft · Jens Kutzscher, Leipzig
-- GoBD: Es ändert sich nur der Zahlungsstatus (status, bezahltAm) – nie Inhalt, Beträge, Nummer, XML oder Prüfsummen.
-- Jede Änderung schreibt im selben Vorgang einen Eintrag ins verkettete Protokoll.
-- Einzige Erweiterung des Schutz-Triggers aus 0001: bezahlt → offen/versendet, aber nur über rechnung.zahlung_zuruecknehmen().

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
    when 'bezahlt'   then case when coalesce(current_setting('rechnung.zahlung_zurueck', true), '') = 'on'
                           then array['bezahlt','storniert','offen','versendet'] else array['bezahlt','storniert'] end
    when 'archiv'    then array['archiv','storniert']
    when 'storniert' then array['storniert']
    else array[]::text[] end;
  /* Zahlung zurücknehmen: außer Status und Zahlungsdatum darf sich nichts ändern */
  if old.status = 'bezahlt' and new.status in ('offen','versendet')
     and (new.doc - array['status','bezahltAm']::text[]) is distinct from (old.doc - array['status','bezahltAm']::text[]) then
    raise exception 'GoBD: Beim Zurücknehmen der Zahlung darf sich nur der Zahlungsstatus ändern (Rechnung %)', old.nr;
  end if;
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

-- Zahlungseingang erfassen
create or replace function rechnung.zahlung_eingang(p_nr text, p_am date, p_details jsonb default '{}'::jsonb)
 returns jsonb language plpgsql as $function$
declare r rechnung.rechnungen; v_am text;
begin
  select * into r from rechnung.rechnungen where nr = p_nr for update;
  if not found then raise exception 'Rechnung % nicht gefunden', p_nr; end if;
  if r.status not in ('offen','versendet') or coalesce(r.art, '') = 'storno' then
    raise exception 'Rechnung % kann nicht als bezahlt markiert werden (Status %)', p_nr, r.status;
  end if;
  if p_am is null then raise exception 'Bitte ein gültiges Zahlungsdatum angeben'; end if;
  if p_am > (now() at time zone 'Europe/Berlin')::date then raise exception 'Das Zahlungsdatum darf nicht in der Zukunft liegen'; end if;
  v_am := to_char(p_am, 'YYYY-MM-DD');
  update rechnung.rechnungen set doc = doc || jsonb_build_object('status', 'bezahlt', 'bezahltAm', v_am)
   where nr = p_nr returning * into r;
  insert into rechnung.protokoll(aktion, nr, details)
    values ('als bezahlt markiert', p_nr, coalesce(p_details, '{}'::jsonb) || jsonb_build_object('bezahltAm', v_am));
  return rechnung.row_doc(r);
end $function$;

-- Zahlung zurücknehmen (Rückgängig)
create or replace function rechnung.zahlung_zuruecknehmen(p_nr text, p_details jsonb default '{}'::jsonb)
 returns jsonb language plpgsql as $function$
declare r rechnung.rechnungen; v_war text; v_ziel text;
begin
  select * into r from rechnung.rechnungen where nr = p_nr for update;
  if not found then raise exception 'Rechnung % nicht gefunden', p_nr; end if;
  if r.status <> 'bezahlt' then raise exception 'Rechnung % ist nicht als bezahlt markiert', p_nr; end if;
  v_war := r.doc->>'bezahltAm';
  v_ziel := case when nullif(r.doc->>'versendetAm', '') is not null then 'versendet' else 'offen' end;
  perform set_config('rechnung.zahlung_zurueck', 'on', true);
  update rechnung.rechnungen set doc = (doc - 'bezahltAm') || jsonb_build_object('status', v_ziel)
   where nr = p_nr returning * into r;
  perform set_config('rechnung.zahlung_zurueck', 'off', true);
  insert into rechnung.protokoll(aktion, nr, details)
    values ('Zahlung zurückgenommen', p_nr, coalesce(p_details, '{}'::jsonb) || jsonb_build_object('warBezahltAm', v_war, 'zurueckAuf', v_ziel));
  return rechnung.row_doc(r);
end $function$;
