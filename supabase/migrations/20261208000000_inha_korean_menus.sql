-- Seven Korean restaurants near Inha with their menus, from a list collected from Diningcode on
-- 2026-12-08 (supplied by the project owner). Each one sits on its OpenStreetMap place on the map.
-- Only names and prices are used: the list's ingredients were guessed, not published, so every dish
-- stays "no data" for allergens. Prices are as listed and may be out of date.
-- Skipped where the database has no places yet (a fresh database) or the place already has a menu.

do $r$
declare rid uuid;
begin
  if exists (select 1 from public.places where source = 'openstreetmap' and source_id = 'node/13986167632' and restaurant_id is null) then
    insert into public.restaurants (name, name_en, name_ko, cuisine, place_id, address, lat, lng, phone, menu_source, menu_source_name, menu_note, menu_checked)
    select '더진국 인하대점', 'The Jinkook', '더진국 인하대점', '국밥, 순대국', p.id, p.address, p.lat, p.lng, p.phone, 'https://www.diningcode.com/profile.php?rid=AMIcwjy3WtJk', 'Diningcode', 'Menu and prices from a list collected from Diningcode on 2026-12-08. Prices are not confirmed by the restaurant, and there is no allergen data.', '2026-12-08'
    from public.places p where p.source = 'openstreetmap' and p.source_id = 'node/13986167632'
    returning id into rid;
    insert into public.menu_items (restaurant_id, name, name_en, category, category_en, price, sort_order, contains, may_contain, ingredients)
    select rid, v.name, v.name_en, 'Menu', null, v.price, v.ord, null, null, '{}'::text[] from (values
      ('수육국밥', 'Pork rice soup', 9000, 0),
      ('순대국밥', 'Blood sausage rice soup', 9000, 1),
      ('얼큰국밥', 'Spicy rice soup', 9500, 2),
      ('옛날전통순대국', 'Traditional sausage soup', 12000, 3),
      ('직화구이냉면', 'Cold noodles with grilled meat', 9500, 4),
      ('토종순대', 'Korean sausage', 8000, 5),
      ('감자만두', 'Potato dumplings', 7000, 6),
      ('남도떡갈비', 'Grilled meat patties', 5000, 7)
    ) as v(name, name_en, price, ord);
    update public.places set restaurant_id = rid where source = 'openstreetmap' and source_id = 'node/13986167632';
  end if;
end
$r$;

do $r$
declare rid uuid;
begin
  if exists (select 1 from public.places where source = 'openstreetmap' and source_id = 'node/13986183537' and restaurant_id is null) then
    insert into public.restaurants (name, name_en, name_ko, cuisine, place_id, address, lat, lng, phone, menu_source, menu_source_name, menu_note, menu_checked)
    select '촌닭 인하대점', 'Chondak', '촌닭 인하대점', '찜닭', p.id, p.address, p.lat, p.lng, p.phone, 'https://www.diningcode.com/profile.php?rid=fSqjMv85EB7P', 'Diningcode', 'Menu and prices from a list collected from Diningcode on 2026-12-08. Prices are not confirmed by the restaurant, and there is no allergen data.', '2026-12-08'
    from public.places p where p.source = 'openstreetmap' and p.source_id = 'node/13986183537'
    returning id into rid;
    insert into public.menu_items (restaurant_id, name, name_en, category, category_en, price, sort_order, contains, may_contain, ingredients)
    select rid, v.name, v.name_en, 'Menu', null, v.price, v.ord, null, null, '{}'::text[] from (values
      ('오븐구이 순살찜닭 소', 'Oven braised chicken small', 18000, 0),
      ('오븐구이 순살찜닭 중', 'Oven braised chicken medium', 26000, 1),
      ('오븐구이 순살찜닭 대', 'Oven braised chicken large', 32000, 2),
      ('냄비 순살찜닭 소', 'Pot braised chicken small', 18000, 3),
      ('냄비 순살찜닭 중', 'Pot braised chicken medium', 26000, 4),
      ('냄비 순살찜닭 대', 'Pot braised chicken large', 32000, 5)
    ) as v(name, name_en, price, ord);
    update public.places set restaurant_id = rid where source = 'openstreetmap' and source_id = 'node/13986183537';
  end if;
end
$r$;

do $r$
declare rid uuid;
begin
  if exists (select 1 from public.places where source = 'openstreetmap' and source_id = 'node/13986183515' and restaurant_id is null) then
    insert into public.restaurants (name, name_en, name_ko, cuisine, place_id, address, lat, lng, phone, menu_source, menu_source_name, menu_note, menu_checked)
    select '삼청당 인하대점', 'Samcheongdang', '삼청당 인하대점', '김밥, 우동', p.id, p.address, p.lat, p.lng, p.phone, 'https://www.diningcode.com/profile.php?rid=Zt3wGaSjsuP3', 'Diningcode', 'Menu and prices from a list collected from Diningcode on 2026-12-08. Prices are not confirmed by the restaurant, and there is no allergen data.', '2026-12-08'
    from public.places p where p.source = 'openstreetmap' and p.source_id = 'node/13986183515'
    returning id into rid;
    insert into public.menu_items (restaurant_id, name, name_en, category, category_en, price, sort_order, contains, may_contain, ingredients)
    select rid, v.name, v.name_en, 'Menu', null, v.price, v.ord, null, null, '{}'::text[] from (values
      ('아보 명란마요 김밥', 'Avocado pollock roe mayo gimbap', 6200, 0),
      ('묵은지 김밥', 'Aged kimchi gimbap', 5300, 1),
      ('묵은지 참치 김밥', 'Kimchi tuna gimbap', 6200, 2),
      ('더블베이컨 김밥', 'Double bacon gimbap', 6700, 3),
      ('명란버터우동', 'Roe butter udon', 7800, 4),
      ('베이컨명란크림우동', 'Bacon roe cream udon', 9800, 5),
      ('로제떡볶이', 'Rose tteokbokki', 9200, 6),
      ('아보카도 명란덮밥', 'Avocado roe rice bowl', 9500, 7)
    ) as v(name, name_en, price, ord);
    update public.places set restaurant_id = rid where source = 'openstreetmap' and source_id = 'node/13986183515';
  end if;
end
$r$;

do $r$
declare rid uuid;
begin
  if exists (select 1 from public.places where source = 'openstreetmap' and source_id = 'node/13986157380' and restaurant_id is null) then
    insert into public.restaurants (name, name_en, name_ko, cuisine, place_id, address, lat, lng, phone, menu_source, menu_source_name, menu_note, menu_checked)
    select '내동칼국수', 'Naedong Kalguksu', '내동칼국수', '칼국수', p.id, p.address, p.lat, p.lng, p.phone, 'https://www.diningcode.com/profile.php?rid=noe8adyw147V', 'Diningcode', 'Menu and prices from a list collected from Diningcode on 2026-12-08. Prices are not confirmed by the restaurant, and there is no allergen data.', '2026-12-08'
    from public.places p where p.source = 'openstreetmap' and p.source_id = 'node/13986157380'
    returning id into rid;
    insert into public.menu_items (restaurant_id, name, name_en, category, category_en, price, sort_order, contains, may_contain, ingredients)
    select rid, v.name, v.name_en, 'Menu', null, v.price, v.ord, null, null, '{}'::text[] from (values
      ('얼큰고기국밥', 'Spicy meat rice soup', 5000, 0),
      ('생고기김치찌개', 'Pork kimchi stew', 5500, 1),
      ('스팸부대찌개', 'Spam army stew', 5500, 2),
      ('칼국수', 'Knife cut noodles', 5000, 3),
      ('손수제비', 'Hand torn dough soup', 5000, 4),
      ('칼제비', 'Noodle and dough soup', 6500, 5),
      ('비빔칼국수', 'Spicy knife cut noodles', 6000, 6),
      ('만두국', 'Dumpling soup', 5500, 7),
      ('떡만두국', 'Rice cake dumpling soup', 5500, 8),
      ('제육볶음', 'Spicy stir fried pork', 6500, 9),
      ('치즈제육', 'Cheese spicy pork', 7000, 10),
      ('고기만두', 'Meat dumplings', 4000, 11),
      ('김치만두', 'Kimchi dumplings', 4000, 12)
    ) as v(name, name_en, price, ord);
    update public.places set restaurant_id = rid where source = 'openstreetmap' and source_id = 'node/13986157380';
  end if;
end
$r$;

do $r$
declare rid uuid;
begin
  if exists (select 1 from public.places where source = 'openstreetmap' and source_id = 'node/9731905053' and restaurant_id is null) then
    insert into public.restaurants (name, name_en, name_ko, cuisine, place_id, address, lat, lng, phone, menu_source, menu_source_name, menu_note, menu_checked)
    select '맛사랑', 'Mat Sarang', '맛사랑', '한식', p.id, p.address, p.lat, p.lng, p.phone, 'https://www.diningcode.com/profile.php?rid=36ByMutCyoJF', 'Diningcode', 'Menu and prices from a list collected from Diningcode on 2026-12-08. Prices are not confirmed by the restaurant, and there is no allergen data.', '2026-12-08'
    from public.places p where p.source = 'openstreetmap' and p.source_id = 'node/9731905053'
    returning id into rid;
    insert into public.menu_items (restaurant_id, name, name_en, category, category_en, price, sort_order, contains, may_contain, ingredients)
    select rid, v.name, v.name_en, 'Menu', null, v.price, v.ord, null, null, '{}'::text[] from (values
      ('제육볶음', 'Spicy stir fried pork', 8000, 0),
      ('돈까스', 'Pork cutlet', 8000, 1),
      ('순두부찌개', 'Soft tofu stew', null::integer, 2)
    ) as v(name, name_en, price, ord);
    update public.places set restaurant_id = rid where source = 'openstreetmap' and source_id = 'node/9731905053';
  end if;
end
$r$;

do $r$
declare rid uuid;
begin
  if exists (select 1 from public.places where source = 'openstreetmap' and source_id = 'node/13986242525' and restaurant_id is null) then
    insert into public.restaurants (name, name_en, name_ko, cuisine, place_id, address, lat, lng, phone, menu_source, menu_source_name, menu_note, menu_checked)
    select '가마솥순대국 인하대점', 'Gamasot Sundaeguk', '가마솥순대국 인하대점', '순대국밥', p.id, p.address, p.lat, p.lng, p.phone, 'https://www.diningcode.com/profile.php?rid=CyNdFqIksFBm', 'Diningcode', 'Menu and prices from a list collected from Diningcode on 2026-12-08. Prices are not confirmed by the restaurant, and there is no allergen data.', '2026-12-08'
    from public.places p where p.source = 'openstreetmap' and p.source_id = 'node/13986242525'
    returning id into rid;
    insert into public.menu_items (restaurant_id, name, name_en, category, category_en, price, sort_order, contains, may_contain, ingredients)
    select rid, v.name, v.name_en, 'Menu', null, v.price, v.ord, null, null, '{}'::text[] from (values
      ('순대국', 'Blood sausage soup', 10000, 0),
      ('고기만 순대국', 'Meat only soup', 10000, 1),
      ('순대만 순대국', 'Sausage only soup', 10000, 2),
      ('순대국 특', 'Large sausage soup', 11000, 3)
    ) as v(name, name_en, price, ord);
    update public.places set restaurant_id = rid where source = 'openstreetmap' and source_id = 'node/13986242525';
  end if;
end
$r$;

do $r$
declare rid uuid;
begin
  if exists (select 1 from public.places where source = 'openstreetmap' and source_id = 'node/13986157378' and restaurant_id is null) then
    insert into public.restaurants (name, name_en, name_ko, cuisine, place_id, address, lat, lng, phone, menu_source, menu_source_name, menu_note, menu_checked)
    select '박지혜 모던순대국 소머리국밥 인하직영점', 'Park Ji-hye Modern Sundaeguk', '박지혜 모던순대국 소머리국밥 인하직영점', '순대국밥, 해장국', p.id, p.address, p.lat, p.lng, p.phone, 'https://www.diningcode.com/profile.php?rid=Unb6iw5JbIk2', 'Diningcode', 'Menu and prices from a list collected from Diningcode on 2026-12-08. Prices are not confirmed by the restaurant, and there is no allergen data.', '2026-12-08'
    from public.places p where p.source = 'openstreetmap' and p.source_id = 'node/13986157378'
    returning id into rid;
    insert into public.menu_items (restaurant_id, name, name_en, category, category_en, price, sort_order, contains, may_contain, ingredients)
    select rid, v.name, v.name_en, 'Menu', null, v.price, v.ord, null, null, '{}'::text[] from (values
      ('사골순대국', 'Bone broth sausage soup', 9000, 0),
      ('사골섞어순대국', 'Mixed sausage soup', 10000, 1),
      ('선지해장국', 'Blood curd soup', 9000, 2),
      ('황태해장국', 'Dried pollock soup', 9000, 3),
      ('내장탕', 'Offal soup', 12000, 4),
      ('도가니탕', 'Beef knee soup', 14000, 5),
      ('김치찌개', 'Kimchi stew', 9000, 6),
      ('우삼겹된장찌개', 'Beef soybean stew', 9000, 7),
      ('해물된장찌개', 'Seafood soybean stew', 9000, 8),
      ('해물순두부', 'Seafood tofu stew', 9000, 9),
      ('부대찌개', 'Army stew', 10000, 10),
      ('삼계탕', 'Ginseng chicken soup', 15000, 11),
      ('소머리국밥', 'Beef head rice soup', 13000, 12),
      ('뼈해장국', 'Pork bone soup', 10000, 13)
    ) as v(name, name_en, price, ord);
    update public.places set restaurant_id = rid where source = 'openstreetmap' and source_id = 'node/13986157378';
  end if;
end
$r$;
