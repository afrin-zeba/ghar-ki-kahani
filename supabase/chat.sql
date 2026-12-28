-- Family chat (specs/006-family-chat.md). Paste into Supabase's SQL editor after questions.sql and run once.

begin;

-- Each message is one of three things: words, a voice note, or a changed question.
create table messages (
  family_id uuid not null references families on delete cascade,
  id uuid not null, -- made in the browser, so trying again never sends twice
  person_id uuid not null, -- who sent it
  at timestamptz not null default clock_timestamp(),
  text text check (char_length(text) between 1 and 2000),
  bytes int check (bytes between 1 and 3145728),
  seconds int check (seconds between 1 and 125),
  question_id text check (char_length(question_id) between 1 and 40),
  arrived boolean not null default true, -- false while the audio of a voice note is on its way
  primary key (family_id, id),
  foreign key (family_id, person_id) references people (family_id, id),
  check (num_nonnulls(text, bytes, question_id) = 1 and (bytes is null) = (seconds is null))
);
create index on messages (family_id, at);

alter table messages enable row level security;
create policy "members read messages" on messages for select to authenticated using (is_member(family_id) and arrived);

-- Every write goes through the functions below.
revoke all on messages from anon, authenticated;
grant select on messages to authenticated;
grant select on messages to service_role; -- only for npm run backup

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('notes', 'notes', false, 3145728, array['audio/*']);

create function my_person(family uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select person_id from public.members where family_id = family and user_id = auth.uid();
$$;

-- Audio is kept at family/message. The message decides who may touch it.
create function may_touch_note(path text, doing text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.messages m
    where m.family_id::text || '/' || m.id::text = path and m.bytes is not null and public.is_member(m.family_id)
      and case doing
        when 'read' then m.arrived
        when 'add' then not m.arrived and m.person_id = public.my_person(m.family_id)
        when 'delete' then m.person_id = public.my_person(m.family_id)
      end);
$$;

create policy "members play notes" on storage.objects for select to authenticated using (bucket_id = 'notes' and public.may_touch_note(name, 'read'));
create policy "sender adds a note" on storage.objects for insert to authenticated with check (bucket_id = 'notes' and public.may_touch_note(name, 'add'));
create policy "sender removes a note" on storage.objects for delete to authenticated using (bucket_id = 'notes' and public.may_touch_note(name, 'delete'));

create function send_message(family uuid, message uuid, words text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform 1 from public.families where id = family for update; -- one at a time, so the limits hold
  if exists (select 1 from public.messages where family_id = family and id = message) then return; end if;
  if (select count(*) from public.messages where family_id = family and at > now() - interval '1 day') >= 500 then raise exception 'many_messages'; end if;
  insert into public.messages (family_id, id, person_id, text) values (family, message, public.my_person(family), trim(words));
end $$;

-- Makes room for a voice note. True when its audio is already here, so there is nothing left to send.
create function start_note(family uuid, message uuid, length int, size int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform 1 from public.families where id = family for update; -- one at a time, so the limits hold
  if exists (select 1 from public.messages where family_id = family and id = message) then
    return exists (select 1 from storage.objects where bucket_id = 'notes' and name = family::text || '/' || message::text);
  end if;
  -- Uploads that never arrived.
  delete from public.messages m where m.family_id = family and not m.arrived and m.at < now() - interval '1 day'
    and not exists (select 1 from storage.objects o where o.bucket_id = 'notes' and o.name = family::text || '/' || m.id::text);
  if (select count(*) from public.messages where family_id = family and at > now() - interval '1 day') >= 500 then raise exception 'many_messages'; end if;
  if (select count(*) from public.messages where family_id = family and bytes is not null and at > now() - interval '1 day') >= 50 then raise exception 'many_notes'; end if;
  if (select coalesce(sum(bytes), 0) from public.messages where family_id = family) + size > 20 * 1048576 then raise exception 'notes_full'; end if;
  perform pg_advisory_xact_lock(424006);
  if (select coalesce(sum(bytes), 0) from public.messages) + size > 50 * 1048576 then raise exception 'notes_app_full'; end if;
  insert into public.messages (family_id, id, person_id, bytes, seconds, arrived) values (family, message, public.my_person(family), size, length, false);
  return false;
end $$;

-- What an open chat asks every few seconds. "version" changes when anything it shows has changed.
-- A note whose audio is here is marked as arrived first, even if its sender lost the connection just then.
create function chat_news(family uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  update public.messages m set arrived = true, at = clock_timestamp(), bytes = coalesce((o.metadata ->> 'size')::int, m.bytes)
    from storage.objects o where m.family_id = family and not m.arrived and o.bucket_id = 'notes' and o.name = family::text || '/' || m.id::text;
  return jsonb_build_object(
    'version', md5(concat_ws('|',
      (select concat(count(*), ' ', max(at)) from public.messages where family_id = family and arrived),
      (select string_agg(concat(id, status, title), ' ' order by id) from public.stories where family_id = family),
      (select max(asked_at) from public.questions where family_id = family))),
    -- Less than one more long note fits.
    'full', (select coalesce(sum(bytes), 0) from public.messages where family_id = family) > 19 * 1048576);
end $$;

-- The audio goes first, through the storage service. This refuses to forget a note whose audio is still there.
create function delete_message(family uuid, message uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.messages where family_id = family and id = message
    and (question_id is not null or person_id is distinct from public.my_person(family))) or not public.is_member(family) then raise exception 'not_sender'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'notes' and name = family::text || '/' || message::text) then raise exception 'audio_left'; end if;
  delete from public.messages where family_id = family and id = message;
end $$;

-- Replaces the one in questions.sql: a swap now leaves a line in the chat.
create or replace function swap_question(family uuid, question text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform 1 from public.families where id = family for update; -- one at a time, so the later swap counts
  if exists (select 1 from public.questions where family_id = family and week = public.week_of(family) and current and question_id = question) then return; end if;
  update public.questions set current = false where family_id = family and week = public.week_of(family) and current;
  insert into public.questions (family_id, week, question_id) values (family, public.week_of(family), question)
    on conflict (family_id, week, question_id) do update set current = true, asked_at = clock_timestamp();
  -- On a day with too many messages the swap still counts, without its line.
  insert into public.messages (family_id, id, person_id, question_id) select family, gen_random_uuid(), public.my_person(family), question
    where (select count(*) from public.messages where family_id = family and at > now() - interval '1 day') < 500;
end $$;

revoke execute on function my_person, may_touch_note, send_message, start_note, chat_news, delete_message from public, anon, authenticated;
grant execute on function may_touch_note, send_message, start_note, chat_news, delete_message to authenticated;

commit;
