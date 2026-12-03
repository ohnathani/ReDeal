create table if not exists public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table if not exists public.cart_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  author_name text not null default 'ReDeal Member',
  title text not null check (char_length(trim(title)) between 5 and 120),
  category text not null,
  budget numeric(12, 2) not null check (budget > 0),
  description text not null check (char_length(trim(description)) between 10 and 2000),
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists requests_active_created_at_idx
  on public.requests (created_at desc) where status = 'active';
create index if not exists requests_author_id_idx on public.requests (author_id);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  context_type text not null check (context_type in ('listing', 'request')),
  context_id text not null,
  context_title text not null,
  context_price numeric(12, 2),
  context_image text,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  buyer_name text not null default 'ReDeal Member',
  seller_name text not null default 'ReDeal Member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversations_distinct_participants check (buyer_id <> seller_id),
  constraint conversations_context_participants_unique
    unique (context_type, context_id, buyer_id, seller_id)
);

create index if not exists conversations_buyer_updated_idx
  on public.conversations (buyer_id, updated_at desc);
create index if not exists conversations_seller_updated_idx
  on public.conversations (seller_id, updated_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at);

create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb
    check (jsonb_typeof(preferences) = 'object'),
  updated_at timestamptz not null default now()
);

create or replace function public.set_request_author_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select p.full_name into new.author_name
  from public.profiles p
  where p.id = new.author_id;
  return new;
end;
$$;

create or replace function public.sync_request_author_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.requests set author_name = new.full_name where author_id = new.id;
  return new;
end;
$$;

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

create or replace function public.set_conversation_participant_names()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.context_type = 'listing' then
    select l.seller_id, l.title, l.price, l.image_url
      into new.seller_id, new.context_title, new.context_price, new.context_image
    from public.listings l
    where l.id::text = new.context_id and l.status = 'active';
    if not found then
      raise exception 'This listing is not available for messaging.';
    end if;
  else
    select r.author_id, r.title, r.budget
      into new.seller_id, new.context_title, new.context_price
    from public.requests r
    where r.id::text = new.context_id and r.status = 'active';
    if not found then
      raise exception 'This request is not available for messaging.';
    end if;
    new.context_image := null;
  end if;

  if new.buyer_id = new.seller_id then
    raise exception 'You cannot start a conversation with yourself.';
  end if;

  select p.full_name into new.buyer_name
  from public.profiles p
  where p.id = new.buyer_id;
  select p.full_name into new.seller_name
  from public.profiles p
  where p.id = new.seller_id;
  return new;
end;
$$;

create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations
  set updated_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists requests_set_updated_at on public.requests;
create trigger requests_set_updated_at
before update on public.requests
for each row execute function public.set_updated_at();

drop trigger if exists requests_set_author_name on public.requests;
create trigger requests_set_author_name
before insert or update on public.requests
for each row execute function public.set_request_author_name();

drop trigger if exists requests_sync_author_name on public.profiles;
create trigger requests_sync_author_name
after update of full_name on public.profiles
for each row when (old.full_name is distinct from new.full_name)
execute function public.sync_request_author_name();

drop trigger if exists conversations_set_participant_names on public.conversations;
create trigger conversations_set_participant_names
before insert or update on public.conversations
for each row execute function public.set_conversation_participant_names();

drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation
after insert on public.messages
for each row execute function public.touch_conversation_on_message();

drop trigger if exists user_settings_set_updated_at on public.user_settings;
create trigger user_settings_set_updated_at
before update on public.user_settings
for each row execute function public.set_updated_at();

alter table public.favorites enable row level security;
alter table public.cart_items enable row level security;
alter table public.requests enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "Users manage their own favorites" on public.favorites;
create policy "Users manage their own favorites"
on public.favorites for all
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own cart" on public.cart_items;
create policy "Users manage their own cart"
on public.cart_items for all
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Active requests are public" on public.requests;
create policy "Active requests are public"
on public.requests for select
using (status = 'active' or (select auth.uid()) = author_id);

drop policy if exists "Users create their own requests" on public.requests;
create policy "Users create their own requests"
on public.requests for insert
with check ((select auth.uid()) = author_id);

drop policy if exists "Users update their own requests" on public.requests;
create policy "Users update their own requests"
on public.requests for update
using ((select auth.uid()) = author_id)
with check ((select auth.uid()) = author_id);

drop policy if exists "Users delete their own requests" on public.requests;
create policy "Users delete their own requests"
on public.requests for delete
using ((select auth.uid()) = author_id);

drop policy if exists "Participants read conversations" on public.conversations;
create policy "Participants read conversations"
on public.conversations for select
using ((select auth.uid()) in (buyer_id, seller_id));

drop policy if exists "Buyers create conversations" on public.conversations;
create policy "Buyers create conversations"
on public.conversations for insert
with check ((select auth.uid()) = buyer_id and buyer_id <> seller_id);

drop policy if exists "Participants read messages" on public.messages;
create policy "Participants read messages"
on public.messages for select
using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (select auth.uid()) in (c.buyer_id, c.seller_id)
  )
);

drop policy if exists "Participants send messages as themselves" on public.messages;
create policy "Participants send messages as themselves"
on public.messages for insert
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (select auth.uid()) in (c.buyer_id, c.seller_id)
  )
);

drop policy if exists "Recipients mark messages read" on public.messages;
create policy "Recipients mark messages read"
on public.messages for update
using (
  sender_id <> (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (select auth.uid()) in (c.buyer_id, c.seller_id)
  )
)
with check (
  sender_id <> (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (select auth.uid()) in (c.buyer_id, c.seller_id)
  )
);

drop policy if exists "Users manage their own settings" on public.user_settings;
create policy "Users manage their own settings"
on public.user_settings for all
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.listings to authenticated;
grant select on public.listings to anon;
grant select, insert, update, delete on public.favorites, public.cart_items to authenticated;
grant select, insert, update, delete on public.requests to authenticated;
grant select, insert on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
grant select, insert, update on public.user_settings to authenticated;
grant select on public.requests to anon;
