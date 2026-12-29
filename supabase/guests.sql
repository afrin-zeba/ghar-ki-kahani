-- Trying it without signing in (specs/013-try-without-signing-in.md). Paste into Supabase's SQL editor after approve.sql and run once.
-- Safe before the new site is live. It also makes everyone's recordings ask Sarvam less often.

begin;

-- Try-out families

alter table families add column ends_at timestamptz; -- only on a try-out: then it closes, and is cleared away
alter table families add column trial_uses jsonb not null default '{}'; -- how often guests used each feature. Deleting something gives nothing back
alter table stories add column sample text; -- where the ready-made audio is, which no guest gets a copy of
alter table messages add column sample text;

-- What all guests together used each day. Kept apart from families, so leaving gives nothing back.
create table trials (day date primary key, guests int not null default 0, seconds int not null default 0, searches int not null default 0, chapters int not null default 0);
alter table trials enable row level security;
revoke all on trials from anon, authenticated;

create function is_trial(family uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.families where id = family and ends_at is not null);
$$;

-- As in setup.sql, but a try-out that is over opens for nobody. Every other rule asks this one.
create or replace function is_member(family uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m join public.families f on f.id = m.family_id
    where m.family_id = family and m.user_id = (select auth.uid()) and (f.ends_at is null or f.ends_at > now()));
$$;

-- To the database a guest is a signed-in person. This keeps guests out of real families, and real accounts out of try-outs.
create function check_guest() returns trigger
language plpgsql security definer set search_path = '' as $$
declare guest boolean := coalesce((select is_anonymous from auth.users where id = new.user_id), false);
begin
  if guest and not public.is_trial(new.family_id) then raise exception 'guest'; end if;
  if not guest and public.is_trial(new.family_id) then raise exception 'guest_only'; end if;
  return new;
end $$;
create trigger guests_apart before insert on members for each row execute function check_guest();
create trigger guests_apart before insert on join_requests for each row execute function check_guest();

create function end_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.expires_at := least(new.expires_at, (select ends_at from public.families where id = new.family_id)); -- a real family has none, which least() skips
  return new;
end $$;
create trigger ends_with_trial before insert on invites for each row execute function end_invite();

-- Asked before a guest account is made, so there are never more than 50 a day.
create function let_guest_in() returns void
language plpgsql security definer set search_path = '' as $$
declare used int;
begin
  insert into public.trials (day, guests) values (public.today(), 1) on conflict (day) do update set guests = public.trials.guests + 1 returning guests into used;
  if used > 50 then raise exception 'many_guests'; end if;
end $$;

-- The guest's own copy of the sample family, as lib/tryout.ts writes it. Keys in it become ids here. "ago" is in minutes.
create function start_trial(sample jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare family uuid; ids jsonb; me uuid := auth.uid();
begin
  if not exists (select 1 from auth.users where id = me and is_anonymous) then raise exception 'not_allowed'; end if;
  perform 1 from auth.users where id = me for update; -- two quick taps make one family
  select m.family_id into family from public.members m where m.user_id = me and public.is_member(m.family_id) limit 1;
  if family is not null then return family; end if;
  if length(sample::text) > 1000000 then raise exception 'not_allowed'; end if;

  -- 44 days ago, so that this week's question is two days old and stays for the whole try-out.
  insert into public.families (name, language, created_at) values (sample ->> 'name', 'Hindi', now() - interval '44 days') returning id into family;
  select jsonb_object_agg(x ->> 'key', gen_random_uuid()) into ids from jsonb_array_elements((sample -> 'people') || (sample -> 'stories')) x;
  insert into public.people (id, family_id, name, family_name, birth_year, death_year, created_at)
    select (ids ->> (x ->> 'key'))::uuid, family, x ->> 'name', x ->> 'called', (x ->> 'born')::int, (x ->> 'died')::int, now() + i * interval '1 millisecond'
    from jsonb_array_elements(sample -> 'people') with ordinality t (x, i);
  insert into public.relationships (family_id, from_id, to_id, kind)
    select family, (ids ->> (x ->> 'from'))::uuid, (ids ->> (x ->> 'to'))::uuid, x ->> 'kind' from jsonb_array_elements(sample -> 'ties') x;
  insert into public.questions (family_id, week, question_id, asked_at)
    select family, 7 - i, x, now() - interval '2 days' - (i - 1) * interval '7 days' from jsonb_array_elements_text(sample -> 'questions') with ordinality t (x, i);

  insert into public.stories (id, family_id, question_id, person_id, recorded_by, seconds, bytes, status, language, title, summary, created_at, searchable, sample)
    select (ids ->> (x ->> 'key'))::uuid, family, x ->> 'question', (ids ->> (x ->> 'teller'))::uuid, me, (x ->> 'seconds')::int, 1, 'ready', x ->> 'language', x ->> 'title', x ->> 'summary',
      now() - (x ->> 'ago')::int * interval '1 minute', true, x ->> 'audio' from jsonb_array_elements(sample -> 'stories') x;
  insert into public.segments (story_id, family_id, n, voice, person_id, starts, ends, text, text_en)
    select (ids ->> (x ->> 'key'))::uuid, family, i - 1, '0', (ids ->> (x ->> 'teller'))::uuid, (g ->> 'starts')::real, (g ->> 'ends')::real, g ->> 'text', g ->> 'text_en'
    from jsonb_array_elements(sample -> 'stories') x, jsonb_array_elements(x -> 'segments') with ordinality t (g, i);
  insert into public.passages (story_id, n, meaning)
    select (ids ->> (x ->> 'key'))::uuid, i - 1, array(select v::real from jsonb_array_elements_text(g -> 'meaning') with ordinality u (v, k) order by k)
    from jsonb_array_elements(sample -> 'stories') x, jsonb_array_elements(x -> 'segments') with ordinality t (g, i);
  insert into public.events (story_id, family_id, n, title, date_text, place, segment, year)
    select (ids ->> (x ->> 'key'))::uuid, family, i - 1, e ->> 'title', e ->> 'dateText', e ->> 'place', (e ->> 'segment')::int, (e ->> 'year')::int
    from jsonb_array_elements(sample -> 'stories') x, jsonb_array_elements(x -> 'events') with ordinality t (e, i);
  insert into public.chapters (story_id, family_id, done, counted) select (ids ->> (x ->> 'key'))::uuid, family, true, true from jsonb_array_elements(sample -> 'stories') x;
  insert into public.chapter_lines (story_id, family_id, n, upto, text)
    select (ids ->> (x ->> 'key'))::uuid, family, 0, jsonb_array_length(x -> 'segments') - 1, x ->> 'written' from jsonb_array_elements(sample -> 'stories') x;
  insert into public.messages (family_id, id, person_id, at, text, bytes, seconds, sample)
    select family, gen_random_uuid(), (ids ->> (x ->> 'from'))::uuid, now() - (x ->> 'ago')::int * interval '1 minute', x ->> 'text', case when x ? 'audio' then 1 end, (x ->> 'seconds')::int, x ->> 'audio'
    from jsonb_array_elements(sample -> 'messages') x;
  -- Only now, so that the sample itself does not count towards the guest's limits.
  update public.families set ends_at = now() + interval '24 hours' where id = family;
  insert into public.members (family_id, user_id, person_id) values (family, me, (ids ->> (sample ->> 'me'))::uuid);
  return family;
end $$;

-- What guests may use, so that real families always have most of each day's room.

-- A little of each feature. To do more, people sign in.
create function use_trial(family uuid, what text, most int) returns void
language plpgsql security definer set search_path = '' as $$
declare used int;
begin
  update public.families set trial_uses = jsonb_set(trial_uses, array[what], to_jsonb(coalesce((trial_uses ->> what)::int, 0) + 1)) where id = family and ends_at is not null returning (trial_uses ->> what)::int into used;
  if used > most then raise exception 'trial_%', what; end if; -- which also takes back the count
end $$;

create function limit_trial() returns trigger
language plpgsql security definer set search_path = '' as $$
declare tried boolean;
begin
  if not public.is_trial(new.family_id) then return new; end if;
  if tg_table_name = 'people' then
    perform public.use_trial(new.family_id, case tg_op when 'INSERT' then 'people' else 'edits' end, 2);
  elsif tg_table_name = 'members' then
    perform public.use_trial(new.family_id, 'members', 2); -- the guest, and one they invite
  elsif tg_table_name = 'messages' then
    perform public.use_trial(new.family_id, case when new.question_id is not null then 'swaps' when new.bytes is not null then 'notes' else 'messages' end, case when new.question_id is null and new.bytes is null then 5 else 1 end);
    if new.bytes is not null and (select sum(m.bytes) from public.messages m join public.families f on f.id = m.family_id and f.ends_at is not null) + new.bytes > 10 * 1048576 then raise exception 'trials_full'; end if;
  elsif tg_op = 'UPDATE' then -- a correction
    perform public.use_trial(new.family_id, 'corrections', 1);
  else
    if new.seconds > 300 then raise exception 'trial_minutes'; end if;
    -- One that never arrived does not count.
    delete from public.stories s where s.family_id = new.family_id and s.status = 'uploading' and not exists (select 1 from storage.objects o where o.bucket_id = 'stories' and o.name = s.family_id::text || '/' || s.id::text);
    tried := found;
    if not tried then perform public.use_trial(new.family_id, 'recordings', 1); end if;
    perform pg_advisory_xact_lock(424013);
    if coalesce((select seconds from public.trials where day = public.today()), 0) + new.seconds > 1200
      or (select coalesce(sum(s.bytes), 0) from public.stories s join public.families f on f.id = s.family_id and f.ends_at is not null) + new.bytes > 100 * 1048576 then raise exception 'trials_full'; end if;
    insert into public.trials (day, seconds) values (public.today(), new.seconds) on conflict (day) do update set seconds = public.trials.seconds + excluded.seconds;
  end if;
  return new;
end $$;
create trigger limit_trial before insert on people for each row execute function limit_trial();
create trigger limit_trial_edit before update on people for each row execute function limit_trial();
create trigger limit_trial before insert on members for each row execute function limit_trial();
create trigger limit_trial before insert on messages for each row execute function limit_trial();
create trigger limit_trial before insert on stories for each row execute function limit_trial();
create trigger limit_trial_correction before update of title on stories for each row when (old.status = 'ready') execute function limit_trial();

create function limit_trial_search() returns trigger
language plpgsql security definer set search_path = '' as $$
declare more_searches int := new.times; more_chapters int := new.chapters; used int;
begin
  if not public.is_trial(new.family_id) then return new; end if;
  if tg_op = 'UPDATE' then more_searches := new.times - old.times; more_chapters := new.chapters - old.chapters; end if;
  insert into public.trials (day, searches, chapters) values (public.today(), more_searches, more_chapters)
    on conflict (day) do update set searches = public.trials.searches + excluded.searches, chapters = public.trials.chapters + excluded.chapters returning searches into used;
  if more_searches > 0 and (new.times > 3 or used > 300) then raise exception 'trial_searches'; end if;
  return new;
end $$;
create trigger limit_trial after insert or update on searches for each row execute function limit_trial_search();

-- Replaces the one in stories.sql: guests take turns.
create or replace function claim_step(family uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  family_limit constant int := 30 * 60; -- seconds a day
  app_limit constant int := 90 * 60;
  trial constant boolean := public.is_trial(family);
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
      -- One guest recording at a time. Whoever closed the page gives up the turn after 2 minutes.
      if trial and exists (select 1 from public.stories o join public.families f on f.id = o.family_id and f.ends_at is not null
        where o.id <> s.id and o.status = 'transcribing' and o.claimed_at > now() - interval '2 minutes') then continue; end if;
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

-- Replaces the one in stories.sql: a recording asks Sarvam every 15 seconds, however many pages are open.
create or replace function save_step(story uuid, result jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.stories; main_voice text; real_length int;
begin
  select * into s from public.stories where id = story for update;
  if s.id is null then return; end if; -- deleted meanwhile
  if not public.is_member(s.family_id) then raise exception 'not_allowed'; end if;

  if result ? 'job' and s.status = 'transcribing' and s.job_id is null then
    update public.stories set job_id = result ->> 'job' where id = story;

  elsif result ? 'wait' then -- Sarvam is still working or too busy, which is not a failure. Free again in 15 seconds
    update public.stories set claimed_at = now() - interval '45 seconds', tries = 0 where id = story;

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

-- Sarvam was too busy to tell the story, or to prepare its search. That is not one of its 5 tries, and it is free again after the usual minute.
create function too_busy(story uuid, telling boolean) returns void
language sql security definer set search_path = '' as $$
  update public.chapters set tries = greatest(tries - 1, 0) where telling and story_id = story and public.is_member(family_id);
  update public.stories set tries = greatest(tries - 1, 0) where not telling and id = story and status = 'ready' and public.is_member(family_id);
$$;

-- Replaces the one in written.sql: guests have their own share of the day.
create or replace function claim_chapter(family uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.chapters; s public.stories; took jsonb; changed boolean := false;
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  for c in select * from public.chapters h where family_id = family and not done and waits_on is distinct from public.today()
    and (select status from public.stories where id = h.story_id) = 'ready'
    and (claimed_at is null or claimed_at < now() - interval '60 seconds') order by (select created_at from public.stories where id = h.story_id) desc, story_id for update skip locked
  loop
    if c.tries >= 5 then
      update public.chapters set waits_on = public.today(), tries = 0, claimed_at = null where story_id = c.story_id;
      changed := true; continue;
    end if;
    if not c.counted then
      perform pg_advisory_xact_lock(424007);
      if (select chapters from public.searches where day = public.today() and family_id = family) >= 40
        or (select sum(chapters) from public.searches where day = public.today()) >= 150
        or (public.is_trial(family) and ((select chapters from public.searches where day = public.today() and family_id = family) >= 10
          or (select chapters from public.trials where day = public.today()) >= 50)) then
        update public.chapters set waits_on = public.today() where story_id = c.story_id;
        changed := true; continue;
      end if;
      insert into public.searches (day, family_id, times, chapters) values (public.today(), family, 0, 1) on conflict (day, family_id) do update set chapters = public.searches.chapters + 1;
    end if;
    update public.chapters set counted = true, tries = c.tries + 1, claimed_at = now(), waits_on = null where story_id = c.story_id;
    select * into s from public.stories where id = c.story_id;
    select jsonb_agg(x) into took from (
      select g.n, g.text_en as text, g.person_id is not distinct from s.person_id as teller, md5(concat(g.text_en, g.person_id, s.person_id)) as mark
      from public.segments g where g.story_id = s.id and not exists (select 1 from public.chapter_lines l where l.story_id = s.id and g.n between l.n and l.upto)
      order by g.n limit 12) x;
    exit;
  end loop;
  return jsonb_build_object('story', case when took is not null then s.id end, 'lines', took, 'changed', changed,
    'said', case when took is not null then (select jsonb_agg(concat_ws(' ', p.family_name, p.name, g.text_en) order by g.n) from public.segments g left join public.people p on p.id = g.person_id where g.story_id = s.id) end,
    'first', (select min(n) from public.segments where story_id = s.id and person_id is not distinct from s.person_id),
    'more', exists (select 1 from public.chapters where family_id = family and not done and waits_on is distinct from public.today()));
end $$;

-- Replaces the one in approve.sql: it also says whether the family is a try-out, which can be joined without an email.
create or replace function read_invite(link text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'family', f.name,
    'trial', f.ends_at is not null,
    'from', p.family_name,
    'language', case when auth.uid() is not null then f.language end,
    'member', case when public.is_member(f.id) then f.id end,
    'rejected', coalesce(r.rejected and r.token = link, false),
    'asked', case when not r.rejected and w.expires_at > now() then coalesce(rp.family_name, r.family_name) end,
    'people', case when auth.uid() is null then '[]'::jsonb else (
      select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'family_name', q.family_name, 'free',
        q.death_year is null and (q.birth_year is null or extract(year from now()) - q.birth_year >= 13)
        and not exists (select 1 from public.members m where m.family_id = f.id and m.person_id = q.id)) order by q.created_at), '[]'::jsonb)
      from public.people q where q.family_id = f.id
    ) end,
    'ties', case when auth.uid() is null then '[]'::jsonb else (
      select coalesce(jsonb_agg(jsonb_build_object('from', t.from_id, 'to', t.to_id, 'kind', t.kind)), '[]'::jsonb)
      from public.relationships t where t.family_id = f.id
    ) end)
  from public.invites i
  join public.families f on f.id = i.family_id
  left join public.members m on m.family_id = i.family_id and m.user_id = i.created_by
  left join public.people p on p.id = m.person_id
  left join public.join_requests r on r.family_id = i.family_id and r.user_id = auth.uid()
  left join public.invites w on w.token = r.token
  left join public.people rp on rp.id = r.person_id
  where i.token = link and i.expires_at > now();
$$;

-- Leaving, and clearing up

-- The guest's account. Their family goes first, with delete_family.
create function forget_guest() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid() and is_anonymous;
$$;

create function trial_over(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.families where id::text = split_part(path, '/', 1) and ends_at < now());
$$;

-- As with delete_family: it says which audio is left, for the storage service to remove, and deletes the families that have none.
create function clear_trials() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare left_over jsonb; family uuid;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  for family in select id from public.families where ends_at < now() for update skip locked loop
    if exists (select 1 from storage.objects where bucket_id in ('stories', 'notes') and split_part(name, '/', 1) = family::text) then continue; end if;
    delete from public.messages where family_id = family;
    delete from public.stories where family_id = family;
    delete from public.members where family_id = family;
    delete from public.families where id = family;
  end loop;
  delete from auth.users u where u.is_anonymous and u.created_at < now() - interval '25 hours' and not exists (select 1 from public.members m where m.user_id = u.id);
  select jsonb_agg(x) into left_over from (
    select o.bucket_id as bucket, o.name from storage.objects o join public.families f on f.ends_at < now() and f.id::text = split_part(o.name, '/', 1) where o.bucket_id in ('stories', 'notes') limit 500) x;
  return coalesce(left_over, '[]');
end $$;

-- The storage service must find a file to delete it. Only then: nobody can list or play what a guest left behind.
create policy "ended try-outs are found to be deleted" on storage.objects for select to authenticated
  using (bucket_id in ('stories', 'notes') and current_setting('storage.operation', true) like '%object.delete_many' and public.trial_over(name));
create policy "ended try-outs lose their audio" on storage.objects for delete to authenticated using (bucket_id in ('stories', 'notes') and public.trial_over(name));

revoke execute on function is_trial, check_guest, end_invite, let_guest_in, start_trial, use_trial, limit_trial, limit_trial_search, forget_guest, trial_over, clear_trials, too_busy from public, anon, authenticated;
grant execute on function start_trial, forget_guest, trial_over, clear_trials, too_busy to authenticated;
grant execute on function let_guest_in to anon, authenticated; -- nobody is signed in yet

commit;
