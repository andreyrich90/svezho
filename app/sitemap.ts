import type { MetadataRoute } from "next";
import { LOCALES, langsOf, type Lang } from "@/lib/langs";
import { SITE_URL, localePath, isRealPhoto, absUrl } from "@/lib/seo";
import { MIN_LANDING_RECIPES } from "@/lib/landings";
import { COLLECTIONS } from "@/lib/collections";
import { RECIPE_CATEGORIES } from "@/lib/types";
import { getLifehacks, getRecipes } from "@/lib/content";
import { GUIDES } from "@/lib/guides";

// Re-generate at most every 30 min so new recipes enter the sitemap without a
// redeploy.
export const revalidate = 1800;

const HREFLANG: Record<Lang, string> = { ru: "ru", en: "en", ua: "uk" };

// Every URL is emitted once per locale, each carrying the full hreflang set so
// Google understands the ru/en/ua versions are the same page.
function entries(
  path: string,
  priority: number,
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"],
  opts: { lastModified?: Date; images?: string[]; langs?: Lang[] } = {}
): MetadataRoute.Sitemap {
  // Only languages the content is written in: a language that would show the
  // Russian fallback is a duplicate, not a translation (see alternates()).
  const langs = opts.langs ?? LOCALES;
  const languages: Record<string, string> = {};
  for (const l of langs) languages[HREFLANG[l]] = `${SITE_URL}${localePath(l, path)}`;
  return langs.map((l) => ({
    url: `${SITE_URL}${localePath(l, path)}`,
    // Omitted when unknown: a lastmod that is always "now" teaches Google to
    // ignore lastmod for the whole site.
    ...(opts.lastModified ? { lastModified: opts.lastModified } : {}),
    changeFrequency,
    priority,
    alternates: { languages },
    // <image:image> entries — how Google Images discovers the recipe photos.
    ...(opts.images?.length ? { images: opts.images } : {}),
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [recipes, lifehacks] = await Promise.all([getRecipes(), getLifehacks()]);

  // The sitemap lists only the pages worth Google's attention, not every URL.
  // A young domain gets a small crawl allowance, and Google judges the whole
  // site by what it finds first: in October 2026 it had crawled the full list
  // of ~585 URLs and indexed 10. So it carries the recipes with a real photo,
  // the guides, the collections and the lists that lead to them. Left out,
  // though still reachable and indexable through links: the lifehacks (short
  // texts on drawn placeholders), the ingredient landings (the same recipe
  // cards as the categories under another heading) and the about/contact/legal
  // pages. Put a section back once its pages can stand on their own.
  const staticPaths: [string, number, MetadataRoute.Sitemap[number]["changeFrequency"]][] = [
    ["", 1.0, "daily"],
    ["/recipes", 0.9, "daily"],
    ["/pp", 0.8, "weekly"],
    ["/collections", 0.8, "weekly"],
    ["/guides", 0.8, "weekly"],
  ];

  // Lists change when content is added, so they carry the newest content date.
  const dateOf = (s?: string) => {
    const d = s ? new Date(s) : undefined;
    return d && !isNaN(+d) ? d : undefined;
  };
  const newest = [...recipes, ...lifehacks]
    .map((x) => dateOf(x.createdAt))
    .concat(GUIDES.map((g) => dateOf(g.updated)))
    .reduce<Date | undefined>((a, d) => (d && (!a || d > a) ? d : a), undefined);

  const out: MetadataRoute.Sitemap = [];
  for (const [p, prio, cf] of staticPaths)
    out.push(...entries(p, prio, cf, prio >= 0.7 ? { lastModified: newest } : {}));
  for (const cat of RECIPE_CATEGORIES) {
    if (recipes.filter((r) => r.category === cat).length >= MIN_LANDING_RECIPES)
      out.push(...entries(`/recipes/category/${cat}`, 0.8, "weekly", { lastModified: newest }));
  }
  for (const c of COLLECTIONS) out.push(...entries(`/collections/${c.slug}`, 0.7, "weekly"));
  for (const r of recipes) {
    if (!isRealPhoto(r.image)) continue;
    const images = [r.image, ...(r.gallery ?? [])].filter(isRealPhoto).map(absUrl);
    out.push(
      ...entries(`/recipes/${r.slug}`, 0.9, "weekly", {
        lastModified: dateOf(r.createdAt),
        images,
        langs: langsOf(r.steps),
      })
    );
  }
  for (const g of GUIDES)
    out.push(...entries(`/guides/${g.slug}`, 0.8, "monthly", { lastModified: new Date(g.updated) }));

  return out;
}
