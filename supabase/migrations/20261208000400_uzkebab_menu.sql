-- Uzkebab (UZ케밥), the Uzbek kebab place near Inha that OpenStreetMap tags halal, with the dishes
-- and prices its Diningcode page lists, as shown in web search results on 2026-12-08 (Diningcode
-- itself does not allow bots, so it was not read directly). Only part of the menu: five dishes.
-- No allergen data. Skipped where the database has no places yet or the place already has a menu.

do $r$
declare rid uuid;
begin
  if exists (select 1 from public.places where source = 'openstreetmap' and source_id = 'node/9695063827' and restaurant_id is null) then
    insert into public.restaurants (name, name_en, name_ko, cuisine, place_id, address, lat, lng, phone, menu_source, menu_source_name, menu_note, menu_checked)
    select 'UZ케밥', 'Uzkebab', 'UZ케밥', '케밥, 우즈베키스탄', p.id, p.address, p.lat, p.lng, p.phone, 'https://www.diningcode.com/profile.php?rid=ppNo4wzym7bC', 'Diningcode', 'Part of the menu (five dishes) with prices as listed on Diningcode, seen 2026-12-08. Prices are not confirmed by the restaurant.', '2026-12-08'
    from public.places p where p.source = 'openstreetmap' and p.source_id = 'node/9695063827'
    returning id into rid;
    insert into public.menu_items (restaurant_id, name, name_en, category, category_en, price, sort_order, contains, may_contain, ingredients)
    select rid, v.name, v.name_en, 'Menu', null, v.price, v.ord, null, null, '{}'::text[] from (values
      ('케밥미니 소고기', 'Mini beef kebab', 7900, 0),
      ('케밥미니 치킨', 'Mini chicken kebab', 6900, 1),
      ('케밥미니 믹스', 'Mini mixed kebab', 7500, 2),
      ('Iskender Kebab', 'Iskender kebab', 10000, 3),
      ('Kazan Kebab', 'Kazan kebab', 12000, 4)
    ) as v(name, name_en, price, ord);
    update public.places set restaurant_id = rid where source = 'openstreetmap' and source_id = 'node/9695063827';
  end if;
end
$r$;
