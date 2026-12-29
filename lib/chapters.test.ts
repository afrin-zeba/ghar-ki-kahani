import assert from "node:assert/strict";
import { test } from "node:test";
import { checked, inOrder, pages, reading, retold, strays, withoutFillers } from "./chapters.ts";

const spoken = "So, so my first salary, it was, it was 900 rupees. In Lucknow. I bought a saree for Maa, green, and seven days she scolded me.";
const story = [spoken, "Neha", "And what did she say?"];
const good = "My first salary was 900 rupees, in Lucknow. I bought a green saree for Maa, and she scolded me for seven days.";
const refused = (text: unknown, why: RegExp, said = spoken) => assert.throws(() => checked(text, said, [...story, said]), why);

test("a tidied paragraph passes, also when a name comes from elsewhere in the story", () => {
  assert.equal(checked(` ${good} `, spoken, story), good);
  assert.ok(checked(good.replace("seven", "7"), spoken, story));
  assert.ok(checked(good.replace("green saree", "saree, Neha, a green one,"), spoken, story));
});

test("an added name is refused, also at the start of a sentence", () => {
  refused(`${good} Ramesh was happy.`, /Ramesh/);
  refused(`${good} She told Ramesh.`, /Ramesh/);
  refused(good.replace("Lucknow", "Kanpur"), /Kanpur/);
});

test("an added or changed number is refused, in digits or words", () => {
  refused(good.replace("900", "950"), /950/);
  refused(good.replace("seven", "eight"), /eight/);
  refused(`${good} It was 1987.`, /1987/);
});

test("doubt stays doubt", () => {
  const unsure = "It was, I think it was 1971, when we came to Kanpur.";
  refused("It was 1971 when we came to Kanpur.", /certain/, unsure);
  assert.ok(checked("I think it was 1971 when we came to Kanpur.", unsure, [unsure]));
  refused("It cost nine rupees.", /about nine/, "It cost about nine rupees.");
  refused("It was 1971 when we came, two or maybe three of us.", /I think/, "It was 1971, I think, when we came. We were two, maybe three.");
  assert.ok(checked("What can I say of food? We ate.", "What to say about food, we ate.", []));
});

test("empty, cut, padded and copied paragraphs are refused", () => {
  refused(undefined, /empty/);
  refused("I bought a saree.", /left out/);
  refused(`${good} She was so proud of me, and all of us in the house were happy and laughed about it for a long time.`, /longer/);
  refused("Then it was, it was late.", /copied/, "Then it was, it was late.");
  assert.ok(checked("Yes, that is so.", "Yes, that is so.", []));
});

test("chapters go by year, then by when they were told", () => {
  assert.deepEqual(inOrder([{ at: "2026-02", k: 1 }, { at: "2026-01", k: 2 }, { year: 1971, at: "2026-03", k: 3 }, { year: 1953, at: "2026-04", k: 4 }]).map((c) => c.k), [4, 3, 2, 1]);
});

const told = "I like trains. We went to Wardha, for the wedding, I think 1968. And the train, it started, and he was, he was still at the tap. Eating guava he came back. I cried.";
const tale = ["It was 1968, I think, and we went to Wardha for the wedding.", "The train started while he was still at the tap. I was crying.", "Then he came back, eating guava."];
test("a story passes, and one that adds a feeling or a reason, or still stumbles, is refused", () => {
  assert.equal(retold(tale, told, [told]), tale.join("\n\n"));
  assert.ok(retold([...tale, "I liked trains."], told, [told]));
  const no = (last: string, why: RegExp) => assert.throws(() => retold([...tale.slice(0, 2), last], told, [told]), why);
  no("Then he came back, and I was filled with gratitude.", /gratitude/);
  no("Then he came back, because the guard helped him.", /guard, helped/);
  no("Then he came back, eating guava, and I was happy.", /happy/);
  no("Then he came back, eating guava, and I thought it was a story.", /thought/);
  no("Then he, he came back, eating guava.", /he, he/);
  no("Then Ramesh came back, eating guava.", /Ramesh/);
  no("Then he came back, eating guava, and he said, 'strangers came.'", /strangers/);
  const well = "We had a well. My brother ran. It was a frog.";
  assert.ok(retold(["It rained all night."], "So, um, it rained all night.", ["It rained all night."]));
  assert.throws(() => retold(["We had a well.", "My brother ran."], well, [well]), /the end is missing/);
  assert.throws(() => retold([tale.join(" ").repeat(5)], told.repeat(5), [told]), /too long/);
  assert.throws(() => retold("text", told, [told]), /missing/);
});

test("the story replaces the words it covers, and the rest stay as translated", () => {
  const said = ["a", "b", "c", "d"].map((textEn, n) => ({ start: n, end: n, text: "", textEn, by: n === 2 ? "Bhai" : undefined }));
  assert.deepEqual(reading(said, [{ n: 0, upto: 1, text: "A.\n\nB." }]).map((p) => [p.by, p.text]), [[undefined, "A."], [undefined, "B."], ["Bhai", "c"], [undefined, "d"]]);
});

test("pages lose nothing, hold little enough to fit, and keep short paragraphs together", () => {
  const long = [{ text: "One two three four. ".repeat(60).trim() }, { text: "'Where?' he asked.", by: "Bhai" }, { text: "word ".repeat(400).trim() }, { text: "x".repeat(900) }];
  const out = pages(long);
  assert.equal(out.flat().map((p) => p.text).join("").replace(/\s/g, ""), long.map((p) => p.text).join("").replace(/\s/g, ""));
  assert.ok(out.every((page) => page.reduce((sum, p) => sum + p.text.length, 0) <= 12 * 31 + 5));
  assert.equal(out.flat().filter((p) => p.by).length, 1);
  assert.equal(pages([{ text: "Yes." }, { text: "No." }]).length, 1);
});

test("fillers go, and questions, doubts and names stay", () => {
  const cut = (text: string, left: string) => assert.equal(withoutFillers(text), left);
  cut("What do you call it? She bought a green saree.", "She bought a green saree.");
  cut("What do you call it, she bought a green saree.", "She bought a green saree.");
  cut("It was, what do you call it, 120 rupees. I mean, I gave it all to my mother.", "It was 120 rupees. I gave it all to my mother.");
  cut("Um, you know, he left, um.", "He left.");
  cut("What is that called?", "");
  for (const same of ["What do you call it in Tamil? I think it was adhirasam.", "You know my brother.", "I mean it.", "Maybe, I think, it was 1968.", "'What do you call it?' he asked."]) cut(same, same);
});

test("a voice that hardly spoke is not in the story, unless it is named or the teller's", () => {
  const said = [["b", "Amma."], ["a", "It rained."], ["b", "Hello."], ["a", "We ran."]].map(([voice, textEn], n) => ({ start: n, end: n, text: "", textEn, voice, personId: voice === "a" ? "dadi" : undefined as string | undefined, by: voice === "b" ? "Another voice" : undefined }));
  assert.deepEqual(strays(said), [true, false, true, false]);
  assert.deepEqual(reading(said, []).map((p) => p.text), ["It rained.", "We ran."]);
  assert.deepEqual(reading(said, [{ n: 0, upto: 3, text: "It rained.\n\nWe ran." }]), [{ text: "It rained.", by: undefined }, { text: "We ran.", by: undefined }]);
  assert.deepEqual(reading(said, [{ n: 0, upto: 0, text: "Amma." }]).map((p) => p.text), ["It rained.", "We ran."]);
  assert.deepEqual(strays(said.map((s) => ({ ...s, personId: s.personId ?? "bhai" }))), [false, false, false, false]);
  assert.deepEqual(strays([{ voice: "a", personId: "dadi", textEn: "Hi" }, { voice: "b", textEn: "one two three four five six seven eight nine ten" }]), [false, false]);
});
