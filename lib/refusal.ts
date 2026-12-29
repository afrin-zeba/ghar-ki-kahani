export const SIGN_IN = { error: "You have been signed out. Open the start page to sign in again." };
export const WENT_WRONG = { error: "That did not work. Check your connection and try again." };
export const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** The database checks every rule itself. These only turn its refusals into words. */
export const REFUSED: Record<string, string> = {
  not_allowed: "This account cannot do that.",
  full: "A family can have up to 100 people.",
  expired: "This invite has expired. Ask your family for a new link.",
  many_today: "Your family has added 20 recordings today, which is the most for one day. Save this one to your device and add it tomorrow.",
  family_full: "Your family’s space for recordings is full. Delete a story you no longer need, or save this one to your device.",
  app_full: "There is no room for new recordings right now. Save this one to your device and try again another day.",
  last_member: "You are the only one here, so you cannot leave. You can delete the family.",
  not_leader: "Only the person who joined first can do that.",
  wrong_name: "That is not the family’s name. Check it and try again.",
  not_yours: "Only the person who recorded or told this story can delete it.",
  not_sender: "Only the person who sent this can delete it.",
  many_messages: "Your family has sent 500 messages today, which is the most for one day. Try again tomorrow.",
  many_notes: "Your family has sent 50 voice notes today, which is the most for one day. Write instead, or try again tomorrow.",
  notes_full: "Your family’s space for voice notes is full. Delete an old one, then try again.",
  notes_app_full: "There is no room for new voice notes right now. Write instead, or try again another day.",
  many_searches: "Your family has searched 100 times today, which is the most for one day. Try again tomorrow.",
  app_searches: "Search is resting until tomorrow, because so many families used it today.",
  many_moments: "A story can have up to 20 moments.",
  not_ready: "This story is still being written down. Try again when it is ready.",
  no_more_tries: "This recording cannot be written down. You can still listen to it.",
  audio_left: "The recording could not be deleted, so nothing was removed. Try again in a minute.",
  taken: "Someone has already joined as that person. Choose another, or ask your family.",
  rejected: "Your family did not approve this. Ask them for a new link.",
  many_waiting: "Too many people are waiting to join this family. Ask your family to answer them, then try again.",
  gone: "They are no longer waiting. Someone may have answered already, or the link has stopped.",
  guest: "You are trying it out, so you cannot start or join a real family yet. Sign in with your email first.",
  guest_only: "This is a try-out family, for people without an account. Open the link in a private window to join it.",
  many_guests: "Many people are trying it today. Look around the sample family, or start your own.",
  trial_minutes: "While trying it out, a recording can be up to 5 minutes long. Sign in with your email to record longer.",
  trial_recordings: "You have made your one trial recording. Sign in with your email to record more.",
  trial_people: "You have added 2 people, which is all for trying it out. Sign in with your email to do more.",
  trial_edits: "You have changed someone twice, which is all for trying it out. Sign in with your email to do more.",
  trial_members: "One person can join you while you are trying it out. Sign in with your email to bring everyone in.",
  trial_messages: "You have sent 5 messages, which is all for trying it out. Sign in with your email to do more.",
  trial_notes: "You have sent your one trial voice note. Sign in with your email to do more.",
  trial_swaps: "You have changed the question once, which is all for trying it out. Sign in with your email to do more.",
  trial_corrections: "You have corrected one story, which is all for trying it out. Sign in with your email to do more.",
  trials_full: "So many people are trying it today that there is no room for more recordings. Sign in with your email to record now.",
  trial_searches: "You have searched 3 times, which is all for trying it out. Sign in with your email to do more.",
  not_parent: "That could not be added. They may already have two parents in the tree.",
};
export const refusal = (e: { message: string }): { error: string } => {
  if (REFUSED[e.message]) return { error: REFUSED[e.message] };
  console.error("database:", e.message);
  return WENT_WRONG;
};
