import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase auth session on every request and gates
 * protected routes. Organizer/admin route protection is layered on
 * top of this in middleware.ts once roles land in Phase 2.
 */
const PROTECTED_PREFIXES = ["/dashboard", "/admin", "/organizer"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path.startsWith(p));

  // Visitors with no Supabase session cookie have nothing to refresh, so skip the
  // round trip to the auth server. That's most public traffic.
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  if (!hasSession) {
    if (isProtected) return toLogin(request);
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  let user = null;
  try {
    ({ data: { user } } = await supabase.auth.getUser());
    if (user && !user.email_confirmed_at) user = null; // unconfirmed accounts get no access
  } catch {
    // Auth server unreachable: let public pages render; protected ones go to login.
  }

  if (isProtected && !user) return toLogin(request);

  // Signed-in users don't need the log in / sign up forms.
  if (user && (path === "/login" || path === "/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

function toLogin(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("redirectedFrom", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(url);
}
