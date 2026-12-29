import type { Metadata } from "next";
import RecipeExplorer from "@/components/RecipeExplorer";
import CategoryChips from "@/components/CategoryChips";
import PopularLinks from "@/components/PopularLinks";
import { getDict } from "@/lib/i18n";
import { isLang, type Lang } from "@/lib/langs";
import { alternates } from "@/lib/seo";
import { getRecipes, toCard } from "@/lib/content";

// Re-read from the database in the background at most hourly (ISR), so new
// recipes added in the admin appear without a redeploy. The page must not read
// searchParams: that alone made it render per request, uncached.
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const lang: Lang = isLang(locale) ? locale : "ru";
  const t = getDict(lang);
  return {
    title: t["recipes.title"],
    description: t["seo.recipesDescription"],
    alternates: alternates("/recipes", lang),
  };
}

export default async function RecipesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const lang: Lang = isLang(locale) ? locale : "ru";
  const t = getDict(lang);
  const recipes = (await getRecipes()).map((r) => toCard(r, lang));

  return (
    <div className="mx-auto max-w-content px-5 py-12 sm:px-8">
      <header className="mb-6">
        <h1 className="font-display text-4xl font-semibold text-basil">{t["recipes.title"]}</h1>
        <p className="mt-2 text-muted">{t["recipes.subtitle"]}</p>
      </header>
      <div className="mb-8">
        <CategoryChips />
      </div>
      <RecipeExplorer recipes={recipes} readUrl />

      <PopularLinks lang={lang} />
    </div>
  );
}
