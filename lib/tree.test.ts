import assert from "node:assert/strict";
import { test } from "node:test";
import { families } from "./fixtures.ts";
import { layoutTree, type Spot } from "./tree.ts";
import type { Relationship } from "./types.ts";

const parent = (from: string, to: string): Relationship => ({ from, to, kind: "parent_of" });
const partner = (from: string, to: string): Relationship => ({ from, to, kind: "partner_of" });
const at = (spots: Spot[], id: string) => spots.find((s) => s.id === id)!;

function assertNoOverlap(spots: Spot[]) {
  for (const a of spots)
    for (const b of spots)
      if (a.id < b.id && a.row === b.row) assert.ok(Math.abs(a.x - b.x) > 0.999, `${a.id} overlaps ${b.id}`);
}

test("in-laws share a row with their partner, and both sets of grandparents line up", () => {
  const spots = layoutTree(
    ["me", "spouse", "papa", "mummy", "dada", "nana"],
    [partner("me", "spouse"), parent("papa", "me"), parent("mummy", "me"), partner("papa", "mummy"), parent("dada", "papa"), parent("nana", "mummy")],
  );
  assert.deepEqual(["dada", "nana", "papa", "mummy", "me", "spouse"].map((id) => at(spots, id).row), [0, 0, 1, 1, 2, 2]);
  assert.equal(Math.abs(at(spots, "me").x - at(spots, "spouse").x), 1);
  assertNoOverlap(spots);
});

test("a single parent's child hangs directly below", () => {
  const spots = layoutTree(["maa", "baby"], [parent("maa", "baby")]);
  assert.equal(at(spots, "baby").row, 1);
  assert.equal(at(spots, "baby").x, at(spots, "maa").x);
});

test("someone with no ties still appears, in the last row", () => {
  const spots = layoutTree(["new", "maa", "baby"], [parent("maa", "baby")]);
  assert.equal(at(spots, "new").row, 2);
});

test("empty and circular data do not crash or hang", () => {
  assert.deepEqual(layoutTree([], []), []);
  assert.equal(layoutTree(["a", "b"], [parent("a", "b"), parent("b", "a")]).length, 2);
});

test("the sample family has four generations and no overlaps", () => {
  const { people, relationships } = families.saxena;
  const spots = layoutTree(people.map((p) => p.id), relationships);
  assert.equal(at(spots, "tara").row, 3);
  assert.equal(at(spots, "arjun").row, 2);
  assert.equal(spots.length, people.length);
  assertNoOverlap(spots);
});
