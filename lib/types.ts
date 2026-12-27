// Mirrors the data model in specs/architecture.md. Later screens add their own types.
export type Person = {
  id: string;
  name: string;
  familyName: string; // what the family calls them, e.g. "Dadi"
  birthYear?: number;
  deathYear?: number;
  label: [top: string, bottom: string]; // colours of their record; keep the bottom light, text sits on it
};

export type Relationship = {
  from: string;
  to: string;
  kind: "parent_of" | "partner_of";
};

export type Segment = {
  start: number;
  end: number;
  text: string;
  textEn: string;
  by?: string; // who spoke, only when a story has more than one voice
  voice?: string; // Sarvam's label for the speaker
  personId?: string;
};

export type FamilyEvent = {
  title: string;
  year?: number; // missing when nobody said when
  dateText: string;
  place: string;
  segment: number; // the paragraph this came from
};

export type Story = {
  id: string;
  questionId: string;
  speakerId: string;
  at?: string; // when it was recorded. Missing in the sample
  title: string;
  summary: string;
  status: "ready" | "processing" | "waiting" | "silent" | "failed"; // waiting: until tomorrow, a daily limit was reached
  language: string;
  lang?: string; // for screen readers, such as "ta"
  audio: string;
  durationSeconds: number;
  segments: Segment[];
  events: FamilyEvent[];
  isNew?: boolean;
  mine?: boolean; // the viewer recorded or told it, so may delete it
};

export type Question = {
  id: string;
  title: string; // cursive heading
  text: string; // as asked, in the family's language
  lang?: string; // for screen readers, such as "ta"
  textEn: string;
  print: string; // illustration hung on the line
  week: string;
};

export type Message = {
  id: string;
  fromId: string;
  time?: string; // ready-made, in the sample
  at?: string; // shown in the time zone of whoever reads it
  text?: string;
  audio?: string;
  storyId?: string;
  notice?: boolean; // something happened, rather than someone spoke
};

export type Family = {
  id: string;
  name: string;
  meId?: string;
  working?: string; // the recordings still being written down
  joined?: string[]; // people with an account. Missing on the sample family, which cannot be changed
  people: Person[];
  relationships: Relationship[];
  stories: Story[];
  questions: Question[]; // newest first
  unasked: Question[]; // what a swap can choose from
  messages: Message[];
};
