create extension if not exists pgcrypto;
create table if not exists public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 email text unique,
 role text not null default 'participant' check(role in ('participant','admin')),
 created_at timestamptz default now()
);
create table if not exists public.exception_requests(
 id uuid primary key default gen_random_uuid(),
 participant_name text not null, participant_email text not null, division text not null,
 exception_date date not null, start_time time not null, end_time time not null,
 duration_hours numeric(5,2) not null check(duration_hours>0 and duration_hours<=9),
 reason text not null, mentor_name text not null, mentor_email text not null,
 participant_signature text not null, evidence_path text,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 signer_name text, signer_title text, mentor_signature text, mentor_note text, reviewed_at timestamptz,
 created_at timestamptz default now()
);
create table if not exists public.mentor_approval_tokens(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.exception_requests(id) on delete cascade,
 token_hash text not null unique,
 expires_at timestamptz not null,
 used_at timestamptz,
 created_at timestamptz default now()
);
create index if not exists exception_requests_date_idx on public.exception_requests(exception_date);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.exception_requests enable row level security;
alter table public.mentor_approval_tokens enable row level security;

-- Function to check admin role without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Profiles policies
create policy "admin reads profiles"
on public.profiles
for select
to authenticated
using (
  id = (select auth.uid()) or public.is_admin()
);

-- Exception requests policies
create policy "admin reads requests"
on public.exception_requests
for select
to authenticated
using (
  public.is_admin()
);

-- No public table insert/update policies.
-- Public submissions and mentor decisions run through Edge Functions.

-- Storage bucket
insert into storage.buckets(
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'evidence',
  'evidence',
  false,
  5242880,
  array['application/pdf','image/jpeg','image/png']
)
on conflict(id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf','image/jpeg','image/png'];

-- Public evidence uploads (prototype only)
create policy "public uploads evidence"
on storage.objects
for insert
to anon
with check (
  bucket_id = 'evidence'
);

-- Admin reads evidence
create policy "admin reads evidence"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'evidence'
  and public.is_admin()
);

-- Create admin via Supabase Auth Dashboard, then:
-- insert into public.profiles(id,email,role) values('<AUTH_USER_UUID>','admin@company.co.id','admin');
