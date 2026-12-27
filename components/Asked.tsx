import type { Question } from "@/lib/types";

/** A question in the family's language, with English underneath unless that is their language. */
export function Asked({ question: { text, textEn, lang }, className }: { question: Question; className?: string }) {
  return (
    <>
      <p className={className} lang={lang} dir="auto">{text}</p>
      {textEn !== text && <p className="muted">{textEn}</p>}
    </>
  );
}
