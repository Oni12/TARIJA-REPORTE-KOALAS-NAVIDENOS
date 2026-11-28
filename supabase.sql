-- Ejecuta esto en el SQL Editor de tu proyecto Supabase.
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  photo_url text not null default '',
  description text not null default '',
  lat double precision not null,
  lon double precision not null,
  category text not null,
  severity text not null,
  ai_summary text not null default '',
  reporter_name text,
  reporter_ip text,
  status text not null default 'amarillo',
  entity text not null default 'OTRO',
  secondary_entities jsonb not null default '[]'::jsonb,
  escalations jsonb not null default '[]'::jsonb,
  escalated_at timestamptz,
  confirmations jsonb not null default '[]'::jsonb,
  confirm_threshold int not null default 3,
  solution_confirmations jsonb not null default '[]'::jsonb,
  reopen_count int not null default 0,
  closure_photo_url text,
  closure_evidence_valid boolean,
  created_at timestamptz not null default now(),
  forwarded_at timestamptz,
  fixed_at timestamptz,
  resolved_at timestamptz
);

alter table public.reports enable row level security;

create policy "reports_select_all"
  on public.reports for select using (true);

create policy "reports_insert_any"
  on public.reports for insert with check (true);

create policy "reports_update_any"
  on public.reports for update using (true) with check (true);