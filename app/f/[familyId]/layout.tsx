import type { ReactNode } from "react";
import { Dock } from "@/components/Dock";
import { DeleteFamily } from "@/components/Manage";
import { WeekProvider } from "@/components/Week";
import { Working } from "@/components/Working";
import { getFamily } from "@/lib/family";

export default async function FamilyLayout({ children, params }: { children: ReactNode; params: Promise<{ familyId: string }> }) {
  const { familyId } = await params;
  const family = await getFamily(familyId);
  if (family.deleting) return <main className="page"><DeleteFamily family={family} unfinished /></main>;
  return (
    <WeekProvider family={family}>
      {children}
      {family.working && <Working key={family.working} familyId={familyId} />}
      <Dock familyId={familyId} asking={family.asking?.length} />
    </WeekProvider>
  );
}
