import assert from "node:assert/strict";
import { test } from "node:test";
import { alsoAsk, linksFor, secondParents, type Relation } from "./relations.ts";
import { layoutTree } from "./tree.ts";
import type { Relationship } from "./types.ts";

function family() {
  const ids = ["me"], ties: Relationship[] = [];
  const add = (id: string, relation: Relation, of: string, also = alsoAsk(ties, relation, of).map((a) => a.person)) => {
    const links = linksFor(ties, relation, of, also);
    if (typeof links === "string") return links;
    ids.push(id);
    for (const l of links) ties.push({ from: l.forward ? id : l.person, to: l.forward ? l.person : id, kind: l.kind });
  };
  return { ids, ties, add };
}

test("three generations are placed in the right rows", () => {
  const { ids, ties, add } = family();
  add("mummy", "mother", "me");
  add("papa", "father", "me");
  add("dadi", "mother", "papa");
  add("bua", "brother or sister", "papa");
  add("wife", "husband or wife", "me");
  add("baby", "child", "me");
  const row = Object.fromEntries(layoutTree(ids, ties).map((s) => [s.id, s.row]));
  assert.deepEqual(row, { dadi: 0, papa: 1, mummy: 1, bua: 1, me: 2, wife: 2, baby: 3 });
  assert.ok(ties.some((t) => t.from === "papa" && t.to === "mummy" && t.kind === "partner_of"));
  assert.deepEqual(ties.filter((t) => t.to === "baby").map((t) => t.from), ["me", "wife"]);
  assert.deepEqual(ties.filter((t) => t.to === "bua").map((t) => t.from), ["dadi"]);
});

test("nothing is assumed when the box is unticked", () => {
  const { ties, add } = family();
  add("mummy", "mother", "me");
  add("papa", "father", "me", []);
  add("wife", "husband or wife", "me");
  add("child", "child", "me", []);
  assert.ok(!ties.some((t) => t.kind === "partner_of" && t.from === "papa"));
  assert.deepEqual(ties.filter((t) => t.to === "child").map((t) => t.from), ["me"]);
});

test("a third parent and a sibling without parents are refused", () => {
  const { ties, add } = family();
  assert.match(add("bhai", "brother or sister", "me")!, /parents first/);
  add("mummy", "mother", "me");
  assert.deepEqual(alsoAsk(ties, "father", "me"), [{ person: "mummy", as: "partner" }]);
  add("papa", "father", "me");
  assert.match(add("extra", "mother", "me")!, /two parents/);
});

const parentsOf = (ties: Relationship[], id: string) => ties.filter((t) => t.kind === "parent_of" && t.to === id).map((t) => t.from).sort();

test("both parents, whatever the order", () => {
  const { ties, add } = family();
  add("kid", "child", "me");
  add("baby", "child", "me");
  assert.deepEqual(secondParents(ties, "kid"), []);
  add("wife", "husband or wife", "me", ["kid"]);
  assert.deepEqual(parentsOf(ties, "kid"), ["me", "wife"]);
  assert.deepEqual(parentsOf(ties, "baby"), ["me"]);
  assert.deepEqual(secondParents(ties, "baby"), ["wife"]);
  add("mummy", "mother", "me");
  add("bhai", "brother or sister", "me");
  add("papa", "father", "me");
  assert.deepEqual(parentsOf(ties, "bhai"), ["mummy", "papa"]);
});

test("a child never gets three parents, and only those asked about count", () => {
  const { ties, add } = family();
  add("first", "husband or wife", "me");
  add("second", "husband or wife", "me");
  add("kid", "child", "me", ["second", "first", "stranger"]);
  assert.equal(parentsOf(ties, "kid").length, 2);
  add("other", "child", "me", ["second"]);
  assert.deepEqual(parentsOf(ties, "other"), ["me", "second"]);
});
