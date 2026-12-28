import assert from "node:assert/strict";
import { test } from "node:test";
import { families } from "./fixtures.ts";
import { words } from "./question-words.ts";
import { ahead, LANGUAGES, plan, questions as all, swapWeek, weekOf, type Ask } from "./questions.ts";
import { inScript } from "./sarvam.ts";

const { questions, unasked: moreQuestions, stories } = families.saxena;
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

const start = "2026-01-01T06:30:00Z"; // a Thursday, noon in India
const at = (week: number, minute = 0) => new Date(Date.parse(start) + week * 6048e5 + minute * 6e4).toISOString();
const ask = (id: string, week: number, current = true, minute = 0): Ask => ({ id, week, current, at: at(week, minute) });

test("what is still to come is locked, next week's first, and never hangs twice", () => {
  assert.deepEqual(ahead([all[0]], all.slice(1, 4)).map((q) => [q.id, q.week, q.locked]), [["radio", "Next week", true], ["wedding", "Coming soon", true], ["mango", "Coming soon", true]]);
  assert.deepEqual(ahead(all, all.slice(1)), []);
});

test("weeks change at midnight in India, on the weekday the family was created", () => {
  assert.equal(weekOf("2026-01-07T18:29:59Z", start), 0);
  assert.equal(weekOf("2026-01-07T18:30:00Z", start), 1);
});

test("a family starts with the first question, whatever it answered before weeks existed", () => {
  const { line, next } = plan([], [{ id: "salary", at: start }, { id: "school", at: start }], start);
  assert.equal(next[0], "salary");
  assert.deepEqual(ids(line).sort(), ["salary", "school"]);
});

test("the next question skips any already asked or answered, and the line runs newest first", () => {
  const { line, next } = plan([ask("salary", 0), ask("radio", 4)], [{ id: "wedding", at: at(2) }], start);
  assert.deepEqual(ids(line), ["radio", "wedding", "salary"]);
  assert.equal(next[0], "mango");
  assert.equal(next.length, 10);
});

test("a question swapped out leaves the line unless it was answered, even later", () => {
  const asks = [ask("salary", 0, false), ask("school", 0, true, 5)];
  assert.deepEqual(ids(plan(asks, [], start).line), ["school"]);
  assert.equal(plan(asks, [], start).next[0], "salary");
  assert.deepEqual(ids(plan(asks, [{ id: "salary", at: at(0, 9) }], start).line), ["school", "salary"]);
});

test("after all 13, unanswered ones come round oldest first, then the list starts again", () => {
  const asks = all.map((q, i) => ask(q.id, i));
  const told = (open: string[]) => all.filter((q) => !open.includes(q.id)).map((q) => ({ id: q.id, at: at(13) }));
  assert.deepEqual(plan(asks, told(["mango", "lesson"]), start).next, ["mango", "lesson"]);
  // Asked again: once on the line, at its new place.
  const { line, next } = plan([...asks, ask("mango", 13)], told(["mango", "lesson"]), start);
  assert.deepEqual([line.length, line[0].id, next], [13, "mango", ["lesson"]]);
  assert.equal(plan(asks, told([]), start).next[0], "salary");
  // The only unanswered one was last week's: not twice running.
  assert.equal(plan(asks, told(["hard"]), start).next[0], "salary");
});

test("each translated language has all 13 questions in its own script", () => {
  for (const [language, set] of Object.entries(words)) {
    assert.deepEqual(Object.keys(set).sort(), ids(all).sort(), language);
    for (const text of Object.values(set)) assert.equal(inScript(LANGUAGES[language].script!, text), text);
  }
});

test("a translation in the wrong script is refused", () => {
  const { script } = LANGUAGES.Tamil;
  assert.equal(inScript(script!, " பள்ளி நாட்கள்? "), "பள்ளி நாட்கள்?");
  for (const bad of ["School days?", "பள்ளி TV?", "स्कूल", "", undefined]) assert.throws(() => inScript(script!, bad));
});
