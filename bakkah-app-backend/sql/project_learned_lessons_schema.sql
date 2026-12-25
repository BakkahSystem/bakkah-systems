-- Optional Supabase table for persistent Project Learned Lessons sticky notes.
-- The backend also supports an in-memory fallback if this table is not created yet.

create table if not exists public.project_learned_lessons (
    id uuid primary key default gen_random_uuid(),
    project_id uuid not null references public.projects(id) on delete cascade,
    user_id uuid not null,
    content text not null,
    color text not null default 'amber',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_project_learned_lessons_project
    on public.project_learned_lessons (project_id, created_at desc);

create index if not exists idx_project_learned_lessons_user
    on public.project_learned_lessons (user_id, created_at desc);
