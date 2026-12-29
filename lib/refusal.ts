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
  not_parent: "That could not be added. They may already have two parents in the tree.",
};
export const refusal = (e: { message: string }): { error: string } => {
  if (REFUSED[e.message]) return { error: REFUSED[e.message] };
  console.error("database:", e.message);
  return WENT_WRONG;
};
