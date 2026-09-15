-- EDVisa admin login repair
-- Project: ocpumxrznbyapmcnberh
-- Run this in Supabase SQL Editor after confirming the four users exist
-- in Authentication -> Users.

insert into public.profiles (id, email, role, display_name)
select
  u.id,
  lower(u.email),
  case
    when lower(u.email) = 'contact@edvisa.in' then 'primary'::public.edvisa_role
    else 'staff'::public.edvisa_role
  end,
  split_part(lower(u.email), '@', 1)
from auth.users u
where lower(u.email) in (
  'contact@edvisa.in',
  'edvisachd@gmail.com',
  'edvisaconsultantpvtltd@gmail.com',
  'consult@edvisa.in'
)
on conflict (id) do update
set email = excluded.email,
    role = excluded.role,
    updated_at = now();

-- Verify all four:
select id, email, role
from public.profiles
where lower(email) in (
  'contact@edvisa.in',
  'edvisachd@gmail.com',
  'edvisaconsultantpvtltd@gmail.com',
  'consult@edvisa.in'
)
order by email;
