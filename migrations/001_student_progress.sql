create table if not exists student_progress (
  owner text not null,
  stage text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (owner, stage)
);
