-- One shop on several devices. Every device signs in with the same account.
-- Each change is stored once and gets the next number, so all devices replay
-- the same changes in the same order. Safe to run again.
create schema if not exists pos_private;
revoke all on schema pos_private from public, anon, authenticated;

create table if not exists pos_private.shops (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 -- Number of the latest change.
 seq bigint not null default 1,
 -- A full copy of the records at one number. New devices start from it.
 copy_seq bigint not null default 1,
 copy jsonb not null check (jsonb_typeof(copy) = 'object'),
 -- Devices older than this number must load the copy again.
 replaced_seq bigint not null default 1,
 saved_at timestamptz not null default now()
);
create table if not exists pos_private.shop_changes (
 owner_id uuid not null references pos_private.shops(owner_id) on delete cascade,
 seq bigint not null,
 id uuid not null,
 device_id uuid not null,
 at bigint not null,
 action jsonb not null check (jsonb_typeof(action) = 'object' and pg_column_size(action) < 65536),
 saved_at timestamptz not null default now(),
 primary key (owner_id, seq),
 unique (owner_id, id)
);
alter table pos_private.shops enable row level security;
alter table pos_private.shop_changes enable row level security;
revoke all on pos_private.shops, pos_private.shop_changes from public, anon, authenticated;

-- The signed-in account. A guest without an email and password has no shop.
create or replace function pos_private.shop_owner()
returns uuid language plpgsql stable set search_path = '' as $$
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
   raise exception 'Sign in to share records';
 end if;
 return auth.uid();
end;
$$;

-- The first device puts its records online. Returns false if a shop exists.
create or replace function public.start_shop(first_copy jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
 insert into pos_private.shops(owner_id, copy) values (pos_private.shop_owner(), first_copy)
 on conflict (owner_id) do nothing;
 return found;
end;
$$;

-- The full copy for a new device, or null when the account has no shop yet.
create or replace function public.read_shop()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
 return (select jsonb_build_object('seq', copy_seq, 'state', copy, 'savedAt', saved_at)
 from pos_private.shops where owner_id = pos_private.shop_owner());
end;
$$;

-- Saves this device's changes, then returns every change it has not seen.
-- Sending the same change twice stores it once.
create or replace function public.sync_shop(incoming_device uuid, after_seq bigint, changes jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 owner uuid := pos_private.shop_owner();
 shop pos_private.shops%rowtype;
 item jsonb;
begin
 if jsonb_array_length(changes) > 200 then raise exception 'Send fewer changes'; end if;
 if jsonb_array_length(changes) > 0 then
   select * into shop from pos_private.shops where owner_id = owner for update;
 else
   select * into shop from pos_private.shops where owner_id = owner;
 end if;
 if shop.owner_id is null then return null; end if;
 for item in select value from jsonb_array_elements(changes) with ordinality order by ordinality loop
   insert into pos_private.shop_changes(owner_id, seq, id, device_id, at, action)
   values (owner, shop.seq + 1, (item->>'id')::uuid, incoming_device, (item->>'at')::bigint, item->'action')
   on conflict (owner_id, id) do nothing;
   if found then shop.seq := shop.seq + 1; end if;
 end loop;
 if jsonb_array_length(changes) > 0 then
   update pos_private.shops set seq = shop.seq, saved_at = now() where owner_id = owner;
 end if;
 return jsonb_build_object(
   'seq', shop.seq, 'copySeq', shop.copy_seq, 'replacedSeq', shop.replaced_seq,
   'changes', coalesce((
     select jsonb_agg(jsonb_build_object('seq', c.seq, 'id', c.id, 'at', c.at, 'action', c.action) order by c.seq)
     from (select * from pos_private.shop_changes
           where owner_id = owner and seq > after_seq and seq <= shop.seq
           order by seq limit 500) c), '[]'::jsonb));
end;
$$;

-- Restore Demo Data, Set Up My Shop and loading a backup file replace all
-- records. This works only from the latest number, and returns the new one.
create or replace function public.replace_shop(base_seq bigint, new_copy jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
 next_seq bigint;
begin
 update pos_private.shops set seq = seq + 1, copy_seq = seq + 1, replaced_seq = seq + 1,
   copy = new_copy, saved_at = now()
 where owner_id = pos_private.shop_owner() and seq = base_seq
 returning seq into next_seq;
 return coalesce(next_seq, 0);
end;
$$;

-- A newer full copy, so that a new device has few changes to replay.
create or replace function public.save_shop_copy(at_seq bigint, new_copy jsonb)
returns void language sql security definer set search_path = '' as $$
 update pos_private.shops set copy_seq = at_seq, copy = new_copy
 where owner_id = pos_private.shop_owner() and at_seq > copy_seq and at_seq <= seq;
$$;

revoke all on function pos_private.shop_owner() from public, anon, authenticated;
revoke all on function public.start_shop(jsonb), public.read_shop(),
 public.sync_shop(uuid, bigint, jsonb), public.replace_shop(bigint, jsonb),
 public.save_shop_copy(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.start_shop(jsonb), public.read_shop(),
 public.sync_shop(uuid, bigint, jsonb), public.replace_shop(bigint, jsonb),
 public.save_shop_copy(bigint, jsonb) to authenticated;
