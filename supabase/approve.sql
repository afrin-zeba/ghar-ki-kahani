-- Joining needs a yes from the family, and a missing second parent can be added (specs/011-first-feedback.md).
-- Paste into Supabase's SQL editor after retold.sql and run once. Until the new site is live, nobody can join by link.

begin;

-- Someone waiting is not a member, so every other rule already keeps them out.
create table join_requests (
  family_id uuid not null references families on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  token text not null references invites on delete cascade, -- stopping the links ends the requests
  language text check (char_length(language) between 1 and 20),
  asked_at timestamptz not null default clock_timestamp(),
  rejected boolean not null default false,
  person_id uuid, -- someone already in the tree, or else:
  name text check (char_length(trim(name)) between 1 and 60),
  family_name text check (char_length(trim(family_name)) between 1 and 60),
  relation text check (char_length(relation) <= 20),
  of_id uuid,
  also uuid[] not null default '{}',
  primary key (family_id, user_id),
  foreign key (family_id, person_id) references people (family_id, id) on delete cascade,
  foreign key (family_id, of_id) references people (family_id, id) on delete cascade,
  check (rejected or (person_id is not null and of_id is null) or (person_id is null and num_nulls(name, family_name, relation, of_id) = 0))
);
alter table join_requests enable row level security;
revoke all on join_requests from anon, authenticated; -- only the functions below touch it

drop function accept_invite(text, uuid); -- it would let someone in without a yes

-- added: {"name", "called", "relation", "of", "also": [ids]} for someone not in the tree yet, when person is empty.
create function ask_to_join(link text, person uuid, added jsonb, chosen text) returns void
language plpgsql security definer set search_path = '' as $$
declare family uuid;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  select i.family_id into family from public.invites i where i.token = link and i.expires_at > now();
  if family is null then raise exception 'expired'; end if;
  perform 1 from public.families f where f.id = family for update; -- one at a time, so the limit holds
  if public.is_member(family) then return; end if;
  if exists (select 1 from public.join_requests r where r.family_id = family and r.user_id = auth.uid() and r.rejected and r.token = link) then raise exception 'rejected'; end if;
  if person is not null and not exists (
    select 1 from public.people p where p.id = person and p.family_id = family and p.death_year is null
      and (p.birth_year is null or extract(year from now()) - p.birth_year >= 13)
      and not exists (select 1 from public.members m where m.family_id = family and m.person_id = person)) then raise exception 'taken'; end if;
  if (select count(*) from public.join_requests r join public.invites i on i.token = r.token
      where r.family_id = family and r.user_id <> auth.uid() and not r.rejected and i.expires_at > now()) >= 10 then raise exception 'many_waiting'; end if;
  delete from public.join_requests r where r.family_id = family and r.user_id = auth.uid();
  if person is not null then
    insert into public.join_requests (family_id, user_id, token, language, person_id) values (family, auth.uid(), link, chosen, person);
  else
    insert into public.join_requests (family_id, user_id, token, language, name, family_name, relation, of_id, also)
      values (family, auth.uid(), link, chosen, trim(added ->> 'name'), trim(added ->> 'called'), added ->> 'relation', (added ->> 'of')::uuid,
        array(select jsonb_array_elements_text(added -> 'also')::uuid));
  end if;
end $$;

-- Who is waiting, for members. Empty for anyone else.
create function waiting(family uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('account', r.user_id, 'email', u.email, 'at', r.asked_at, 'person', r.person_id,
    'called', coalesce(p.family_name, r.family_name), 'relation', r.relation, 'of', r.of_id, 'also', r.also) order by r.asked_at), '[]'::jsonb)
  from public.join_requests r
  join public.invites i on i.token = r.token and i.expires_at > now()
  join auth.users u on u.id = r.user_id
  left join public.people p on p.id = r.person_id
  where r.family_id = family and not r.rejected and public.is_member(family);
$$;

-- links: as in add_person, for someone new. Their card, its ties and the membership are saved together or not at all.
create function answer_request(family uuid, account uuid, yes boolean, links jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.join_requests; person uuid;
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform 1 from public.families f where f.id = family for update;
  select q.* into r from public.join_requests q join public.invites i on i.token = q.token and i.expires_at > now()
    where q.family_id = family and q.user_id = account and not q.rejected;
  if r.user_id is null then raise exception 'gone'; end if;
  if not yes then
    -- Kept without the name, so that removing a card from the tree cannot lift the refusal.
    update public.join_requests q set rejected = true, person_id = null, of_id = null, name = null, family_name = null where q.family_id = family and q.user_id = account;
    return;
  end if;
  person := r.person_id;
  if person is null then
    if coalesce(jsonb_array_length(links), 0) = 0 then raise exception 'not_allowed'; end if;
    person := public.add_person(family, r.name, r.family_name, links);
  end if;
  begin
    insert into public.members (family_id, user_id, person_id, language) values (family, account, person, r.language);
  exception when unique_violation then raise exception 'taken';
  end;
  delete from public.join_requests q where q.family_id = family and (q.user_id = account or (q.person_id = person and not q.rejected));
end $$;

-- A child with one parent gets that parent's husband or wife too.
create function add_parent(family uuid, child uuid, parent uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare has uuid[];
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform 1 from public.families f where f.id = family for update; -- one at a time, so nobody gets three
  select array_agg(t.from_id) into has from public.relationships t where t.family_id = family and t.to_id = child and t.kind = 'parent_of';
  if coalesce(cardinality(has), 0) <> 1 or not exists (select 1 from public.relationships t where t.family_id = family and t.kind = 'partner_of'
    and ((t.from_id = has[1] and t.to_id = parent) or (t.to_id = has[1] and t.from_id = parent))) then raise exception 'not_parent'; end if;
  insert into public.relationships (family_id, from_id, to_id, kind) values (family, parent, child, 'parent_of');
end $$;

-- As in own-language.sql, but after sign-in it gives the whole tree, for someone new to find their place in, and how their own
-- request stands. No birth years: "free" already says who can be chosen.
create or replace function read_invite(link text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'family', f.name,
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

revoke execute on function ask_to_join, waiting, answer_request, add_parent from public, anon, authenticated;
grant execute on function ask_to_join, waiting, answer_request, add_parent to authenticated;

commit;
