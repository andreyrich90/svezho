import { NextResponse } from "next/server";
import sitemap from "@/app/sitemap";
import { INDEXNOW_KEY, submitIndexNow, type IndexNowEngine } from "@/lib/indexnow";

export const dynamic = "force-dynamic";

// Sends the sitemap's URLs to IndexNow.
//   Daily Vercel cron (vercel.json): only what changed in the last RECENT_DAYS.
//   GET /api/indexnow?all=1 with the admin password: everything, e.g. once
//   after setting it up. The password goes in "Authorization: Bearer …" or,
//   to run it from a browser's address bar, in ?key=…. Add &engine=bing or
//   &engine=yandex to send to one engine directly.
// Only the sitemap's own pages are ever sent, so the worst a stranger could do
// with this route is repeat a submission; still, it answers only to the admin
// password, CRON_SECRET, or — while CRON_SECRET is unset — Vercel's cron agent.
const RECENT_DAYS = 2;

function allowed(req: Request): boolean {
  const url = new URL(req.url);
  const given =
    (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim() ||
    url.searchParams.get("key") ||
    "";
  const secrets = [process.env.ADMIN_PASSWORD, process.env.CRON_SECRET].filter(Boolean) as string[];
  if (given && secrets.includes(given)) return true;
  return !process.env.CRON_SECRET && (req.headers.get("user-agent") || "").startsWith("vercel-cron/");
}

export async function GET(req: Request) {
  if (!allowed(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const params = new URL(req.url).searchParams;
  const all = params.get("all") === "1";
  const e = params.get("engine");
  const engine: IndexNowEngine = e === "bing" || e === "yandex" ? e : "all";
  const since = Date.now() - RECENT_DAYS * 86_400_000;
  const entries = await sitemap();
  const urls = entries
    .filter((e) => all || (e.lastModified && +new Date(e.lastModified) >= since))
    .map((e) => e.url);

  try {
    const { status, sent, detail } = await submitIndexNow(urls, engine);
    const ok = status === 200 || status === 202 || status === 204;
    return NextResponse.json(
      { ok, status, sent, engine, mode: all ? "all" : `last ${RECENT_DAYS} days`, detail, keyFile: `/${INDEXNOW_KEY}.txt` },
      { status: ok ? 200 : 502 }
    );
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 502 });
  }
}
