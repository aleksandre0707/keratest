// Information pages (/page/<slug>). Kept apart from their content so the
// proxy can check slugs without loading any JSX.

export const INFO_PAGES = [
  { slug: "about", title: "ჩვენ შესახებ" },
  { slug: "delivery", title: "მიწოდება" },
  { slug: "returns", title: "დაბრუნება და გაცვლა" },
  { slug: "warranty", title: "გარანტია" },
  { slug: "privacy", title: "კონფიდენციალურობა" },
  { slug: "terms", title: "წესები და პირობები" },
] as const;

export type InfoSlug = (typeof INFO_PAGES)[number]["slug"];

export function isInfoSlug(value: string): value is InfoSlug {
  return INFO_PAGES.some((page) => page.slug === value);
}

export function infoPath(slug: InfoSlug): string {
  return `/page/${slug}`;
}
