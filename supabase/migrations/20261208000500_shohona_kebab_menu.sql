-- Shohona Kebab (쇼호나 케밥), the halal kebab place near Inha, with nine dishes, their prices and
-- photos from the restaurant's delivery-app listing (screenshots supplied by the project owner on
-- 2026-12-08). Photos are cropped from those screenshots into public/restaurants/shohona-kebab/.
-- No allergen data. Skipped where the database has no places yet or the place already has a menu.

do $r$
declare rid uuid;
begin
  if exists (select 1 from public.places where source = 'openstreetmap' and source_id = 'node/13986218614' and restaurant_id is null) then
    insert into public.restaurants (name, name_en, name_ko, cuisine, place_id, address, lat, lng, phone, menu_source, menu_source_name, menu_note, menu_checked)
    select '쇼호나 케밥', 'Shohona Kebab', '쇼호나 케밥', '케밥, 할랄', p.id, p.address, p.lat, p.lng, p.phone, null, 'Delivery app', 'Menu, prices and photos from the restaurant''s delivery-app listing, seen 2026-12-08.', '2026-12-08'
    from public.places p where p.source = 'openstreetmap' and p.source_id = 'node/13986218614'
    returning id into rid;
    insert into public.menu_items (restaurant_id, name, name_en, category, category_en, price, sort_order, contains, may_contain, ingredients, photo)
    select rid, v.name, v.name, 'Menu', null, v.price, v.ord, null, null, '{}'::text[], '/restaurants/shohona-kebab/' || v.file || '.jpg' from (values
      ('Toast Kebab Chicken', 11500, 0, 'toast-kebab-chicken'),
      ('Box Kebab Lamb', 11900, 1, 'box-kebab-lamb'),
      ('Box Kebab Chicken', 10900, 2, 'box-kebab-chicken'),
      ('Doner Kebab Chicken', 9900, 3, 'doner-kebab-chicken'),
      ('Kebab Chicken', 8900, 4, 'kebab-chicken'),
      ('Iskandar Kebab Chicken', 14400, 5, 'iskandar-kebab-chicken'),
      ('Pilaf Kebab Chicken (Turkish palov)', 11900, 6, 'pilaf-kebab-chicken'),
      ('Spicy Chicken Wings (5 pcs)', 7000, 7, 'spicy-chicken-wings'),
      ('Spicy Chicken Tender (5 pcs)', 7000, 8, 'spicy-chicken-tender')
    ) as v(name, price, ord, file);
    update public.places set restaurant_id = rid where source = 'openstreetmap' and source_id = 'node/13986218614';
  end if;
end
$r$;
