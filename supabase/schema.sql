-- DEDUPEGUARD - SKEMA AKUN PENGGUNA (Supabase / PostgreSQL)
-- Jalankan di Supabase Dashboard -> SQL Editor.
-- Tabel ditulis HANYA oleh server (service role key), bukan dari browser.

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan in ('pro', 'team')),
  period text not null check (period in ('monthly', 'yearly')),
  activated_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.redemptions (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('pro', 'team')),
  period text not null check (period in ('monthly', 'yearly')),
  redeemed_at timestamptz not null default now(),
  unique (code_hash, user_id)
);

alter table public.subscriptions enable row level security;
alter table public.redemptions enable row level security;

-- Pengguna hanya boleh SELECT baris subscriptions miliknya sendiri.
drop policy if exists "Pengguna melihat langganan sendiri" on public.subscriptions;
create policy "Pengguna melihat langganan sendiri"
  on public.subscriptions
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Sengaja TIDAK ada policy insert/update/delete untuk pengguna di subscriptions.
-- Penulisan hanya lewat service role key di server (melewati RLS).
-- Sengaja TIDAK ada policy apa pun di redemptions: pengguna tidak bisa membaca/menulis.
