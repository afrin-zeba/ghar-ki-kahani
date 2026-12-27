"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { swapWeek } from "@/lib/questions";
import type { Family, Question } from "@/lib/types";

const Week = createContext<{ asked: Question[]; unasked: Question[]; swap: (id: string) => void }>(null!);

/** Which questions the family has been asked. A real family's come fresh with every page: the layout around it is not loaded again. */
export const useWeek = (family: Family) => {
  const sample = useContext(Week);
  return family.joined ? { ...sample, asked: family.questions, unasked: family.unasked } : sample;
};

/** The sample family's swaps. They live in the layout so a swap in chat shows on every screen. */
export function WeekProvider({ family, children }: { family: Family; children: ReactNode }) {
  const [week, setWeek] = useState({ asked: family.questions, unasked: family.unasked });
  const swap = (id: string) => setWeek((w) => swapWeek(w.asked, w.unasked, family.stories, id));
  return <Week value={{ ...week, swap }}>{children}</Week>;
}
