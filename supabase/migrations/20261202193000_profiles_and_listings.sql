create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 1 and 80),
  username text unique check (username is null or username ~ '^[A-Za-z0-9._]{3,24}$'),
  bio text not null default '' check (char_length(bio) <= 160),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 120),
  price numeric(12, 2) not null check (price >= 0),
  category text not null,
  condition text not null,
  description text not null check (char_length(trim(description)) between 1 and 3000),
  location text not null default 'Philippines',
  image_url text,
  seller_name text not null default 'ReDeal Seller',
  status text not null default 'active' check (status in ('active', 'sold', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists listings_active_created_at_idx
  on public.listings (created_at desc)
  where status = 'active';

create index if not exists listings_seller_id_idx
  on public.listings (seller_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.set_listing_seller_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select p.full_name into new.seller_name
  from public.profiles p
  where p.id = new.seller_id;
  return new;
end;
$$;

create or replace function public.sync_public_author_names()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.listings set seller_name = new.full_name where seller_id = new.id;
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists listings_set_updated_at on public.listings;
create trigger listings_set_updated_at
before update on public.listings
for each row execute function public.set_updated_at();

drop trigger if exists listings_set_seller_name on public.listings;
create trigger listings_set_seller_name
before insert or update on public.listings
for each row execute function public.set_listing_seller_name();

drop trigger if exists profiles_sync_public_author_names on public.profiles;
create trigger profiles_sync_public_author_names
after update of full_name on public.profiles
for each row when (old.full_name is distinct from new.full_name)
execute function public.sync_public_author_names();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  display_name text;
begin
  display_name := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
  if display_name is null then
    display_name := split_part(coalesce(new.email, 'student'), '@', 1);
  end if;

  insert into public.profiles (id, full_name)
  values (new.id, display_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

alter table public.profiles enable row level security;
alter table public.listings enable row level security;

drop policy if exists "Profiles are publicly readable" on public.profiles;
drop policy if exists "Users read their own profile" on public.profiles;
create policy "Users read their own profile"
on public.profiles for select
using ((select auth.uid()) = id);

drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile"
on public.profiles for update
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

drop policy if exists "Active listings are publicly readable" on public.listings;
create policy "Active listings are publicly readable"
on public.listings for select
using (status = 'active' or (select auth.uid()) = seller_id);

drop policy if exists "Authenticated users create their own listings" on public.listings;
create policy "Authenticated users create their own listings"
on public.listings for insert
with check ((select auth.uid()) = seller_id);

drop policy if exists "Sellers update their own listings" on public.listings;
create policy "Sellers update their own listings"
on public.listings for update
using ((select auth.uid()) = seller_id)
with check ((select auth.uid()) = seller_id);

drop policy if exists "Sellers delete their own listings" on public.listings;
create policy "Sellers delete their own listings"
on public.listings for delete
using ((select auth.uid()) = seller_id);
