// What still stands between this code and a real launch. Pure functions: the
// admin settings page shows the list, and the production build refuses to
// start without the few things that would break the shop for customers.
// No imports from "@/": next.config.ts loads this file too.

export type LaunchFacts = {
  siteUrl: string;
  /** The server-only secret is set (src/lib/site-secret.ts). */
  siteSecret: boolean;
  /** The database only accepts guest requests that came through the site. */
  databaseGate: boolean;
  captcha: boolean;
  mail: boolean;
  monitoring: boolean;
  telegramToken: boolean;
  telegramChat: boolean;
  /** Automatic price check: is its secret set, and how many products follow a source page. */
  priceSync: { key: boolean; sources: number };
  /** The shop assistant (AI chat) has its API key. */
  assistant: boolean;
  requisites: { company: string; taxId: string; address: string; bank: string; iban: string };
  legalReviewed: boolean;
  /** Bank application links, as offered at checkout. */
  bankLinks: readonly string[];
  /** Null when the catalogue could not be counted. */
  products: { active: number; withoutPhoto: number; supplierPhotos: number } | null;
};

export type LaunchCheck = {
  id: string;
  label: string;
  ok: boolean;
  /** "required": do not open the shop without it. "advised": can follow the launch. */
  level: "required" | "advised";
  /** What is there (when ok) or what to do (when not). Never a secret value. */
  detail: string;
};

const isLocal = (url: string) => /localhost|127\.0\.0\.1|\[::1\]/.test(url);

export function isPublicHttps(url: string): boolean {
  try {
    return new URL(url).protocol === "https:" && !isLocal(url);
  } catch {
    return false;
  }
}

/** A bank's front page is a placeholder; an application link has a path or a query. */
export function isPlaceholderLink(url: string): boolean {
  try {
    const { pathname, search } = new URL(url);
    return pathname.replace(/\/+$/, "") === "" && search === "";
  } catch {
    return true;
  }
}

const REQUISITE_LABELS = {
  company: "კომპანიის სახელი",
  taxId: "ს/კ",
  address: "მისამართი",
  bank: "ბანკი",
  iban: "IBAN",
} as const;

export function launchChecks(facts: LaunchFacts): LaunchCheck[] {
  const missing = (Object.keys(REQUISITE_LABELS) as (keyof typeof REQUISITE_LABELS)[])
    .filter((key) => !facts.requisites[key].trim())
    .map((key) => REQUISITE_LABELS[key]);
  const protection = [facts.captcha, facts.databaseGate, facts.siteSecret].filter(Boolean).length;
  const placeholders = facts.bankLinks.filter(isPlaceholderLink).length;
  const { products } = facts;

  return [
    {
      id: "site-url",
      label: "საიტის მისამართი",
      level: "required",
      ok: isPublicHttps(facts.siteUrl),
      detail: isPublicHttps(facts.siteUrl)
        ? facts.siteUrl
        : "NEXT_PUBLIC_SITE_URL უნდა იყოს ნამდვილი https მისამართი (https://kera.ge) — მისგან იქმნება ბმულები წერილებში, sitemap და ძებნის სისტემებისთვის გვერდები.",
    },
    {
      id: "requisites",
      label: "გამყიდველის რეკვიზიტები",
      level: "required",
      ok: missing.length === 0,
      detail:
        missing.length === 0
          ? "ინვოისზე და შეკვეთის გვერდზე ჩანს."
          : `აკლია: ${missing.join(", ")}. მათ გარეშე ინვოისზე საბანკო მონაცემები არ იბეჭდება.`,
    },
    {
      id: "legal",
      label: "იურიდიული ტექსტები",
      level: "required",
      ok: facts.legalReviewed,
      detail: facts.legalReviewed
        ? "გადახედილია."
        : "წესები, კონფიდენციალურობა, დაბრუნება და გარანტია ჯერ ნიმუშია — იურისტმა უნდა გადახედოს.",
    },
    {
      id: "protection",
      label: "დაცვა ბოტებისგან",
      level: "required",
      ok: protection === 3,
      detail:
        protection === 3
          ? "სამივე ფენა ჩართულია."
          : `ჩართულია 3-დან ${protection} (იხილეთ ქვემოთ).`,
    },
    {
      id: "mail",
      label: "ელ. წერილები მყიდველს",
      level: "required",
      ok: facts.mail,
      detail: facts.mail
        ? "SMTP ჩაწერილია."
        : "SMTP არ არის ჩაწერილი — შეკვეთის და სტატუსის წერილები არ იგზავნება (README, „ელ. წერილები“).",
    },
    {
      id: "products",
      label: "პროდუქტები და ფოტოები",
      level: "required",
      ok: products !== null && products.active > 0 && products.withoutPhoto === 0,
      detail:
        products === null
          ? "კატალოგი ვერ დაითვალა."
          : products.active === 0
            ? "საიტზე ერთი პროდუქტიც არ ჩანს."
            : [
                `საიტზე ჩანს ${products.active} პროდუქტი`,
                products.withoutPhoto > 0 ? `${products.withoutPhoto} ფოტოს გარეშე` : "",
                products.supplierPhotos > 0
                  ? `${products.supplierPhotos}-ის ფოტო სხვა მაღაზიის საიტიდან იტვირთება (საჭიროა თანხმობა ან საკუთარი ფოტო)`
                  : "",
              ]
                .filter(Boolean)
                .join("; ") + ".",
    },
    {
      id: "telegram",
      label: "Telegram შეტყობინება ახალ შეკვეთაზე",
      level: "advised",
      ok: facts.telegramToken && facts.telegramChat,
      detail:
        facts.telegramToken && facts.telegramChat
          ? "ტოკენი და Chat ID ჩაწერილია — შეამოწმეთ სატესტო შეტყობინებით."
          : `აკლია: ${[facts.telegramToken ? "" : "ბოტის ტოკენი", facts.telegramChat ? "" : "Chat ID"].filter(Boolean).join(", ")}. მანამდე ახალ შეკვეთას მხოლოდ პანელში ნახავთ.`,
    },
    {
      id: "price-sync",
      label: "ფასების ავტომატური განახლება",
      level: "advised",
      ok: facts.priceSync.sources === 0 || facts.priceSync.key,
      detail:
        facts.priceSync.sources === 0
          ? "არცერთ პროდუქტს არ აქვს წყაროს ბმული — ფასებს ხელით მართავთ."
          : facts.priceSync.key
            ? `${facts.priceSync.sources} პროდუქტის ფასი წყაროს მიჰყვება — მდგომარეობა ჩანს ჩანართში „ფასების განახლება“.`
            : `${facts.priceSync.sources} პროდუქტს წყაროს ბმული აქვს, მაგრამ გასაღები არ წერია — ფასები არ ახლდება (README, „ფასების განახლება“).`,
    },
    {
      id: "assistant",
      label: "AI-დამხმარე (ჩატი მყიდველთან)",
      level: "advised",
      ok: facts.assistant,
      detail: facts.assistant
        ? "გასაღები ჩაწერილია — ჩატი საიტზე ჩანს. ხარჯს აკონტროლებს დღიური ლიმიტი (README, „AI-დამხმარე“)."
        : "ANTHROPIC_API_KEY არ არის ჩაწერილი — ჩატის ღილაკი საიტზე არ ჩანს (README, „AI-დამხმარე“).",
    },
    {
      id: "monitoring",
      label: "შეცდომების მონიტორინგი",
      level: "advised",
      ok: facts.monitoring,
      detail: facts.monitoring
        ? "Sentry-ის მისამართი ჩაწერილია."
        : "Sentry-ის DSN არ არის ჩაწერილი — საიტის შეცდომებს ვერ გაიგებთ (README, „მონიტორინგი“).",
    },
    {
      id: "bank-links",
      label: "ბანკების ბმულები",
      level: "advised",
      ok: placeholders === 0,
      detail:
        placeholders === 0
          ? "განაცხადის ბმულები ჩაწერილია."
          : `${facts.bankLinks.length}-დან ${placeholders} ბმული ბანკის მთავარ გვერდზე მიდის და არა განაცხადზე.`,
    },
  ];
}

export function launchSummary(checks: readonly LaunchCheck[]): {
  required: number;
  advised: number;
} {
  const open = checks.filter((check) => !check.ok);
  return {
    required: open.filter((check) => check.level === "required").length,
    advised: open.filter((check) => check.level === "advised").length,
  };
}

/** The value kept in the repository for local work; it must never guard a real site. */
export const LOCAL_SITE_SECRET = "local-site-gate-not-a-secret";

/**
 * Why a production build must not go out: only what would break the shop for
 * customers or weaken it silently. Everything else is on the admin's list.
 */
export function productionProblems(env: Record<string, string | undefined>): string[] {
  if (env.VERCEL_ENV !== "production") return [];
  const problems: string[] = [];
  if (!isPublicHttps(env.NEXT_PUBLIC_SITE_URL ?? "")) {
    problems.push("NEXT_PUBLIC_SITE_URL must be the public https address of the shop.");
  }
  if (!isPublicHttps(env.NEXT_PUBLIC_SUPABASE_URL ?? "") || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    problems.push(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must point at the hosted project.",
    );
  }
  const secret = env.SITE_GATE_SECRET ?? "";
  if (secret.length < 32 || secret === LOCAL_SITE_SECRET) {
    problems.push(
      "SITE_GATE_SECRET must be a long random value (32+ characters): without it guest order pages stop working between requests.",
    );
  }
  return problems;
}
