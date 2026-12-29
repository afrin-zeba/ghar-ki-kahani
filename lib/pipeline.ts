import "server-only";
import { asPassage, batches, Busy, createTranscription, describe, embed, Hopeless, readTranscription, Refused, retell, startTranscription, tidy, translate } from "./sarvam";
import { strays, withoutFillers } from "./chapters";
import { supabase } from "./supabase";

/** Does one step for one unfinished story in this family. The database hands out the step and saves the result. */
export async function advance(family: string): Promise<{ changed: boolean; more: boolean; again: boolean }> {
  const nothing = { changed: false, more: false, again: false };
  if (!process.env.SARVAM_API_KEY) return nothing; // recordings are kept, and wait
  const db = await supabase();
  const claim = await db.rpc("claim_step", { family });
  if (claim.error) throw new Error(claim.error.message);
  const { story, changed, more } = claim.data as { story: { id: string; status: string; job: string | null } | null; changed: boolean; more: boolean };
  if (!story) {
    const wrote = await write(family); // someone may be waiting to read it
    const next = wrote.again ? wrote : await prepare(family);
    return { changed: changed || wrote.changed || next.changed, more: more || wrote.more || next.more, again: next.again };
  }
  const save = async (result: object) => {
    const { error } = await db.rpc("save_step", { story: story.id, result });
    if (error) throw new Error(error.message);
  };
  try {
    if (story.status === "transcribing") {
      let { job } = story;
      const heard = job ? await readTranscription(job) : "unstarted";
      if (heard === "unstarted") {
        if (!job) {
          const people = await db.from("people").select("name, family_name").eq("family_id", family);
          job = await createTranscription([...new Set((people.data ?? []).flatMap((p) => [p.family_name, p.name]))]);
          await save({ job });
        }
        const audio = await db.storage.from("stories").download(`${family}/${story.id}`);
        if (audio.error) throw new Error(audio.error.message);
        await startTranscription(job, audio.data, `story${ending(audio.data.type)}`);
        await save({ wait: true });
        return { changed, more: true, again: false };
      }
      await save(heard ?? { wait: true });
      return { changed: changed || !!heard, more: true, again: !!heard };
    }
    const { data, error } = await db.from("segments").select("n, text, text_en").eq("story_id", story.id).order("n");
    if (error) throw new Error(error.message);
    const left = data.filter((s) => s.text_en === null);
    if (left.length) {
      const group = left.slice(0, batches(left.map((s) => s.text))[0].length);
      const english = await translate(group.map((s) => s.text));
      await save({ english: group.map((s, i) => ({ n: s.n, text: english[i] })) });
      return { changed, more: true, again: true };
    }
    const { title, summary, events } = await describe(data.map((s) => s.text_en!));
    await save({ title, summary, events });
    return { changed: true, more: true, again: true };
  } catch (e) {
    console.error("story step:", story.status, (e as Error).message);
    await save(e instanceof Busy ? { wait: true } : { failed: e instanceof Hopeless });
    return { changed: e instanceof Hopeless, more: true, again: false };
  }
}

type Said = { n: number; text: string; teller: boolean; mark: string };

/** Tells some paragraphs of a recording as a story. A part that Sarvam cannot tell without adding or losing something is only tidied, or else keeps the translated words. */
const tooBusy = async (db: Awaited<ReturnType<typeof supabase>>, story: string, telling: boolean, changed = false) => {
  const { error } = await db.rpc("too_busy", { story, telling });
  if (error) console.error("too busy:", error.message);
  return { changed, more: true, again: false };
};

async function write(family: string) {
  const db = await supabase();
  const claim = await db.rpc("claim_chapter", { family });
  if (claim.error) throw new Error(claim.error.message);
  const { story, lines, said, first, changed, more } = claim.data as { story: string | null; lines: Said[]; said: string[]; first: number | null; changed: boolean; more: boolean };
  if (!story) return { changed, more, again: false };
  const orElse = <T,>(other: () => T) => (e: unknown) => { if (e instanceof Refused) return other(); throw e; };
  const all = await db.from("segments").select("n, voice, person_id, text_en").eq("story_id", story).order("n");
  if (all.error) throw new Error(all.error.message);
  const hidden = strays(all.data.map((s) => ({ voice: s.voice, personId: s.person_id, textEn: s.text_en ?? "" })));
  const stray = new Set(all.data.filter((_, i) => hidden[i]).map((s) => s.n));
  const heard = said.filter((_, i) => !hidden[i]);
  const parts: Said[][] = []; // the teller's unbroken runs, which a stray voice does not break. Other people's words stay as they are
  for (const line of lines) {
    const part = parts.at(-1), who = part?.find((p) => !stray.has(p.n));
    if (part && part.at(-1)!.n === line.n - 1 && (!who || stray.has(line.n) || (who.teller && line.teller))) part.push(line);
    else parts.push([line]);
  }
  let wrote: object[] | null = null;
  try {
    wrote = await Promise.all(parts.map(async (part) => {
      const kept = part.filter((p) => !stray.has(p.n)), texts = kept.map((p) => withoutFillers(p.text)).filter(Boolean);
      return {
        n: part[0].n, upto: part.at(-1)!.n, marks: part.map((p) => p.mark),
        text: !kept.length || !texts.length ? part[0].text // nothing to tell; reading() does not show a stray voice
          : !kept[0].teller ? texts[0] : await retell(texts.join(" "), heard, kept.some((p) => p.n === first))
            .catch(orElse(async () => (await Promise.all(texts.map((text) => tidy(text, heard).catch(orElse(() => text))))).join("\n\n"))),
      };
    }));
  } catch (e) {
    console.error("chapter step:", (e as Error).message);
    if (e instanceof Busy) return tooBusy(db, story, true, changed);
  }
  const { data: done, error } = await db.rpc("save_chapter", { story, lines: wrote });
  if (error) throw new Error(error.message);
  return { changed: changed || (done as boolean), more: true, again: !!wrote };
}

/** Once no story or chapter is waiting, makes some paragraphs of a ready one findable by meaning. */
async function prepare(family: string) {
  const db = await supabase();
  const claim = await db.rpc("claim_passages", { family });
  if (claim.error) throw new Error(claim.error.message);
  const { story, passages, more } = claim.data as { story: string | null; passages: { n: number; text: string; who: string; mark: string }[]; more: boolean };
  if (!story) return { changed: false, more, again: false };
  let made: object[] | null = null;
  try {
    const meanings = await embed(passages.map((p) => asPassage(p.who, p.text)));
    made = passages.map((p, i) => ({ n: p.n, mark: p.mark, meaning: meanings[i] }));
  } catch (e) {
    console.error("search step:", (e as Error).message);
    if (e instanceof Busy) return tooBusy(db, story, false);
  }
  const { data: done, error } = await db.rpc("save_passages", { story, made });
  if (error) throw new Error(error.message);
  return { changed: done as boolean, more: true, again: !!made };
}

/** Sarvam tells formats apart by name. */
export const ending = (type: string) => ({ "audio/mp4": ".m4a", "audio/x-m4a": ".m4a", "audio/webm": ".webm", "audio/ogg": ".ogg", "audio/mpeg": ".mp3", "audio/wav": ".wav", "audio/x-wav": ".wav", "audio/aac": ".aac", "audio/flac": ".flac", "audio/amr": ".amr" })[type.split(";")[0]] ?? ".m4a";
