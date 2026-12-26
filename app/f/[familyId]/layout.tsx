import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Dock } from "@/components/Dock";
import { WeekProvider } from "@/components/Week";
import { families } from "@/lib/fixtures";

export default async function FamilyLayout({ children, params }: { children: ReactNode; params: Promise<{ familyId: string }> }) {
  const { familyId } = await params;
  const family = families[familyId];
  if (!family) notFound();
  return (
    <WeekProvider family={family}>
      {children}
      <Dock familyId={familyId} />
    </WeekProvider>
  );
}
