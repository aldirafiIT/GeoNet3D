create table if not exists public.quiz_results (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(nama) between 1 and 40),
  kelas text not null check (char_length(kelas) between 1 and 12),
  nilai smallint not null check (nilai between 0 and 100),
  benar smallint not null check (benar between 0 and 10),
  waktu integer not null check (waktu >= 0),
  tanggal timestamptz not null default now()
);

alter table public.quiz_results enable row level security;
revoke all on table public.quiz_results from anon, authenticated;
grant all on table public.quiz_results to service_role;
