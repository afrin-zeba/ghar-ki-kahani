import assert from "node:assert/strict";
import { test } from "node:test";
import { families } from "./fixtures.ts";
import { moreQuestions, swapWeek } from "./questions.ts";

const { questions, stories } = families.saxena;
const ids = (list: { id: string }[]) => list.map((x) => x.id);

test("swapping an answered question keeps it and its stories on the line", () => {
  const r = swapWeek(questions, moreQuestions, stories, "school");
  assert.deepEqual(ids(r.asked), ["school", ...ids(questions)]);
  assert.ok(!ids(r.unasked).includes("school"));
});

test("swapping an unanswered question returns it to the list", () => {
  const one = swapWeek(questions, moreQuestions, stories, "school");
  const two = swapWeek(one.asked, one.unasked, stories, "food");
  assert.deepEqual(ids(two.asked), ["food", ...ids(questions)]);
  assert.ok(ids(two.unasked).includes("school"));
});

test("every story belongs to a question that was asked", () => {
  for (const s of stories) assert.ok(ids(questions).includes(s.questionId), s.id);
});
