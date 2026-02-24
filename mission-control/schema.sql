-- Mission Control schema (v1)
-- Applied in Supabase SQL editor for project: ClawAgent-WD
-- Tables: mc_agents, mc_tasks, mc_task_messages, mc_documents, mc_notifications

begin;

create extension if not exists pgcrypto;

create table if not exists public.mc_agents (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique,
  display_name text not null,
  role text not null,
  openclaw_session_key text not null,
  status text not null default 'idle' check (status in ('idle','active','blocked')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mc_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  status text not null default 'inbox' check (status in ('inbox','assigned','in_progress','review','done','blocked')),
  priority int not null default 0,
  created_by uuid,
  assigned_agent_ids uuid[] not null default '{}'::uuid[],
  due_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mc_tasks_status_idx on public.mc_tasks(status);
create index if not exists mc_tasks_assigned_gin_idx on public.mc_tasks using gin (assigned_agent_ids);

create table if not exists public.mc_task_messages (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.mc_tasks(id) on delete cascade,
  author_type text not null check (author_type in ('agent','human','system')),
  author_agent_id uuid references public.mc_agents(id) on delete set null,
  author_user_id uuid,
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists mc_task_messages_task_id_idx on public.mc_task_messages(task_id, created_at);

create table if not exists public.mc_documents (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.mc_tasks(id) on delete cascade,
  title text not null,
  doc_type text not null check (doc_type in ('deliverable','research','spec','code')),
  content text not null,
  created_by_agent_id uuid references public.mc_agents(id) on delete set null,
  created_by_user_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists mc_documents_task_id_idx on public.mc_documents(task_id, created_at);

create table if not exists public.mc_notifications (
  id uuid primary key default gen_random_uuid(),
  to_agent_id uuid not null references public.mc_agents(id) on delete cascade,
  task_id uuid references public.mc_tasks(id) on delete cascade,
  content text not null,
  delivered boolean not null default false,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index if not exists mc_notifications_to_agent_delivered_idx on public.mc_notifications(to_agent_id, delivered, created_at);

create or replace function public.mc_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists mc_agents_set_updated_at on public.mc_agents;
create trigger mc_agents_set_updated_at before update on public.mc_agents
for each row execute function public.mc_set_updated_at();

drop trigger if exists mc_tasks_set_updated_at on public.mc_tasks;
create trigger mc_tasks_set_updated_at before update on public.mc_tasks
for each row execute function public.mc_set_updated_at();

alter table public.mc_agents enable row level security;
alter table public.mc_tasks enable row level security;
alter table public.mc_task_messages enable row level security;
alter table public.mc_documents enable row level security;
alter table public.mc_notifications enable row level security;

-- Policies (drop + recreate)
drop policy if exists mc_agents_read on public.mc_agents;
create policy mc_agents_read on public.mc_agents for select to authenticated using (true);

drop policy if exists mc_tasks_read on public.mc_tasks;
create policy mc_tasks_read on public.mc_tasks for select to authenticated using (true);

drop policy if exists mc_task_messages_read on public.mc_task_messages;
create policy mc_task_messages_read on public.mc_task_messages for select to authenticated using (true);

drop policy if exists mc_documents_read on public.mc_documents;
create policy mc_documents_read on public.mc_documents for select to authenticated using (true);

drop policy if exists mc_notifications_read on public.mc_notifications;
create policy mc_notifications_read on public.mc_notifications for select to authenticated using (true);

-- Human write policies (service role bypasses RLS)
drop policy if exists mc_tasks_insert on public.mc_tasks;
create policy mc_tasks_insert on public.mc_tasks for insert to authenticated
with check (created_by = auth.uid());

drop policy if exists mc_tasks_update_own on public.mc_tasks;
create policy mc_tasks_update_own on public.mc_tasks for update to authenticated
using (created_by = auth.uid())
with check (created_by = auth.uid());

drop policy if exists mc_task_messages_insert_human on public.mc_task_messages;
create policy mc_task_messages_insert_human on public.mc_task_messages for insert to authenticated
with check (author_type = 'human' and author_user_id = auth.uid());

drop policy if exists mc_documents_insert_human on public.mc_documents;
create policy mc_documents_insert_human on public.mc_documents for insert to authenticated
with check (created_by_user_id = auth.uid());

-- Seed agents
insert into public.mc_agents (handle, display_name, role, openclaw_session_key)
values
  ('boss', 'Boss', 'Squad Lead', 'agent:main:main'),
  ('thoko', 'Thoko', 'Researcher', 'agent:researcher:main'),
  ('mesh', 'Mesh', 'Developer/Builder', 'agent:developer-builder:main')
on conflict (handle) do update set
  display_name = excluded.display_name,
  role = excluded.role,
  openclaw_session_key = excluded.openclaw_session_key;

commit;
