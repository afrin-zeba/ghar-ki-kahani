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

/** A paragraph to read. `by`: who said it, when that is not the teller. */
export type Paragraph = { text: string; by?: string };

export type FamilyEvent = {
  title: string;
  year?: number; // only when someone typed it. lib/years.ts reads the rest from dateText
  dateText: string;
  place: string;
  segment: number; // the paragraph this came from
};

/** One story as it stands in its teller's book. */
export type Chapter = {
  story: Story;
  question: Question;
  year?: number;
  when: string;
  place: string;
  state: "ready" | "writing" | "waiting"; // waiting: until tomorrow, a daily limit was reached
  leftOut: boolean;
};

/** A moment on the timeline. */
export type Moment = FamilyEvent & { storyId: string; questionId: string; tellerId: string; when?: string };

export type Story = {
  id: string;
  questionId: string;
  speakerId: string;
  at?: string; // when it was recorded. Missing in the sample
  title: string;
  summary: string;
  status: "ready" | "processing" | "turn" | "waiting" | "silent" | "failed"; // turn: until another guest's is written down. waiting: until tomorrow, a daily limit was reached
  language: string;
  lang?: string; // for screen readers, such as "ta"
  audio: string;
  durationSeconds: number;
  segments: Segment[]; // the exact words
  written?: Paragraph[]; // told as a story. Missing until the words are loaded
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

/** Someone who opened an invite link. With a relation, they are not in the tree yet. */
export type Asking = { account: string; email: string; at: string; person?: string; called: string; relation?: string; of?: string; also: string[] };

export type Family = {
  id: string;
  name: string;
  meId?: string;
  language?: string; // this person's own for questions, or else the family's. Missing on the sample family, which is in Hindi
  working?: string; // the recordings still being written down or made searchable, and stories still being written
  trial?: { recorded: boolean }; // a guest is trying it out, and whether their one recording is made
  deleting?: boolean; // someone began deleting it and has not finished
  joined?: string[]; // people with an account, whoever joined first at the front. Missing on the sample family, which cannot be changed
  asking?: Asking[]; // waiting for a yes, whoever asked first at the front
  people: Person[];
  relationships: Relationship[];
  stories: Story[];
  questions: Question[]; // newest first
  unasked: Question[]; // what a swap can choose from
  messages: Message[];
};
