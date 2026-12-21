-- =====================================================================
-- Paralelo Hub — CRM + control de proyectos + portal de clientes
-- Ejecutar completo en el SQL Editor de Supabase (o con supabase db push)
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type user_role       as enum ('admin','pm','collaborator','client');
create type lead_stage      as enum ('nuevo','contactado','propuesta','negociacion','ganado','perdido');
create type activity_type   as enum ('nota','llamada','reunion','correo','whatsapp');
create type project_status  as enum ('planeacion','en_curso','en_revision','pausado','completado');
create type phase_status    as enum ('pendiente','en_curso','completada');
create type task_status     as enum ('por_hacer','en_progreso','hecho');
create type task_priority   as enum ('baja','media','alta');
create type document_status as enum ('borrador','en_revision','aprobado','cambios_solicitados');
create type review_decision as enum ('aprobado','cambios_solicitados');

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------
create table clients (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,              -- razón social / empresa
  contact_name  text,
  email         text,
  phone         text,
  industry      text,
  notes         text,
  created_at    timestamptz not null default now()
);

create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  role        user_role not null default 'client',   -- por defecto SIN acceso a nada
  client_id   uuid references clients(id) on delete set null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table leads (
  id                   uuid primary key default gen_random_uuid(),
  company              text not null,
  contact_name         text,
  email                text,
  phone                text,
  source               text,                -- Google Ads, LinkedIn, referido…
  stage                lead_stage not null default 'nuevo',
  estimated_value      numeric(12,2),
  owner_id             uuid references profiles(id) on delete set null,
  next_action          text,
  next_action_at       date,
  notes                text,
  converted_client_id  uuid references clients(id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table lead_activities (
  id          uuid primary key default gen_random_uuid(),
  lead_id     uuid not null references leads(id) on delete cascade,
  author_id   uuid references profiles(id) on delete set null,
  type        activity_type not null default 'nota',
  content     text not null,
  created_at  timestamptz not null default now()
);

create table projects (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references clients(id) on delete restrict,
  name         text not null,
  description  text,
  status       project_status not null default 'planeacion',
  pm_id        uuid references profiles(id) on delete set null,
  start_date   date,
  due_date     date,
  created_at   timestamptz not null default now()
);

-- Montos separados para que el cliente nunca los pueda leer
create table project_financials (
  project_id  uuid primary key references projects(id) on delete cascade,
  budget      numeric(12,2),
  currency    text not null default 'MXN',
  notes       text
);

create table project_members (
  project_id  uuid not null references projects(id) on delete cascade,
  user_id     uuid not null references profiles(id) on delete cascade,
  added_at    timestamptz not null default now(),
  primary key (project_id, user_id)
);

create table phases (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references projects(id) on delete cascade,
  name            text not null,
  description     text,
  position        int not null default 0,
  status          phase_status not null default 'pendiente',
  start_date      date,
  due_date        date,
  client_visible  boolean not null default true,
  created_at      timestamptz not null default now()
);

create table tasks (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references projects(id) on delete cascade,
  phase_id     uuid references phases(id) on delete set null,
  title        text not null,
  description  text,
  assignee_id  uuid references profiles(id) on delete set null,
  status       task_status not null default 'por_hacer',
  priority     task_priority not null default 'media',
  due_date     date,
  created_at   timestamptz not null default now()
);

create table project_updates (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references projects(id) on delete cascade,
  author_id       uuid references profiles(id) on delete set null,
  content         text not null,
  client_visible  boolean not null default true,
  created_at      timestamptz not null default now()
);

create table documents (
  id               uuid primary key default gen_random_uuid(),
  project_id       uuid not null references projects(id) on delete cascade,
  phase_id         uuid references phases(id) on delete set null,
  title            text not null,
  description      text,
  status           document_status not null default 'borrador',
  current_version  int not null default 0,
  client_visible   boolean not null default true,
  created_by       uuid references profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table document_versions (
  id            uuid primary key default gen_random_uuid(),
  document_id   uuid not null references documents(id) on delete cascade,
  version       int not null,
  storage_path  text not null,
  file_name     text not null,
  file_size     bigint,
  mime_type     text,
  notes         text,
  uploaded_by   uuid references profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (document_id, version)
);

create table document_reviews (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references documents(id) on delete cascade,
  version      int not null,
  reviewer_id  uuid references profiles(id) on delete set null,
  decision     review_decision not null,
  comment      text,
  created_at   timestamptz not null default now()
);

create index on leads (stage);
create index on projects (client_id);
create index on projects (pm_id);
create index on phases (project_id, position);
create index on tasks (project_id);
create index on tasks (assignee_id);
create index on project_updates (project_id, created_at desc);
create index on documents (project_id);
create index on document_versions (document_id);
create index on document_reviews (document_id, created_at desc);

-- ---------------------------------------------------------------------
-- Funciones de permisos (security definer = no recursión en RLS)
-- ---------------------------------------------------------------------
create or replace function public.my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;

create or replace function public.my_client_id() returns uuid
language sql stable security definer set search_path = public as $$
  select client_id from profiles where id = auth.uid() and active and role = 'client'
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() = 'admin', false)
$$;

create or replace function public.is_sales() returns boolean   -- admin o PM
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() in ('admin','pm'), false)
$$;

create or replace function public.is_internal() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() in ('admin','pm','collaborator'), false)
$$;

create or replace function public.can_view_project(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from projects pr
    where pr.id = p and (
      my_role() = 'admin'
      or (my_role() in ('pm','collaborator') and (
            pr.pm_id = auth.uid()
            or exists (select 1 from project_members m where m.project_id = pr.id and m.user_id = auth.uid())))
      or (my_role() = 'client' and pr.client_id = my_client_id())
    )
  )
$$;

create or replace function public.can_manage_project(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from projects pr
    where pr.id = p and (
      my_role() = 'admin'
      or (my_role() = 'pm' and (
            pr.pm_id = auth.uid()
            or exists (select 1 from project_members m where m.project_id = pr.id and m.user_id = auth.uid())))
    )
  )
$$;

-- ¿El usuario `uid` es parte del equipo de algún proyecto del cliente actual?
create or replace function public.is_team_of_my_projects(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from projects pr
    where pr.client_id = my_client_id()
      and (pr.pm_id = uid or exists (select 1 from project_members m where m.project_id = pr.id and m.user_id = uid))
  )
$$;

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Nadie, salvo admin (o el service role del servidor), puede cambiar rol/cliente/estado
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    if new.role is distinct from old.role
       or new.client_id is distinct from old.client_id
       or new.active is distinct from old.active
       or new.email is distinct from old.email then
      raise exception 'No autorizado para modificar rol o acceso';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_guard before update on profiles
  for each row execute function public.guard_profile_update();

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger leads_touch     before update on leads     for each row execute function public.touch_updated_at();
create trigger documents_touch before update on documents for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table clients            enable row level security;
alter table profiles           enable row level security;
alter table leads              enable row level security;
alter table lead_activities    enable row level security;
alter table projects           enable row level security;
alter table project_financials enable row level security;
alter table project_members    enable row level security;
alter table phases             enable row level security;
alter table tasks              enable row level security;
alter table project_updates    enable row level security;
alter table documents          enable row level security;
alter table document_versions  enable row level security;
alter table document_reviews   enable row level security;

-- profiles
create policy profiles_select on profiles for select using (
  id = auth.uid()
  or is_internal()
  or (my_role() = 'client' and (client_id = my_client_id() or is_team_of_my_projects(id)))
);
create policy profiles_update_self  on profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_admin on profiles for update using (is_admin()) with check (is_admin());

-- clients
create policy clients_select on clients for select using (
  is_sales()
  or id = my_client_id()
  or (my_role() = 'collaborator' and exists (
        select 1 from projects pr where pr.client_id = clients.id and can_view_project(pr.id)))
);
create policy clients_insert on clients for insert with check (is_sales());
create policy clients_update on clients for update using (is_sales()) with check (is_sales());
create policy clients_delete on clients for delete using (is_admin());

-- CRM: solo admin y PM
create policy leads_all           on leads           for all using (is_sales()) with check (is_sales());
create policy lead_activities_all on lead_activities for all using (is_sales()) with check (is_sales());

-- projects
create policy projects_select on projects for select using (can_view_project(id));
create policy projects_insert on projects for insert with check (is_sales());
create policy projects_update on projects for update using (can_manage_project(id)) with check (can_manage_project(id));
create policy projects_delete on projects for delete using (is_admin());

create policy financials_all on project_financials for all
  using (is_admin() or (my_role() = 'pm' and can_manage_project(project_id)))
  with check (is_admin() or (my_role() = 'pm' and can_manage_project(project_id)));

create policy members_select on project_members for select using (is_internal() and can_view_project(project_id));
create policy members_insert on project_members for insert with check (can_manage_project(project_id));
create policy members_delete on project_members for delete using (can_manage_project(project_id));

-- phases (el cliente solo ve las visibles)
create policy phases_select on phases for select using (
  can_view_project(project_id) and (is_internal() or client_visible)
);
create policy phases_insert on phases for insert with check (can_manage_project(project_id));
create policy phases_update on phases for update using (can_manage_project(project_id)) with check (can_manage_project(project_id));
create policy phases_delete on phases for delete using (can_manage_project(project_id));

-- tasks: solo equipo interno
create policy tasks_select on tasks for select using (is_internal() and can_view_project(project_id));
create policy tasks_insert on tasks for insert with check (is_internal() and can_view_project(project_id));
create policy tasks_update on tasks for update using (is_internal() and can_view_project(project_id)) with check (is_internal() and can_view_project(project_id));
create policy tasks_delete on tasks for delete using (can_manage_project(project_id));

-- updates
create policy updates_select on project_updates for select using (
  can_view_project(project_id) and (is_internal() or client_visible)
);
create policy updates_insert on project_updates for insert with check (
  is_internal() and can_view_project(project_id) and author_id = auth.uid()
);
create policy updates_delete on project_updates for delete using (author_id = auth.uid() or can_manage_project(project_id));

-- documents (el cliente no ve borradores ni documentos ocultos)
create policy documents_select on documents for select using (
  can_view_project(project_id) and (is_internal() or (client_visible and status <> 'borrador'))
);
create policy documents_insert on documents for insert with check (is_internal() and can_view_project(project_id));
create policy documents_update on documents for update using (is_internal() and can_view_project(project_id)) with check (is_internal() and can_view_project(project_id));
create policy documents_delete on documents for delete using (can_manage_project(project_id));

create policy versions_select on document_versions for select using (
  exists (select 1 from documents d where d.id = document_id)        -- hereda RLS de documents
);
create policy versions_insert on document_versions for insert with check (
  is_internal() and exists (select 1 from documents d where d.id = document_id)
);

create policy reviews_select on document_reviews for select using (
  exists (select 1 from documents d where d.id = document_id)
);
-- Sin policy de insert: las revisiones solo entran por la RPC submit_document_review

-- ---------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------

-- Avance por proyecto (0-100): promedio de fases.
--   completada = 100 · con tareas = % de tareas hechas · en curso sin tareas = 50 · resto = 0
create or replace function public.projects_progress(p_project uuid default null)
returns table (project_id uuid, progress int)
language sql stable security definer set search_path = public as $$
  with ph as (
    select f.project_id, f.status,
      (select count(*) from tasks t where t.phase_id = f.id)                      as total,
      (select count(*) from tasks t where t.phase_id = f.id and t.status = 'hecho') as done
    from phases f
    where (p_project is null or f.project_id = p_project)
  )
  select pr.id,
    coalesce((
      select round(avg(
        case when ph.status = 'completada' then 100
             when ph.total > 0 then ph.done * 100.0 / ph.total
             when ph.status = 'en_curso' then 50
             else 0 end))::int
      from ph where ph.project_id = pr.id
    ), 0)
  from projects pr
  where (p_project is null or pr.id = p_project)
    and can_view_project(pr.id)
$$;

-- Revisión del cliente: aprobar o pedir cambios
create or replace function public.submit_document_review(
  p_document uuid, p_decision review_decision, p_comment text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  d documents%rowtype;
  reviewer_name text;
begin
  select * into d from documents where id = p_document;
  if not found or not can_view_project(d.project_id) then
    raise exception 'Documento no encontrado';
  end if;
  if my_role() not in ('client','admin') then
    raise exception 'Solo el cliente puede revisar documentos';
  end if;
  if d.status <> 'en_revision' or not d.client_visible then
    raise exception 'Este documento no está en revisión';
  end if;
  if p_decision = 'cambios_solicitados' and coalesce(trim(p_comment), '') = '' then
    raise exception 'Describe los cambios que necesitas';
  end if;

  insert into document_reviews (document_id, version, reviewer_id, decision, comment)
  values (d.id, d.current_version, auth.uid(), p_decision, nullif(trim(p_comment), ''));

  update documents set status = p_decision::text::document_status where id = d.id;

  select coalesce(full_name, email) into reviewer_name from profiles where id = auth.uid();
  insert into project_updates (project_id, author_id, content, client_visible)
  values (
    d.project_id, auth.uid(),
    reviewer_name || case when p_decision = 'aprobado' then ' aprobó ' else ' pidió cambios en ' end
      || '«' || d.title || '» (v' || d.current_version || ')',
    false
  );
end $$;

-- ---------------------------------------------------------------------
-- Storage: bucket privado para entregables
-- Ruta: {project_id}/{document_id}/{timestamp}-{archivo}
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

create or replace function public.can_read_document_object(path text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  pid uuid; did uuid;
begin
  begin
    pid := split_part(path, '/', 1)::uuid;
    did := split_part(path, '/', 2)::uuid;
  exception when others then
    return false;
  end;
  return exists (
    select 1 from documents d
    where d.id = did and d.project_id = pid
      and can_view_project(pid)
      and (is_internal() or (d.client_visible and d.status <> 'borrador'))
  );
end $$;

create or replace function public.can_write_document_object(path text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  pid uuid; did uuid;
begin
  begin
    pid := split_part(path, '/', 1)::uuid;
    did := split_part(path, '/', 2)::uuid;
  exception when others then
    return false;
  end;
  return is_internal() and exists (
    select 1 from documents d where d.id = did and d.project_id = pid and can_view_project(pid)
  );
end $$;

create policy "documents_read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and public.can_read_document_object(name));
create policy "documents_upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and public.can_write_document_object(name));
create policy "documents_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.is_admin());
