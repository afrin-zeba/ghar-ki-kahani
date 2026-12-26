import "server-only";
import { batches, createTranscription, describe, Hopeless, readTranscription, startTranscription, translate } from "./sarvam";
import { supabase } from "./supabase";

/** Does one step for one unfinished story in this family. The database hands out the step and saves the result. */
export async function advance(family: string): Promise<{ changed: boolean; more: boolean; again: boolean }> {
  const nothing = { changed: false, more: false, again: false };
  if (!process.env.SARVAM_API_KEY) return nothing; // recordings are kept, and wait
  const db = await supabase();
  const claim = await db.rpc("claim_step", { family });
  if (claim.error) throw new Error(claim.error.message);
  const { story, changed, more } = claim.data as { story: { id: string; status: string; job: string | null } | null; changed: boolean; more: boolean };
  if (!story) return { changed, more, again: false };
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
    await save({ failed: e instanceof Hopeless });
    return { changed: e instanceof Hopeless, more: true, again: false };
  }
}

/** Sarvam tells formats apart by name. */
export const ending = (type: string) => ({ "audio/mp4": ".m4a", "audio/x-m4a": ".m4a", "audio/webm": ".webm", "audio/ogg": ".ogg", "audio/mpeg": ".mp3", "audio/wav": ".wav", "audio/x-wav": ".wav", "audio/aac": ".aac", "audio/flac": ".flac", "audio/amr": ".amr" })[type.split(";")[0]] ?? ".m4a";
