-- Run once in the Supabase SQL editor. Players can READ points but never write them:
-- only the Edge Function (service role) does, so points cannot be edited from the app.
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null, pet_id int, points int not null default 0, created_at timestamptz default now());
create table spots (id text primary key, reference_url text not null);   -- the server's own copy of each reference photo
create table captures (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles(id) on delete cascade, spot_id text not null,
  similarity int not null, status text not null check (status in ('match', 'decline')),
  lng double precision, lat double precision, created_at timestamptz default now());
create unique index one_match_per_spot on captures (user_id, spot_id) where status = 'match';
alter table profiles enable row level security;
alter table spots enable row level security;       -- no policies: service role only
alter table captures enable row level security;
create policy "profiles readable" on profiles for select using (true);
create policy "own captures readable" on captures for select using (auth.uid() = user_id);
create function add_points(uid uuid, n int) returns void language sql security definer as
  $$ update profiles set points = points + n where id = uid $$;
revoke execute on function add_points(uuid, int) from public, anon, authenticated;
