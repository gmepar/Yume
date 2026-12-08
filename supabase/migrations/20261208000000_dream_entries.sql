create table public.dream_entries (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  local_date date not null,
  status text not null check (status in ('complete', 'check-in')),
  transcript text,
  detected_language text,
  analysis jsonb,
  audio_paths text[] not null default '{}',
  art_path text,
  constraint dream_entry_content check (
    (status = 'check-in' and transcript is null and analysis is null and cardinality(audio_paths) = 0 and art_path is null)
    or (status = 'complete' and transcript is not null and btrim(transcript) <> '' and analysis is not null and jsonb_typeof(analysis) = 'object')
  )
);

create index dream_entries_owner_created_idx on public.dream_entries (user_id, created_at desc);
alter table public.dream_entries enable row level security;
grant select, insert, update, delete on public.dream_entries to authenticated;

create policy "Users can read their dream entries" on public.dream_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create their dream entries" on public.dream_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can edit their dream entries" on public.dream_entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can remove their dream entries" on public.dream_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('dream-audio', 'dream-audio', false, 8388608, array['audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm']),
  ('dream-art', 'dream-art', false, 10485760, array['image/jpeg']);

create policy "Users can read their dream media" on storage.objects
  for select to authenticated using (
    bucket_id in ('dream-audio', 'dream-art') and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
create policy "Users can store their dream media" on storage.objects
  for insert to authenticated with check (
    bucket_id in ('dream-audio', 'dream-art') and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
create policy "Users can replace their dream media" on storage.objects
  for update to authenticated using (
    bucket_id in ('dream-audio', 'dream-art') and (storage.foldername(name))[1] = (select auth.uid()::text)
  ) with check (
    bucket_id in ('dream-audio', 'dream-art') and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
create policy "Users can remove their dream media" on storage.objects
  for delete to authenticated using (
    bucket_id in ('dream-audio', 'dream-art') and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create table public.dream_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  action text not null check (action in ('transcribe', 'reply', 'analyze', 'artwork', 'speech')),
  requests integer not null check (requests > 0),
  primary key (user_id, usage_date, action)
);

alter table public.dream_usage enable row level security;
revoke all on public.dream_usage from public, anon, authenticated;
grant select, insert, update on public.dream_usage to service_role;

create function public.consume_dream_quota(owner_id uuid, operation text, daily_limit integer)
returns boolean
language sql
set search_path = ''
as $$
  with accepted as (
    insert into public.dream_usage as usage (user_id, usage_date, action, requests)
    values (owner_id, (now() at time zone 'UTC')::date, operation, 1)
    on conflict (user_id, usage_date, action)
      do update set requests = usage.requests + 1 where usage.requests < daily_limit
    returning 1
  )
  select exists (select 1 from accepted);
$$;

revoke all on function public.consume_dream_quota(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.consume_dream_quota(uuid, text, integer) to service_role;
