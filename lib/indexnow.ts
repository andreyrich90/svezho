import { SITE_URL } from "./seo";

// IndexNow tells Bing, Yandex, Seznam and Naver about new or changed URLs the
// moment they change, instead of waiting for a crawl. Google does not take part.
// The key is public by design: the engines verify it by fetching
// /<key>.txt from the site, which proves the submitter controls the domain.
export const INDEXNOW_KEY = "307f8f66397b7bb0e380303468255f49";

const ENDPOINT = "https://api.indexnow.org/indexnow";
const MAX_URLS = 10_000; // the protocol's limit per request

/** Submit URLs of this site. Returns the engine's HTTP status (200/202 = accepted). */
export async function submitIndexNow(urls: string[]): Promise<{ status: number; sent: number }> {
  const host = new URL(SITE_URL).host;
  const urlList = [...new Set(urls)].filter((u) => new URL(u).host === host).slice(0, MAX_URLS);
  if (!urlList.length) return { status: 204, sent: 0 };
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host,
      key: INDEXNOW_KEY,
      keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
      urlList,
    }),
  });
  return { status: res.status, sent: urlList.length };
}
