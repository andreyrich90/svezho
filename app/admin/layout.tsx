import type { Metadata } from "next";


export const metadata: Metadata = {
  title: "Recepto — админка",
  robots: { index: false, follow: false },
};

// Standalone admin, outside the [locale] tree — renders its own <html>/<body>
// (the root layout is a pass-through). globals.css is loaded by the root layout.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="min-h-screen bg-cream text-ink font-body antialiased">{children}</body>
    </html>
  );
}
