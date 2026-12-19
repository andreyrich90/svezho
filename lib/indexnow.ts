import { SITE_URL } from "./seo";

// IndexNow tells Bing, Yandex, Seznam and Naver about new or changed URLs the
// moment they change, instead of waiting for a crawl. Google does not take part.
// The key is public by design: the engines verify it by fetching
// /<key>.txt from the site, which proves the submitter controls the domain.
export const INDEXNOW_KEY = "307f8f66397b7bb0e380303468255f49";

// api.indexnow.org shares a submission with every participating engine; the
// engines' own endpoints are there to tell which one refuses, when one does.
const ENDPOINTS = {
  all: "https://api.indexnow.org/indexnow",
  bing: "https://www.bing.com/indexnow",
  yandex: "https://yandex.com/indexnow",
} as const;
export type IndexNowEngine = keyof typeof ENDPOINTS;
const MAX_URLS = 10_000; // the protocol's limit per request

/** Submit URLs of this site. Returns the engine's HTTP status (200/202 = accepted). */
export async function submitIndexNow(
  urls: string[],
  engine: IndexNowEngine = "all"
): Promise<{ status: number; sent: number; detail?: string }> {
  const host = new URL(SITE_URL).host;
  const urlList = [...new Set(urls)].filter((u) => new URL(u).host === host).slice(0, MAX_URLS);
  if (!urlList.length) return { status: 204, sent: 0 };
  const res = await fetch(ENDPOINTS[engine], {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host,
      key: INDEXNOW_KEY,
      keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
      urlList,
    }),
  });
  // The body explains a refusal (403: the key file did not verify, 422: a URL
  // does not belong to the host); on success it is empty.
  const detail = (await res.text().catch(() => "")).trim().slice(0, 500) || undefined;
  return { status: res.status, sent: urlList.length, detail };
}
