import type { Localized } from "./langs";

export type RecipeCategory =
  | "breakfast"
  | "soup"
  | "main"
  | "salad"
  | "dessert"
  | "drink"
  | "baking"
  | "snack";

export type LifehackCategory = "storage" | "cooking" | "cleaning" | "saving";

export type Difficulty = "easy" | "medium" | "hard";

export interface Recipe {
  id: string;
  slug: string;
  category: RecipeCategory;
  isPp: boolean; // правильное питание / healthy
  image: string; // main/cover photo
  gallery?: string[]; // step photos, in step order (locale-independent)
  minutes: number;
  calories: number; // per serving
  servings: number;
  difficulty: Difficulty;
  title: Localized;
  description: Localized;
  ingredients: Localized<string[]>;
  steps: Localized<string[]>;
  tags: Localized<string[]>;
  createdAt: string; // ISO
  /** Last change to the page's content, when later than createdAt: set by the
   *  overlays in lib/ that add photos or text the row lacks (see touched()). */
  updatedAt?: string;
}

export interface Lifehack {
  id: string;
  slug: string;
  category: LifehackCategory;
  image: string;
  title: Localized;
  summary: Localized;
  body: Localized<string[]>; // paragraphs
  createdAt: string;
  updatedAt?: string;
}

/** Records that an overlay changed what a page shows, as of `date`. The
 *  database has no updated_at, so these dates are what sitemap lastmod reads. */
export function touched<T extends { createdAt: string; updatedAt?: string }>(x: T, date: string): T {
  const cur = x.updatedAt ?? x.createdAt;
  return +new Date(date) > +new Date(cur) ? { ...x, updatedAt: date } : x;
}

export const RECIPE_CATEGORIES: RecipeCategory[] = [
  "breakfast",
  "soup",
  "main",
  "salad",
  "dessert",
  "baking",
  "snack",
  "drink",
];

export const LIFEHACK_CATEGORIES: LifehackCategory[] = [
  "storage",
  "cooking",
  "cleaning",
  "saving",
];
