alter table cameras add column created_at timestamptz not null default now();
