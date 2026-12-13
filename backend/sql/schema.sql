-- ============================================================================
-- OpsDesk — Chapter 2: Database Schema, RLS & Helper Functions
-- Run this entire file in the Supabase SQL Editor as the project owner.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique not null,
  is_superuser boolean not null default false,
  modules text[] not null default array['payroll'],
  companies text[] not null default array['ALL'],
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  employee_code text unique not null,
  full_name text not null,
  email text,
  company text not null,
  employment_type text not null default 'Contract'
    check (employment_type in ('In-house', 'Contract')),
  designation text,
  monthly_gross numeric(12,2) not null default 0,
  basic_salary numeric(12,2) not null default 0,
  hra numeric(12,2) not null default 0,
  other_allowances numeric(12,2) not null default 0,
  pf_enabled boolean not null default false,
  pf_amount numeric(12,2) not null default 0,
  esi_enabled boolean not null default false,
  esi_amount numeric(12,2) not null default 0,
  insurance_enabled boolean not null default false,
  insurance_amount numeric(12,2) not null default 0,
  pt_amount numeric(12,2) not null default 0,
  tds_amount numeric(12,2) not null default 0,
  other_deductions numeric(12,2) not null default 0,
  bank_name text,
  bank_account_no text,
  ifsc_code text,
  pan_number text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payroll_records (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  payroll_month text not null,
  total_month_days integer not null,
  working_days numeric(4,1) not null,
  prorated_gross numeric(12,2) not null,
  total_deductions numeric(12,2) not null,
  net_payable numeric(12,2) not null,
  deduction_breakdown jsonb not null default '{}'::jsonb,
  status text not null default 'Saved'
    check (status in ('Draft', 'Saved', 'Locked')),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payroll_records_employee_month_key unique (employee_id, payroll_month),
  constraint payroll_records_month_format check (payroll_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

-- ----------------------------------------------------------------------------
-- 2. SECURITY DEFINER helpers (avoid RLS recursion on user_profiles)
-- ----------------------------------------------------------------------------

create or replace function public.is_superuser()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_profiles
    where id = auth.uid()
      and is_superuser = true
      and is_active = true
  );
$$;

create or replace function public.has_payroll_company_access(target_company text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_superuser()
    or exists (
      select 1
      from public.user_profiles
      where id = auth.uid()
        and is_active = true
        and 'payroll' = any(modules)
        and (
          'ALL' = any(companies)
          or (target_company is not null and target_company = any(companies))
        )
    );
$$;

revoke all on function public.is_superuser() from public;
grant execute on function public.is_superuser() to authenticated;

revoke all on function public.has_payroll_company_access(text) from public;
grant execute on function public.has_payroll_company_access(text) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. updated_at trigger
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists employees_set_updated_at on public.employees;
create trigger employees_set_updated_at
before update on public.employees
for each row
execute function public.set_updated_at();

drop trigger if exists payroll_records_set_updated_at on public.payroll_records;
create trigger payroll_records_set_updated_at
before update on public.payroll_records
for each row
execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Enable Row Level Security
-- ----------------------------------------------------------------------------

alter table public.user_profiles enable row level security;
alter table public.employees enable row level security;
alter table public.payroll_records enable row level security;

-- ----------------------------------------------------------------------------
-- 5. RLS policies — user_profiles
-- ----------------------------------------------------------------------------

drop policy if exists user_profiles_select_own_or_superuser on public.user_profiles;
create policy user_profiles_select_own_or_superuser
on public.user_profiles
for select
to authenticated
using (auth.uid() = id or public.is_superuser());

drop policy if exists user_profiles_insert_superuser on public.user_profiles;
create policy user_profiles_insert_superuser
on public.user_profiles
for insert
to authenticated
with check (public.is_superuser());

drop policy if exists user_profiles_update_superuser on public.user_profiles;
create policy user_profiles_update_superuser
on public.user_profiles
for update
to authenticated
using (public.is_superuser())
with check (public.is_superuser());

drop policy if exists user_profiles_delete_superuser on public.user_profiles;
create policy user_profiles_delete_superuser
on public.user_profiles
for delete
to authenticated
using (public.is_superuser());

-- ----------------------------------------------------------------------------
-- 6. RLS policies — employees
-- ----------------------------------------------------------------------------

drop policy if exists employees_select_payroll_access on public.employees;
create policy employees_select_payroll_access
on public.employees
for select
to authenticated
using (public.has_payroll_company_access(company));

drop policy if exists employees_insert_payroll_access on public.employees;
create policy employees_insert_payroll_access
on public.employees
for insert
to authenticated
with check (public.has_payroll_company_access(company));

drop policy if exists employees_update_payroll_access on public.employees;
create policy employees_update_payroll_access
on public.employees
for update
to authenticated
using (public.has_payroll_company_access(company))
with check (public.has_payroll_company_access(company));

drop policy if exists employees_delete_payroll_access on public.employees;
create policy employees_delete_payroll_access
on public.employees
for delete
to authenticated
using (public.has_payroll_company_access(company));

-- ----------------------------------------------------------------------------
-- 7. RLS policies — payroll_records
-- ----------------------------------------------------------------------------

drop policy if exists payroll_records_select_employee_company on public.payroll_records;
create policy payroll_records_select_employee_company
on public.payroll_records
for select
to authenticated
using (
  exists (
    select 1
    from public.employees e
    where e.id = payroll_records.employee_id
      and public.has_payroll_company_access(e.company)
  )
);

drop policy if exists payroll_records_insert_employee_company on public.payroll_records;
create policy payroll_records_insert_employee_company
on public.payroll_records
for insert
to authenticated
with check (
  exists (
    select 1
    from public.employees e
    where e.id = payroll_records.employee_id
      and public.has_payroll_company_access(e.company)
  )
);

drop policy if exists payroll_records_update_employee_company on public.payroll_records;
create policy payroll_records_update_employee_company
on public.payroll_records
for update
to authenticated
using (
  exists (
    select 1
    from public.employees e
    where e.id = payroll_records.employee_id
      and public.has_payroll_company_access(e.company)
  )
)
with check (
  exists (
    select 1
    from public.employees e
    where e.id = payroll_records.employee_id
      and public.has_payroll_company_access(e.company)
  )
);

drop policy if exists payroll_records_delete_employee_company on public.payroll_records;
create policy payroll_records_delete_employee_company
on public.payroll_records
for delete
to authenticated
using (
  exists (
    select 1
    from public.employees e
    where e.id = payroll_records.employee_id
      and public.has_payroll_company_access(e.company)
  )
);

-- ----------------------------------------------------------------------------
-- 8. Table privileges for the authenticated PostgREST role
-- ----------------------------------------------------------------------------

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_profiles to authenticated;
grant select, insert, update, delete on public.employees to authenticated;
grant select, insert, update, delete on public.payroll_records to authenticated;

commit;
