-- Year-end book (specs/008-story-book.md). Paste into Supabase's SQL editor after memories.sql and run once.

begin;

-- One for each story in a book. There is no table of books: a book is the chapters of one person's stories.
create table chapters (
  story_id uuid primary key,
  family_id uuid not null,
  own text check (char_length(own) between 1 and 60000), -- corrected by hand, which then counts
  stale boolean not null default false, -- the story changed after that
  exact boolean not null default false, -- show the exact words
  left_out boolean not null default false,
  done boolean not null default false, -- nothing left to write
  counted boolean not null default false, -- towards the day's limit
  tries int not null default 0,
  claimed_at timestamptz,
  waits_on date, -- the day a limit was reached
  foreign key (family_id, story_id) references stories (family_id, id) on delete cascade
);

-- One written paragraph for each spoken one, so every word in a book has its source.
create table chapter_lines (
  story_id uuid not null references chapters on delete cascade,
  family_id uuid not null,
  n int not null,
  text text not null check (char_length(text) between 1 and 60000),
  primary key (story_id, n),
  foreign key (story_id, n) references segments (story_id, n) on delete cascade
);

alter table searches add column chapters int not null default 0; -- how many were begun that day, beside the searches

alter table chapters enable row level security;
alter table chapter_lines enable row level security;
create policy "members read chapters" on chapters for select to authenticated using (is_member(family_id));
create policy "members read chapter lines" on chapter_lines for select to authenticated using (is_member(family_id));

-- Every write goes through the functions below.
revoke all on chapters, chapter_lines from anon, authenticated;
grant select on chapters, chapter_lines to authenticated;
grant select on chapters, chapter_lines to service_role; -- only for npm run backup

create function chapter_done(story uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select c.own is not null or c.exact or c.left_out
    or not exists (select 1 from public.segments g where g.story_id = story and not exists (select 1 from public.chapter_lines l where l.story_id = story and l.n = g.n))
  from public.chapters c where c.story_id = story;
$$;

create function make_book(family uuid, person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  if (select count(*) from public.stories where family_id = family and person_id = person and status = 'ready') < 3 then raise exception 'few_stories'; end if;
  insert into public.chapters (story_id, family_id) select id, family from public.stories where family_id = family and person_id = person and status = 'ready' on conflict do nothing;
end $$;

-- A new story joins its teller's book, and one that moves to another teller is written again.
create function follow_story() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.person_id <> new.person_id then
    delete from public.chapter_lines where story_id = new.id;
    update public.chapters set stale = own is not null, counted = false, tries = 0, done = public.chapter_done(new.id) where story_id = new.id;
  end if;
  if new.status = 'ready' and exists (select 1 from public.chapters c join public.stories s on s.id = c.story_id where s.family_id = new.family_id and s.person_id = new.person_id and s.id <> new.id) then
    insert into public.chapters (story_id, family_id) values (new.id, new.family_id) on conflict do nothing;
  end if;
  return null;
end $$;
create trigger book_follows after update of status, person_id on stories
  for each row when (old.status is distinct from new.status or old.person_id is distinct from new.person_id) execute function follow_story();

-- A corrected paragraph is written again. A chapter corrected by hand is kept, and marked.
create function forget_line() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.chapter_lines where story_id = new.story_id and n = new.n;
  update public.chapters set stale = own is not null, counted = false, tries = 0, done = public.chapter_done(new.story_id) where story_id = new.story_id;
  return null;
end $$;
create trigger changed_line after update of text_en, person_id on segments
  for each row when (old.text_en is distinct from new.text_en or old.person_id is distinct from new.person_id) execute function forget_line();

-- Takes up to 6 paragraphs of one chapter for 60 seconds, so two open phones never pay for the same ones.
-- said: everything in the story and who spoke, to check names and numbers against.
create function claim_chapter(family uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.chapters; s public.stories; took jsonb; changed boolean := false;
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  for c in select * from public.chapters where family_id = family and not done and waits_on is distinct from public.today()
    and (claimed_at is null or claimed_at < now() - interval '60 seconds') order by story_id for update skip locked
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
      from public.segments g where g.story_id = s.id and not exists (select 1 from public.chapter_lines l where l.story_id = s.id and l.n = g.n)
      order by g.n limit 6) x;
    exit;
  end loop;
  return jsonb_build_object('story', case when took is not null then s.id end, 'lines', took, 'changed', changed,
    'said', case when took is not null then (select jsonb_agg(concat_ws(' ', p.family_name, p.name, g.text_en) order by g.n) from public.segments g left join public.people p on p.id = g.person_id where g.story_id = s.id) end,
    'more', exists (select 1 from public.chapters where family_id = family and not done and waits_on is distinct from public.today()));
end $$;

-- lines: [{"n", "mark", "text"}], or null when Sarvam did not answer. Words corrected meanwhile are left for the next claim. True when the chapter is done.
create function save_chapter(story uuid, lines jsonb) returns boolean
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
  insert into public.chapter_lines (story_id, family_id, n, text)
    select story, c.family_id, g.n, x ->> 'text'
    from jsonb_array_elements(lines) x join public.segments g on g.story_id = story and g.n = (x ->> 'n')::int
    join public.stories s on s.id = story and md5(concat(g.text_en, g.person_id, s.person_id)) = x ->> 'mark'
    on conflict do nothing;
  finished := public.chapter_done(story);
  update public.chapters set done = finished, tries = 0, claimed_at = null where story_id = story;
  return finished;
end $$;

-- words: the chapter as someone corrected it, or null for the written one.
create function correct_chapter(story uuid, words text, exact_words boolean, leave_out boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.chapters where story_id = story and public.is_member(family_id)) then raise exception 'not_allowed'; end if;
  update public.chapters set own = trim(words), stale = false, exact = exact_words, left_out = leave_out where story_id = story;
  update public.chapters set done = public.chapter_done(story) where story_id = story;
end $$;

revoke execute on function chapter_done, make_book, follow_story, forget_line, claim_chapter, save_chapter, correct_chapter from public, anon, authenticated;
grant execute on function make_book, claim_chapter, save_chapter, correct_chapter to authenticated;

commit;
