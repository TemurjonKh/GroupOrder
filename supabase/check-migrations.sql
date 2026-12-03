-- Paste into Supabase > SQL Editor and run. Shows, for each file in supabase/migrations, whether its
-- changes are in this database. Run the files marked "MISSING" in order, top to bottom.
-- Read-only: it changes nothing.
with col(t, c) as (select table_name, column_name from information_schema.columns where table_schema = 'public')
select file, case when ok then 'done' else 'MISSING' end as status from (values
  ('20261106000000_schema.sql',                     to_regclass('public.order_items') is not null),
  ('20261106000100_reminders_cron.sql',             exists (select 1 from pg_extension where extname = 'pg_cron')),
  ('20261106000200_leader_edit_and_location.sql',   exists (select 1 from col where t = 'groups' and c = 'location_label')),
  ('20261106000300_always_open_and_real_menus.sql', exists (select 1 from pg_proc where proname = 'open_round')),
  ('20261106000400_food_needs_and_places.sql',      to_regclass('public.food_needs') is not null),
  ('20261107000000_member_menus_and_diets.sql',     exists (select 1 from pg_proc where proname = 'allergen_keys')),
  ('20261107000100_read_only_local_menus.sql',      exists (select 1 from col where t = 'restaurants' and c = 'menu_source')),
  ('20261109000000_backfill_profiles.sql',          case when to_regclass('public.profiles') is null then false
                                                         else (xpath('/row/c/text()', query_to_xml('select count(*) as c from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)', false, true, '')))[1]::text::int = 0 end),
  ('20261110000000_several_dishes_per_person.sql',  exists (select 1 from pg_proc where proname = 'upsert_pick_line')),
  ('20261110000100_suggestions_and_replace.sql',    to_regclass('public.restaurant_suggestions') is not null),
  ('20261110000200_profile_photos.sql',             exists (select 1 from pg_constraint where conname = 'profiles_avatar_check')),
  ('20261110000300_english_names.sql',              exists (select 1 from col where t = 'menu_items' and c = 'name_en')),
  ('20261110000400_favourite_dishes.sql',           to_regclass('public.favourite_dishes') is not null),
  ('20261112000000_external_ids.sql',               exists (select 1 from col where t = 'restaurants' and c = 'external_id')),
  ('20261112000100_naver_places.sql',               exists (select 1 from pg_constraint where conname = 'places_source_check' and pg_get_constraintdef(oid) like '%naver%')),
  ('20261204000000_table_grants.sql',               has_table_privilege('authenticated', 'public.groups', 'select')),
  ('20261205000000_business_plan_features.sql',     exists (select 1 from pg_proc where proname = 'hub_status')),
  ('20261205000100_reminders_every_minute_cron.sql', exists (select 1 from pg_extension where extname = 'pg_cron')),
  ('20261206000000_halal_reports.sql',              to_regclass('public.halal_reports') is not null),
  ('seed.sql (menus loaded)',                      case when to_regclass('public.menu_items') is null then false
                                                         else (xpath('/row/c/text()', query_to_xml('select count(*) as c from public.menu_items', false, true, '')))[1]::text::int > 1000 end)
) as v(file, ok);
