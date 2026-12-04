-- Chain logos now live in the app (public/logos) instead of being linked from each brand's site,
-- and every chain we could get one for has it. The seed only adds missing restaurants, so this
-- sets them on the rows that already exist. Branches (e.g. Burger King Inha Univ. Station) match
-- by their English name. Isaac Toast and Compose Coffee keep no logo.
update public.restaurants r
set logo = l.logo, logo_bg = l.logo_bg
from (values
  ('Baskin-Robbins', '/logos/baskin.png', '#ffffff'),
  ('BBQ', '/logos/bbq.png', '#ffffff'),
  ('Burger King', '/logos/burgerking.png', '#ffffff'),
  ('Burger King Inha Univ. Station', '/logos/burgerking.png', '#ffffff'),
  ('Gong Cha', '/logos/gongcha.png', '#ffffff'),
  ('Kyochon Chicken', '/logos/kyochon.png', '#ffffff'),
  ('Mammoth Coffee', '/logos/mammoth.png', '#ffffff'),
  ('McDonald''s', '/logos/mcdonalds.png', '#ffffff'),
  ('Mega MGC Coffee', '/logos/mega.png', '#ffffff'),
  ('Mom''s Touch', '/logos/momstouch.png', '#ffffff'),
  ('Paik''s Coffee', '/logos/paik.png', '#ffffff'),
  ('Pizza School', '/logos/pizzaschool.png', '#ffffff'),
  ('Popeyes', '/logos/popeyes.png', '#ffffff'),
  ('Popeyes Inha Univ. Station', '/logos/popeyes.png', '#ffffff'),
  ('Puradak Chicken', '/logos/puradak.png', '#ffffff'),
  ('Starbucks', '/logos/starbucks.png', '#ffffff'),
  ('Starbucks Inha Univ. Station', '/logos/starbucks.png', '#ffffff'),
  ('Subway', '/logos/subway.png', '#ffffff'),
  ('Sulbing', '/logos/sulbing.png', '#5b3527'),
  ('The Venti', '/logos/venti.png', '#ffffff')
) as l(name, logo, logo_bg)
where r.name = l.name or r.name_en = l.name;
