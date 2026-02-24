-- Mission Control: add multi-project support
-- Assumptions:
-- - Existing schema has mc_agents, mc_tasks, mc_task_messages, mc_documents, mc_notifications
-- - mc_tasks currently has no project_id
--
-- This migration:
-- 1) Creates mc_projects
-- 2) Seeds initial projects
-- 3) Adds project_id to mc_tasks (+ backfill) and makes it NOT NULL
-- 4) Adds project_id to mc_documents (+ backfill) and makes it NOT NULL
-- 5) Adds helpful indexes
--
-- NOTE: Run in Supabase SQL editor as a single script.

begin;

-- 1) Projects table
create table if not exists public.mc_projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- updated_at trigger helper (reuse if already present)
do $$
begin
  if not exists (
    select 1
    from pg_proc
    where proname = 'set_updated_at'
  ) then
    create or replace function public.set_updated_at()
    returns trigger
    language plpgsql
    as $$
    begin
      new.updated_at = now();
      return new;
    end;
    $$;
  end if;
end $$;

-- attach trigger to projects
create trigger set_mc_projects_updated_at
before update on public.mc_projects
for each row execute function public.set_updated_at();

-- 2) Seed initial projects (safe upsert)
insert into public.mc_projects (slug, name, description)
values
  ('wiggle-digital-wp-optimisation', 'Wiggle Digital – WP Optimisation', 'Performance, SEO, UX/CRO, scalability roadmap for wiggledigital.co.za (production).'),
  ('internal-mission-control-build', 'Internal – Mission Control Build', 'Supabase schema, RLS, agents, and web dashboard work.'),
  ('general-ops', 'General Ops', 'Catch-all project for non-client-specific items.')
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    updated_at = now();

-- Choose default project for backfill
with p as (
  select id from public.mc_projects where slug = 'wiggle-digital-wp-optimisation' limit 1
)
-- 3) Add project_id to tasks
alter table public.mc_tasks
  add column if not exists project_id uuid;

update public.mc_tasks t
set project_id = (select id from p)
where t.project_id is null;

alter table public.mc_tasks
  alter column project_id set not null;

alter table public.mc_tasks
  add constraint mc_tasks_project_id_fkey
  foreign key (project_id) references public.mc_projects(id)
  on delete restrict;

create index if not exists mc_tasks_project_id_idx
  on public.mc_tasks(project_id);

-- 4) Add project_id to documents
alter table public.mc_documents
  add column if not exists project_id uuid;

update public.mc_documents d
set project_id = (select id from p)
where d.project_id is null;

alter table public.mc_documents
  alter column project_id set not null;

alter table public.mc_documents
  add constraint mc_documents_project_id_fkey
  foreign key (project_id) references public.mc_projects(id)
  on delete restrict;

create index if not exists mc_documents_project_id_idx
  on public.mc_documents(project_id);

commit;
