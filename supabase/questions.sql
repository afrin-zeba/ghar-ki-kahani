-- Weekly question (specs/005-weekly-question.md). Paste into Supabase's SQL editor after stories.sql and run once.

begin;

-- The words live in the code (lib/questions.ts). Weeks count from the day the family was created, starting at 0.
create table questions (
  family_id uuid not null references families on delete cascade,
  week int not null,
  question_id text not null check (char_length(question_id) between 1 and 40),
  current boolean not null default true, -- false once swapped for another
  asked_at timestamptz not null default clock_timestamp(),
  primary key (family_id, week, question_id)
);
create unique index one_question_a_week on questions (family_id, week) where current;

alter table questions enable row level security;
create policy "members read questions" on questions for select to authenticated using (is_member(family_id));

-- Every write goes through the functions below.
revoke all on questions from anon, authenticated;
grant select on questions to authenticated;
grant select on questions to service_role; -- only for npm run backup

create function week_of(family uuid) returns int
language sql stable security definer set search_path = '' as $$
  select (public.today() - (created_at at time zone 'Asia/Kolkata')::date) / 7 from public.families where id = family;
$$;

-- Asks this week's question and says which it is. When someone else already has, theirs stays.
create function open_week(family uuid, question text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform 1 from public.families where id = family for update; -- one at a time, with swaps
  insert into public.questions (family_id, week, question_id) values (family, public.week_of(family), question) on conflict do nothing;
  return (select question_id from public.questions where family_id = family and current order by week desc limit 1);
end $$;

-- The question swapped out keeps its row, so an answer that arrives later still finds its place.
create function swap_question(family uuid, question text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform 1 from public.families where id = family for update; -- one at a time, so the later swap counts
  update public.questions set current = false where family_id = family and week = public.week_of(family) and current;
  insert into public.questions (family_id, week, question_id) values (family, public.week_of(family), question)
    on conflict (family_id, week, question_id) do update set current = true, asked_at = clock_timestamp();
end $$;

revoke execute on function week_of, open_week, swap_question from public, anon, authenticated;
grant execute on function open_week, swap_question to authenticated;

commit;
