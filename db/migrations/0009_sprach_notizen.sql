-- kontor:vorhanden-wenn: to_regprocedure('rechnung.sprach_notizen(integer)') is not null
-- kontor:nur-server
-- Kontor 3.2: Arbeitsnotizen von unterwegs (Handy → Claude → Kontor-Server → Datenbank).
-- Nur Notizen lesen, anlegen und abhaken. Rechnungen und Entwürfe bleiben unberührt.
-- JK Soft · Jens Kutzscher, Leipzig

create or replace function rechnung.sprach_notizen(p_limit integer default 30)
returns jsonb language sql stable security definer set search_path = rechnung, public as $$
  select coalesce(jsonb_agg(x order by (x->>'erstellt') desc), '[]'::jsonb) from (
    select jsonb_build_object('id', s.id, 'erstellt', s.erstellt, 'text', s.text, 'kdnr', s.kdnr,
      'kunde', s.kunde, 'objekt', s.objekt, 'material', s.material, 'rechnung_nr', s.rechnung_nr,
      'erledigt_am', s.erledigt_am) x
    from rechnung.spickzettel s
    where s.erledigt_am is null
    order by s.erstellt desc
    limit greatest(1, least(coalesce(p_limit, 30), 100))) t;
$$;

create or replace function rechnung.sprach_notiz(p_text text, p_kunde text default null, p_objekt text default null,
                                                 p_kdnr text default null, p_material numeric default null)
returns jsonb language plpgsql security definer set search_path = rechnung, public as $$
declare v jsonb; v_kdnr text := nullif(btrim(coalesce(p_kdnr, '')), ''); v_kunde text := btrim(coalesce(p_kunde, ''));
begin
  if coalesce(btrim(p_text), '') = '' then raise exception 'Die Notiz ist leer.'; end if;
  -- Kunde über die Kundennummer oder den Namen zuordnen, soweit eindeutig
  if v_kdnr is null and v_kunde <> '' then
    select k.kdnr, k.doc->>'name' into v_kdnr, v_kunde from rechnung.kunden k
      where (k.doc->>'name') ilike '%' || v_kunde || '%' limit 1;
    v_kunde := coalesce(v_kunde, btrim(coalesce(p_kunde, '')));
  elsif v_kdnr is not null and v_kunde = '' then
    select coalesce(k.doc->>'name', '') into v_kunde from rechnung.kunden k where k.kdnr = v_kdnr;
  end if;
  insert into rechnung.spickzettel(text, kdnr, kunde, objekt, material, quelle)
    values (btrim(p_text), v_kdnr, coalesce(v_kunde, ''), btrim(coalesce(p_objekt, '')), p_material, 'unterwegs')
    returning jsonb_build_object('id', id, 'erstellt', erstellt, 'text', text, 'kdnr', kdnr, 'kunde', kunde,
      'objekt', objekt, 'material', material) into v;
  return v;
end $$;

create or replace function rechnung.sprach_notiz_erledigt(p_id bigint)
returns jsonb language plpgsql security definer set search_path = rechnung, public as $$
declare v jsonb;
begin
  update rechnung.spickzettel set erledigt_am = now() where id = p_id and erledigt_am is null
    returning jsonb_build_object('id', id, 'text', text, 'erledigt_am', erledigt_am) into v;
  if v is null then raise exception 'Notiz % gibt es nicht oder sie ist schon abgehakt.', p_id; end if;
  return v;
end $$;

revoke all on function rechnung.sprach_notizen(integer), rechnung.sprach_notiz(text,text,text,text,numeric),
  rechnung.sprach_notiz_erledigt(bigint) from public;

-- Dem Sprachzugang (Rolle kontor_sprache, nur auf dem Server vorhanden) die drei Funktionen erlauben.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'kontor_sprache') then
    execute 'grant execute on function rechnung.sprach_notizen(integer), rechnung.sprach_notiz(text,text,text,text,numeric), rechnung.sprach_notiz_erledigt(bigint) to kontor_sprache';
  end if;
end $$;
