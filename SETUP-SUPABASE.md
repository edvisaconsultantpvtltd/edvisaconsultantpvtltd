# EDVisa — Supabase + Groq + Sana (setup)

Nothing secret is stored in the website files. You add the Groq key only inside Supabase.

## 1. Run the SQL

1. Open [Supabase SQL Editor](https://supabase.com/dashboard/project/ocpumxrznbyapmcnberh/sql)
2. Paste the full file `supabase/sql/edvisa.sql`
3. Run it once

This creates:

- `profiles` (admin / staff roles)
- `reviews`
- `hiring_posts`
- `admin_audit` (who posted / edited / deleted — **admin only**, never shown to visitors or Sana)
- Storage bucket `edvisa-media`
- Row Level Security so the public site cannot see hidden posts or audit logs

## 2. Create admin logins

Authentication → Users → Add user (confirm email):

| Email | Role |
|---|---|
| **contact@edvisa.in** | **Primary admin** (only this account can change passwords) |
| edvisachd@gmail.com | Staff |
| edvisaconsultantpvtltd@gmail.com | Staff |
| consult@edvisa.in | Staff (enquiry mailbox, not primary admin) |

Then run this in SQL Editor (also already at the bottom of `edvisa.sql`):

```sql
insert into public.profiles (id, email, role, display_name)
select u.id, lower(u.email),
  case when lower(u.email) = 'contact@edvisa.in' then 'primary'::public.edvisa_role
       else 'staff'::public.edvisa_role end,
  split_part(u.email, '@', 1)
from auth.users u
where lower(u.email) in (
  'contact@edvisa.in',
  'edvisachd@gmail.com',
  'edvisaconsultantpvtltd@gmail.com',
  'consult@edvisa.in'
)
on conflict (id) do update
  set role = excluded.role, email = excluded.email, updated_at = now();
```

Set each user’s password in Authentication. After that, Admin login on the Reviews page uses these real accounts.

## 3. Deploy the Edge Functions

Install [Supabase CLI](https://supabase.com/docs/guides/cli), then from the `edvisa-site` folder:

```bash
supabase login
supabase link --project-ref ocpumxrznbyapmcnberh
supabase functions deploy sana --no-verify-jwt
supabase functions deploy admin-password
supabase functions deploy bright-worker
```

`--no-verify-jwt` is only for **sana** (public chat). **admin-password** and **bright-worker** stay JWT-protected.

The public Sana function uses the current Groq model `openai/gpt-oss-120b`. The authenticated `bright-worker` also uses `openai/gpt-oss-120b` and requires a real signed-in Supabase user JWT.

## 4. Add the Groq API key (when you have it)

1. Create a key at [console.groq.com](https://console.groq.com/)
2. In Supabase: Project Settings → Edge Functions → Secrets

```
GROQ_API_KEY = gsk_your_key_here
```

Or CLI:

```bash
supabase secrets set GROQ_API_KEY=gsk_your_key_here
```

Until the key is set, Sana still answers from the trained knowledge pack (greetings, services, destinations, privacy). After the key is set, Groq Llama replies using the same training, and **matches the visitor’s last message language**.

Sana public URL (already in `js/config.js`):

`https://ocpumxrznbyapmcnberh.supabase.co/functions/v1/sana`

## 5. What Sana will / will not say

Will: hi/hello/good morning, how are you, who are you, who trained you, source of information, why the name Sana, how you can help, services, countries, booking, hours, public phone/WhatsApp/email.

Will not: Groq/Grok/Supabase/SQL/API keys/admin panel/staff login emails/who posted a job or review/passwords.

Languages: English, Hinglish, Hindi, Tamil, Telugu, Kannada, Marathi, Nepali, Urdu, Bangla, Sinhala (Sri Lanka), Malayalam, Gujarati, Punjabi, and others — reply follows the **latest** visitor message.

## 6. Password recovery and password change

The Admin Login page now includes **Forgot password?**. It uses Supabase Auth's `resetPasswordForEmail()` and never stores passwords in browser localStorage.

In Supabase Dashboard, open **Authentication → URL Configuration** and add the deployed website's reset page to the allowed redirect URLs:

```text
https://edvisa.in/update-password.html
```

If the site is also deployed on another domain, add that exact domain's `/update-password.html` URL too.

The reset link opens `update-password.html`, where the authenticated recovery session is used to call `auth.updateUser({ password })`.

## 7. Password change rules (primary admin only)

Signed in as **contact@edvisa.in**:

- Changing **contact@edvisa.in** → current password required
- Changing a **staff** password → current password not required

Staff cannot open Change Password.
