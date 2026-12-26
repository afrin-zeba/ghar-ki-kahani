"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { moreQuestions, swapWeek } from "@/lib/questions";
import type { Family, Question } from "@/lib/types";

const Week = createContext<{ asked: Question[]; unasked: Question[]; swap: (id: string) => void }>(null!);
export const useWeek = () => useContext(Week);

/** Which questions the family has been asked. Lives in the layout so a swap in chat shows on every screen. */
export function WeekProvider({ family, children }: { family: Family; children: ReactNode }) {
  const [week, setWeek] = useState({ asked: family.questions, unasked: moreQuestions });
  const swap = (id: string) => setWeek((w) => swapWeek(w.asked, w.unasked, family.stories, id));
  return <Week value={{ ...week, swap }}>{children}</Week>;
}
