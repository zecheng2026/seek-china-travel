-- Apply before deploying the historical reviews frontend.
begin;
alter table public.traveler_reviews alter column email drop not null, alter column rating drop not null, add column if not exists country text, add column if not exists travel_date date;
grant select (country, travel_date) on public.traveler_reviews to anon, authenticated;
commit;
-- Existing public submission forms continue to require email and rating.
