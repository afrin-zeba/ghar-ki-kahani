import assert from "node:assert/strict";
import { test } from "node:test";
import { batches, inEnglish, matched, paragraphs, real } from "./sarvam.ts";

const turn = (speaker_id: string, transcript: string, start: number, end: number) => ({ speaker_id, transcript, start_time_seconds: start, end_time_seconds: end });
const say = (text: string, from = 0) => text.split(" ").map((w, i) => ({ text: w, start: from + i, end: from + i + 0.9 }));

test("a long block splits at the end of a sentence, keeping every word and its time", () => {
  const long = `${"shabd ".repeat(16)}khatam। Phir ek din woh ghar aaye.`;
  const got = paragraphs({ words: say(long), diarized_transcript: { entries: [turn("0", long, 0, 99)] } });
  assert.deepEqual(got.map((p) => p.start), [0, 17]);
  assert.equal(got.map((p) => p.text).join(" "), long);
});

test("a new speaker starts a new paragraph", () => {
  const got = paragraphs({ words: [...say("Kab hua?"), ...say("Bahut pehle.", 2)], diarized_transcript: { entries: [turn("0", "Kab hua?", 0, 1.95), turn("1", "Bahut pehle.", 2, 4)] } });
  assert.deepEqual(got.map((p) => [p.speaker, p.text]), [["0", "Kab hua?"], ["1", "Bahut pehle."]]);
});

test("without word times each speaker's turn is a paragraph; silence gives none", () => {
  assert.equal(paragraphs({ words: null, diarized_transcript: { entries: [turn("0", "One.", 0, 1), turn("0", " ", 1, 2)] } }).length, 1);
  assert.deepEqual(paragraphs({}), []);
});

test("batches keep every paragraph, in order, even one over the limit", () => {
  const texts = ["aaaa", "bbbb", "c".repeat(20), "d"];
  assert.deepEqual(batches(texts, 10), [["aaaa", "bbbb"], ["c".repeat(20)], ["d"]]);
  assert.deepEqual(batches([], 10), []);
});

test("events that point at no paragraph are dropped", () => {
  const e = (title: string, paragraph: number) => ({ title, dateText: "", place: "", paragraph });
  assert.deepEqual(real([e("kept", 1), e("too far", 2), e("before", -1), e("half", 0.5), e(" ", 0)], ["one", "two"]).map((x) => x.title), ["kept"]);
  assert.deepEqual(real(undefined, ["one"]), []);
  const dated = (dateText: string) => real([{ ...e("kept", 0), dateText }], ["It was 1971."])[0].dateText;
  assert.deepEqual([dated("1971"), dated("in college"), dated("1972")], ["1971", "in college", ""]);
});

test("a paragraph that is empty or still in Hindi is refused", () => {
  assert.equal(inEnglish(" He laughed. "), "He laughed.");
  for (const bad of ["", "...", undefined, "वो बहुत हँसे", "He said हाँ"]) assert.throws(() => inEnglish(bad));
});

test("merged and repeated paragraphs are refused; short ones may differ in length", () => {
  const original = ["क".repeat(100), "ख".repeat(100), "हाँ।"];
  const a = "a".repeat(100), b = "b".repeat(100);
  assert.deepEqual(matched(original, [a, b, "Yes, that is so."]), [a, b, "Yes, that is so."]);
  assert.throws(() => matched(original, [a + b + a, b, "Yes."]), /p0/);
  assert.throws(() => matched(original, [a, a, "Yes."]), /p1/);
  assert.throws(() => matched(original, [a, "b", "Yes."]), /p1/);
});
