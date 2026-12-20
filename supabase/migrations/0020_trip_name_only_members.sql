-- People on a trip who aren't on the app (yet): just a name, no email.
-- They can be split with like anyone else. Adding an email later turns the
-- row into a normal invite, which joins them up when they sign in.
alter table public.trip_members alter column email drop not null;
alter table public.trip_members add constraint trip_members_email_or_name
  check (email is not null or length(trim(coalesce(display_name, ''))) between 1 and 60);

-- Nobody can point a member row at someone else's account: user_id is only
-- ever filled by that person joining (claim_trip_invites runs as them).
create or replace function public.trip_members_guard()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
     and (old.user_id is not null or new.user_id is distinct from (select auth.uid())) then
    raise exception 'Only that person can join with this invite' using errcode = '42501';
  end if;
  if new.trip_id <> old.trip_id then
    raise exception 'A member stays on their trip' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.trip_members_guard() from public, anon, authenticated;
create trigger trip_members_guard before update on public.trip_members
  for each row execute function public.trip_members_guard();
