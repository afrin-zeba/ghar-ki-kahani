import assert from "node:assert/strict";
import { test } from "node:test";
import { families } from "./fixtures.ts";
import { best, names, searchSample, wordsOf, type Row } from "./search.ts";

const row = (n: number, close: number | null, words = 0): Row => ({ story: "s", n, person: null, text: "", text_en: "", close, words });
const ns = (rows: Row[]) => rows.map((r) => r.n);

test("small words do not count, and Indian scripts stay whole", () => {
  assert.deepEqual(wordsOf("What was Papa's first job?"), ["papa", "first", "job"]);
  assert.deepEqual(wordsOf("पहली तनख़्वाह"), ["पहली", "तनख़्वाह"]);
});

test("only passages close enough are shown, closest first", () => {
  assert.deepEqual(ns(best([row(0, 0.6), row(1, 0.7), row(2, 0.78)], false, false)), [2, 1]);
  assert.deepEqual(best([row(0, 0.72)], true, false), []); // a name alone lifts the score this far
  assert.equal(best(Array.from({ length: 30 }, (_, n) => row(n, 0.8)), false, false).length, 10);
});

test("every word present counts, even far away in meaning or not yet prepared", () => {
  assert.deepEqual(ns(best([row(0, 0.3, 1), row(1, null, 1), row(2, 0.3, 0.5)], false, false)), [0, 1]);
});

test("without Sarvam, half the words are enough", () => {
  assert.deepEqual(ns(best([row(0, null, 0.5), row(1, null, 1), row(2, null, 0.3)], false, true)), [1, 0]);
});

test("the sample family finds its own words, and a name is noticed", () => {
  const f = families.saxena;
  assert.equal(searchSample(f, "saree")[0].who, "Papa");
  assert.deepEqual(searchSample(f, "submarine"), []);
  assert.deepEqual(searchSample(f, "the"), []);
  assert.ok(names(f, wordsOf("Papa's first job")) && names(f, ["kamla"]) && !names(f, ["first", "job"]));
});
