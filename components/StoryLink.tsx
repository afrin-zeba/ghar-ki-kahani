"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

/** Opens a story. When its page is already here only the address changes, so nothing waits for the server. */
export function StoryLink({ href, replace, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const here = href.split("?")[0] === usePathname();
  return (
    <Link {...rest} href={href} replace={replace} scroll={false} prefetch={here ? false : undefined} onNavigate={(e) => {
      if (!here) return;
      e.preventDefault();
      history[replace ? "replaceState" : "pushState"](null, "", href);
    }} />
  );
}
