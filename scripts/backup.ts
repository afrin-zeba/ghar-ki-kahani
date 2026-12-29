// Copies every table and recording to private/backup/<time>. Run on the owner's Mac only: npm run backup
// It holds every family's stories. Never copy it anywhere public.
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) throw new Error("Put SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first.");
const db = createClient(url, key, { auth: { persistSession: false } });
const folder = join("private", "backup", new Date().toISOString().slice(0, 19).replaceAll(":", "-"));
mkdirSync(join(folder, "audio"), { recursive: true, mode: 0o700 });
const keep = (name: string, rows: unknown[]) => { writeFileSync(join(folder, `${name}.json`), JSON.stringify(rows, null, 1)); console.log(`${name}: ${rows.length}`); };

const ORDER: Record<string, string[]> = {
  families: ["id"], people: ["id"], relationships: ["family_id", "from_id", "to_id"], members: ["family_id", "user_id"], invites: ["token"],
  stories: ["id"], segments: ["story_id", "n"], events: ["story_id", "n"], usage: ["day", "family_id"], questions: ["family_id", "week", "question_id"], messages: ["family_id", "id"], chapters: ["story_id"], chapter_lines: ["story_id", "n"],
};
const trials = new Set<string>(); // guests' families, deleted after a day
const sounds: [folder: string, path: string, id: string][] = [];
for (const [table, by] of Object.entries(ORDER)) {
  const rows: any[] = [];
  for (;;) { // Supabase hands out at most 1,000 rows at a time
    let page = db.from(table).select("*", { count: "exact" });
    for (const column of by) page = page.order(column);
    const { data, error, count } = await page.range(rows.length, rows.length + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (rows.length >= count!) break;
    if (!data.length) throw new Error(`${table}: got ${rows.length} of ${count} rows`);
  }
  if (table === "families") for (const f of rows) if (f.ends_at) trials.add(f.id);
  rows.splice(0, rows.length, ...rows.filter((r) => !trials.has(r.family_id ?? r.id)));
  keep(table, rows);
  if (table === "stories") sounds.push(...rows.filter((s) => s.status !== "uploading").map((s) => ["stories", `${s.family_id}/${s.id}`, s.id] as [string, string, string]));
  if (table === "messages") sounds.push(...rows.filter((m) => m.bytes && m.arrived).map((m) => ["notes", `${m.family_id}/${m.id}`, m.id] as [string, string, string]));
}

const users: unknown[] = [];
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw new Error(`accounts: ${error.message}`);
  users.push(...data.users.filter((u) => !u.is_anonymous).map((u) => ({ id: u.id, email: u.email })));
  if (data.users.length < 1000) break;
}
keep("accounts", users);

let saved = 0, missing = 0;
for (const [bucket, path, id] of sounds) {
  const { data, error } = await db.storage.from(bucket).download(path);
  if (error) { missing++; console.error(`recording ${id}: ${error.message}`); continue; }
  writeFileSync(join(folder, "audio", id), Buffer.from(await data.arrayBuffer()));
  saved++;
}
console.log(`recordings: ${saved}\nSaved in ${folder}`);
if (missing) { console.error(`${missing} recordings are missing. This backup is not complete.`); process.exit(1); }
