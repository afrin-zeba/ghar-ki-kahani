import { LANGUAGES } from "@/lib/questions";

/** The languages a question can be shown in. */
export const Language = ({ label, ...select }: { label: string } & React.ComponentProps<"select">) => (
  <label className="field">{label}<select name="language" {...select}>{Object.keys(LANGUAGES).map((l) => <option key={l}>{l}</option>)}</select></label>
);
