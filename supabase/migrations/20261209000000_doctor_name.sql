-- Navn på egen læge (bruges i 3-dages måleskemaet til lægen). CPR-nummer gemmes bevidst ikke.
alter table public.profiles add column if not exists doctor_name text;
