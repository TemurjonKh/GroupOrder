-- Newer Supabase projects no longer let the API roles read new tables by default, so the app's reads
-- came back empty (a group's own creator saw its "Join" page). Grant reads explicitly. Row-level
-- security, enabled on every table, still decides which rows each person sees. Safe to run again.
grant usage on schema public to anon, authenticated;
grant select on public.companies, public.profiles, public.groups, public.group_members,
  public.order_rounds, public.order_items, public.notifications, public.places,
  public.food_needs, public.restaurant_suggestions, public.favourite_dishes to authenticated;
grant select on public.restaurants, public.menu_items to anon, authenticated;
notify pgrst, 'reload schema';
