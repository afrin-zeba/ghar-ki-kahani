-- Timeline, search and leaving (specs/007-timeline-and-search.md). Paste into Supabase's SQL editor after chat.sql and run once.

begin;

-- Timeline

alter table events add column year int check (year between 1800 and 2200); -- only one a person typed; the code reads the rest from date_text

-- Every moment in a family, with who said it and their words. In one piece, because Supabase hands out at most 1,000 rows.
create function moments(family uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('story', e.story_id, 'title', e.title, 'date_text', e.date_text, 'place', e.place, 'segment', e.segment, 'year', e.year, 'person', g.person_id, 'said', g.text_en)
    order by s.created_at, e.n), '[]')
  from public.events e
  join public.segments g on g.story_id = e.story_id and g.n = e.segment
  join public.stories s on s.id = e.story_id
  where e.family_id = family and s.status = 'ready';
$$;

-- Replaces the one in stories.sql. moments: [{"title", "date_text", "place", "segment", "year"}], all of them, or null to leave them alone.
drop function correct_story(uuid, text, text, uuid, jsonb, jsonb);
create function correct_story(story uuid, new_title text, new_summary text, teller uuid, paragraphs jsonb, voices jsonb, moments jsonb default null) returns void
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
  if moments is not null then
    if jsonb_array_length(moments) > 20 then raise exception 'many_moments'; end if;
    delete from public.events where story_id = story;
    insert into public.events (story_id, family_id, n, title, date_text, place, segment, year)
      select story, s.family_id, i - 1, trim(x ->> 'title'), trim(x ->> 'date_text'), trim(x ->> 'place'), (x ->> 'segment')::int, (x ->> 'year')::int
      from jsonb_array_elements(moments) with ordinality as t (x, i);
  end if;
end $$;

-- Search

alter table stories add column searchable boolean not null default false; -- true once every paragraph has its passage

-- What a paragraph means, as Sarvam's 768 numbers. A family has a few thousand at most, so plain Postgres compares them fast enough.
create table passages (
  story_id uuid not null,
  n int not null,
  meaning real[] not null check (cardinality(meaning) = 768),
  primary key (story_id, n),
  foreign key (story_id, n) references segments (story_id, n) on delete cascade
);

-- Counts only. No link to families, so that deleting a family gives nothing back for the day.
create table searches (day date not null, family_id uuid not null, times int not null, primary key (day, family_id));
alter table usage drop constraint usage_family_id_fkey; -- the same for minutes of speech

-- Neither has a policy, so nobody reads them.
alter table passages enable row level security;
alter table searches enable row level security;
revoke all on passages, searches from anon, authenticated;

-- A paragraph whose English or speaker changes is prepared again.
create function forget_passage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.passages where story_id = new.story_id and n = new.n;
  update public.stories set searchable = false where id = new.story_id and searchable;
  return null;
end $$;
create trigger changed_words after update of text_en, person_id on segments
  for each row when (old.text_en is distinct from new.text_en or old.person_id is distinct from new.person_id) execute function forget_passage();

-- Takes up to 20 paragraphs of one ready story for 60 seconds, so two open phones never pay for the same ones.
create function claim_passages(family uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.stories; took jsonb;
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  select * into s from public.stories
    where family_id = family and status = 'ready' and not searchable and waits_on is distinct from public.today()
      and (claimed_at is null or claimed_at < now() - interval '60 seconds')
    order by created_at limit 1 for update skip locked;
  if s.tries >= 5 then -- again tomorrow
    update public.stories set waits_on = public.today(), tries = 0, claimed_at = null where id = s.id;
  elsif s.id is not null then
    update public.stories set tries = s.tries + 1, claimed_at = now() where id = s.id;
    select jsonb_agg(x) into took from (
      select g.n, g.text_en as text, coalesce(p.family_name, '') as who, md5(concat(g.text_en, g.person_id)) as mark
      from public.segments g left join public.people p on p.id = g.person_id
      where g.story_id = s.id and not exists (select 1 from public.passages q where q.story_id = s.id and q.n = g.n)
      order by g.n limit 20) x;
  end if;
  return jsonb_build_object('story', case when took is not null then s.id end, 'passages', took, 'more', exists (
    select 1 from public.stories where family_id = family and status = 'ready' and not searchable and waits_on is distinct from public.today()));
end $$;

-- made: [{"n", "mark", "meaning"}], or null when Sarvam did not answer. Words corrected meanwhile are left for the next claim. True when the story is done.
create function save_passages(story uuid, made jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare s public.stories; done boolean;
begin
  select * into s from public.stories where id = story for update;
  if s.id is null then return true; end if; -- deleted meanwhile
  if not public.is_member(s.family_id) then raise exception 'not_allowed'; end if;
  if made is null then -- free again in 15 seconds
    update public.stories set claimed_at = now() - interval '45 seconds' where id = story;
    return false;
  end if;
  insert into public.passages (story_id, n, meaning)
    select story, g.n, array(select v::real from jsonb_array_elements_text(x -> 'meaning') with ordinality as t (v, i) order by i)
    from jsonb_array_elements(made) x join public.segments g on g.story_id = story and g.n = (x ->> 'n')::int and md5(concat(g.text_en, g.person_id)) = x ->> 'mark'
    on conflict do nothing;
  done := not exists (select 1 from public.segments g where g.story_id = story and not exists (select 1 from public.passages q where q.story_id = story and q.n = g.n));
  update public.stories set searchable = done, tries = 0, claimed_at = null where id = story;
  return done;
end $$;

create function count_search(family uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform pg_advisory_xact_lock(424007);
  if (select times from public.searches where day = public.today() and family_id = family) >= 100 then raise exception 'many_searches'; end if;
  if (select sum(times) from public.searches where day = public.today()) >= 1000 then raise exception 'app_searches'; end if;
  insert into public.searches values (public.today(), family, 1) on conflict (day, family_id) do update set times = public.searches.times + 1;
end $$;

-- The share of these words that are in the text, as whole words.
create function share_of(words jsonb, text text) returns real
language sql immutable set search_path = '' as $$
  select coalesce(avg(case when position(' ' || lower(w) || ' ' in ' ' || regexp_replace(lower(text), '[[:punct:][:space:]।॥۔؟،“”‘’…–—]+', ' ', 'g') || ' ') > 0 then 1 else 0 end), 0)::real from jsonb_array_elements_text(words) w;
$$;

-- The 40 closest paragraphs. asked: 768 numbers, or null to go by words alone. typed and english: the words that matter in each.
create function find_passages(family uuid, asked jsonb, typed jsonb, english jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a real[] := array(select v::real from jsonb_array_elements_text(asked) with ordinality as t (v, i) order by i);
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  return (select coalesce(jsonb_agg(x), '[]') from (select * from (
    select g.story_id as story, g.n, g.person_id as person, g.text, g.text_en,
      (select sum(p * q) from unnest(m.meaning, a) t (p, q)) as close,
      greatest(public.share_of(typed, concat(g.text, ' ', g.text_en)), public.share_of(english, concat(g.text, ' ', g.text_en))) as words
    from public.segments g join public.stories s on s.id = g.story_id and s.status = 'ready'
    left join public.passages m on m.story_id = g.story_id and m.n = g.n
    where g.family_id = family) all_of_them
    order by words = 1 desc, close desc nulls last, words desc limit 40) x);
end $$;

-- Leaving and deleting

alter table families add column deleting boolean not null default false;

alter table members alter column joined_at set default clock_timestamp(); -- now() is the same for a whole transaction

-- Whoever joined first, of those still here.
create function leader(family uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.members where family_id = family order by joined_at, user_id limit 1;
$$;

create function stop_invites(family uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  delete from public.invites where family_id = family;
end $$;

-- Only the membership goes. Their card, stories and messages belong to the family. Old links stop, or they could walk back in.
create function leave_family(family uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.families where id = family for update; -- one at a time, so the last two cannot both leave
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  if (select count(*) from public.members where family_id = family) = 1 then raise exception 'last_member'; end if;
  delete from public.members where family_id = family and user_id = auth.uid();
  delete from public.invites where family_id = family;
end $$;

create function remove_member(family uuid, person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.families where id = family for update;
  if public.leader(family) is distinct from auth.uid() then raise exception 'not_leader'; end if;
  delete from public.members where family_id = family and person_id = person and user_id <> auth.uid();
  delete from public.invites where family_id = family;
end $$;

-- Call it until it returns an empty list. The first call shuts everyone else out. While audio is left it says which,
-- for the storage service to remove; then it deletes the rest. Stopped halfway, it can be started again.
create function delete_family(family uuid, typed text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare left_over jsonb;
begin
  perform 1 from public.families where id = family for update;
  if public.leader(family) is distinct from auth.uid() then raise exception 'not_leader'; end if;
  if not exists (select 1 from public.families where id = family and lower(trim(name)) = lower(trim(typed))) then raise exception 'wrong_name'; end if;
  update public.families set deleting = true where id = family;
  delete from public.members where family_id = family and user_id <> auth.uid();
  delete from public.invites where family_id = family;
  select jsonb_agg(x) into left_over from (
    select bucket_id as bucket, name from storage.objects where bucket_id in ('stories', 'notes') and split_part(name, '/', 1) = family::text limit 500) x;
  if left_over is not null then return left_over; end if;
  -- In this order: nothing may point at a person who is already gone.
  delete from public.messages where family_id = family;
  delete from public.stories where family_id = family;
  delete from public.members where family_id = family;
  delete from public.usage where family_id = family and day < public.today();
  delete from public.searches where family_id = family and day < public.today();
  delete from public.families where id = family;
  return '[]';
end $$;

-- By then only the one who deletes it is still a member.
create function may_empty(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.families where id::text = split_part(path, '/', 1) and deleting and public.is_member(id));
$$;
create policy "deleting a family finds its audio" on storage.objects for select to authenticated using (bucket_id in ('stories', 'notes') and public.may_empty(name));
create policy "deleting a family removes its audio" on storage.objects for delete to authenticated using (bucket_id in ('stories', 'notes') and public.may_empty(name));

revoke execute on function moments, correct_story, forget_passage, claim_passages, save_passages, count_search, share_of, find_passages, leader, stop_invites, leave_family, remove_member, delete_family, may_empty from public, anon, authenticated;
grant execute on function moments, correct_story, claim_passages, save_passages, count_search, find_passages, stop_invites, leave_family, remove_member, delete_family, may_empty to authenticated;

commit;
