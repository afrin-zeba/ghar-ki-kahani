import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { families } from "./fixtures";
import { getUser, supabase } from "./supabase";
import type { Family, Person } from "./types";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const COLOURS = families.saxena.people.map((p) => p.label);

type Row = { id: string; name: string; family_name: string; birth_year: number | null; death_year: number | null };
export const toPerson = (r: Row): Person => ({
  id: r.id,
  name: r.name,
  familyName: r.family_name,
  birthYear: r.birth_year ?? undefined,
  deathYear: r.death_year ?? undefined,
  label: COLOURS[parseInt(r.id.slice(0, 8), 16) % COLOURS.length],
});

/** The family a page shows: the sample, or a real one if this person belongs to it. */
export const getFamily = cache(async (id: string): Promise<Family> => {
  if (Object.hasOwn(families, id)) return families[id];
  if (!UUID.test(id)) notFound();
  const user = await getUser();
  if (!user) redirect("/start");
  const db = await supabase();
  // The database itself returns nothing for a family this person is not in.
  const [family, people, ties, members] = await Promise.all([
    db.from("families").select("name").eq("id", id).maybeSingle(),
    db.from("people").select("id, name, family_name, birth_year, death_year").eq("family_id", id).order("created_at"),
    db.from("relationships").select("from_id, to_id, kind").eq("family_id", id),
    db.from("members").select("user_id, person_id").eq("family_id", id),
  ]);
  const error = family.error ?? people.error ?? ties.error ?? members.error;
  if (error) throw new Error(error.message);
  if (!family.data) notFound();
  return {
    id,
    name: family.data.name,
    meId: members.data!.find((m) => m.user_id === user)?.person_id,
    joined: members.data!.map((m) => m.person_id),
    people: people.data!.map(toPerson),
    relationships: ties.data!.map((t) => ({ from: t.from_id, to: t.to_id, kind: t.kind })),
    stories: [], // 004
    questions: families.saxena.questions.slice(0, 1), // 005 saves the family's own week
    messages: [], // 006
  };
});

/** The family someone lands in when they come back. Shortcut: the newest; add a choice if people join several. */
export async function myFamily(): Promise<string | undefined> {
  const user = await getUser();
  if (!user) return;
  const { data, error } = await (await supabase()).from("members").select("family_id").eq("user_id", user).order("joined_at", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  return data[0]?.family_id;
}
