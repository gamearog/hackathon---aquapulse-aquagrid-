-- AquaPulse Proposed PostgreSQL / Supabase Initial Schema (Deferred Integration)
-- Do NOT execute against a live database until Supabase project, Auth, and RLS are reviewed.

create extension if not exists "pgcrypto";

create table if not exists public.localities (
  id text primary key,
  name text not null,
  postal_code text not null,
  parent_area text not null,
  lat double precision,
  lng double precision,
  source text not null,
  last_validated_at date not null,
  validation_status text not null check (validation_status in ('reviewed', 'pending_validation', 'synthetic')),
  notes text
);

create table if not exists public.micro_zones (
  id text primary key,
  locality_id text not null references public.localities(id) on delete cascade,
  name text not null,
  label text not null,
  boundary_type text not null check (boundary_type in ('synthetic_grid', 'synthetic_polygon')),
  center_lat double precision,
  center_lng double precision,
  polygon_geojson jsonb,
  is_synthetic boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  alias text not null,
  role text not null check (role in ('citizen', 'admin', 'coordinator')) default 'citizen',
  locality_id text references public.localities(id),
  zone_id text references public.micro_zones(id),
  consent_locality_attestation boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_assignments (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id) on delete cascade,
  zone_id text not null references public.micro_zones(id) on delete cascade,
  role text not null check (role in ('locality_admin', 'city_coordinator')),
  active_from timestamptz not null default now(),
  active_until timestamptz,
  assigned_by uuid references public.profiles(id),
  unique (admin_id, zone_id)
);

create table if not exists public.incidents (
  id text primary key,
  locality_id text not null references public.localities(id),
  zone_id text not null references public.micro_zones(id),
  category text not null,
  title text not null,
  summary text not null,
  status text not null check (status in ('unverified', 'under_review', 'verified', 'disputed', 'resolved', 'rejected')),
  landmark text,
  first_observed_at timestamptz not null,
  last_observed_at timestamptz not null,
  grouping_rationale text not null,
  review_reason text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  tracking_id text unique not null,
  reporter_id uuid not null references public.profiles(id),
  locality_id text not null references public.localities(id),
  zone_id text not null references public.micro_zones(id),
  category text not null,
  observed_at timestamptz not null,
  description text not null check (char_length(description) between 10 and 1200),
  landmark text,
  status text not null check (status in ('submitted', 'corroborated', 'under_review', 'verified', 'disputed', 'resolved', 'expired', 'rejected')),
  incident_id text not null references public.incidents(id),
  idempotency_key text unique not null,
  source text not null check (source in ('copilot', 'manual', 'community_conversion')),
  revision_count integer not null default 1,
  correction_note text,
  resolution_feedback text,
  review_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.evidence (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id),
  storage_path text not null,
  mime_type text not null,
  byte_size integer not null check (byte_size > 0 and byte_size <= 2097152),
  sha256_hex text not null,
  metadata_stripped boolean not null default true,
  classification text not null check (classification in ('non_sensitive_water_evidence', 'fictional_demo_resident_card')),
  created_at timestamptz not null default now()
);

create table if not exists public.incident_confirmations (
  id uuid primary key default gen_random_uuid(),
  incident_id text not null references public.incidents(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (incident_id, user_id)
);

create table if not exists public.related_groups (
  id text primary key,
  title text not null,
  status text not null check (status in ('candidate', 'reviewed_correlated', 'dismissed')),
  rationale text not null,
  correlation_label text not null default 'Suspected correlation — not confirmed shared cause',
  reviewed_by uuid references public.profiles(id),
  review_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.related_group_members (
  group_id text not null references public.related_groups(id) on delete cascade,
  incident_id text not null references public.incidents(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (group_id, incident_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id),
  locality_id text not null references public.localities(id),
  zone_id text not null references public.micro_zones(id),
  category text not null,
  observed_at timestamptz not null,
  title text not null,
  body text not null,
  linked_incident_id text references public.incidents(id),
  post_type text not null check (post_type in ('observation', 'restoration_update', 'official_notice')),
  moderation_status text not null default 'visible' check (moderation_status in ('visible', 'flagged', 'redacted', 'removed')),
  moderation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('helpful')),
  created_at timestamptz not null default now(),
  unique (post_id, user_id, type)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('report', 'incident', 'evidence', 'related_group')),
  target_id text not null,
  reviewer_id uuid not null references public.profiles(id),
  decision text not null,
  reason text not null check (char_length(reason) >= 5),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null,
  title text not null,
  message text not null,
  target_route text not null,
  target_entity_id text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text not null,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_actions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  draft_hash text not null,
  idempotency_key text unique not null,
  approved boolean not null default false,
  expires_at timestamptz not null,
  outcome text not null default 'pending',
  submitted_report_id uuid references public.reports(id),
  created_at timestamptz not null default now()
);

create table if not exists public.network_scenarios (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id),
  name text not null,
  failed_pipeline_ids text[] not null,
  demand_multiplier double precision not null,
  results jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.tanker_allocations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id),
  strategy text not null check (strategy in ('priority', 'equitable')),
  inputs jsonb not null,
  outputs jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.forecast_runs (
  id uuid primary key default gen_random_uuid(),
  zone_id text not null references public.micro_zones(id),
  model_name text not null,
  baseline_name text not null,
  model_mae double precision not null,
  model_rmse double precision not null,
  baseline_mae double precision not null,
  baseline_rmse double precision not null,
  outputs jsonb not null,
  created_at timestamptz not null default now()
);
