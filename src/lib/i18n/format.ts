// Filling dictionary templates. Apart from the dictionary itself so that
// client components can use it without pulling every text into the browser.

/** Replaces {name} placeholders; an unknown placeholder is left as written. */
export function fmt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in values ? String(values[key]) : whole,
  );
}

/** Picks the singular or plural template; Georgian uses one form for both. */
export function plural(count: number, one: string, many: string): string {
  return fmt(count === 1 ? one : many, { n: count });
}
