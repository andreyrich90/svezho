import { revalidatePath } from "next/cache";

// Public pages are cached for an hour (ISR). After an admin write, drop every
// cached page at once so the change shows on the next visit instead of within
// the hour: a recipe appears on its own page, the lists, the collections and
// the sitemap together.
export function refreshSite(): void {
  revalidatePath("/", "layout");
}
