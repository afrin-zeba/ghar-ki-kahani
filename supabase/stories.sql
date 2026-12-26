-- Recording to story (specs/004-recording-to-story). Paste into Supabase's SQL editor after setup.sql and run once.

begin;

create table stories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  question_id text not null check (char_length(question_id) between 1 and 40),
  person_id uuid not null, -- who told it
  recorded_by uuid references auth.users on delete set null,
  consent_at timestamptz not null default now(),
  seconds int not null check (seconds between 1 and 1260),
  bytes int not null check (bytes between 1 and 26214400),
  status text not null default 'uploading' check (status in ('uploading', 'uploaded', 'transcribing', 'translating', 'ready', 'failed')),
  silent boolean not null default false,
  tries int not null default 0, -- at the current step
  retries int not null default 0, -- pressed by a person
  claimed_at timestamptz,
  waits_on date, -- the day a limit was reached
  job_id text,
  language text,
  title text not null default '' check (char_length(title) <= 200),
  summary text not null default '' check (char_length(summary) <= 2000),
  created_at timestamptz not null default clock_timestamp(),
  unique (family_id, id),
  -- No cascade: someone with a story cannot be removed from the tree by accident.
  constraint story_teller foreign key (family_id, person_id) references people (family_id, id)
);

create table segments (
  story_id uuid not null,
  family_id uuid not null,
  n int not null check (n between 0 and 1999),
  voice text not null, -- the label Sarvam gave this speaker
  person_id uuid, -- whose voice it is, once known
  starts real not null,
  ends real not null,
  text text not null check (char_length(text) between 1 and 30000),
  text_en text check (char_length(text_en) between 1 and 60000),
  primary key (story_id, n),
  foreign key (family_id, story_id) references stories (family_id, id) on delete cascade,
  foreign key (family_id, person_id) references people (family_id, id) on delete set null (person_id)
);

create table events (
  story_id uuid not null,
  family_id uuid not null,
  n int not null,
  title text not null check (char_length(title) between 1 and 200),
  date_text text not null check (char_length(date_text) <= 200),
  place text not null check (char_length(place) <= 200),
  segment int not null,
  primary key (story_id, n),
  foreign key (family_id, story_id) references stories (family_id, id) on delete cascade,
  -- Never invent: an event must point at a paragraph that exists.
  foreign key (story_id, segment) references segments (story_id, n) on delete cascade
);

-- Seconds sent to Sarvam. Kept apart from stories, so deleting a story gives nothing back.
create table usage (day date not null, family_id uuid not null references families on delete cascade, seconds int not null, primary key (day, family_id));

alter table stories enable row level security;
alter table segments enable row level security;
alter table events enable row level security;
alter table usage enable row level security;
create policy "members read stories" on stories for select to authenticated using (is_member(family_id));
create policy "members read segments" on segments for select to authenticated using (is_member(family_id));
create policy "members read events" on events for select to authenticated using (is_member(family_id));

-- Every write goes through the functions below. usage has no policy, so nobody reads it.
revoke all on stories, segments, events, usage from anon, authenticated;
grant select on stories, segments, events to authenticated;
-- Only for npm run backup, on the owner's Mac.
grant select on families, people, relationships, members, invites, stories, segments, events, usage to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('stories', 'stories', false, 26214400, array['audio/*']);

create function today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create function may_delete(story uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.stories s join public.members m on m.family_id = s.family_id and m.user_id = auth.uid()
    where s.id = story and (s.recorded_by = auth.uid() or s.person_id = m.person_id));
$$;

-- Audio is kept at family/story. The story decides who may touch it.
create function may_touch_audio(path text, doing text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.stories s
    where s.family_id::text || '/' || s.id::text = path and public.is_member(s.family_id)
      and case doing
        when 'read' then true
        when 'add' then s.status = 'uploading' and s.recorded_by = auth.uid()
        when 'delete' then public.may_delete(s.id)
      end);
$$;

create policy "members play stories" on storage.objects for select to authenticated using (bucket_id = 'stories' and public.may_touch_audio(name, 'read'));
create policy "recorder adds audio" on storage.objects for insert to authenticated with check (bucket_id = 'stories' and public.may_touch_audio(name, 'add'));
create policy "recorder or teller removes audio" on storage.objects for delete to authenticated using (bucket_id = 'stories' and public.may_touch_audio(name, 'delete'));

create function start_story(family uuid, question text, teller uuid, length int, size int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare added uuid;
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform 1 from public.families where id = family for update; -- one at a time, so the limits hold
  -- Uploads that never arrived.
  delete from public.stories s where s.family_id = family and s.status = 'uploading' and s.created_at < now() - interval '1 day'
    and not exists (select 1 from storage.objects o where o.bucket_id = 'stories' and o.name = family::text || '/' || s.id::text);
  if (select count(*) from public.stories where family_id = family and created_at > now() - interval '1 day') >= 20 then raise exception 'many_today'; end if;
  if (select coalesce(sum(bytes), 0) from public.stories where family_id = family) + size > 100 * 1048576 then raise exception 'family_full'; end if;
  if (select coalesce(sum(bytes), 0) from public.stories) + size > 900 * 1048576::bigint then raise exception 'app_full'; end if;
  insert into public.stories (family_id, question_id, person_id, recorded_by, seconds, bytes)
    values (family, question, teller, auth.uid(), length, size) returning id into added;
  return added;
end $$;

-- Takes the next piece of work in a family for 60 seconds, so two open phones never do it twice.
-- "more" says whether asking again soon is worthwhile.
create function claim_step(family uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  family_limit constant int := 30 * 60; -- seconds a day
  app_limit constant int := 90 * 60;
  s public.stories; took jsonb; changed boolean := false; arrived int;
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  for s in select * from public.stories
    where family_id = family and status in ('uploading', 'uploaded', 'transcribing', 'translating')
      and (claimed_at is null or claimed_at < now() - interval '60 seconds') and waits_on is distinct from public.today()
    order by created_at for update skip locked
  loop
    if s.status = 'uploading' then
      select coalesce((metadata ->> 'size')::int, s.bytes) into arrived from storage.objects where bucket_id = 'stories' and name = family::text || '/' || s.id::text;
      if arrived is null then continue; end if;
      update public.stories set status = 'uploaded', bytes = arrived where id = s.id;
      s.status := 'uploaded'; changed := true;
    end if;
    if s.tries >= 3 then
      update public.stories set status = 'failed', claimed_at = null where id = s.id;
      changed := true; continue;
    end if;
    if s.status = 'uploaded' then
      perform pg_advisory_xact_lock(424004);
      if s.seconds + (select coalesce(sum(u.seconds), 0) from public.usage u where day = public.today() and u.family_id = family) > family_limit
        or s.seconds + (select coalesce(sum(u.seconds), 0) from public.usage u where day = public.today()) > app_limit then
        update public.stories set waits_on = public.today() where id = s.id;
        changed := true; continue;
      end if;
      insert into public.usage values (public.today(), family, s.seconds) on conflict (day, family_id) do update set seconds = public.usage.seconds + excluded.seconds;
      s.status := 'transcribing'; changed := true;
    end if;
    update public.stories set status = s.status, tries = s.tries + 1, claimed_at = now(), waits_on = null where id = s.id;
    took := jsonb_build_object('id', s.id, 'status', s.status, 'job', s.job_id);
    exit;
  end loop;
  return jsonb_build_object('story', took, 'changed', changed, 'more', took is not null or exists (
    select 1 from public.stories where family_id = family and status in ('uploaded', 'transcribing', 'translating') and waits_on is distinct from public.today()));
end $$;

-- Saves whatever one step produced. A result that arrives late, after someone else finished, changes nothing.
create function save_step(story uuid, result jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.stories; main_voice text; real_length int;
begin
  select * into s from public.stories where id = story for update;
  if s.id is null then return; end if; -- deleted meanwhile
  if not public.is_member(s.family_id) then raise exception 'not_allowed'; end if;

  if result ? 'job' and s.status = 'transcribing' and s.job_id is null then
    update public.stories set job_id = result ->> 'job' where id = story;

  elsif result ? 'wait' then -- Sarvam is still working, which is not a failure
    update public.stories set claimed_at = null, tries = 0 where id = story;

  elsif result ? 'failed' then
    if (result ->> 'failed')::boolean then -- this job can never succeed
      update public.stories set status = 'failed', job_id = null, claimed_at = null where id = story and status = 'transcribing';
    else -- free again in 15 seconds
      update public.stories set claimed_at = now() - interval '45 seconds' where id = story;
    end if;

  elsif result ? 'spoken' and s.status = 'transcribing' then
    if jsonb_array_length(result -> 'spoken') = 0 then
      update public.stories set status = 'failed', silent = true, claimed_at = null where id = story;
      return;
    end if;
    if (select sum(char_length(x ->> 'text')) from jsonb_array_elements(result -> 'spoken') x) > 60000 then raise exception 'too_long'; end if;
    insert into public.segments (story_id, family_id, n, voice, starts, ends, text, text_en)
      select story, s.family_id, i - 1, x ->> 'speaker', (x ->> 'start')::real, (x ->> 'end')::real, x ->> 'text', case when result ->> 'language' like 'en%' then x ->> 'text' end
      from jsonb_array_elements(result -> 'spoken') with ordinality as t (x, i);
    -- The voice that speaks longest is taken to be the teller, until someone corrects it.
    select voice into main_voice from public.segments where story_id = story group by voice order by sum(ends - starts) desc, voice limit 1;
    update public.segments set person_id = s.person_id where story_id = story and voice = main_voice;
    select greatest(s.seconds, least(1260, ceil(max(ends))::int)) into real_length from public.segments where story_id = story;
    update public.usage u set seconds = u.seconds + real_length - s.seconds where day = public.today() and u.family_id = s.family_id;
    update public.stories set status = 'translating', language = result ->> 'language', seconds = real_length, tries = 0, claimed_at = null where id = story;

  elsif result ? 'english' and s.status = 'translating' then
    update public.segments g set text_en = x ->> 'text' from jsonb_array_elements(result -> 'english') x
      where g.story_id = story and g.n = (x ->> 'n')::int and g.text_en is null;
    update public.stories set tries = 0, claimed_at = null where id = story;

  elsif result ? 'title' and s.status = 'translating' then
    if exists (select 1 from public.segments where story_id = story and text_en is null) then raise exception 'not_translated'; end if;
    insert into public.events (story_id, family_id, n, title, date_text, place, segment)
      select story, s.family_id, i - 1, left(x ->> 'title', 200), left(x ->> 'dateText', 200), left(x ->> 'place', 200), (x ->> 'paragraph')::int
      from jsonb_array_elements(result -> 'events') with ordinality as t (x, i) where i <= 3;
    update public.stories set status = 'ready', title = left(result ->> 'title', 200), summary = left(result ->> 'summary', 2000), tries = 0, claimed_at = null where id = story;
  end if;
end $$;

-- Try again keeps every step already done. Without a job it goes back in the queue, and the minutes count again.
create function retry_story(story uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.stories;
begin
  select * into s from public.stories where id = story for update;
  if s.id is null or not public.is_member(s.family_id) then raise exception 'not_allowed'; end if;
  if s.status <> 'failed' then return; end if;
  if s.retries >= 5 or s.silent then raise exception 'no_more_tries'; end if;
  update public.stories set tries = 0, retries = retries + 1, claimed_at = null, status = case
    when exists (select 1 from public.segments where story_id = story) then 'translating' when job_id is not null then 'transcribing' else 'uploaded' end where id = story;
end $$;

-- paragraphs: [{"n": 0, "text": …, "text_en": …}], only the changed ones. voices: {"label": person id or null}
create function correct_story(story uuid, new_title text, new_summary text, teller uuid, paragraphs jsonb, voices jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.stories;
begin
  select * into s from public.stories where id = story for update;
  if s.id is null or not public.is_member(s.family_id) then raise exception 'not_allowed'; end if;
  if s.status <> 'ready' then raise exception 'not_ready'; end if;
  update public.stories set title = trim(new_title), summary = trim(new_summary), person_id = teller where id = story;
  update public.segments g set text = trim(x ->> 'text'), text_en = trim(x ->> 'text_en') from jsonb_array_elements(paragraphs) x where g.story_id = story and g.n = (x ->> 'n')::int;
  -- A story with one voice follows its teller.
  update public.segments g set person_id = case when voices ? g.voice then (voices ->> g.voice)::uuid when g.person_id = s.person_id then teller else g.person_id end where g.story_id = story;
end $$;

-- The audio goes first, through the storage service. This refuses to forget a story whose audio is still there.
create function delete_story(story uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.may_delete(story) then raise exception 'not_yours'; end if;
  if exists (select 1 from public.stories s join storage.objects o on o.bucket_id = 'stories' and o.name = s.family_id::text || '/' || s.id::text where s.id = story) then raise exception 'audio_left'; end if;
  delete from public.stories where id = story;
end $$;

revoke execute on function today, may_touch_audio, may_delete, start_story, claim_step, save_step, retry_story, correct_story, delete_story from public, anon, authenticated;
grant execute on function may_touch_audio, may_delete, start_story, claim_step, save_step, retry_story, correct_story, delete_story to authenticated;

commit;
