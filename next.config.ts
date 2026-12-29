import type { NextConfig } from "next";

// A page seen in the last 5 minutes opens again at once. Every change clears what was kept (revalidatePath).
export default { experimental: { staleTimes: { dynamic: 300 } } } satisfies NextConfig;
