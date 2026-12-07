-- Bapgo serves Inha University, but a new group started at the schema's first default, Teheran-ro 231
-- in Seoul. A group lists restaurants within 3 km of its location, so those groups saw only the
-- chains and none of the restaurants near Inha. New groups now start at the centre of the campus
-- (OpenStreetMap way 472447787, the point the map and menu imports measure from), and groups still
-- at the old default move there. A group whose leader set its own location keeps it.
alter table public.groups alter column lat set default 37.4494108;
alter table public.groups alter column lng set default 126.6534266;
alter table public.groups alter column location_label set default 'Inha University, Incheon';

update public.groups
set lat = 37.4494108, lng = 126.6534266, location_label = 'Inha University, Incheon'
where location_label = 'Teheran-ro 231, Seoul' and lat = 37.5030 and lng = 127.0436;
