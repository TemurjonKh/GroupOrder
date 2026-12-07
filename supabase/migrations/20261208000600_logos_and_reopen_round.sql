-- Logos for local restaurants and smaller chains, supplied by the project owner on 2026-12-08 and
-- saved in public/logos. Every branch with the same name gets it.
update public.restaurants r
set logo = l.logo, logo_bg = l.logo_bg
from (values
  ('KFC', '/logos/kfc.png', '#ffffff'),
  ('버거홀릭', '/logos/burgerholic.png', '#241e20'),
  ('역전우동', '/logos/yeokjeon-udon.png', '#ffffff'),
  ('두찜', '/logos/doojjim.png', '#ffffff'),
  ('핵밥', '/logos/hackbap.png', '#ffffff'),
  ('UZ케밥', '/logos/uzkebab.png', '#016235'),
  ('롤링파스타', '/logos/rolling-pasta.png', '#003f75'),
  ('김밥브라더스', '/logos/gimbap-brothers.png', '#ffffff'),
  ('쇼호나 케밥', '/logos/shohona.png', '#ffffff')
) as l(name, logo, logo_bg)
where r.name = l.name;

-- The leader takes a finalized round back to open, so people can change or remove their dishes.
-- If the deadline has passed, it moves to 15 minutes from now.
create function public.reopen_round(p_round uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_round public.order_rounds;
begin
  select * into v_round from public.order_rounds where id = p_round for update;
  if v_round.id is null or not public.is_group_leader(v_round.group_id) then
    raise exception 'leader_only';
  end if;
  if v_round.status <> 'finalized' then raise exception 'round_not_finalized'; end if;
  update public.order_rounds
    set status = 'open', finalized_at = null,
        deadline = case when deadline is not null and deadline <= now() then now() + interval '15 minutes' else deadline end
    where id = p_round;
  update public.order_items set status = 'draft', updated_at = now()
    where round_id = p_round and status = 'confirmed';
end;
$$;

revoke execute on function public.reopen_round(uuid) from public, anon;
grant execute on function public.reopen_round(uuid) to authenticated;
