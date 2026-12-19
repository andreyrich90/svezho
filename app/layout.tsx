// Fonts ship from node_modules rather than next/font/google: that one
// downloads from Google during the build, and a slow answer failed whole
// Vercel deploys (Nov–Dec 2026, one project or the other at random). Each
// stylesheet declares every subset with a unicode-range, so a reader's
// browser fetches only the latin and cyrillic files it needs.
import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/playfair-display/index.css";
import "./globals.css";

// Pass-through root layout. The real <html>/<body> is rendered by
// app/[locale]/layout.tsx so the `lang` attribute and fonts can depend on the
// active locale. All routes live under [locale].
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
