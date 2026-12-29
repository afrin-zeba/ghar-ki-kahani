import {PGlite} from "@electric-sql/pglite"; import {readFileSync} from "node:fs";
// A throwaway Postgres with the real SQL files. "node db.mjs" runs the privacy test, then again with protections off.
const R=import.meta.dirname+"/../../supabase/";
export async function open(){const db=new PGlite({parsers:{1082:v=>v}});
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create schema storage; grant usage on schema storage to anon, authenticated; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets,name text,metadata jsonb,unique(bucket_id,name)); alter table storage.objects enable row level security;
create function storage.protect_delete() returns trigger language plpgsql as $$ begin if coalesce(current_setting('storage.allow_delete_query', true), 'false') <> 'true' then raise exception 'Direct deletion from storage tables is not allowed. Use the Storage API instead.' using errcode = '42501'; end if; return null; end $$;
create trigger protect_objects_delete before delete on storage.objects for each statement execute function storage.protect_delete(); grant all on storage.objects to anon, authenticated; create schema auth; grant usage on schema auth, public to anon, authenticated;
create table auth.users(id uuid primary key, email text, is_anonymous boolean not null default false, created_at timestamptz not null default now());
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;`);
await db.exec(process.env.SETUP?readFileSync(process.env.SETUP,"utf8"):readFileSync(R+"setup.sql","utf8"));for(const f of ["stories","questions","chat","memories","book","own-language","written","retold","approve","guests","cleaner"])await db.exec(readFileSync(R+f+".sql","utf8")); return db}
if(process.argv[1]?.endsWith("db.mjs")){const db=await open();const r=await db.exec(readFileSync(R+"privacy-test.sql","utf8"));for(const x of r.at(-1).rows)console.log(x.result);
console.log("left behind:",(await db.query("select (select count(*) from auth.users)+(select count(*) from families)+(select count(*) from storage.objects) n")).rows[0].n);
// Does the test notice a broken rule?
await db.exec('alter table people disable row level security;alter table stories disable row level security;alter table questions disable row level security;alter table messages disable row level security;alter table storage.objects disable row level security');console.log("with people unprotected:",(await db.exec(readFileSync(R+"privacy-test.sql","utf8"))).at(-1).rows.filter(x=>x.result.startsWith("FAIL")).map(x=>x.result))}
