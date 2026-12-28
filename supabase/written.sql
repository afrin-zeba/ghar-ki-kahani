-- Told as a story (specs/010-readable-stories.md). Paste into Supabase's SQL editor after own-language.sql and run once.
-- Every recording is written as a story, not only those in a book, and nobody corrects the written one by hand any more.

begin;

drop function make_book, correct_chapter;
alter table chapters drop column own, drop column stale, drop column exact;

-- One row now covers a run of spoken paragraphs, n to upto, so what was tidied before is written again.
delete from chapter_lines;
alter table chapter_lines add column upto int not null, add check (upto >= n);

create or replace function chapter_done(story uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.segments g where g.story_id = story and not exists (select 1 from public.chapter_lines l where l.story_id = story and g.n between l.n and l.upto));
$$;

-- Every ready recording gets a story, and one that moves to another teller is written again.
create or replace function follow_story() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.person_id <> new.person_id then
    delete from public.chapter_lines where story_id = new.id;
    update public.chapters set counted = false, tries = 0, done = false where story_id = new.id;
  end if;
  if new.status = 'ready' then insert into public.chapters (story_id, family_id) values (new.id, new.family_id) on conflict do nothing; end if;
  return null;
end $$;

-- The part with a corrected paragraph is written again.
create or replace function forget_line() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.chapter_lines where story_id = new.story_id and new.n between n and upto;
  update public.chapters set counted = false, tries = 0, done = false where story_id = new.story_id;
  return null;
end $$;

-- Takes up to 12 paragraphs of one story for 60 seconds, so two open phones never pay for the same ones. The newest recording goes first.
-- said: everything in the recording and who spoke, to check names and numbers against. first: where the teller begins.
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
        or (select sum(chapters) from public.searches where day = public.today()) >= 150 then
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

-- lines: [{"n", "upto", "marks", "text"}], or null when Sarvam did not answer. Words corrected meanwhile are left for the next claim. True when the story is done.
create or replace function save_chapter(story uuid, lines jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c public.chapters; finished boolean;
begin
  select * into c from public.chapters where story_id = story for update;
  if c.story_id is null then return true; end if; -- deleted meanwhile
  if not public.is_member(c.family_id) then raise exception 'not_allowed'; end if;
  if lines is null then -- free again in 15 seconds
    update public.chapters set claimed_at = now() - interval '45 seconds' where story_id = story;
    return false;
  end if;
  insert into public.chapter_lines (story_id, family_id, n, upto, text)
    select story, c.family_id, x.n, x.upto, x.text
    from jsonb_to_recordset(lines) x (n int, upto int, marks jsonb, text text)
    where x.marks = (select jsonb_agg(md5(concat(g.text_en, g.person_id, s.person_id)) order by g.n)
        from public.segments g join public.stories s on s.id = g.story_id where g.story_id = story and g.n between x.n and x.upto)
      and not exists (select 1 from public.chapter_lines l where l.story_id = story and l.n <= x.upto and l.upto >= x.n);
  finished := public.chapter_done(story);
  update public.chapters set done = finished, tries = 0, claimed_at = null where story_id = story;
  return finished;
end $$;

-- Out of its teller's book, or back in. The story itself stays.
create function leave_out(story uuid, yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.chapters where story_id = story and public.is_member(family_id)) then raise exception 'not_allowed'; end if;
  update public.chapters set left_out = yes where story_id = story;
end $$;
revoke execute on function leave_out from public, anon, authenticated;
grant execute on function leave_out to authenticated;

update chapters set done = false, counted = false, tries = 0, claimed_at = null, waits_on = null;
insert into chapters (story_id, family_id) select id, family_id from stories where status = 'ready' on conflict do nothing;

commit;
