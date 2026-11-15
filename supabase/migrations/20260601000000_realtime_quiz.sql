begin;

create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-F0-9]{10}$'),
  title text not null check (char_length(title) between 1 and 160),
  quiz jsonb not null check (jsonb_typeof(quiz) = 'object'),
  status text not null default 'waiting' check (status in ('waiting', 'active', 'closed')),
  current_question_index integer not null default -1 check (current_question_index >= -1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  joined_at timestamptz not null default now()
);

create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.quiz_participants(id) on delete cascade,
  question_id text not null check (char_length(question_id) between 1 and 80),
  response jsonb not null check (jsonb_typeof(response) = 'array'),
  is_correct boolean not null,
  points_awarded numeric(7, 2) not null default 0 check (points_awarded >= 0),
  answered_at timestamptz not null default now(),
  unique (participant_id, question_id)
);

create index if not exists quiz_sessions_teacher_created_idx
  on public.quiz_sessions (teacher_id, created_at desc);
create index if not exists quiz_participants_session_joined_idx
  on public.quiz_participants (session_id, joined_at);
create index if not exists quiz_answers_participant_idx
  on public.quiz_answers (participant_id);

alter table public.quiz_sessions enable row level security;
alter table public.quiz_participants enable row level security;
alter table public.quiz_answers enable row level security;

revoke all on public.quiz_sessions from anon, authenticated;
revoke all on public.quiz_participants from anon, authenticated;
revoke all on public.quiz_answers from anon, authenticated;

create or replace function public.set_quiz_session_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists quiz_sessions_updated_at on public.quiz_sessions;
create trigger quiz_sessions_updated_at
before update on public.quiz_sessions
for each row execute function public.set_quiz_session_updated_at();

create or replace function public.validate_quiz_participant_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  session_status text;
  participant_count integer;
begin
  select s.status into session_status
  from public.quiz_sessions s
  where s.id = new.session_id
  for update;

  if not found or session_status = 'closed' then
    raise exception 'Session is unavailable' using errcode = '23514';
  end if;

  select count(*) into participant_count
  from public.quiz_participants p
  where p.session_id = new.session_id;

  if participant_count >= 200 then
    raise exception 'Participant limit reached' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.validate_quiz_participant_insert() from public, anon, authenticated;

drop trigger if exists quiz_participants_validate_insert on public.quiz_participants;
create trigger quiz_participants_validate_insert
before insert on public.quiz_participants
for each row execute function public.validate_quiz_participant_insert();

create or replace function public.validate_quiz_answer_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  session_status text;
  question_index integer;
  quiz_payload jsonb;
  participant_session_id uuid;
begin
  select p.session_id into participant_session_id
  from public.quiz_participants p
  where p.id = new.participant_id;
  if not found then
    raise exception 'Participant is unavailable' using errcode = '23514';
  end if;

  select s.status, s.current_question_index, s.quiz
    into session_status, question_index, quiz_payload
  from public.quiz_sessions s
  where s.id = participant_session_id
  for update;

  if session_status is distinct from 'active'
    or question_index is null
    or question_index < 0
    or quiz_payload #>> array['questions', question_index::text, 'id'] is distinct from new.question_id then
    raise exception 'Question is no longer active' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.validate_quiz_answer_insert() from public, anon, authenticated;

drop trigger if exists quiz_answers_validate_insert on public.quiz_answers;
create trigger quiz_answers_validate_insert
before insert on public.quiz_answers
for each row execute function public.validate_quiz_answer_insert();

commit;
