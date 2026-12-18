-- trips_add_owner only runs as a trigger; nobody needs to call it over the API.
revoke all on function public.trips_add_owner() from public, anon, authenticated;
