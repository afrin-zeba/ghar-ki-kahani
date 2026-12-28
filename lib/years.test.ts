import assert from "node:assert/strict";
import { test } from "node:test";
import { when } from "./years.ts";

const label = (words: string, said = "", born?: number) => when(words, said, born, 2026)?.label;

test("a year that was said", () => {
  assert.equal(label("1987"), "1987");
  assert.equal(label("winter of 1963"), "1963");
  assert.equal(label("around 1971"), "About 1971");
  assert.equal(label("before 1947"), "About 1947");
  assert.equal(label("1985, in college"), "1985");
});

test("a decade", () => {
  assert.deepEqual(when("in the 1970s", "", undefined, 2026), { year: 1970, label: "1970s" });
  assert.equal(label("the seventies"), "1970s");
  assert.equal(label("in the late sixties"), "1960s");
  assert.equal(label("in my seventies"), undefined);
  assert.equal(label("in his sixties"), undefined);
});

test("the speaker's own age needs a birth year", () => {
  assert.equal(label("when I was about ten", "", 1943), "About 1953");
  assert.equal(label("when I was twenty-two", "", 1943), "About 1965");
  assert.equal(label("when I was 9 years old", "", 1943), "About 1952");
  assert.equal(label("when I was ten"), undefined);
  assert.equal(label("at age ten", "I was ten when we left.", 1943), "About 1953");
  assert.equal(label("at the age of 16", "I was sixteen, he was twenty.", 1943), "About 1959");
});

test("somebody else's age, or no age at all, gives nothing", () => {
  assert.equal(label("when he was ten", "He was ten.", 1943), undefined);
  assert.equal(label("at age ten", "My brother was ten.", 1943), undefined);
  assert.equal(label("at age ten", "I was thirty, he was ten.", 1943), undefined);
  assert.equal(label("when I was ten months married", "", 1943), undefined);
  assert.equal(label("when I was one of four girls", "", 1943), undefined);
  assert.equal(label("when I was in college", "", 1943), undefined);
  for (const none of ["", "childhood summers", "the same evening", "in 2090", "in 1650"]) assert.equal(label(none, "", 1943), undefined);
});
