-- A booking (hotel, flight…) can be split with the trip: it then has one
-- linked expense in Budget & split that follows the booking and goes with it.
alter table public.trip_bookings add constraint trip_bookings_id_trip unique (id, trip_id);

alter table public.trip_expenses add column booking_id uuid;
alter table public.trip_expenses add constraint trip_expenses_booking_once unique (booking_id);
alter table public.trip_expenses add constraint trip_expenses_booking_fk
  foreign key (booking_id, trip_id) references public.trip_bookings (id, trip_id) on delete cascade;

-- Same as before, plus the booking link.
create or replace function public.save_trip_expense(expense jsonb, shares jsonb)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  e_id uuid := (expense ->> 'id')::uuid;
  e_trip uuid := (expense ->> 'trip_id')::uuid;
  total numeric(12, 2) := (expense ->> 'amount')::numeric;
  share_sum numeric(12, 2);
begin
  if jsonb_typeof(shares) <> 'array' or jsonb_array_length(shares) = 0 then
    raise exception 'Pick at least one person to split with' using errcode = '22023';
  end if;
  select coalesce(sum((s ->> 'amount')::numeric), 0) into share_sum from jsonb_array_elements(shares) s;
  if share_sum <> total then
    raise exception 'The split adds up to %, not %', share_sum, total using errcode = '22023';
  end if;

  insert into public.trip_expenses (id, trip_id, title, amount, category, date, paid_by, split_mode, slip_path, booking_id)
  values (e_id, e_trip, expense ->> 'title', total, expense ->> 'category', (expense ->> 'date')::date,
          (expense ->> 'paid_by')::uuid, expense ->> 'split_mode', nullif(expense ->> 'slip_path', ''),
          nullif(expense ->> 'booking_id', '')::uuid)
  on conflict (id) do update set
    title = excluded.title, amount = excluded.amount, category = excluded.category, date = excluded.date,
    paid_by = excluded.paid_by, split_mode = excluded.split_mode, slip_path = excluded.slip_path,
    booking_id = excluded.booking_id
  where public.trip_expenses.trip_id = e_trip;

  delete from public.trip_expense_shares x
  where x.expense_id = e_id
    and x.member_id not in (select (s ->> 'member_id')::uuid from jsonb_array_elements(shares) s);
  insert into public.trip_expense_shares (expense_id, trip_id, member_id, amount)
  select e_id, e_trip, (s ->> 'member_id')::uuid, (s ->> 'amount')::numeric
  from jsonb_array_elements(shares) s
  on conflict (expense_id, member_id) do update set amount = excluded.amount;
end;
$$;
revoke all on function public.save_trip_expense(jsonb, jsonb) from public, anon;
grant execute on function public.save_trip_expense(jsonb, jsonb) to authenticated;
