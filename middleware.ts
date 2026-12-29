import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_LANG, LOCALES } from "@/lib/langs";

// Everything lives under /[locale]. Any path without a known locale prefix is
// redirected to the default language. Assets and _next are excluded by the
// matcher below.
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const hasLocale = LOCALES.some(
    (l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`)
  );
  if (hasLocale) return NextResponse.next();

  const url = req.nextUrl.clone();

  // A locale written another way — "/RU", or "/uk", the standard code for
  // Ukrainian, which this site spells "ua" — goes to its real prefix instead
  // of being taken for a page under the default language and ending in a 404.
  const [, first = "", ...rest] = pathname.split("/");
  const alias = first.toLowerCase() === "uk" ? "ua" : first.toLowerCase();
  if (first && LOCALES.some((l) => l === alias)) {
    url.pathname = `/${alias}${rest.length ? `/${rest.join("/")}` : ""}`;
    return NextResponse.redirect(url, 308);
  }

  url.pathname = `/${DEFAULT_LANG}${pathname === "/" ? "" : pathname}`;
  // Permanent: these paths never change, so search engines should move their
  // signals to the localized URL instead of keeping the bare one around.
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: ["/((?!_next|api|admin|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)"],
};
