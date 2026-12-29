import { SEED_LIFEHACKS, SEED_RECIPES } from "./data";
import { getServerSupabase, isSupabaseConfigured } from "./supabase/admin";
import type { Lifehack, Recipe } from "./types";
import { pick, type Lang, type Localized } from "./langs";
import { withRepoPhotos } from "./recipe-photos";
import { withUaRecipe } from "./ua-recipes";
import { withGrillText } from "./grill-recipes";
import { withLifehackCopy } from "./lifehack-copy";

// Single content-access layer. If Supabase is configured it reads the live
// tables; otherwise it serves the built-in seed content so the site works with
// zero setup. Row shape mirrors lib/types.ts (see supabase/migrations).

// Placeholder cover shown until a photo is attached (e.g. a SQL insert with a
// NULL image, before an image is added from the admin panel).
function coverFor(category: string, image?: string | null): string {
  return image && image.trim() ? image : `/img/recipes/${category}.svg`;
}

function mapRecipe(row: any): Recipe {
  return withRepoPhotos(withUaRecipe(withGrillText({
    id: row.id,
    slug: row.slug,
    category: row.category,
    isPp: row.is_pp,
    image: coverFor(row.category, row.image),
    gallery: Array.isArray(row.gallery) ? row.gallery : [],
    minutes: row.minutes,
    calories: row.calories,
    servings: row.servings,
    difficulty: row.difficulty,
    title: row.title,
    description: row.description,
    ingredients: row.ingredients,
    steps: row.steps,
    tags: row.tags,
    createdAt: row.created_at,
  })));
}

function mapLifehack(row: any): Lifehack {
  return withLifehackCopy({
    id: row.id,
    slug: row.slug,
    category: row.category,
    image: row.image,
    title: row.title,
    summary: row.summary,
    body: row.body,
    createdAt: row.created_at,
  });
}

const SEED = SEED_RECIPES.map(withRepoPhotos);

export async function getRecipes(): Promise<Recipe[]> {
  if (!isSupabaseConfigured()) return SEED;
  try {
    const { data, error } = await getServerSupabase()
      .from("recipes")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !data || data.length === 0) return SEED;
    // The database wins for every slug it holds, and the built-in recipes fill
    // in the rest. Twelve of them (all of "8 рецептов курицы", the onion rings,
    // two cutlets, the courgette fritters) were written into the seed with SQL
    // files to add them that never ran, so for months they answered 404 while
    // collections, landings and Pinterest pins pointed at them. A recipe is
    // removed for good by deleting it from lib/data.ts, not only from the table.
    const fromDb = data.map(mapRecipe);
    const inDb = new Set(fromDb.map((r) => r.slug));
    return [...fromDb, ...SEED.filter((r) => !inDb.has(r.slug))].sort(
      (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)
    );
  } catch {
    return SEED;
  }
}

export async function getRecipe(slug: string): Promise<Recipe | null> {
  const all = await getRecipes();
  return all.find((r) => r.slug === slug) ?? null;
}

export async function getPpRecipes(): Promise<Recipe[]> {
  return (await getRecipes()).filter((r) => r.isPp);
}

// Resolve a collection's recipe slugs to live Recipe objects, in the curated
// order, skipping any slug that no longer exists.
export async function getCollectionRecipes(slugs: string[]): Promise<Recipe[]> {
  const all = await getRecipes();
  const bySlug = new Map(all.map((r) => [r.slug, r]));
  return slugs.map((s) => bySlug.get(s)).filter((r): r is Recipe => Boolean(r));
}

// Admin-uploaded cover images per collection slug (empty when unset/no DB).
export async function getCollectionCovers(): Promise<Record<string, string>> {
  if (!isSupabaseConfigured()) return {};
  try {
    const { data, error } = await getServerSupabase()
      .from("collection_covers")
      .select("slug, image");
    if (error || !data) return {};
    const map: Record<string, string> = {};
    for (const r of data as any[]) if (r.slug && r.image) map[r.slug] = r.image;
    return map;
  } catch {
    return {};
  }
}

export async function getCollectionCover(slug: string): Promise<string | null> {
  const all = await getCollectionCovers();
  return all[slug] ?? null;
}

export async function getLifehacks(): Promise<Lifehack[]> {
  if (!isSupabaseConfigured()) return SEED_LIFEHACKS;
  try {
    const { data, error } = await getServerSupabase()
      .from("lifehacks")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !data || data.length === 0) return SEED_LIFEHACKS;
    // Lifehacks written in code (lib/data.ts) show up even if nobody has run
    // their SQL yet; a DB row with the same slug wins.
    const db = data.map(mapLifehack);
    const inDb = new Set(db.map((l) => l.slug));
    return [...db, ...SEED_LIFEHACKS.filter((l) => !inDb.has(l.slug))].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
  } catch {
    return SEED_LIFEHACKS;
  }
}

export async function getLifehack(slug: string): Promise<Lifehack | null> {
  const all = await getLifehacks();
  return all.find((l) => l.slug === slug) ?? null;
}

/** A recipe cut down to what a card and the list filter read, in one language.
 *  Lists hand recipes to a client component, which serialises them into the
 *  page: whole recipes in every language were ~200 KB on /recipes alone. */
export function toCard(r: Recipe, lang: Lang): Recipe {
  const one = <T,>(v: Localized<T>): Localized<T> => {
    const x = pick(v, lang);
    return { ru: x, en: x, ua: x };
  };
  return {
    ...r,
    gallery: [],
    title: one(r.title),
    description: one(r.description),
    tags: one(r.tags),
    ingredients: one(r.ingredients),
    steps: { ru: [], en: [] },
  };
}
