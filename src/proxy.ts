import { NextResponse, type NextRequest } from "next/server";
import { isCategoryId } from "@/lib/catalog";

// Pages stream, so a notFound() raised while rendering arrives after the
// response has already started with a 200. For URLs we can reject cheaply,
// do it here so crawlers get a real 404 status.
export function proxy(request: NextRequest) {
  const [, , category] = request.nextUrl.pathname.split("/");
  if (!isCategoryId(category ?? "")) {
    // No route matches this path, so Next renders the not-found page with a 404.
    return NextResponse.rewrite(new URL("/_not-found", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/c/:category",
};
