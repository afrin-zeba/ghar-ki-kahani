import type { Relationship } from "./types.ts";

export const RELATIONS = ["mother", "father", "husband or wife", "child", "brother or sister"] as const;
export type Relation = (typeof RELATIONS)[number];

/** A tie between someone new and someone already in the tree. `forward` means the new person comes first. */
export type Link = { person: string; kind: Relationship["kind"]; forward: boolean };

const parents = (ties: Relationship[], id: string) => ties.flatMap((t) => (t.kind === "parent_of" && t.to === id ? [t.from] : []));
const partners = (ties: Relationship[], id: string) => ties.flatMap((t) => (t.kind !== "partner_of" ? [] : t.from === id ? [t.to] : t.to === id ? [t.from] : []));

/** Someone the form should ask about too: the other parent, or a child's second parent. */
export function alsoAsk(ties: Relationship[], relation: Relation, of: string): string | undefined {
  if (relation === "mother" || relation === "father") return parents(ties, of)[0];
  if (relation === "child") return partners(ties, of)[0];
}

/** "The mother of Papa" as ties for the tree, or why that cannot be done. */
export function linksFor(ties: Relationship[], relation: Relation, of: string, also: boolean): Link[] | string {
  const other = also ? alsoAsk(ties, relation, of) : undefined;
  if (relation === "mother" || relation === "father") {
    if (parents(ties, of).length >= 2) return "They already have two parents in the tree.";
    return [{ person: of, kind: "parent_of", forward: true }, ...(other ? [{ person: other, kind: "partner_of", forward: true } as const] : [])];
  }
  if (relation === "husband or wife") return [{ person: of, kind: "partner_of", forward: false }];
  if (relation === "child") return [of, ...(other ? [other] : [])].map((person) => ({ person, kind: "parent_of", forward: false }));
  const shared = parents(ties, of);
  if (!shared.length) return "Add one of their parents first, so the tree knows how they are related.";
  return shared.map((person) => ({ person, kind: "parent_of", forward: false }));
}
