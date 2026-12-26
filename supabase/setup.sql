-- Families and sign-in (specs/003-families). Paste into Supabase's SQL editor and run once.
-- Afterwards, allow someone to start a family:  insert into starters values ('name@example.com');

begin;

create table families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  language text not null check (char_length(language) between 1 and 20),
  created_at timestamptz not null default now()
);

create table people (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  family_name text not null check (char_length(trim(family_name)) between 1 and 60),
  birth_year int check (birth_year between 1800 and 2200),
  death_year int check (death_year between 1800 and 2200),
  created_at timestamptz not null default clock_timestamp(),
  check (death_year >= birth_year),
  unique (family_id, id)
);

-- Foreign keys carry family_id, so a row can never point into another family.
create table relationships (
  family_id uuid not null,
  from_id uuid not null,
  to_id uuid not null,
  kind text not null check (kind in ('parent_of', 'partner_of')),
  primary key (family_id, from_id, to_id),
  foreign key (family_id, from_id) references people (family_id, id) on delete cascade,
  foreign key (family_id, to_id) references people (family_id, id) on delete cascade,
  check (from_id <> to_id)
);

create table members (
  family_id uuid not null references families on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  person_id uuid not null,
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id),
  unique (family_id, person_id),
  -- No cascade: someone who has joined cannot be removed from the tree by accident.
  foreign key (family_id, person_id) references people (family_id, id)
);
create index on members (user_id);

create table invites (
  token text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  family_id uuid not null references families on delete cascade,
  created_by uuid not null references auth.users on delete cascade,
  expires_at timestamptz not null default now() + interval '14 days'
);

-- Emails allowed to start a family. Only the owner can see or change it, from the dashboard.
create table starters (email text primary key check (email = lower(trim(email))));

create function is_member(family uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where family_id = family and user_id = (select auth.uid()));
$$;

alter table families enable row level security;
alter table people enable row level security;
alter table relationships enable row level security;
alter table members enable row level security;
alter table invites enable row level security;
alter table starters enable row level security;

create policy "members read their family" on families for select to authenticated using (is_member(id));
create policy "members read people" on people for select to authenticated using (is_member(family_id));
create policy "members correct people" on people for update to authenticated using (is_member(family_id)) with check (is_member(family_id));
create policy "members remove people" on people for delete to authenticated using (is_member(family_id));
create policy "members read relationships" on relationships for select to authenticated using (is_member(family_id));
create policy "members read members" on members for select to authenticated using (is_member(family_id));

-- Everything else is written by the functions below. invites and starters have no policy, so nobody reads them.
revoke all on families, people, relationships, members, invites, starters from anon, authenticated;
grant select on families, people, relationships, members to authenticated;
grant update (name, family_name, birth_year, death_year), delete on people to authenticated;

create function create_family(family_name text, family_language text, my_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare family uuid; me uuid;
begin
  if auth.uid() is null or not exists (select 1 from public.starters where email = lower(auth.jwt() ->> 'email')) then
    raise exception 'not_allowed';
  end if;
  insert into public.families (name, language) values (trim(family_name), family_language) returning id into family;
  insert into public.people (family_id, name, family_name) values (family, trim(my_name), trim(my_name)) returning id into me;
  insert into public.members (family_id, user_id, person_id) values (family, auth.uid(), me);
  return family;
end $$;

-- links: [{"person": id, "kind": "parent_of" | "partner_of", "forward": true when the new person comes first}]
create function add_person(family uuid, person_name text, called text, links jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare added uuid;
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  perform 1 from public.families where id = family for update; -- one at a time, so the limit holds
  if (select count(*) from public.people where family_id = family) >= 100 then raise exception 'full'; end if;
  insert into public.people (family_id, name, family_name) values (family, trim(person_name), trim(called)) returning id into added;
  insert into public.relationships (family_id, from_id, to_id, kind)
    select family, case when l.forward then added else l.person end, case when l.forward then l.person else added end, l.kind
    from jsonb_to_recordset(links) as l (person uuid, kind text, forward boolean);
  return added;
end $$;

-- One link for the whole family. An existing one is reused while it has a week left.
create function invite_link(family uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare link text;
begin
  if not public.is_member(family) then raise exception 'not_allowed'; end if;
  select token into link from public.invites
    where family_id = family and created_by = auth.uid() and expires_at > now() + interval '7 days' limit 1;
  if link is null then
    insert into public.invites (family_id, created_by) values (family, auth.uid()) returning token into link;
  end if;
  return link;
end $$;

-- Before sign-in this gives the family's name and who sent it. The people appear only after sign-in.
create function read_invite(link text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'family', f.name,
    'from', p.family_name,
    'member', case when public.is_member(f.id) then f.id end,
    'people', case when auth.uid() is null then '[]'::jsonb else (
      select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'family_name', q.family_name, 'birth_year', q.birth_year, 'death_year', q.death_year) order by q.created_at), '[]'::jsonb)
      from public.people q
      where q.family_id = f.id and q.death_year is null
        and not exists (select 1 from public.members m where m.family_id = f.id and m.person_id = q.id)
    ) end)
  from public.invites i
  join public.families f on f.id = i.family_id
  left join public.members m on m.family_id = i.family_id and m.user_id = i.created_by
  left join public.people p on p.id = m.person_id
  where i.token = link and i.expires_at > now();
$$;

create function accept_invite(link text, person uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare family uuid;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  select family_id into family from public.invites where token = link and expires_at > now();
  if family is null then raise exception 'expired'; end if;
  if public.is_member(family) then return family; end if;
  if not exists (select 1 from public.people where id = person and family_id = family and death_year is null) then raise exception 'taken'; end if;
  begin
    insert into public.members (family_id, user_id, person_id) values (family, auth.uid(), person);
  exception when unique_violation then raise exception 'taken';
  end;
  return family;
end $$;

revoke execute on function is_member, create_family, add_person, invite_link, read_invite, accept_invite from public, anon, authenticated;
grant execute on function is_member, create_family, add_person, invite_link, read_invite, accept_invite to authenticated;
grant execute on function read_invite to anon;
-- read_invite asks is_member as its owner, so signed-out visitors never need it themselves.

commit;
