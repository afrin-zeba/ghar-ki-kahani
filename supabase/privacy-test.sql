-- Makes two pretend families, tries to cross between them, and undoes everything.
-- Paste into Supabase's SQL editor after setup.sql, stories.sql, questions.sql and chat.sql. Every line of the result must start with PASS.

do $test$
declare
  ann constant uuid := gen_random_uuid(); bob constant uuid := gen_random_uuid(); cat constant uuid := gen_random_uuid(); dan constant uuid := gen_random_uuid();
  a uuid; b uuid; bob_person uuid; gran uuid; link text; ours text; said uuid := gen_random_uuid(); note uuid := gen_random_uuid(); told uuid; mine uuid; n int; seen jsonb;
  report text[] := '{}';
begin
  begin
    insert into auth.users (id, email) values (ann, 'ann@test.invalid'), (bob, 'bob@test.invalid'), (cat, 'cat@test.invalid'), (dan, 'dan@test.invalid');
    set local role authenticated;

    perform set_config('request.jwt.claims', json_build_object('sub', bob, 'email', 'bob@test.invalid', 'role', 'authenticated')::text, true);
    b := public.create_family('Bobs', 'Hindi', 'Bob');
    select id into bob_person from public.people;
    link := public.invite_link(b);
    told := public.start_story(b, 'salary', bob_person, 60, 1000);
    insert into storage.objects (bucket_id, name) values ('stories', b || '/' || told);
    perform public.claim_step(b);
    perform public.save_step(told, '{"job": "test"}');
    perform public.save_step(told, '{"language": "hi-IN", "spoken": [{"speaker": "0", "start": 0, "end": 5, "text": "Namaste"}]}');

    perform public.open_week(b, 'salary');
    perform public.send_message(b, said, 'Private');
    perform public.start_note(b, note, 5, 1000);
    insert into storage.objects (bucket_id, name) values ('notes', b || '/' || note);
    perform public.chat_news(b);

    perform set_config('request.jwt.claims', json_build_object('sub', ann, 'email', 'ann@test.invalid', 'role', 'authenticated')::text, true);
    a := public.create_family('Anns', 'Hindi', 'Ann');
    gran := public.add_person(a, 'Gran', 'Nani', '[]');
    select count(*) into n from public.people;
    report := report || (case when n = 2 then 'PASS' else 'FAIL' end || ' a member reads their own family');
    select (select count(*) from public.families where id = b) + (select count(*) from public.people where family_id = b)
      + (select count(*) from public.members where family_id = b) + (select count(*) from public.relationships where family_id = b) into n;
    report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot read another family');
    update public.people set name = 'Hacked' where id = bob_person; get diagnostics n = row_count;
    report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot change another family');
    delete from public.people where id = bob_person; get diagnostics n = row_count;
    report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot remove from another family');
    begin perform public.add_person(b, 'Spy', 'Spy', '[]'); report := report || 'FAIL can add to another family'::text;
    exception when others then report := report || 'PASS cannot add to another family'::text; end;
    begin perform public.add_person(a, 'Spy', 'Spy', jsonb_build_array(jsonb_build_object('person', bob_person, 'kind', 'parent_of', 'forward', true))); report := report || 'FAIL can link across families'::text;
    exception when others then report := report || 'PASS cannot link across families'::text; end;
    begin perform public.invite_link(b); report := report || 'FAIL can make an invite for another family'::text;
    exception when others then report := report || 'PASS cannot make an invite for another family'::text; end;
    begin insert into public.members (family_id, user_id, person_id) values (b, ann, bob_person); report := report || 'FAIL can join without an invite'::text;
    exception when others then report := report || 'PASS cannot join without an invite'::text; end;
    begin update public.people set family_id = b where id = gran; report := report || 'FAIL can move a person to another family'::text;
    exception when others then report := report || 'PASS cannot move a person to another family'::text; end;
    begin perform 1 from public.invites; report := report || 'FAIL can list invites'::text;
    exception when others then report := report || 'PASS cannot list invites'::text; end;
    begin perform public.accept_invite(link, bob_person); report := report || 'FAIL two accounts can be one person'::text;
    exception when others then report := report || 'PASS two accounts cannot be one person'::text; end;
    begin perform public.accept_invite(link, gran); report := report || 'FAIL can join as someone from another family'::text;
    exception when others then report := report || 'PASS cannot join as someone from another family'::text; end;

    select (select count(*) from public.stories) + (select count(*) from public.segments) + (select count(*) from public.events) into n;
    report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot read another family''s stories');
    select count(*) into n from storage.objects where bucket_id = 'stories';
    report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot play another family''s audio');
    begin delete from storage.objects where name = b || '/' || told; get diagnostics n = row_count;
      report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot delete another family''s audio');
    exception when others then report := report || 'PASS cannot delete another family''s audio'::text; end;
    begin insert into storage.objects (bucket_id, name) values ('stories', b || '/' || gen_random_uuid()); report := report || 'FAIL can add audio to another family'::text;
    exception when others then report := report || 'PASS cannot add audio to another family'::text; end;
    begin insert into storage.objects (bucket_id, name) values ('stories', a || '/' || gen_random_uuid()); report := report || 'FAIL can store audio without a story'::text;
    exception when others then report := report || 'PASS cannot store audio without a story'::text; end;
    begin perform public.start_story(b, 'salary', bob_person, 60, 1000); report := report || 'FAIL can add a story to another family'::text;
    exception when others then report := report || 'PASS cannot add a story to another family'::text; end;
    begin perform public.start_story(a, 'salary', bob_person, 60, 1000); report := report || 'FAIL can tell a story as someone from another family'::text;
    exception when others then report := report || 'PASS cannot tell a story as someone from another family'::text; end;
    begin perform public.claim_step(b); report := report || 'FAIL can work on another family''s story'::text;
    exception when others then report := report || 'PASS cannot work on another family''s story'::text; end;
    begin perform public.save_step(told, '{"wait": true}'); report := report || 'FAIL can write another family''s story'::text;
    exception when others then report := report || 'PASS cannot write another family''s story'::text; end;
    begin perform public.correct_story(told, 'x', 'x', gran, '[]', '{}'); report := report || 'FAIL can correct another family''s story'::text;
    exception when others then report := report || 'PASS cannot correct another family''s story'::text; end;
    begin perform public.retry_story(told); report := report || 'FAIL can retry another family''s story'::text;
    exception when others then report := report || 'PASS cannot retry another family''s story'::text; end;
    begin perform public.delete_story(told); report := report || 'FAIL can delete another family''s story'::text;
    exception when others then report := report || 'PASS cannot delete another family''s story'::text; end;
    begin update public.stories set title = 'x'; report := report || 'FAIL can change a story except through its functions'::text;
    exception when others then report := report || 'PASS cannot change a story except through its functions'::text; end;
    begin perform 1 from public.usage; report := report || 'FAIL can see how much others record'::text;
    exception when others then report := report || 'PASS cannot see how much others record'::text; end;
    for i in 1..2 loop
      mine := public.start_story(a, 'salary', gran, 1200, 1000);
      insert into storage.objects (bucket_id, name) values ('stories', a || '/' || mine);
    end loop;
    perform public.claim_step(a);
    report := report || (case when public.claim_step(a) ->> 'story' is null then 'PASS' else 'FAIL' end || ' a family over its daily minutes waits');
    begin perform public.delete_story(mine); report := report || 'FAIL a story is forgotten while its audio remains'::text;
    exception when others then report := report || 'PASS a story is not forgotten while its audio remains'::text; end;

    select count(*) into n from public.questions;
    report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot read another family''s questions');
    begin perform public.open_week(b, 'school'); report := report || 'FAIL can ask another family a question'::text;
    exception when others then report := report || 'PASS cannot ask another family a question'::text; end;
    begin perform public.swap_question(b, 'school'); report := report || 'FAIL can swap another family''s question'::text;
    exception when others then report := report || 'PASS cannot swap another family''s question'::text; end;
    begin insert into public.questions (family_id, week, question_id) values (a, 9, 'x'); report := report || 'FAIL can change questions except through their functions'::text;
    exception when others then report := report || 'PASS cannot change questions except through their functions'::text; end;
    perform public.open_week(a, 'salary'); perform public.open_week(a, 'radio');
    report := report || (case when (select array_agg(question_id) from public.questions) = array['salary'] then 'PASS' else 'FAIL' end || ' a week has one question, however many people open it');
    perform public.swap_question(a, 'school'); perform public.swap_question(a, 'food');
    report := report || (case when (select array_agg(question_id) from public.questions where current) = array['food'] then 'PASS' else 'FAIL' end || ' the later swap counts');
    select count(*) into n from public.messages where family_id = b;
    report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot read another family''s chat');
    select count(*) into n from storage.objects where bucket_id = 'notes';
    report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot hear another family''s voice notes');
    begin perform public.send_message(b, gen_random_uuid(), 'Spy'); report := report || 'FAIL can write in another family''s chat'::text;
    exception when others then report := report || 'PASS cannot write in another family''s chat'::text; end;
    begin perform public.start_note(b, gen_random_uuid(), 5, 1000); report := report || 'FAIL can send a voice note to another family'::text;
    exception when others then report := report || 'PASS cannot send a voice note to another family'::text; end;
    begin perform public.chat_news(b); report := report || 'FAIL can ask for another family''s news'::text;
    exception when others then report := report || 'PASS cannot ask for another family''s news'::text; end;
    begin perform public.delete_message(b, said); report := report || 'FAIL can delete another family''s message'::text;
    exception when others then report := report || 'PASS cannot delete another family''s message'::text; end;
    begin delete from storage.objects where name = b || '/' || note; get diagnostics n = row_count;
      report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot delete another family''s voice note');
    exception when others then report := report || 'PASS cannot delete another family''s voice note'::text; end;
    begin insert into storage.objects (bucket_id, name) values ('notes', b || '/' || gen_random_uuid()); report := report || 'FAIL can add audio to another family''s chat'::text;
    exception when others then report := report || 'PASS cannot add audio to another family''s chat'::text; end;
    begin insert into storage.objects (bucket_id, name) values ('notes', a || '/' || gen_random_uuid()); report := report || 'FAIL can store a voice note without a message'::text;
    exception when others then report := report || 'PASS cannot store a voice note without a message'::text; end;
    begin insert into public.messages (family_id, id, person_id, text) values (a, gen_random_uuid(), gran, 'x'); report := report || 'FAIL can write as someone else'::text;
    exception when others then report := report || 'PASS cannot write as someone else'::text; end;
    said := gen_random_uuid(); note := gen_random_uuid();
    perform public.send_message(a, said, 'Once'); perform public.send_message(a, said, 'Once');
    perform public.start_note(a, note, 5, 1000);
    report := report || (case when (select count(*) from public.messages where text is not null) = 1 then 'PASS' else 'FAIL' end || ' a message sent twice is kept once');
    report := report || (case when (select count(*) from public.messages where bytes is not null) = 0 then 'PASS' else 'FAIL' end || ' nobody sees a voice note before its audio is here');
    insert into storage.objects (bucket_id, name) values ('notes', a || '/' || note); perform public.chat_news(a);
    report := report || (case when (select count(*) from public.messages where bytes is not null) = 1 then 'PASS' else 'FAIL' end || ' and everybody does afterwards');
    begin perform public.delete_message(a, note); report := report || 'FAIL a voice note is forgotten while its audio remains'::text;
    exception when others then report := report || 'PASS a voice note is not forgotten while its audio remains'::text; end;
    report := report || (case when (select array_agg(question_id order by at) from public.messages where question_id is not null) = array['school', 'food'] then 'PASS' else 'FAIL' end || ' a swap leaves its line in the chat');
    ours := public.invite_link(a);

    perform set_config('request.jwt.claims', json_build_object('sub', cat, 'email', 'cat@test.invalid', 'role', 'authenticated')::text, true);
    perform public.accept_invite(ours, gran);
    report := report || (case when (select count(*) from public.messages where family_id = a) = 4 then 'PASS' else 'FAIL' end || ' someone who joins reads the whole chat');
    begin perform public.delete_message(a, said); report := report || 'FAIL can delete what someone else in the family wrote'::text;
    exception when others then report := report || 'PASS cannot delete what someone else in the family wrote'::text; end;
    begin delete from storage.objects where name = a || '/' || note; get diagnostics n = row_count;
      report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' cannot delete someone else''s voice note');
    exception when others then report := report || 'PASS cannot delete someone else''s voice note'::text; end;

    perform set_config('request.jwt.claims', json_build_object('sub', dan, 'email', 'dan@test.invalid', 'role', 'authenticated')::text, true);
    perform public.create_family('Dans', 'Hindi', 'Dan');
    select count(*) into n from public.families;
    report := report || (case when n = 1 then 'PASS' else 'FAIL' end || ' anyone signed in can start a family, and sees only that one');

    set local role anon;
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    seen := public.read_invite(link);
    report := report || (case when seen ->> 'family' = 'Bobs' and seen -> 'people' = '[]' and seen ->> 'member' is null then 'PASS' else 'FAIL' end || ' a signed-out visitor sees only the family name on an invite');
    report := report || (case when public.read_invite('made-up') is null then 'PASS' else 'FAIL' end || ' a made-up invite shows nothing');
    begin perform 1 from public.people; report := report || 'FAIL a signed-out visitor can read people'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot read people'::text; end;
    begin perform 1 from public.stories; report := report || 'FAIL a signed-out visitor can read stories'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot read stories'::text; end;
    begin perform 1 from public.questions; report := report || 'FAIL a signed-out visitor can read questions'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot read questions'::text; end;
    begin perform public.swap_question(b, 'school'); report := report || 'FAIL a signed-out visitor can swap a question'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot swap a question'::text; end;
    begin perform 1 from public.messages; report := report || 'FAIL a signed-out visitor can read a chat'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot read a chat'::text; end;
    begin perform public.send_message(b, gen_random_uuid(), 'x'); report := report || 'FAIL a signed-out visitor can write in a chat'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot write in a chat'::text; end;
    select count(*) into n from storage.objects;
    report := report || (case when n = 0 then 'PASS' else 'FAIL' end || ' a signed-out visitor cannot play audio');
    begin perform public.create_family('Nobodys', 'Hindi', 'Nobody'); report := report || 'FAIL a signed-out visitor can start a family'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot start a family'::text; end;
    begin perform public.accept_invite(link, bob_person); report := report || 'FAIL a signed-out visitor can join'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot join'::text; end;

    raise exception 'undo';
  exception when others then
    if sqlerrm <> 'undo' then report := report || ('FAIL the test stopped early: ' || sqlerrm); end if;
  end;
  perform set_config('test.report', array_to_string(report, E'\n'), false);
end $test$;

select unnest(string_to_array(current_setting('test.report'), E'\n')) as result;
