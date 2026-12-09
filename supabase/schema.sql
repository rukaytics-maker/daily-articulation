-- Daily Articulation database setup.
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run. Safe to run again.

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 80),
  country text check (char_length(country) <= 60),
  level text check (level in ('Beginner','Elementary','Intermediate','Upper Intermediate','Advanced')),
  objectives text[] default '{}',
  accent text default 'British' check (accent in ('British','American')),
  daily_minutes int default 15 check (daily_minutes between 5 and 180),
  timezone text default 'Africa/Lagos',
  kids_stars int default 0 check (kids_stars >= 0),
  onboarded boolean default false,
  role text default 'learner' check (role in ('learner','admin')),
  created_at timestamptz default now()
);

-- create a profile row automatically when someone signs up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- learners may not change their own role
create or replace function public.keep_role() returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and coalesce(auth.role(),'') <> 'service_role' then new.role := old.role; end if;
  return new;
end $$;
drop trigger if exists profiles_keep_role on public.profiles;
create trigger profiles_keep_role before update on public.profiles for each row execute function public.keep_role();

-- ---------- learning records ----------
create table if not exists public.saved_words (
  user_id uuid not null references auth.users(id) on delete cascade,
  word text not null check (char_length(word) <= 80),
  kind text not null default 'word' check (kind in ('word','idiom')),
  saved_at timestamptz default now(),
  primary key (user_id, word)
);
create table if not exists public.words_seen (
  user_id uuid not null references auth.users(id) on delete cascade,
  word text not null check (char_length(word) <= 80),
  seen_on date not null default current_date,
  primary key (user_id, word)
);
create table if not exists public.quiz_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  score int not null check (score >= 0),
  total int not null check (total between 1 and 50),
  created_at timestamptz default now()
);
create index if not exists quiz_attempts_user on public.quiz_attempts(user_id, created_at desc);
create table if not exists public.pronunciation_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  target text not null check (char_length(target) <= 300),
  transcript text check (char_length(transcript) <= 1000),
  matched boolean not null default false,
  created_at timestamptz default now()
);
create index if not exists pron_user on public.pronunciation_attempts(user_id, created_at desc);
create table if not exists public.speaking_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null check (char_length(topic) <= 300),
  duration_s int check (duration_s between 0 and 900),
  transcript text check (char_length(transcript) <= 12000),
  words int, fillers int, wpm int,
  feedback text check (char_length(feedback) <= 4000),
  audio_path text,
  created_at timestamptz default now()
);
create index if not exists speak_user on public.speaking_attempts(user_id, created_at desc);
create table if not exists public.course_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  day int not null check (day between 1 and 2000),
  done boolean not null default false,
  reflection text check (char_length(reflection) <= 3000),
  updated_at timestamptz default now(),
  primary key (user_id, day)
);
create table if not exists public.activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  xp int not null default 0 check (xp >= 0),
  minutes int not null default 0 check (minutes >= 0),
  primary key (user_id, day)
);
create table if not exists public.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null check (char_length(code) <= 40),
  earned_at timestamptz default now(),
  primary key (user_id, code)
);

-- add points for today (in the learner's own time zone), at most 100 per call
create or replace function public.add_xp(points int, on_day date) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if points < 0 or points > 100 then raise exception 'points out of range'; end if;
  if on_day < current_date - 1 or on_day > current_date + 1 then raise exception 'bad day'; end if;
  insert into public.activity (user_id, day, xp) values (auth.uid(), on_day, points)
  on conflict (user_id, day) do update set xp = public.activity.xp + excluded.xp;
end $$;

-- ---------- row level security: everyone sees and changes only their own rows ----------
alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

do $$ declare t text; begin
  foreach t in array array['saved_words','words_seen','quiz_attempts','pronunciation_attempts','speaking_attempts','course_progress','activity','user_achievements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

-- ---------- private storage for speaking recordings ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recordings','recordings', false, 10485760, array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav'])
on conflict (id) do nothing;
drop policy if exists "own recordings read" on storage.objects;
drop policy if exists "own recordings write" on storage.objects;
drop policy if exists "own recordings delete" on storage.objects;
create policy "own recordings read" on storage.objects for select using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own recordings write" on storage.objects for insert with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own recordings delete" on storage.objects for delete using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
