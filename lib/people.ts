import type { Person } from "./types.ts";

/** Young children and those who have passed are in the family, but do not sign in. */
export const canJoin = (p: Person) => !p.deathYear && (!p.birthYear || new Date().getFullYear() - p.birthYear >= 13);
