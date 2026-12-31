import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/lib/supabase/refresh";
import { tenantFromHost } from "@/lib/tenant";

/** Serves {slug}.<root domain>/path from /s/{slug}/path, and keeps admin sessions fresh. */
export async function proxy(request: NextRequest) {
  const slug = tenantFromHost(request.headers.get("host"), process.env.ROOT_DOMAIN || "localhost");
  if (!slug) {
    return /^\/(admin|board|login|preview)(\/|$)/.test(request.nextUrl.pathname)
      ? refreshSession(request)
      : NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = `/s/${slug}${url.pathname === "/" ? "" : url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!_next/|site-art/|icons/|favicon.ico|icon.svg).*)"] };
