"use server";

import { getCurrentUser } from "@/lib/auth";

/** Who the browser's login cookie belongs to right now (shared by every tab). */
export async function currentUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.id ?? null;
}
