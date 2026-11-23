import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureProfile } from "@/lib/profile";

function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/dashboard";
}

/** Email confirmation, magic links, OAuth and password-reset links all land here. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next") ?? searchParams.get("redirectedFrom"));

  // Supabase sends errors back in the query string (expired link, already used, …).
  if (searchParams.get("error_description") || searchParams.get("error")) {
    return NextResponse.redirect(`${origin}/login?error=link_expired`);
  }

  if (code) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        if (data.user) await ensureProfile(data.user);
        return NextResponse.redirect(`${origin}${next}`);
      }
    } catch (err) {
      console.error("auth callback failed", err);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=link_expired`);
}
