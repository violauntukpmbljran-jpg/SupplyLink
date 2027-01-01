-- Run once in the Supabase SQL Editor for the SupplyLink project.

create or replace function public.is_supplylink_admin()
returns boolean
language sql
stable
set search_path = public
as $$
    select coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false);
$$;

create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null default '',
    business_name text not null default '',
    avatar_path text,
    role text not null default 'buyer' check (role in ('buyer', 'supplier')),
    supplier_verified boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.products (
    id uuid primary key default gen_random_uuid(),
    supplier_id uuid not null references public.profiles(id) on delete cascade,
    name text not null check (length(btrim(name)) between 1 and 120),
    category text not null,
    price numeric(12, 2) not null check (price >= 0),
    unit text not null,
    minimum_order numeric(12, 2) not null check (minimum_order > 0),
    shipping_cost numeric(12, 2) not null default 0 check (shipping_cost >= 0),
    description text not null default '',
    location text not null default '',
    image_path text not null,
    status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists products_public_listing_idx
    on public.products (status, created_at desc);
create index if not exists products_supplier_idx
    on public.products (supplier_id, created_at desc);

create table if not exists public.conversations (
    id uuid primary key default gen_random_uuid(),
    buyer_id uuid not null references public.profiles(id) on delete cascade,
    supplier_id uuid not null references public.profiles(id) on delete cascade,
    created_at timestamptz not null default now(),
    unique (buyer_id, supplier_id),
    check (buyer_id <> supplier_id)
);

create table if not exists public.messages (
    id uuid primary key default gen_random_uuid(),
    conversation_id uuid not null references public.conversations(id) on delete cascade,
    sender_id uuid not null references public.profiles(id) on delete cascade,
    content text not null check (length(btrim(content)) between 1 and 4000),
    created_at timestamptz not null default now()
);

create index if not exists messages_conversation_created_idx
    on public.messages (conversation_id, created_at);

create or replace function public.handle_new_supplylink_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id, display_name, business_name, role)
    values (
        new.id,
        coalesce(new.raw_user_meta_data ->> 'display_name', ''),
        coalesce(new.raw_user_meta_data ->> 'business_name', ''),
        case when new.raw_user_meta_data ->> 'role' = 'supplier' then 'supplier' else 'buyer' end
    )
    on conflict (id) do nothing;

    return new;
end;
$$;

drop trigger if exists on_supplylink_user_created on auth.users;
create trigger on_supplylink_user_created
    after insert on auth.users
    for each row execute function public.handle_new_supplylink_user();

create or replace function public.guard_supplier_verification()
returns trigger
language plpgsql
set search_path = public
as $$
begin
    if auth.uid() is not null
       and new.supplier_verified is distinct from old.supplier_verified
       and not public.is_supplylink_admin() then
        raise exception 'Only a SupplyLink admin can verify a supplier';
    end if;

    return new;
end;
$$;

drop trigger if exists guard_supplier_verification on public.profiles;
create trigger guard_supplier_verification
    before update on public.profiles
    for each row execute function public.guard_supplier_verification();

create or replace function public.set_supplylink_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
    before update on public.profiles
    for each row execute function public.set_supplylink_updated_at();

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at
    before update on public.products
    for each row execute function public.set_supplylink_updated_at();

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Public can read supplier profiles" on public.profiles;
create policy "Public can read supplier profiles"
    on public.profiles for select
    to anon, authenticated
    using (
        role = 'supplier'
        or id = (select auth.uid())
        or exists (
            select 1 from public.conversations c
            where (
                c.buyer_id = (select auth.uid())
                or c.supplier_id = (select auth.uid())
            )
            and (c.buyer_id = profiles.id or c.supplier_id = profiles.id)
        )
    );

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
    on public.profiles for update
    to authenticated
    using (id = (select auth.uid()))
    with check (id = (select auth.uid()));

revoke insert, update on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update (display_name, business_name, avatar_path, role)
    on public.profiles to authenticated;

drop policy if exists "Public can read approved products" on public.products;
create policy "Public can read approved products"
    on public.products for select
    to anon, authenticated
    using (
        status = 'approved'
        or supplier_id = (select auth.uid())
        or (select public.is_supplylink_admin())
    );

drop policy if exists "Suppliers can submit products for review" on public.products;
create policy "Suppliers can submit products for review"
    on public.products for insert
    to authenticated
    with check (
        supplier_id = (select auth.uid())
        and status = 'pending'
        and (storage.foldername(image_path))[1] = supplier_id::text
        and exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.role = 'supplier'
        )
    );

drop policy if exists "Suppliers can edit unapproved products" on public.products;
create policy "Suppliers can edit unapproved products"
    on public.products for update
    to authenticated
    using (
        supplier_id = (select auth.uid())
        and status in ('pending', 'rejected')
    )
    with check (
        supplier_id = (select auth.uid())
        and status in ('pending', 'rejected')
        and (storage.foldername(image_path))[1] = supplier_id::text
    );

drop policy if exists "Admins can moderate products" on public.products;
create policy "Admins can moderate products"
    on public.products for update
    to authenticated
    using ((select public.is_supplylink_admin()))
    with check ((select public.is_supplylink_admin()));

drop policy if exists "Suppliers can remove unapproved products" on public.products;
create policy "Suppliers can remove unapproved products"
    on public.products for delete
    to authenticated
    using (
        supplier_id = (select auth.uid())
        and status in ('pending', 'rejected')
    );

drop policy if exists "Admins can remove products" on public.products;
create policy "Admins can remove products"
    on public.products for delete
    to authenticated
    using ((select public.is_supplylink_admin()));

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

drop policy if exists "Conversation participants can read conversations" on public.conversations;
create policy "Conversation participants can read conversations"
    on public.conversations for select
    to authenticated
    using (
        buyer_id = (select auth.uid())
        or supplier_id = (select auth.uid())
        or (select public.is_supplylink_admin())
    );

drop policy if exists "Buyers can start conversations with suppliers" on public.conversations;
create policy "Buyers can start conversations with suppliers"
    on public.conversations for insert
    to authenticated
    with check (
        buyer_id = (select auth.uid())
        and exists (
            select 1 from public.profiles p
            where p.id = buyer_id and p.role = 'buyer'
        )
        and exists (
            select 1 from public.profiles p
            where p.id = supplier_id and p.role = 'supplier'
        )
    );

drop policy if exists "Conversation participants can read messages" on public.messages;
create policy "Conversation participants can read messages"
    on public.messages for select
    to authenticated
    using (
        exists (
            select 1 from public.conversations c
            where c.id = conversation_id
              and (
                  c.buyer_id = (select auth.uid())
                  or c.supplier_id = (select auth.uid())
              )
        )
        or (select public.is_supplylink_admin())
    );

drop policy if exists "Participants can send messages" on public.messages;
create policy "Participants can send messages"
    on public.messages for insert
    to authenticated
    with check (
        sender_id = (select auth.uid())
        and exists (
            select 1 from public.conversations c
            where c.id = conversation_id
              and (
                  c.buyer_id = (select auth.uid())
                  or c.supplier_id = (select auth.uid())
              )
        )
    );

grant select, insert on public.conversations, public.messages to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'supplylink-product-images',
    'supplylink-product-images',
    false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Suppliers can upload images to their own folder" on storage.objects;
create policy "Suppliers can upload images to their own folder"
    on storage.objects for insert
    to authenticated
    with check (
        bucket_id = 'supplylink-product-images'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.role = 'supplier'
        )
    );

drop policy if exists "Users can read approved or owned product images" on storage.objects;
create policy "Users can read approved or owned product images"
    on storage.objects for select
    to anon, authenticated
    using (
        bucket_id = 'supplylink-product-images'
        and (
            exists (
                select 1 from public.products p
                where p.image_path = name and p.status = 'approved'
            )
            or (select auth.uid())::text = (storage.foldername(name))[1]
            or (select public.is_supplylink_admin())
        )
    );

drop policy if exists "Suppliers can update their own product images" on storage.objects;
create policy "Suppliers can update their own product images"
    on storage.objects for update
    to authenticated
    using (
        bucket_id = 'supplylink-product-images'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and not exists (
            select 1 from public.products p
            where p.image_path = name and p.status = 'approved'
        )
    )
    with check (
        bucket_id = 'supplylink-product-images'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and not exists (
            select 1 from public.products p
            where p.image_path = name and p.status = 'approved'
        )
    );

drop policy if exists "Suppliers can remove their own product images" on storage.objects;
create policy "Suppliers can remove their own product images"
    on storage.objects for delete
    to authenticated
    using (
        bucket_id = 'supplylink-product-images'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and not exists (
            select 1 from public.products p
            where p.image_path = name and p.status = 'approved'
        )
    );

do $$
begin
    if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'products'
    ) then
        alter publication supabase_realtime add table public.products;
    end if;

    if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'messages'
    ) then
        alter publication supabase_realtime add table public.messages;
    end if;
end
$$;

alter table public.messages replica identity full;
