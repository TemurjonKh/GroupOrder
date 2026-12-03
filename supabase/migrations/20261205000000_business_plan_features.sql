-- Features from the business plan (Team 4, Dec 2026):
--   order deadlines that lock picks, reminders 30 and 5 minutes before, reopening for one person;
--   a lunch schedule set once per group, so each new round gets its deadline by itself;
--   "eat together" rounds that count heads; delivery fees and store minimums per restaurant;
--   who has paid; departments; dosirak catering requests; a status read for the NFC/QR Hub.

-- ---------------------------------------------------------------- groups: schedule, chat, payment

alter table public.groups
  add column lunch_days integer[] not null default '{1,2,3,4,5}'
    check (lunch_days <@ '{1,2,3,4,5,6,7}'::integer[]),
  add column auto_deadline boolean not null default false,
  add column chat_link text check (chat_link is null or (char_length(chat_link) <= 300 and chat_link ~ '^https://')),
  add column payment_note text check (char_length(payment_note) <= 200);
grant update (chat_link, payment_note) on public.groups to authenticated;

-- Departments, for larger organisations: one group per office or floor, people labelled by team.
alter table public.group_members add column department text check (char_length(department) <= 40);

-- ---------------------------------------------------------------- rounds and answers

alter table public.order_rounds
  add column reopened_for uuid[] not null default '{}',
  add column ordered_at timestamptz;
alter table public.order_items add column created_at timestamptz not null default now();

-- "joining": coming to eat together, with no dish picked (yet).
do $$
declare c record;
begin
  for c in select conname from pg_constraint
    where conrelid = 'public.order_items'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%skipped%'
  loop
    execute format('alter table public.order_items drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.order_items add constraint order_items_status_check
  check (status in ('draft', 'skipped', 'joining', 'confirmed', 'removed', 'cancelled'));
alter table public.order_items add constraint order_items_dish_check
  check (status in ('skipped', 'joining', 'cancelled', 'removed') or menu_item_id is not null);

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('reminder_30', 'reminder_10', 'reminder_5', 'reminder_manual', 'repick', 'ordered', 'pick_edited', 'reopened'));
drop index public.one_auto_reminder;
create unique index one_auto_reminder on public.notifications (user_id, round_id, type)
  where type in ('reminder_30', 'reminder_10', 'reminder_5');

-- The next lunch-day deadline in Seoul time, at least ten minutes away; null when the group has none.
create function public.next_deadline(p_group uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select min((d::date + g.default_deadline) at time zone 'Asia/Seoul')
  from public.groups g
  cross join generate_series((now() at time zone 'Asia/Seoul')::date, (now() at time zone 'Asia/Seoul')::date + 7, interval '1 day') d
  where g.id = p_group and g.auto_deadline
    and extract(isodow from d)::integer = any (g.lunch_days)
    and (d::date + g.default_deadline) at time zone 'Asia/Seoul' > now() + interval '10 minutes';
$$;

create or replace function public.open_round(p_group uuid, p_user uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.order_rounds (group_id, title, allowed_restaurant_ids, created_by, deadline)
  select g.id, 'Lunch', g.default_restaurant_ids[1:3], p_user, public.next_deadline(g.id)
  from public.groups g
  where g.id = p_group
  on conflict (group_id) where status = 'open' do nothing;
$$;

-- Picks lock at the deadline, except for anyone the leader reopened it for, or whose dish was removed.
create or replace function public.answerable_round(p_round uuid)
returns public.order_rounds language plpgsql security definer set search_path = '' as $$
declare
  v_round public.order_rounds;
begin
  select * into v_round from public.order_rounds where id = p_round for share;
  if v_round.id is null or not public.is_group_member(v_round.group_id) then
    raise exception 'not_a_member';
  end if;
  if v_round.status <> 'open' then raise exception 'round_closed'; end if;
  if v_round.deadline is not null and v_round.deadline <= now()
      and not auth.uid() = any (v_round.reopened_for)
      and not exists (select 1 from public.order_items
        where round_id = p_round and user_id = auth.uid() and status = 'removed') then
    raise exception 'deadline_passed';
  end if;
  return v_round;
end;
$$;

-- "Not joining", "cancel", or (eat-together rounds) "I'm coming" replaces the person's dishes.
create or replace function public.set_my_answer(p_round uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_status not in ('skipped', 'cancelled', 'joining') then raise exception 'invalid_status'; end if;
  perform public.answerable_round(p_round);
  delete from public.order_items where round_id = p_round and user_id = auth.uid();
  insert into public.order_items (round_id, user_id, menu_item_id, status)
    values (p_round, auth.uid(), null, p_status);
end;
$$;

create or replace function public.no_answer_members(p_round uuid)
returns table (user_id uuid) language sql stable security definer set search_path = '' as $$
  select m.user_id
  from public.order_rounds r
  join public.group_members m on m.group_id = r.group_id
  where r.id = p_round and not exists (
    select 1 from public.order_items i
    where i.round_id = r.id and i.user_id = m.user_id
      and i.status in ('draft', 'skipped', 'joining', 'confirmed'));
$$;

-- Reminders 30 and 5 minutes before the deadline, once each per person. pg_cron runs this every minute.
create or replace function public.queue_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.notifications (user_id, round_id, type)
    select n.user_id, r.id,
      case when r.deadline <= now() + interval '5 minutes' then 'reminder_5' else 'reminder_30' end
    from public.order_rounds r
    cross join lateral public.no_answer_members(r.id) n
    where r.status = 'open'
      and r.deadline > now()
      and r.deadline <= now() + interval '30 minutes'
    on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- The leader names the round, sets or clears its deadline, and chooses delivery, pickup or eating together.
create function public.set_round_settings(p_round uuid, p_title text, p_deadline timestamptz, p_mode text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_round public.order_rounds;
begin
  select * into v_round from public.order_rounds where id = p_round for update;
  if v_round.id is null or not public.is_group_leader(v_round.group_id) then raise exception 'leader_only'; end if;
  if v_round.status <> 'open' then raise exception 'round_not_open'; end if;
  if p_deadline is not null and p_deadline <= now() then raise exception 'deadline_in_past'; end if;
  if p_mode not in ('delivery', 'pickup', 'dine-in') then raise exception 'invalid_mode'; end if;
  update public.order_rounds
    set title = coalesce(nullif(trim(p_title), ''), title), deadline = p_deadline, mode = p_mode,
        reopened_for = case when p_deadline is distinct from v_round.deadline then '{}' else reopened_for end
    where id = p_round;
  -- A new deadline gets its own reminders.
  if p_deadline is distinct from v_round.deadline then
    delete from public.notifications where round_id = p_round and type in ('reminder_30', 'reminder_10', 'reminder_5');
  end if;
end;
$$;

-- After the deadline, the leader lets one person answer again (someone who was in a meeting).
create function public.reopen_for(p_round uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_round public.order_rounds;
begin
  select * into v_round from public.order_rounds where id = p_round for update;
  if v_round.id is null or not public.is_group_leader(v_round.group_id) then raise exception 'leader_only'; end if;
  if v_round.status <> 'open' then raise exception 'round_not_open'; end if;
  if not exists (select 1 from public.group_members where group_id = v_round.group_id and user_id = p_user) then
    raise exception 'target_not_a_member';
  end if;
  if not p_user = any (v_round.reopened_for) then
    update public.order_rounds set reopened_for = reopened_for || p_user where id = p_round;
    insert into public.notifications (user_id, round_id, type) values (p_user, p_round, 'reopened');
  end if;
end;
$$;

create or replace function public.mark_ordered(p_round uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_round public.order_rounds;
begin
  select * into v_round from public.order_rounds where id = p_round for update;
  if v_round.id is null or not public.is_group_leader(v_round.group_id) then
    raise exception 'leader_only';
  end if;
  if v_round.status <> 'finalized' then raise exception 'round_not_finalized'; end if;
  update public.order_rounds set status = 'ordered', ordered_at = now() where id = p_round;
  insert into public.notifications (user_id, round_id, type)
    select distinct user_id, p_round, 'ordered' from public.order_items
    where round_id = p_round and status in ('confirmed', 'joining');
  perform public.open_round(v_round.group_id, auth.uid());
end;
$$;

-- The lunch schedule: which weekdays (1 = Monday) and when picks close. With auto_deadline on,
-- every new round gets the next lunch day's deadline, and so does the open round if it has none.
create function public.set_group_schedule(p_group uuid, p_days integer[], p_deadline time, p_auto boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_group_leader(p_group) then raise exception 'leader_only'; end if;
  update public.groups
    set lunch_days = coalesce(p_days, '{}'), default_deadline = coalesce(p_deadline, default_deadline), auto_deadline = coalesce(p_auto, false)
    where id = p_group;
  if p_auto then
    update public.order_rounds set deadline = public.next_deadline(p_group)
      where group_id = p_group and status = 'open' and deadline is null;
  end if;
end;
$$;

-- ---------------------------------------------------------------- departments

-- A leader labels anyone; a person may label themselves.
create function public.set_member_department(p_group uuid, p_user uuid, p_department text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_group_leader(p_group) or (p_user = auth.uid() and public.is_group_member(p_group))) then
    raise exception 'leader_only';
  end if;
  update public.group_members set department = nullif(trim(p_department), '')
    where group_id = p_group and user_id = p_user;
end;
$$;

-- ---------------------------------------------------------------- delivery fees and minimums

-- What a store charges this group: its delivery fee and minimum order. Stores differ by branch,
-- so the leader enters them from the delivery app; nothing here is guessed.
create table public.group_restaurant_fees (
  group_id uuid not null references public.groups on delete cascade,
  restaurant_id uuid not null references public.restaurants on delete cascade,
  delivery_fee integer check (delivery_fee between 0 and 100000),
  min_order integer check (min_order between 0 and 1000000),
  updated_at timestamptz not null default now(),
  primary key (group_id, restaurant_id)
);
alter table public.group_restaurant_fees enable row level security;
revoke all on public.group_restaurant_fees from anon, authenticated;
grant select on public.group_restaurant_fees to authenticated;
create policy "members read their group's fees" on public.group_restaurant_fees for select to authenticated
  using (public.is_group_member(group_id));

create function public.set_restaurant_fees(p_group uuid, p_restaurant uuid, p_fee integer, p_min integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_group_leader(p_group) then raise exception 'leader_only'; end if;
  if p_fee is null and p_min is null then
    delete from public.group_restaurant_fees where group_id = p_group and restaurant_id = p_restaurant;
    return;
  end if;
  insert into public.group_restaurant_fees (group_id, restaurant_id, delivery_fee, min_order)
    values (p_group, p_restaurant, p_fee, p_min)
  on conflict (group_id, restaurant_id) do update
    set delivery_fee = excluded.delivery_fee, min_order = excluded.min_order, updated_at = now();
end;
$$;

-- ---------------------------------------------------------------- who has paid

-- Only a record of who paid the organiser back. The app moves no money.
create table public.payments (
  round_id uuid not null references public.order_rounds on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  marked_by uuid references public.profiles on delete set null,
  paid_at timestamptz not null default now(),
  primary key (round_id, user_id)
);
alter table public.payments enable row level security;
revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
create policy "members read their rounds' payments" on public.payments for select to authenticated
  using (exists (select 1 from public.order_rounds r where r.id = round_id and public.is_group_member(r.group_id)));

-- A person marks themselves paid; a leader marks anyone, and is the only one who can undo it for someone else.
create function public.set_paid(p_round uuid, p_user uuid, p_paid boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid;
begin
  select group_id into v_group from public.order_rounds where id = p_round;
  if v_group is null or not public.is_group_member(v_group) then raise exception 'not_a_member'; end if;
  if p_user <> auth.uid() and not public.is_group_leader(v_group) then raise exception 'leader_only'; end if;
  if p_paid then
    insert into public.payments (round_id, user_id, marked_by) values (p_round, p_user, auth.uid())
      on conflict do nothing;
  else
    delete from public.payments where round_id = p_round and user_id = p_user;
  end if;
end;
$$;

-- ---------------------------------------------------------------- dosirak catering requests

-- A leader plans a lunchbox order for an event and keeps track of it. The app does not send it:
-- the leader calls or fills in the supplier's own form, with the message the app prepares.
create table public.catering_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  created_by uuid references public.profiles on delete set null,
  supplier text not null check (char_length(supplier) between 1 and 80),
  event_date date not null,
  deliver_at time not null,
  headcount integer not null check (headcount between 1 and 5000),
  budget_per_person integer check (budget_per_person between 0 and 1000000),
  address text not null check (char_length(address) between 1 and 200),
  note text check (char_length(note) <= 500),
  status text not null default 'planned' check (status in ('planned', 'requested', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);
create index catering_requests_group_idx on public.catering_requests (group_id, event_date desc);
alter table public.catering_requests enable row level security;
revoke all on public.catering_requests from anon, authenticated;
grant select on public.catering_requests to authenticated;
create policy "members read their group's catering" on public.catering_requests for select to authenticated
  using (public.is_group_member(group_id));

create function public.save_catering_request(
  p_group uuid, p_supplier text, p_date date, p_time time, p_headcount integer,
  p_budget integer, p_address text, p_note text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not public.is_group_leader(p_group) then raise exception 'leader_only'; end if;
  if p_date < (now() at time zone 'Asia/Seoul')::date then raise exception 'date_in_past'; end if;
  insert into public.catering_requests (group_id, created_by, supplier, event_date, deliver_at, headcount, budget_per_person, address, note)
    values (p_group, auth.uid(), trim(p_supplier), p_date, p_time, p_headcount, p_budget, trim(p_address), nullif(trim(p_note), ''))
    returning id into v_id;
  return v_id;
end;
$$;

create function public.set_catering_status(p_request uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid;
begin
  select group_id into v_group from public.catering_requests where id = p_request;
  if v_group is null or not public.is_group_leader(v_group) then raise exception 'leader_only'; end if;
  if p_status not in ('planned', 'requested', 'confirmed', 'cancelled') then raise exception 'invalid_status'; end if;
  update public.catering_requests set status = p_status where id = p_request;
end;
$$;

-- ---------------------------------------------------------------- Hub status

-- What the NFC/QR Hub's light shows. Knowing the invite code already lets anyone join, so it may
-- read this much without logging in: counts and times, never names or dishes.
create function public.hub_status(p_code text)
returns table (group_name text, round_status text, deadline timestamptz, mode text,
               answered integer, not_joining integer, no_answer integer, members integer)
language sql stable security definer set search_path = '' as $$
  select g.name, r.status, r.deadline, r.mode,
    (select count(distinct i.user_id) from public.order_items i
      where i.round_id = r.id and i.status in ('draft', 'confirmed', 'joining'))::integer,
    (select count(distinct i.user_id) from public.order_items i
      where i.round_id = r.id and i.status = 'skipped')::integer,
    (select count(*) from public.no_answer_members(r.id))::integer,
    (select count(*) from public.group_members m where m.group_id = g.id)::integer
  from public.groups g
  left join lateral (select * from public.order_rounds x where x.group_id = g.id and x.status <> 'ordered'
    order by x.created_at desc limit 1) r on true
  where g.invite_code = p_code;
$$;

-- ---------------------------------------------------------------- access

revoke execute on function
  public.next_deadline(uuid),
  public.set_round_settings(uuid, text, timestamptz, text),
  public.reopen_for(uuid, uuid),
  public.set_group_schedule(uuid, integer[], time, boolean),
  public.set_member_department(uuid, uuid, text),
  public.set_restaurant_fees(uuid, uuid, integer, integer),
  public.set_paid(uuid, uuid, boolean),
  public.save_catering_request(uuid, text, date, time, integer, integer, text, text),
  public.set_catering_status(uuid, text),
  public.hub_status(text)
from public, anon, authenticated;
grant execute on function
  public.set_round_settings(uuid, text, timestamptz, text),
  public.reopen_for(uuid, uuid),
  public.set_group_schedule(uuid, integer[], time, boolean),
  public.set_member_department(uuid, uuid, text),
  public.set_restaurant_fees(uuid, uuid, integer, integer),
  public.set_paid(uuid, uuid, boolean),
  public.save_catering_request(uuid, text, date, time, integer, integer, text, text),
  public.set_catering_status(uuid, text)
to authenticated;
grant execute on function public.hub_status(text) to anon, authenticated;

alter publication supabase_realtime add table public.payments;

notify pgrst, 'reload schema';
