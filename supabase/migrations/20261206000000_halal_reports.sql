-- Halal: what members know about a place. OpenStreetMap has only a few halal tags near Inha, so
-- Muslim members can say what they found, at one of the levels Korea Tourism Organization uses
-- (certified, self-certified, Muslim-friendly, pork-free), or that it is not halal. Each member has
-- one report per place; the page shows how many members said what, never who.
create table public.halal_reports (
  place_id uuid not null references public.places on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  level text not null check (level in ('certified', 'self_certified', 'muslim_friendly', 'pork_free', 'not_halal')),
  note text check (char_length(note) <= 200),
  updated_at timestamptz not null default now(),
  primary key (place_id, user_id)
);
alter table public.halal_reports enable row level security;
revoke all on public.halal_reports from anon, authenticated;
grant select on public.halal_reports to authenticated;
create policy "anyone logged in reads halal reports" on public.halal_reports for select to authenticated using (true);

-- One call to add, change or (with a null level) take back your report.
create function public.set_halal_report(p_place uuid, p_level text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  if p_level is null then
    delete from public.halal_reports where place_id = p_place and user_id = auth.uid();
    return;
  end if;
  insert into public.halal_reports (place_id, user_id, level, note)
  values (p_place, auth.uid(), p_level, nullif(btrim(p_note), ''))
  on conflict (place_id, user_id) do update set level = excluded.level, note = excluded.note, updated_at = now();
end $$;
revoke all on function public.set_halal_report(uuid, text, text) from public, anon;
grant execute on function public.set_halal_report(uuid, text, text) to authenticated;
notify pgrst, 'reload schema';
