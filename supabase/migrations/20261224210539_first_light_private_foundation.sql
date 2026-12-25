create schema first_light;
revoke all on schema first_light from public, anon, authenticated;
create table first_light.devices(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users, state text not null default 'pending' check(state in ('pending','approved','blocked')), created_at timestamptz not null default now());
create table first_light.memories(id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users, ciphertext bytea not null, created_at timestamptz not null default now(), deleted_at timestamptz);
create table first_light.audit(id bigint generated always as identity primary key, device_id uuid references first_light.devices, event_type text not null, occurred_at timestamptz not null default now());
alter table first_light.devices enable row level security;
alter table first_light.memories enable row level security;
alter table first_light.audit enable row level security;
revoke all on all tables in schema first_light from public,anon,authenticated;
