-- Booking sites (Agoda, Booking.com, airlines) hand out links far longer than
-- 500 characters, so a pasted booking link failed to save. Allow up to 2000.
alter table public.trip_bookings drop constraint if exists trip_bookings_link_check;
alter table public.trip_bookings add constraint trip_bookings_link_check
  check (link is null or length(link) <= 2000);

alter table public.trip_links drop constraint if exists trip_links_url_check;
alter table public.trip_links add constraint trip_links_url_check
  check (length(url) between 1 and 2000);

alter table public.trip_looks drop constraint if exists trip_looks_inspo_url_check;
alter table public.trip_looks add constraint trip_looks_inspo_url_check
  check (inspo_url is null or length(inspo_url) <= 2000);
