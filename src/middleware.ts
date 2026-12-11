import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const has = req.cookies.has("hv_session");
  const { pathname, search } = req.nextUrl;
  if (!has && (pathname.startsWith("/app") || pathname.startsWith("/admin") || pathname.startsWith("/spectate"))) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/app/:path*", "/admin/:path*", "/spectate/:path*"] };
