import { Start } from "@/components/Start";

export default async function StartPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  return <Start from={(await searchParams).step} />;
}
