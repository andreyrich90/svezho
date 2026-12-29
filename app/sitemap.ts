import type { MetadataRoute } from "next";
import { DEFAULT_LANG, LOCALES, langsOf, type Lang } from "@/lib/langs";
import { SITE_URL, localePath, isRealPhoto, absUrl } from "@/lib/seo";
import { INGREDIENT_LANDINGS, MIN_LANDING_RECIPES, recipesWithIngredient } from "@/lib/landings";
import { COLLECTIONS, MIN_COLLECTION_RECIPES } from "@/lib/collections";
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
  // Same set as the page's own <link rel="alternate"> tags (lib/seo.ts).
  languages["x-default"] = `${SITE_URL}${localePath(DEFAULT_LANG, path)}`;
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

type Dated = { createdAt: string; updatedAt?: string };

/** When a page's content last changed: the later of creation and overlay edits. */
function revised(x: Dated): Date | undefined {
  const d = new Date(x.updatedAt ?? x.createdAt);
  return isNaN(+d) ? undefined : d;
}

/** A list page changes when one of its items does. */
function newestOf(items: Dated[]): Date | undefined {
  return items.map(revised).reduce<Date | undefined>((a, d) => (d && (!a || d > a) ? d : a), undefined);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [recipes, lifehacks] = await Promise.all([getRecipes(), getLifehacks()]);

  // Every page that is indexable and has its own content, and nothing else:
  // the sitemap must agree with the pages' robots meta. Landings and
  // collections below their thresholds are noindex on the page itself
  // (MIN_LANDING_RECIPES, MIN_COLLECTION_RECIPES) and stay out of here for the
  // same reason; recipes still on a drawn placeholder are left out too.
  // About, contacts and privacy are indexable but carry nothing to rank for.
  const guideDates = GUIDES.map((g) => ({ createdAt: g.updated }));
  const newest = newestOf([...recipes, ...lifehacks, ...guideDates]);
  const bySlug = new Map(recipes.map((r) => [r.slug, r]));

  const out: MetadataRoute.Sitemap = [];
  out.push(...entries("", 1.0, "daily", { lastModified: newest }));
  out.push(...entries("/recipes", 0.9, "daily", { lastModified: newestOf(recipes) }));
  out.push(...entries("/pp", 0.8, "weekly", { lastModified: newestOf(recipes.filter((r) => r.isPp)) }));
  out.push(...entries("/collections", 0.8, "weekly", { lastModified: newestOf(recipes) }));
  out.push(...entries("/guides", 0.8, "weekly", { lastModified: newestOf(guideDates) }));
  out.push(...entries("/lifehacks", 0.7, "weekly", { lastModified: newestOf(lifehacks) }));

  for (const cat of RECIPE_CATEGORIES) {
    const items = recipes.filter((r) => r.category === cat);
    if (items.length >= MIN_LANDING_RECIPES)
      out.push(...entries(`/recipes/category/${cat}`, 0.8, "weekly", { lastModified: newestOf(items) }));
  }
  for (const l of INGREDIENT_LANDINGS) {
    const items = recipesWithIngredient(recipes, l);
    if (items.length >= MIN_LANDING_RECIPES)
      out.push(...entries(`/recipes/ingredient/${l.slug}`, 0.7, "weekly", { lastModified: newestOf(items) }));
  }
  for (const c of COLLECTIONS) {
    const items = c.recipeSlugs.map((s) => bySlug.get(s)).filter((r): r is NonNullable<typeof r> => Boolean(r));
    if (items.length >= MIN_COLLECTION_RECIPES)
      out.push(...entries(`/collections/${c.slug}`, 0.7, "weekly", { lastModified: newestOf(items) }));
  }
  for (const r of recipes) {
    if (!isRealPhoto(r.image)) continue;
    const images = [r.image, ...(r.gallery ?? [])].filter(isRealPhoto).map(absUrl);
    out.push(
      ...entries(`/recipes/${r.slug}`, 0.9, "weekly", {
        lastModified: revised(r),
        images,
        langs: langsOf(r.steps),
      })
    );
  }
  for (const g of GUIDES)
    out.push(...entries(`/guides/${g.slug}`, 0.8, "monthly", { lastModified: new Date(g.updated) }));
  for (const l of lifehacks)
    out.push(...entries(`/lifehacks/${l.slug}`, 0.6, "monthly", { lastModified: revised(l), langs: langsOf(l.body) }));

  return out;
}
