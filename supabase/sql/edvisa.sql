-- =============================================================================
-- EDVisa Consultant Pvt. Ltd. — Supabase schema
-- Paste this entire file in: Supabase Dashboard → SQL Editor → New query → Run
-- Project: ocpumxrznbyapmcnberh
--
-- AFTER running this SQL:
-- 1. Authentication → Users → Add user (email confirmed) for:
--      contact@edvisa.in              (PRIMARY ADMIN)
--      edvisachd@gmail.com            (staff)
--      edvisaconsultantpvtltd@gmail.com  (staff)
-- 2. Run the "Link profiles" query at the bottom of this file (or it auto-runs
--    via trigger on new sign-ups).
-- 3. Deploy Edge Functions: sana, admin-password
-- 4. Edge Function secrets: GROQ_API_KEY  (add when you have it)
-- =============================================================================

create extension if not exists "pgcrypto";

-- ---------- roles ----------
do $$ begin
  create type public.edvisa_role as enum ('primary', 'staff');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.hiring_status as enum ('open', 'closed');
exception when duplicate_object then null;
end $$;

-- ---------- profiles (linked to Auth users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text unique not null,
  role public.edvisa_role not null default 'staff',
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_email_idx on public.profiles (lower(email));

alter table public.profiles enable row level security;


-- ---------- helpers ----------
create or replace function public.edvisa_is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('primary', 'staff')
  );
$$;

create or replace function public.edvisa_is_primary()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'primary'
  );
$$;


drop policy if exists "staff can read profiles" on public.profiles;
create policy "staff can read profiles"
  on public.profiles for select
  to authenticated
  using (public.edvisa_is_staff());

drop policy if exists "users can read own profile" on public.profiles;
create policy "users can read own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "primary can update profiles" on public.profiles;
create policy "primary can update profiles"
  on public.profiles for update
  to authenticated
  using (public.edvisa_is_primary())
  with check (public.edvisa_is_primary());

-- Auto-create profile for allowlisted emails only
create or replace function public.edvisa_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(new.email);
  v_role public.edvisa_role;
begin
  if v_email = 'contact@edvisa.in' then
    v_role := 'primary';
  elsif v_email in (
    'edvisachd@gmail.com',
    'edvisaconsultantpvtltd@gmail.com',
    'consult@edvisa.in'
  ) then
    v_role := 'staff';
  else
    -- Not an authorised admin/staff email — no profile (cannot use admin panel)
    return new;
  end if;

  insert into public.profiles (id, email, role, display_name)
  values (new.id, v_email, v_role, split_part(v_email, '@', 1))
  on conflict (id) do update
    set email = excluded.email,
        role = excluded.role,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.edvisa_handle_new_user();

-- ---------- reviews (client + admin-on-behalf) ----------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  services text not null,
  destination text,
  rating int not null check (rating between 1 and 10),
  review text not null,
  image_url text,
  hidden boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reviews_visible_idx on public.reviews (created_at desc) where hidden = false;

alter table public.reviews enable row level security;

drop policy if exists "public read visible reviews" on public.reviews;
create policy "public read visible reviews"
  on public.reviews for select
  to anon, authenticated
  using (hidden = false);

drop policy if exists "staff read all reviews" on public.reviews;
create policy "staff read all reviews"
  on public.reviews for select
  to authenticated
  using (public.edvisa_is_staff());

drop policy if exists "staff insert reviews" on public.reviews;
create policy "staff insert reviews"
  on public.reviews for insert
  to authenticated
  with check (public.edvisa_is_staff());

drop policy if exists "staff update reviews" on public.reviews;
create policy "staff update reviews"
  on public.reviews for update
  to authenticated
  using (public.edvisa_is_staff())
  with check (public.edvisa_is_staff());

drop policy if exists "staff delete reviews" on public.reviews;
create policy "staff delete reviews"
  on public.reviews for delete
  to authenticated
  using (public.edvisa_is_staff());

-- Public website review form (unauthenticated insert, always visible until staff hides)
drop policy if exists "anon insert public reviews" on public.reviews;
create policy "anon insert public reviews"
  on public.reviews for insert
  to anon
  with check (
    hidden = false
    and created_by is null
    and char_length(review) >= 20
    and rating between 1 and 10
  );

-- ---------- hiring posts ----------
create table if not exists public.hiring_posts (
  id uuid primary key default gen_random_uuid(),
  country text not null,
  title text not null,
  city text,
  type text,
  salary text,
  interview text,
  requirements text not null,
  description text not null,
  images jsonb not null default '[]'::jsonb,
  status public.hiring_status not null default 'open',
  live boolean not null default true,
  hidden boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists hiring_public_idx
  on public.hiring_posts (created_at desc)
  where hidden = false and status = 'open';

alter table public.hiring_posts enable row level security;

drop policy if exists "public read open hiring" on public.hiring_posts;
create policy "public read open hiring"
  on public.hiring_posts for select
  to anon, authenticated
  using (hidden = false and status = 'open');

drop policy if exists "staff read all hiring" on public.hiring_posts;
create policy "staff read all hiring"
  on public.hiring_posts for select
  to authenticated
  using (public.edvisa_is_staff());

drop policy if exists "staff insert hiring" on public.hiring_posts;
create policy "staff insert hiring"
  on public.hiring_posts for insert
  to authenticated
  with check (public.edvisa_is_staff());

drop policy if exists "staff update hiring" on public.hiring_posts;
create policy "staff update hiring"
  on public.hiring_posts for update
  to authenticated
  using (public.edvisa_is_staff())
  with check (public.edvisa_is_staff());

drop policy if exists "staff delete hiring" on public.hiring_posts;
create policy "staff delete hiring"
  on public.hiring_posts for delete
  to authenticated
  using (public.edvisa_is_staff());

-- ---------- admin audit (NEVER exposed to public / Sana) ----------
create table if not exists public.admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_email text,
  action text not null,          -- create | edit | hide | show | close | open | live | unlive | delete | password
  entity text not null,          -- review | hiring | account
  entity_id uuid,
  summary text,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_created_idx on public.admin_audit (created_at desc);

alter table public.admin_audit enable row level security;

drop policy if exists "staff read audit" on public.admin_audit;
create policy "staff read audit"
  on public.admin_audit for select
  to authenticated
  using (public.edvisa_is_staff());

drop policy if exists "staff insert audit" on public.admin_audit;
create policy "staff insert audit"
  on public.admin_audit for insert
  to authenticated
  with check (public.edvisa_is_staff());

-- No public, no anon, no update/delete for visitors

create or replace function public.edvisa_log_audit(
  p_action text,
  p_entity text,
  p_entity_id uuid,
  p_summary text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.edvisa_is_staff() then
    raise exception 'not allowed';
  end if;
  insert into public.admin_audit (actor_id, actor_email, action, entity, entity_id, summary)
  values (
    auth.uid(),
    (select email from public.profiles where id = auth.uid()),
    p_action,
    p_entity,
    p_entity_id,
    p_summary
  );
end;
$$;

-- ---------- storage: review + hiring images ----------
insert into storage.buckets (id, name, public)
values ('edvisa-media', 'edvisa-media', true)
on conflict (id) do nothing;

drop policy if exists "public read edvisa media" on storage.objects;
create policy "public read edvisa media"
  on storage.objects for select
  to public
  using (bucket_id = 'edvisa-media');

drop policy if exists "staff upload edvisa media" on storage.objects;
create policy "staff upload edvisa media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'edvisa-media' and public.edvisa_is_staff());

drop policy if exists "staff update edvisa media" on storage.objects;
create policy "staff update edvisa media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'edvisa-media' and public.edvisa_is_staff());

drop policy if exists "staff delete edvisa media" on storage.objects;
create policy "staff delete edvisa media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'edvisa-media' and public.edvisa_is_staff());

drop policy if exists "anon upload review images" on storage.objects;
create policy "anon upload review images"
  on storage.objects for insert
  to anon
  with check (
    bucket_id = 'edvisa-media'
    and (storage.foldername(name))[1] = 'reviews'
  );

-- ---------- updated_at trigger ----------
create or replace function public.edvisa_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_reviews_touch on public.reviews;
create trigger trg_reviews_touch
  before update on public.reviews
  for each row execute function public.edvisa_touch_updated_at();

drop trigger if exists trg_hiring_touch on public.hiring_posts;
create trigger trg_hiring_touch
  before update on public.hiring_posts
  for each row execute function public.edvisa_touch_updated_at();

-- ---------- link existing Auth users to profiles (run after creating users) ----------
insert into public.profiles (id, email, role, display_name)
select
  u.id,
  lower(u.email),
  case
    when lower(u.email) = 'contact@edvisa.in' then 'primary'::public.edvisa_role
    else 'staff'::public.edvisa_role
  end,
  split_part(u.email, '@', 1)
from auth.users u
where lower(u.email) in (
  'contact@edvisa.in',
  'edvisachd@gmail.com',
  'edvisaconsultantpvtltd@gmail.com',
  'consult@edvisa.in'
)
on conflict (id) do update
  set role = excluded.role,
      email = excluded.email,
      updated_at = now();
