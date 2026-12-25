-- Potsdam bei Nacht: Online-Bestenliste (Supabase, Postgres).
-- Die Tabelle ist von außen nicht erreichbar. Das Spiel darf nur zwei Funktionen aufrufen:
-- submit_score trägt ein Ergebnis ein, top_scores liest die besten Einträge.

create table public.scores (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (name ~ '^[A-Z0-9ÄÖÜ][A-Z0-9ÄÖÜ .!?+-]{1,9}$'),
  points integer not null check (points between 1 and 200000),
  wave integer not null check (wave between 1 and 999),
  map text not null check (map in ('stadt', 'babelsberg', 'stern', 'schlaatz', 'drewitz', 'waldstadt')),
  mode text not null check (mode in ('night', 'endless')),
  event text not null default 'none' check (event in ('none', 'silvester', 'sommer'))
);
create index scores_mode_points on public.scores (mode, points desc, created_at);

-- Zeilenschutz an und keine Regel: Niemand liest oder schreibt die Tabelle direkt
alter table public.scores enable row level security;
revoke all on public.scores from anon, authenticated;

create function public.submit_score(p_name text, p_points integer, p_wave integer, p_map text, p_mode text, p_event text default 'none')
returns json language plpgsql security definer set search_path = '' as $$
declare
  v_name text := upper(btrim(p_name));
  v_rank bigint;
  v_total bigint;
begin
  -- mehr als 1000 Punkte je Welle schafft niemand, und „Eine Nacht“ hat nur sieben Wellen
  if p_points > 200 + 1000 * p_wave or (p_mode = 'night' and p_wave > 7) then
    raise exception 'Ergebnis nicht plausibel' using errcode = '22023';
  end if;
  if v_name ~ '(NAZI|HITLER|HEIL|FICK|FUCK|HURE|NUTTE|ARSCH|FOTZE|PENIS|NIGG|KANAK|WICHS|SCHWUCHT)' then
    raise exception 'Name nicht erlaubt' using errcode = '22023';
  end if;
  -- Bremse gegen Fluten: höchstens 30 Einträge je Minute, von allen zusammen
  if (select count(*) from public.scores s where s.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Zu viele Einträge, bitte später noch einmal' using errcode = '53400';
  end if;
  insert into public.scores (name, points, wave, map, mode, event) values (v_name, p_points, p_wave, p_map, p_mode, p_event);
  select count(*) + 1 into v_rank from public.scores s where s.mode = p_mode and s.points > p_points;
  select count(*) into v_total from public.scores s where s.mode = p_mode;
  return json_build_object('rank', v_rank, 'total', v_total);
end $$;

create function public.top_scores(p_mode text, p_limit integer default 10)
returns table (name text, points integer, wave integer, map text, event text)
language sql stable security definer set search_path = '' as $$
  select s.name, s.points, s.wave, s.map, s.event
  from public.scores s
  where s.mode = p_mode
  order by s.points desc, s.created_at asc
  limit least(greatest(p_limit, 1), 50);
$$;

revoke execute on function public.submit_score(text, integer, integer, text, text, text) from public, authenticated;
revoke execute on function public.top_scores(text, integer) from public, authenticated;
-- Das Spiel meldet niemanden an, also darf nur die Rolle anon aufrufen
grant execute on function public.submit_score(text, integer, integer, text, text, text) to anon;
grant execute on function public.top_scores(text, integer) to anon;
