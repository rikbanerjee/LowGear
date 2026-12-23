import { NextResponse, type NextRequest } from "next/server";
import { tenantFromHost } from "@/lib/tenant";

/** Serves {slug}.<root domain>/path from /s/{slug}/path. */
export function proxy(request: NextRequest) {
  const slug = tenantFromHost(request.headers.get("host"), process.env.ROOT_DOMAIN || "localhost");
  if (!slug) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/s/${slug}${url.pathname === "/" ? "" : url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!_next/|favicon.ico).*)"] };
