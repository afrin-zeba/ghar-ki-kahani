// Every Sarvam call. Server only: the key must never reach the browser.
import { checked, retold } from "./chapters.ts";

export type Spoken = { speaker: string; start: number; end: number; text: string };
export type Found = { title: string; dateText: string; place: string; paragraph: number };

/** Netlify ends a request after 30 seconds, and the website's steps are tried again anyway. A script can wait out a busy Sarvam. */
export const pace = { patient: false };

/** Too many calls this minute, for the whole account. Nothing is wrong with what was sent. */
export class Busy extends Error {}

const api = async (path: string, body?: unknown) => {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`https://api.sarvam.ai${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY!, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(pace.patient ? 50_000 : 24_000),
    });
    if (r.ok) return r.json();
    const reason = `Sarvam ${path} replied ${r.status}: ${(await r.text()).slice(0, 300)}`;
    if (!pace.patient || attempt === 3 || (r.status !== 429 && r.status < 500)) throw r.status === 429 ? new Busy(reason) : new Error(reason);
    await new Promise((done) => setTimeout(done, attempt * 15_000)); // batch calls are limited per minute
  }
};

const JOB = "/speech-to-text/job/v1";

/** Returns a job id. Save it before starting the job: transcribing is paid for once per job. */
export async function createTranscription(names: string[] = []): Promise<string> {
  const { job_id } = await api(JOB, {
    job_parameters: { model: "saaras:v4", mode: "transcribe", language_code: "unknown", with_diarization: true, timestamp_granularity: "word", ...(names.length && { keyterms: names.slice(0, 50) }) },
  });
  return job_id;
}

/** Hands the audio over and starts the job. */
export async function startTranscription(job_id: string, audio: Blob, name: string): Promise<void> {
  const { upload_urls } = await api(`${JOB}/upload-files`, { job_id, files: [name] });
  const put = await fetch(upload_urls[name].file_url, { method: "PUT", body: audio, headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": audio.type } });
  if (!put.ok) throw new Error(`Sarvam upload replied ${put.status}`);
  await api(`${JOB}/${job_id}/start`, {});
}

/** This recording cannot be transcribed, however often it is tried. */
export class Hopeless extends Error {}

/** The transcript, or null while Sarvam is still working, or "unstarted" when the job never got its audio. */
export async function readTranscription(job_id: string): Promise<{ language: string; spoken: Spoken[] } | "unstarted" | null> {
  const job = await api(`${JOB}/${job_id}/status`);
  if (job.job_state === "Accepted") return "unstarted";
  if (job.job_state !== "Completed" && job.job_state !== "Failed") return null;
  const file = job.job_details?.[0];
  const output = file?.outputs?.[0]?.file_name;
  if (file?.state !== "Success" || !output) throw new Hopeless(`Sarvam could not transcribe this: ${file?.error_message || job.error_message || job.job_state}`);
  const { download_urls } = await api(`${JOB}/download-files`, { job_id, files: [output] });
  const got = await fetch(download_urls[output].file_url);
  if (!got.ok) throw new Error(`Sarvam download replied ${got.status}`);
  const raw = await got.json();
  return { language: raw.language_code, spoken: paragraphs(raw) };
}

type Raw = {
  words?: { text: string; start: number; end: number }[] | null;
  diarized_transcript?: { entries: { transcript: string; start_time_seconds: number; end_time_seconds: number; speaker_id: string }[] } | null;
};

/** Sarvam returns one block per speaker, often a whole story long. Word times let us cut it into paragraphs. */
export function paragraphs({ words, diarized_transcript }: Raw): Spoken[] {
  const turns = (diarized_transcript?.entries ?? []).map((e) => ({ speaker: e.speaker_id, start: e.start_time_seconds, end: e.end_time_seconds, text: e.transcript.trim() }));
  if (!words?.length) return turns.filter((t) => t.text);
  const out: Spoken[] = [];
  for (const { text, start, end } of words) {
    const middle = (start + end) / 2;
    const speaker = (turns.find((t) => t.start <= middle && middle <= t.end) ?? turns.findLast((t) => t.start <= middle) ?? turns[0])?.speaker ?? "0";
    const last = out.at(-1);
    const full = last && ((last.text.length >= 90 && /[।.?!॥۔]["'”’]?$/.test(last.text)) || last.text.length > 320);
    if (last && last.speaker === speaker && !full) {
      last.text += ` ${text}`;
      last.end = end;
    } else out.push({ speaker, start, end, text });
  }
  return out;
}

/** Sarvam answered, but no reply passed the check. */
export class Refused extends Error {}

/**
 * Asks Sarvam 105B for JSON and checks the reply, asking again if it is wrong.
 * Plain JSON mode on purpose: strict schemas made it merge paragraphs, drop sentences and copy the Hindi back (see spec 002).
 */
async function ask<T>(system: string, input: string, check: (reply: any) => T, language = "English", examples: [string, string][] = []): Promise<T> {
  const asked = (said: string) => ({ role: "user", content: `Reply in ${language}.\n${said}` });
  const messages = [{ role: "system", content: system }, ...examples.flatMap(([said, reply]) => [asked(said), { role: "assistant", content: reply }]), asked(input)];
  const began = Date.now();
  for (let attempt = 1; ; attempt++) {
    const { choices } = await api("/v2/chat/completions", {
      model: "sarvam-105b",
      messages,
      temperature: examples.length ? 0.6 : 0.1, // a story needs more life than a translation
      max_tokens: 4096,
      reasoning_effort: null,
      response_format: { type: "json_object" },
    });
    const reply = choices[0].message.content ?? "";
    try {
      return check(JSON.parse(reply));
    } catch (e) {
      const wrong = (e as Error).message;
      if (attempt === (examples.length ? 5 : 3) || (!pace.patient && Date.now() - began > 12_000)) throw new Refused(`Sarvam's reply was unusable: ${wrong}`);
      if (examples.length) { messages[messages.length - 1] = asked(`${input}\nAn earlier try was refused, because ${wrong}.`); continue; } // shown its own reply, it falls back to copying the speech
      // Asking the same thing again tends to give the same mistake, so say what it was.
      messages.push({ role: "assistant", content: reply }, { role: "user", content: `That is wrong: ${wrong}. Reply again with exactly the JSON asked for, in ${language}.` });
    }
  }
}

/** English text, or an error if it is missing or still in an Indian or Urdu script. */
export function inEnglish(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (/[\u0600-\u06ff\u0900-\u0dff\u1c50-\u1c7f\uabc0-\uabff]/.test(text)) throw new Error("a paragraph was not translated into English");
  if (!/[a-z0-9]/i.test(text)) throw new Error("a paragraph came back empty");
  return text;
}

/** Text in one script only, or an error if it is missing or any letter is from another. */
export function inScript(script: RegExp, value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) throw new Error("a question came back empty");
  if (!letters.every((l) => script.test(l))) throw new Error("a question has letters from another script");
  return text;
}

/** Refuses paragraphs that were merged, repeated or cut: each English one should be about as long as its original. */
export function matched(original: string[], english: string[]): string[] {
  english.forEach((e, i) => {
    const ratio = e.length / original[i].length;
    if (original[i].length > 40 && (ratio < 0.5 || ratio > 2.2)) throw new Error(`paragraph p${i} does not match its original in length`);
    if (original[i].length > 40 && english.indexOf(e) !== i) throw new Error(`paragraph p${i} repeats an earlier one`);
  });
  return english;
}

/** Groups of paragraphs small enough that the English fits in one reply. */
export function batches(texts: string[], limit = 2500): string[][] {
  const out: string[][] = [];
  let size = limit;
  for (const t of texts) {
    if (size + t.length > limit) { out.push([]); size = 0; }
    out.at(-1)!.push(t);
    size += t.length;
  }
  return out;
}

/** One English paragraph for each original paragraph. Also use it on a search before embed(), which finds more in Hinglish. */
export async function translate(texts: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const batch of batches(texts)) {
    out.push(...await ask(
      "Translate a family member's spoken story into plain, natural English. Keep their meaning and way of speaking. Translate every sentence. Add nothing, explain nothing. It may be in any Indian language, in its own script or in Roman letters, such as 'ghar kab aaye', which is 'when did you come home'. The input is JSON. Reply with JSON holding the same keys, each with the English of that key's text only.",
      JSON.stringify(Object.fromEntries(batch.map((t, i) => [`p${i}`, t]))),
      (reply) => matched(batch, batch.map((_, i) => inEnglish(reply[`p${i}`]))),
    ));
  }
  return out;
}

/** The weekly questions, from English. Used once by scripts/translate-questions.ts, never by the website. One at a time: given all of them, Sarvam copies the English back. */
export const translateInto = (language: string, script: RegExp, texts: string[]): Promise<string[]> =>
  Promise.all(texts.map((english) => ask(
    `Translate a question that a family asks its elders from English into ${language}. Write simple, warm, everyday ${language}, as people speak at home, in the respectful form used for elders. Write only in the ${language} script, also for borrowed words such as TV. Ask exactly what the English asks. Add nothing, explain nothing. Reply with this JSON and nothing else: {"translation": "the question in ${language}"}`,
    `Translate into ${language}: ${english}`,
    (reply) => matched([english], [inScript(script, reply.translation)])[0],
    language,
  )));

/** Title, summary and events, all from what was said. `dropped` counts events that pointed at nothing. */
export async function describe(english: string[]) {
  return ask(
    `You label a family member's spoken story for a family album. Use only what is said in it. The speaker is talking to a younger relative, so "your grandfather" is the listener's grandfather and the speaker's own husband or relative: write "the listener's grandfather", never "the speaker's grandfather". The input is its numbered paragraphs. Reply with this JSON and nothing else:
{"title": at most 8 words, plain and specific, "summary": one or two sentences, "events": [{"title": at most 8 words, "dateText": when, "place": where, "paragraph": the number of the paragraph that says so}]}
events are only moments worth a place on a family timeline, such as a first job, a journey, a wedding, a move. At most 3, and an empty list is fine. Habits, jokes and small details are not events.
dateText is as vague as the speaker was, such as "in college". Use "" for a date or place they did not say. Never work out or guess a year, place or name.`,
    english.map((e, i) => `Paragraph ${i}: ${e}`).join("\n"),
    (reply) => {
      const events = real(reply.events, english);
      return { title: inEnglish(reply.title), summary: inEnglish(reply.summary), events, dropped: (reply.events?.length ?? 0) - events.length };
    },
  );
}

/** Never invent: an event must point at a paragraph that exists, and a year in its date must have been said. */
export const real = (events: Found[] | undefined, english: string[]) =>
  (Array.isArray(events) ? events : []).filter((e) => typeof e.title === "string" && e.title.trim() && Number.isInteger(e.paragraph) && e.paragraph >= 0 && e.paragraph < english.length)
    .map((e) => ({ title: e.title.trim(), dateText: (String(e.dateText ?? "").match(/\d{4}/g) ?? []).every((y) => english.some((p) => p.includes(y))) ? String(e.dateText ?? "") : "", place: String(e.place ?? ""), paragraph: e.paragraph }));

// How a story should sound. Sarvam learns this from examples more than from being told. They are made up.
export const TOLD: [string, string[]][] = [
  ["We had one, one cycle only, for the whole house. My father he used to take it, for the office. Then it got stolen, from the market, it got stolen. Papa, he did not shout, he did not say anything, he just, he walked to office, daily, he walked, one year maybe. And then, on Diwali it was, my brothers and me, we had saved, we gave him a new cycle. He cried. First time I saw him, that he cried, first time.", [
    "We had one cycle in our house. One, for all of us, and every day it was Papa who took it to the office.",
    "Then one day, in the market, it was stolen.",
    "Now, Papa did not shout. He did not say anything at all. He just walked. He walked to the office that day, and the day after that, and he kept on walking for a year, maybe, and all that while my brothers and I were saving.",
    "And then it was Diwali, and we gave him a new cycle.",
    "Papa, who had not said one word when the old one was stolen, cried.",
    "It was the first time I ever saw him cry.",
  ]],
  ["My nani, she had, she had a tin box, under the bed. Nobody was allowed, nobody could open. We thought, children we were, we thought there is gold. When she died we opened it, my mother opened it. All our letters it was. From school, from hostel, everything. Even one where I had written only send money.", [
    "Under my nani's bed there was a tin box, and there was one rule about it: nobody was allowed to open it.",
    "Now, we were children, so what do you think we decided was inside? Gold, of course.",
    "But the box stayed closed, and it was only when Nani died that my mother opened it.",
    "There was no gold. There were letters, and they were ours, the ones from school, the ones from the hostel, every one of them.",
    "Even mine was there, the one where I had written only, 'Send money.'",
  ]],
  ["Papa bought scooter, but driving he did not know. First day only, he went, I mean, he went into the wall, of the sweet shop. The shopkeeper came out, he said, you could have used the door. Then he gave two laddoos. After that always, always sweets from there only.", [
    "The day Papa bought a scooter, there was just one problem. He did not know how to drive it.",
    "That did not stop him. On the very first day off he went, and he did not get far. There was a sweet shop, and into its wall went Papa.",
    "Out came the shopkeeper. And what did he say? 'You could have used the door.' And then he gave him two laddoos.",
    "From that day on our sweets came from that shop, and from no other.",
  ]],
];

/**
 * What someone told, as a story. `spoken` is one unbroken run of their paragraphs, `story` is everything said in the recording, and `begins` is false for a later part.
 * Told in one go on purpose: listing what happened first and writing from that brought the stumbling back (see spec 010).
 */
export const retell = (spoken: string, story: string[], begins: boolean): Promise<string> =>
  ask(
    `You are a storyteller who writes family storybooks. An elder has spoken a memory aloud. Their words are only your notes: when people talk they repeat, correct and interrupt themselves. Understand what happened, then tell it as a story in the elder's own "I", so that the reader is there and wants to know what happens next.
Build it like a story:
- ${begins ? "Set the scene first: where we are, who is there, how things were then. Use what the elder said about the place, the people and the habits, even if they said it later." : "This part continues a story that has already begun, so go straight on. Do not introduce it again."}
- Take your time. One thing leads to the next, joined the way a storyteller joins them: "and then", "while", "because", "but", "so".
- Let most sentences flow, two or three to a paragraph. A list of short, flat sentences is not a story. Keep the short sentence for the moment that matters.
- Build up. Do not give away how it ends. Before the turn, stop on what is at stake.
- Several short paragraphs. The turn gets one of its own.
- What people said is dialogue, in single quotation marks.
- End where the elder ends.
The voice is lively and warm, like someone telling it across the table: "Now, ...", "And then one day ...", "But ...". If it is funny, let it be funny. A small memory stays small.
Use only what they said. Never add a name, place, date, number, person, event, object, reason, weather, sound, smell or spoken word. If they gave no time or place, give none. Never say what anybody felt, thought or meant unless the elder said it. No lesson, no wise or poetic remark, nothing sentimental. Leave out nothing that happened. Say each thing once. Keep doubts such as "I think" and "maybe". Call people exactly what the elder calls them.

Reply with this JSON and nothing else: {"paragraphs": [the paragraphs]}`,
    `Spoken: ${JSON.stringify(spoken)}`,
    (reply) => retold(reply.paragraphs, spoken, story),
    "English",
    TOLD.map(([spoken, paragraphs]) => [`Spoken: ${JSON.stringify(spoken)}`, JSON.stringify({ paragraphs })]),
  );

/** One spoken paragraph as it reads when a story is refused. `story` is everything said in it, to check names and numbers against. One at a time: given several, Sarvam copies them back. */
export const tidy = (spoken: string, story: string[]): Promise<string> =>
  ask(
    `You edit speech into clean written English for a family's printed book. Delete false starts, repeated words, corrections of oneself and fillers such as "so", "um", "you know", "I mean", "how to say". Fix the grammar and join broken sentences. Keep the speaker's "I", their own words, every fact, feeling and joke, in the same order. Keep words of doubt such as "I think" and "maybe". Never add a name, date, place, number, feeling or explanation.
Example. Spoken: "So, I was, I was in school, na, in Meerut only, I think 1960. And my bag, my bag it was so heavy, so heavy. The teacher, she said, um, leave it, leave it here." Written: "I was in school in Meerut, I think in 1960. My bag was so heavy. The teacher said, leave it here."
Reply with this JSON and nothing else: {"written": "the clean text"}`,
    `Spoken: ${JSON.stringify(spoken)}\nWritten:`,
    (reply) => checked(reply.written, spoken, story),
  );

/** How the model wants each kind of text. The speaker and the English found more than the original words did (see spec 007). */
export const asPassage = (who: string, english: string) => `title: ${who || "none"} | text: ${english.slice(0, 6000)}`;
export const asSearch = (words: string) => `task: search result | query: ${words}`;

/** Vectors of length 1, so the dot product of two is how close their meaning is. */
export async function embed(texts: string[]): Promise<number[][]> {
  const { data } = await api("/v2/embeddings", { model: "embeddinggemma-2", input: texts });
  return data.map((d: { embedding: number[] }) => d.embedding);
}
