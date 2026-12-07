-- Quick chat: each member can post one ready-made line to the round ("Let's try something new!"),
-- shown beside their name in Today's picks. Only fixed keys are stored, so there is no free text to
-- moderate and the app shows each line in the reader's language. Choosing another replaces it.

create table public.round_chats (
  round_id uuid not null references public.order_rounds on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  message text not null check (message in ('try_new', 'suggest', 'anything', 'light', 'spicy', 'hungry', 'late')),
  created_at timestamptz not null default now(),
  primary key (round_id, user_id)
);
alter table public.round_chats enable row level security;
revoke all on public.round_chats from anon, authenticated;
grant select on public.round_chats to authenticated;
create policy "members read their rounds' quick chats" on public.round_chats for select to authenticated
  using (exists (select 1 from public.order_rounds r where r.id = round_id and public.is_group_member(r.group_id)));

-- Posts the caller's line for an open round, or clears it when p_message is null.
create function public.set_round_chat(p_round uuid, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.order_rounds r where r.id = p_round and r.status = 'open' and public.is_group_member(r.group_id)) then
    raise exception 'round_closed';
  end if;
  if p_message is null then
    delete from public.round_chats where round_id = p_round and user_id = auth.uid();
  else
    insert into public.round_chats (round_id, user_id, message) values (p_round, auth.uid(), p_message)
    on conflict (round_id, user_id) do update set message = excluded.message, created_at = now();
  end if;
end;
$$;
revoke execute on function public.set_round_chat(uuid, text) from public, anon;
grant execute on function public.set_round_chat(uuid, text) to authenticated;

-- Lines show up on everyone's screen without a reload.
alter publication supabase_realtime add table public.round_chats;
