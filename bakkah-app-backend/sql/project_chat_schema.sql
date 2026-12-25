-- Optional Supabase schema for persistent Project Copilot chat history & token usage.
-- The backend works out-of-the-box with an in-memory fallback if these tables are not yet created.

create table if not exists public.project_chat_sessions (
    id uuid primary key default gen_random_uuid(),
    project_id uuid not null references public.projects(id) on delete cascade,
    user_id uuid not null,
    title text not null default 'Project Copilot',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_project_chat_sessions_project_user
    on public.project_chat_sessions (project_id, user_id, updated_at desc);

create table if not exists public.project_chat_messages (
    id uuid primary key default gen_random_uuid(),
    session_id uuid not null references public.project_chat_sessions(id) on delete cascade,
    role text not null check (role in ('user', 'assistant', 'tool')),
    content text not null,
    tools_used jsonb not null default '[]'::jsonb,
    input_tokens integer not null default 0,
    output_tokens integer not null default 0,
    created_at timestamptz not null default now()
);

create index if not exists idx_project_chat_messages_session_created
    on public.project_chat_messages (session_id, created_at asc);
