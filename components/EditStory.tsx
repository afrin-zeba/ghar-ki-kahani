"use client";

import { useRef, useState, type FormEvent } from "react";
import { correctStory, deleteStory } from "@/app/actions";
import type { Family, Story } from "@/lib/types";
import styles from "./EditStory.module.css";
import { useSend } from "./useSend";

export function EditStory({ family, story }: { family: Family; story: Story }) {
  const box = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  const { busy, error, send } = useSend();
  const ready = story.status === "ready";
  if (!ready && !story.mine) return null;

  const voices = [...new Set(story.segments.filter((s) => s.by).map((s) => s.voice!))];
  const people = family.people.map((p) => <option key={p.id} value={p.id}>{p.familyName}</option>);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget), get = (name: string) => String(data.get(name)).trim();
    send(() => correctStory(family.id, story.id, {
      title: get("title"),
      summary: get("summary"),
      teller: get("teller"),
      paragraphs: story.segments.map((s, n) => ({ n, text: get(`text${n}`), text_en: story.language === "English" ? get(`text${n}`) : get(`en${n}`) }))
        .filter((p) => p.text !== story.segments[p.n].text || p.text_en !== story.segments[p.n].textEn),
      voices: Object.fromEntries(voices.map((v) => [v, get(`voice${v}`) || null])),
    }), () => { box.current!.open = false; });
  };
  const remove = () => { if (confirm("Delete this story and its recording? This cannot be undone.")) send(() => deleteStory(family.id, story.id)); };

  return (
    <details ref={box} className={styles.edit} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{ready ? "Correct" : "Delete"}</summary>
      {open && (
        <form onSubmit={save}>
          {ready && (
            <>
              <label className="field">Title<input name="title" required pattern=".*\S.*" title="A title" maxLength={200} defaultValue={story.title} autoComplete="off" /></label>
              <label className="field">Whose story is it?<select name="teller" defaultValue={story.speakerId}>{people}</select></label>
              {voices.map((v) => {
                const said = story.segments.find((s) => s.voice === v)!;
                return <label key={v} className="field">Who says “{said.text.slice(0, 40)}”?<select name={`voice${v}`} defaultValue={said.personId ?? ""}><option value="">Another voice</option>{people}</select></label>;
              })}
              <label className="field">Summary<textarea name="summary" rows={3} maxLength={2000} defaultValue={story.summary} /></label>
              {story.segments.map((s, n) => (
                <fieldset key={n}>
                  <legend>Part {n + 1}{s.by && `, ${s.by}`}</legend>
                  <label className="field">{story.language}<textarea name={`text${n}`} required rows={4} maxLength={30000} defaultValue={s.text} lang={story.lang} /></label>
                  {story.language !== "English" && <label className="field">English<textarea name={`en${n}`} required rows={4} maxLength={60000} defaultValue={s.textEn} /></label>}
                </fieldset>
              ))}
            </>
          )}
          <div className={styles.buttons}>
            {ready && <button className="btn" disabled={busy}>{busy ? "Saving" : "Save"}</button>}
            {story.mine && <button type="button" className="btn quiet" disabled={busy} onClick={remove}>Delete this story</button>}
          </div>
          {ready && !story.mine && <p className="muted">Only the person who recorded or told this story can delete it.</p>}
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </details>
  );
}
