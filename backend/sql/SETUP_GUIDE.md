# OpsDesk — Supabase Setup Guide

## 1. Run the schema

1. Open your Supabase project dashboard.
2. Go to **SQL Editor** → **New query**.
3. Copy the entire contents of `backend/sql/schema.sql` and paste it into the editor.
4. Click **Run**.
5. Open **Table Editor** and confirm these tables exist:
   - `user_profiles`
   - `employees`
   - `payroll_records`

The script enables Row Level Security on all three tables and creates the helper functions and policies.

> The script is safe to re-run: it uses `if not exists`, `create or replace`, and `drop policy if exists` where possible.

---

## 2. Create the first Superuser

### Step A — Create the Auth user

1. Go to **Authentication** → **Users** → **Add user** → **Create new user**.
2. Use email `nagakumar.narina2@gmail.com` and password `ammulu@2005`.
3. Enable **Auto Confirm User** so the account can sign in immediately.
4. After the user is created, copy the user's **UUID** from the users list.

To find the UUID by email, run:

```sql
select id, email from auth.users where email = 'nagakumar.narina2@gmail.com';
```

### Step B — Insert the matching profile and grant superuser access

Replace `USER_UUID` with the Auth user's UUID, then run this exact command in the SQL Editor:

```sql
INSERT INTO public.user_profiles (id, full_name, email, is_superuser, modules, companies, is_active)
VALUES ('USER_UUID', 'Nagakumar Narina', 'nagakumar.narina2@gmail.com', true, ARRAY['payroll'], ARRAY['ALL'], true);
```

> If a profile row already exists for that user, run:
>
> ```sql
> UPDATE public.user_profiles SET full_name = 'Nagakumar Narina', is_superuser = true, is_active = true WHERE id = 'USER_UUID';
> ```

---

## 3. Deploy the `create-user` Edge Function

The function source is in `backend/functions/create-user/index.ts`. From the Supabase project folder (the directory containing `supabase/`), run:

```bash
supabase functions deploy create-user
```

Supabase automatically provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. The function verifies that the caller is an active superuser before creating new users.

---

## 4. Initial Superuser Login

The initial superuser is:

- **Full name:** `Nagakumar Narina`
- **Email:** `nagakumar.narina2@gmail.com`
- **Password:** `ammulu@2005`

Sign in with the full email `nagakumar.narina2@gmail.com`. Because it contains `@`, the login page uses it as-is. A username without `@` is normalized to `@opsdesk.local`.

If you need to recreate the matching profile after creating the Auth user, run:

```sql
INSERT INTO public.user_profiles (id, full_name, email, is_superuser, modules, companies, is_active)
VALUES ('USER_UUID', 'Nagakumar Narina', 'nagakumar.narina2@gmail.com', true, ARRAY['payroll'], ARRAY['ALL'], true);
```

To create additional users later, sign in as this superuser and use **Administration → User Management → Add User**.

