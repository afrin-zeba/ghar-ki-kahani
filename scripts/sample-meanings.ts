// Writes lib/sample-meanings.json: what the sample's paragraphs mean, for search in a try-out family (013).
// Run again after changing lib/sample-stories.ts: node --env-file=.env.local scripts/sample-meanings.ts
import { writeFileSync } from "node:fs";
import { families } from "../lib/fixtures.ts";
import { asPassage, embed } from "../lib/sarvam.ts";

const { stories, people } = families.saxena;
const all: Record<string, number[][]> = {};
for (const s of stories) all[s.id] = (await embed(s.segments.map((g) => asPassage(people.find((p) => p.id === s.speakerId)!.familyName, g.textEn)))).map((v) => v.map((x) => Number(x.toFixed(4))));
writeFileSync("lib/sample-meanings.json", JSON.stringify(all) + "\n");
