-- Each person's question language (specs/009-choose-your-language.md). Paste into Supabase's SQL editor after book.sql and run once.

begin;

alter table members add column language text check (char_length(language) between 1 and 20); -- empty until they choose: then the family's

-- Only ever the caller's own.
create function set_language(family uuid, chosen text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.members set language = chosen where family_id = family and user_id = auth.uid();
  if not found then raise exception 'not_allowed'; end if;
end $$;

-- As in setup.sql, and after sign-in also the family's language, for the choice on the join page to start on.
create or replace function read_invite(link text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'family', f.name,
    'from', p.family_name,
    'language', case when auth.uid() is not null then f.language end,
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

revoke execute on function set_language from public, anon, authenticated;
grant execute on function set_language to authenticated;

commit;
