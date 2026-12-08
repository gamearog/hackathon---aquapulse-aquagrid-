-- AquaPulse Draft Row-Level Security (RLS) Policy Specifications
-- Review and test thoroughly with pgTAP or automated permission suites before enabling production mode.

alter table public.localities enable row level security;
alter table public.micro_zones enable row level security;
alter table public.profiles enable row level security;
alter table public.admin_assignments enable row level security;
alter table public.incidents enable row level security;
alter table public.reports enable row level security;
alter table public.evidence enable row level security;
alter table public.incident_confirmations enable row level security;
alter table public.related_groups enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.ai_actions enable row level security;

-- Helper function: checks whether authenticated actor is assigned to target zone
create or replace function public.is_assigned_zone_admin(target_zone_id text)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.admin_assignments aa
    where aa.admin_id = auth.uid()
      and aa.zone_id = target_zone_id
      and (aa.active_until is null or aa.active_until > now())
  );
$$;

-- Public read for localities, micro_zones, and anonymized incident summaries
create policy "localities_read_all" on public.localities for select using (true);
create policy "micro_zones_read_all" on public.micro_zones for select using (true);
create policy "incidents_read_all" on public.incidents for select using (true);

-- Profiles: users read/update only their own profile
create policy "profiles_self_select" on public.profiles for select using (auth.uid() = id);
create policy "profiles_self_update" on public.profiles for update using (auth.uid() = id);

-- Reports: citizens see own reports; assigned locality admins see reports ONLY in assigned zones
create policy "reports_select_own_or_assigned" on public.reports for select using (
  reporter_id = auth.uid()
  or public.is_assigned_zone_admin(zone_id)
);

create policy "reports_insert_authenticated_owner" on public.reports for insert with check (
  reporter_id = auth.uid()
);

create policy "reports_update_owner_or_assigned_admin" on public.reports for update using (
  reporter_id = auth.uid()
  or public.is_assigned_zone_admin(zone_id)
);

-- Private Evidence: strictly NEVER public. Only uploader or assigned zone admin.
create policy "evidence_private_select" on public.evidence for select using (
  uploader_id = auth.uid()
  or exists (
    select 1 from public.reports r
    where r.id = evidence.report_id
      and public.is_assigned_zone_admin(r.zone_id)
  )
);

-- Notifications: strict recipient-only read & mark-read
create policy "notifications_recipient_select" on public.notifications for select using (recipient_id = auth.uid());
create policy "notifications_recipient_update" on public.notifications for update using (recipient_id = auth.uid());

-- AI Actions: strict owner-only access
create policy "ai_actions_owner_all" on public.ai_actions for all using (owner_id = auth.uid());

-- Community posts: visible posts readable by authenticated users; hidden/removed restricted to moderators
create policy "posts_read_visible" on public.posts for select using (
  moderation_status in ('visible', 'flagged')
  or author_id = auth.uid()
);

create policy "posts_insert_owner" on public.posts for insert with check (author_id = auth.uid());
