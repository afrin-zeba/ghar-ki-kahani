// Runs recordings through Sarvam and writes private/results.html to judge by ear. See specs/002-voice-test.md
//   node --env-file=.env.local scripts/sarvam-test.ts [folder] [file…]
// The folder defaults to the computer-voice samples. Never send a real recording without the owner's yes.
// Optional in the folder: names.txt (names and places to spell right) and searches.txt, one per line.
import { mkdirSync, readdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { asPassage, asSearch, createTranscription, describe, embed, pace, readTranscription, startTranscription, translate, type Spoken } from "../lib/sarvam.ts";

pace.patient = true;
const TYPES: Record<string, string> = { ".m4a": "audio/mp4", ".mp4": "audio/mp4", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".webm": "audio/webm", ".ogg": "audio/ogg", ".opus": "audio/ogg", ".aac": "audio/aac" };
const [folder = "public/sample", ...only] = process.argv.slice(2);
const files = readdirSync(folder).filter((f) => extname(f).toLowerCase() in TYPES && (!only.length || only.includes(f)));
const lines = (name: string) => existsSync(join(folder, name)) ? readFileSync(join(folder, name), "utf8").split("\n").map((l) => l.trim()).filter(Boolean) : [];
const names = lines("names.txt");
const searches = folder === "public/sample" ? ["first salary", "pehli tankhwah se kya kharida", "stealing mangoes", "radio kab sunte the", "lending money to a friend", "shaadi ki baarish"] : lines("searches.txt");
const saved = join("private", "transcripts");
mkdirSync(saved, { recursive: true });

// Count tokens for the cost line without teaching lib/sarvam.ts about it.
const used = { prompt_tokens: 0, completion_tokens: 0 };
const plainFetch = globalThis.fetch;
globalThis.fetch = async (...a) => {
  const r = await plainFetch(...a);
  if (String(a[0]).endsWith("/v2/chat/completions") && r.ok) {
    const { usage } = await r.clone().json();
    used.prompt_tokens += usage.prompt_tokens;
    used.completion_tokens += usage.completion_tokens;
  }
  return r;
};

/** The other translator, only to compare. */
async function sarvamTranslate(text: string, language: string) {
  const r = await fetch("https://api.sarvam.ai/translate", {
    method: "POST",
    headers: { "api-subscription-key": process.env.SARVAM_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ input: text, source_language_code: language, target_language_code: "en-IN", model: "sarvam-translate:v1" }),
  });
  return r.ok ? String((await r.json()).translated_text) : `(failed: ${r.status})`;
}

type Result = { file: string; language: string; spoken: Spoken[]; english: string[]; other: string[]; vectors: number[][]; seconds: number } & Awaited<ReturnType<typeof describe>>;
const results: Result[] = [], failed: { file: string; why: string }[] = [];

async function run(file: string) {
  const began = Date.now();
  try {
    // A transcript already paid for is kept, so changing a prompt costs nothing extra.
    const kept = join(saved, `${file}.json`);
    let heard: { language: string; spoken: Spoken[] } | null = existsSync(kept) ? JSON.parse(readFileSync(kept, "utf8")) : null;
    if (!heard) {
      const job = await createTranscription(names);
      await startTranscription(job, new Blob([readFileSync(join(folder, file))], { type: TYPES[extname(file).toLowerCase()] }), file);
      while (!heard) {
        if (Date.now() - began > 10 * 60_000) throw new Error("No transcript after 10 minutes");
        await new Promise((done) => setTimeout(done, 5000));
        const got = await readTranscription(job);
        if (got !== "unstarted") heard = got;
      }
      writeFileSync(kept, JSON.stringify(heard, null, 2));
    }
    const texts = heard.spoken.map((p) => p.text);
    if (!texts.length) throw new Error("No speech was heard");
    const english = await translate(texts);
    const [about, vectors, other] = await Promise.all([describe(english), embed(english.map((e) => asPassage("", e))), Promise.all(texts.map((t) => sarvamTranslate(t, heard.language)))]);
    results.push({ file, ...heard, english, other, vectors, seconds: Math.round((Date.now() - began) / 1000), ...about });
    console.log(`${file}: ${heard.language}, ${texts.length} paragraphs, ${results.at(-1)!.seconds}s`);
  } catch (e) {
    failed.push({ file, why: (e as Error).message });
    console.log(`${file}: FAILED, ${(e as Error).message}`);
  }
}
// Three at a time: Sarvam allows 20 batch calls a minute.
const waiting = [...files];
await Promise.all([1, 2, 3].map(async () => { for (let f; (f = waiting.shift());) await run(f); }));
results.sort((a, b) => a.file.localeCompare(b.file));

const all = results.flatMap((r) => r.spoken.map((p, i) => ({ file: r.file, text: p.text, english: r.english[i], vector: r.vectors[i] })));
const asked = searches.length && all.length ? await embed((await translate(searches)).map(asSearch)) : [];
const found = asked.map((q, i) => ({ search: searches[i], top: all.map((p) => ({ ...p, score: p.vector.reduce((sum, v, k) => sum + v * q[k], 0) })).sort((a, b) => b.score - a.score).slice(0, 3) }));

const minutes = results.reduce((sum, r) => sum + r.spoken.at(-1)!.end / 60, 0);
const cost = minutes * 0.59 + (used.prompt_tokens * 10 + used.completion_tokens * 25) / 1e6; // prices of 26 Dec 2026, before GST
const h = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

writeFileSync("private/results.html", `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Sarvam results</title>
<style>body{max-width:1100px;margin:40px auto;padding:0 20px;font:17px/1.55 system-ui;color:#2a1a13;background:#faf5ea}section{margin:44px 0;padding-top:24px;border-top:2px solid #d9c7a4}audio{width:100%;margin:10px 0}table{width:100%;border-collapse:collapse}th,td{padding:10px;text-align:left;vertical-align:top;border-top:1px solid #e3d5b8}th{font-size:14px}td:first-child{white-space:nowrap}button{font:inherit;cursor:pointer}small,.quiet{color:#6d5747}</style>
<h1>What Sarvam heard</h1>
<p>${results.length} recordings, ${minutes.toFixed(1)} minutes of speech, about ₹${cost.toFixed(2)} before tax. Tap a time to hear that part.</p>
${failed.map((f) => `<p><b>${h(f.file)} failed:</b> ${h(f.why)}</p>`).join("")}
${results.map((r) => `<section><h2>${h(r.title)}</h2><p>${h(r.summary)}</p><small>${h(r.file)}, ${h(r.language)}, ready in ${r.seconds} seconds</small>
<audio controls preload="metadata" src="${h(encodeURI(relative("private", join(folder, r.file))))}"></audio>
<table><tr><th>Time</th><th>Speaker</th><th>Heard</th><th>English (Sarvam 105B)</th><th class="quiet">English (Sarvam Translate)</th></tr>
${r.spoken.map((p, i) => `<tr><td><button data-at="${p.start}">${clock(p.start)}</button></td><td>${Number(p.speaker) + 1}</td><td>${h(p.text)}</td><td>${h(r.english[i])}</td><td class="quiet">${h(r.other[i])}</td></tr>`).join("")}</table>
<h3>Events</h3>${r.events.length ? `<ul>${r.events.map((e) => `<li>${h(e.title)}${e.dateText && `, ${h(e.dateText)}`}${e.place && `, ${h(e.place)}`} <small>(from ${clock(r.spoken[e.paragraph].start)})</small></li>`).join("")}</ul>` : "<p>None</p>"}${r.dropped ? `<p>${r.dropped} dropped: they pointed at no paragraph.</p>` : ""}</section>`).join("")}
<section><h2>Searches</h2>${found.map((f) => `<h3>${h(f.search)}</h3><ol>${f.top.map((t) => `<li>${h(t.english)} <small>${h(t.file)}, ${t.score.toFixed(2)}</small></li>`).join("")}</ol>`).join("") || "<p>None. Add searches.txt to the folder.</p>"}</section>
<script>document.onclick=(e)=>{const at=e.target.dataset?.at;if(at===undefined)return;const a=e.target.closest("section").querySelector("audio");a.currentTime=at;a.play()}</script></html>`);
console.log(`${results.length} done, ${failed.length} failed, about ₹${cost.toFixed(2)}. Open private/results.html`);
if (failed.length) process.exitCode = 1;
