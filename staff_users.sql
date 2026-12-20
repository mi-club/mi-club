-- Run this once in Supabase -> SQL Editor
create table if not exists staff_users (
  id bigint generated always as identity primary key,
  full_name text not null,
  name_key text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);
