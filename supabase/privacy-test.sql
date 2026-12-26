-- Makes two pretend families, tries to cross between them, and undoes everything.
-- Paste into Supabase's SQL editor after setup.sql. Every line of the result must start with PASS.

do $test$
declare
  ann constant uuid := gen_random_uuid(); bob constant uuid := gen_random_uuid(); cat constant uuid := gen_random_uuid();
  a uuid; b uuid; bob_person uuid; gran uuid; link text; n int; seen jsonb;
  report text[] := '{}';
begin
  begin
    insert into auth.users (id, email) values (ann, 'ann@test.invalid'), (bob, 'bob@test.invalid'), (cat, 'cat@test.invalid');
    insert into public.starters values ('ann@test.invalid'), ('bob@test.invalid');
    set local role authenticated;

    perform set_config('request.jwt.claims', json_build_object('sub', bob, 'email', 'bob@test.invalid', 'role', 'authenticated')::text, true);
    b := public.create_family('Bobs', 'Hindi', 'Bob');
    select id into bob_person from public.people;
    link := public.invite_link(b);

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
    begin insert into public.starters values ('spy@test.invalid'); report := report || 'FAIL can change who may start a family'::text;
    exception when others then report := report || 'PASS cannot change who may start a family'::text; end;
    begin perform public.accept_invite(link, bob_person); report := report || 'FAIL two accounts can be one person'::text;
    exception when others then report := report || 'PASS two accounts cannot be one person'::text; end;
    begin perform public.accept_invite(link, gran); report := report || 'FAIL can join as someone from another family'::text;
    exception when others then report := report || 'PASS cannot join as someone from another family'::text; end;

    perform set_config('request.jwt.claims', json_build_object('sub', cat, 'email', 'cat@test.invalid', 'role', 'authenticated')::text, true);
    begin perform public.create_family('Cats', 'Hindi', 'Cat'); report := report || 'FAIL anyone can start a family'::text;
    exception when others then report := report || 'PASS only listed emails can start a family'::text; end;

    set local role anon;
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    seen := public.read_invite(link);
    report := report || (case when seen ->> 'family' = 'Bobs' and seen -> 'people' = '[]' and seen ->> 'member' is null then 'PASS' else 'FAIL' end || ' a signed-out visitor sees only the family name on an invite');
    report := report || (case when public.read_invite('made-up') is null then 'PASS' else 'FAIL' end || ' a made-up invite shows nothing');
    begin perform 1 from public.people; report := report || 'FAIL a signed-out visitor can read people'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot read people'::text; end;
    begin perform public.accept_invite(link, bob_person); report := report || 'FAIL a signed-out visitor can join'::text;
    exception when others then report := report || 'PASS a signed-out visitor cannot join'::text; end;

    raise exception 'undo';
  exception when others then
    if sqlerrm <> 'undo' then report := report || ('FAIL the test stopped early: ' || sqlerrm); end if;
  end;
  perform set_config('test.report', array_to_string(report, E'\n'), false);
end $test$;

select unnest(string_to_array(current_setting('test.report'), E'\n')) as result;
