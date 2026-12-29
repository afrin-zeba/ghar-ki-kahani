import type { Relationship } from "./types.ts";

export const RELATIONS = ["mother", "father", "husband or wife", "child", "brother or sister"] as const;
export type Relation = (typeof RELATIONS)[number];

/** A tie between someone new and someone already in the tree. `forward` means the new person comes first. */
export type Link = { person: string; kind: Relationship["kind"]; forward: boolean };

const parents = (ties: Relationship[], id: string) => ties.flatMap((t) => (t.kind === "parent_of" && t.to === id ? [t.from] : []));
const partners = (ties: Relationship[], id: string) => ties.flatMap((t) => (t.kind !== "partner_of" ? [] : t.from === id ? [t.to] : t.to === id ? [t.from] : []));
/** Children who have this one parent and no other. */
const waiting = (ties: Relationship[], id: string) => ties.flatMap((t) => (t.kind === "parent_of" && t.from === id && parents(ties, t.to).length === 1 ? [t.to] : []));

/** Who could be the second parent of someone who has only one. */
export const secondParents = (ties: Relationship[], id: string) => { const has = parents(ties, id); return has.length === 1 ? partners(ties, has[0]) : []; };

/** Others the new person may also be tied to, and what those people would be to them. */
export function alsoAsk(ties: Relationship[], relation: Relation, of: string): { person: string; as: "partner" | "parent" | "child" }[] {
  if (relation === "child") return partners(ties, of).map((person) => ({ person, as: "parent" }));
  if (relation === "husband or wife") return waiting(ties, of).map((person) => ({ person, as: "child" }));
  if (relation === "brother or sister") return [];
  const has = parents(ties, of);
  if (has.length !== 1) return [];
  return [{ person: has[0], as: "partner" }, ...waiting(ties, has[0]).filter((id) => id !== of).map((person) => ({ person, as: "child" as const }))];
}

/** "The mother of Papa" as ties for the tree, or why that cannot be done. `also`: which of alsoAsk's people were ticked. */
export function linksFor(ties: Relationship[], relation: Relation, of: string, also: string[]): Link[] | string {
  const has = parents(ties, of);
  const ticked = alsoAsk(ties, relation, of).filter((a) => also.includes(a.person));
  const more = (relation === "child" ? ticked.slice(0, 1) : ticked) // two parents at most
    .map(({ person, as }): Link => ({ person, kind: as === "partner" ? "partner_of" : "parent_of", forward: as !== "parent" }));
  if (relation === "mother" || relation === "father") {
    if (has.length >= 2) return "They already have two parents in the tree.";
    return [{ person: of, kind: "parent_of", forward: true }, ...more];
  }
  if (relation === "husband or wife") return [{ person: of, kind: "partner_of", forward: false }, ...more];
  if (relation === "child") return [{ person: of, kind: "parent_of", forward: false }, ...more];
  if (!has.length) return "Add one of their parents first, so the tree knows how they are related.";
  return has.map((person) => ({ person, kind: "parent_of", forward: false }));
}
