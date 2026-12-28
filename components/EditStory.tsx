"use client";

import { useRef, useState, type FormEvent } from "react";
import { correctStory, deleteStory } from "@/app/actions";
import type { Family, FamilyEvent, Story } from "@/lib/types";
import styles from "./EditStory.module.css";
import { useSend } from "./useSend";

export function EditStory({ family, story }: { family: Family; story: Story }) {
  const box = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  const { busy, error, send } = useSend();
  const [moments, setMoments] = useState<{ key: number; was?: FamilyEvent }[]>([]);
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
      moments: moments.map(({ key }) => ({ title: get(`what${key}`), date_text: get(`when${key}`), place: get(`where${key}`), segment: Number(get(`part${key}`)), year: get(`year${key}`) })),
      voices: Object.fromEntries(voices.map((v) => [v, get(`voice${v}`) || null])),
    }), () => { box.current!.open = false; });
  };
  const remove = () => { if (confirm("Delete this story and its recording? This cannot be undone.")) send(() => deleteStory(family.id, story.id)); };

  return (
    <details ref={box} className={styles.edit} onToggle={(e) => { setOpen(e.currentTarget.open); setMoments(story.events.map((was, key) => ({ key, was }))); }}>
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
              <h3>Moments</h3>
              <p className="muted">These hang on the family timeline.</p>
              {moments.map(({ key, was }, i) => (
                <fieldset key={key}>
                  <legend>Moment {i + 1}</legend>
                  <label className="field">What happened<input name={`what${key}`} required pattern=".*\S.*" title="A few words" maxLength={200} defaultValue={was?.title} autoComplete="off" /></label>
                  <label className="field">When, as it was said<input name={`when${key}`} maxLength={200} defaultValue={was?.dateText} placeholder="Leave empty if nobody said" autoComplete="off" /></label>
                  <label className="field">Year, if you know it<input name={`year${key}`} inputMode="numeric" pattern="[0-9]{4}" title="A year, such as 1971" maxLength={4} defaultValue={was?.year} autoComplete="off" /></label>
                  <label className="field">Where<input name={`where${key}`} maxLength={200} defaultValue={was?.place} autoComplete="off" /></label>
                  <label className="field">Told in<select name={`part${key}`} defaultValue={was?.segment ?? 0}>{story.segments.map((s, n) => <option key={n} value={n}>Part {n + 1}: {s.textEn.slice(0, 40)}</option>)}</select></label>
                  <button type="button" className="btn quiet" onClick={() => setMoments((all) => all.filter((m) => m.key !== key))}>Remove this moment</button>
                </fieldset>
              ))}
              {moments.length < 20 && <button type="button" className={`btn quiet ${styles.more}`} onClick={() => setMoments((all) => [...all, { key: Math.max(-1, ...all.map((m) => m.key)) + 1 }])}>Add a moment</button>}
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
