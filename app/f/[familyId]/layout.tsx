import type { ReactNode } from "react";
import { Dock } from "@/components/Dock";
import { WeekProvider } from "@/components/Week";
import { getFamily } from "@/lib/family";

export default async function FamilyLayout({ children, params }: { children: ReactNode; params: Promise<{ familyId: string }> }) {
  const { familyId } = await params;
  const family = await getFamily(familyId);
  return (
    <WeekProvider family={family}>
      {children}
      <Dock familyId={familyId} />
    </WeekProvider>
  );
}
