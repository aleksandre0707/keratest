// Admin view of the automatic price check: pure helpers, no data access.

export type SyncStatus = { key: boolean; sources: number; lastRun: string | null };

export type SyncRun = {
  id: number;
  ranAt: string;
  checked: number;
  changed: number;
  held: number;
  failed: number;
};

export type SyncKind = "price" | "out" | "back" | "held" | "failed";

export type SyncEntry = {
  id: number;
  runId: number;
  ranAt: string;
  kind: SyncKind;
  oldPrice: number | null;
  newPrice: number | null;
  note: string;
  product: { id: number; name: string } | null;
};

export type SyncProblem = {
  productId: number;
  name: string;
  url: string;
  fails: number;
  lastError: string;
  pendingPrice: number | null;
  price: number;
};

/** The schedule runs four times a day; the longest gap between runs is ten hours. */
export const SYNC_LATE_HOURS = 13;

export type SyncHealth = "off" | "idle" | "never" | "late" | "ok";

export function syncHealth(status: SyncStatus, now: Date): SyncHealth {
  if (status.sources === 0) return "idle";
  if (!status.key) return "off";
  if (!status.lastRun) return "never";
  const hours = (now.getTime() - new Date(status.lastRun).getTime()) / 3_600_000;
  return hours > SYNC_LATE_HOURS ? "late" : "ok";
}

export const SYNC_HEALTH: Record<SyncHealth, { tone: "ok" | "warn" | "info"; text: string }> = {
  ok: { tone: "ok", text: "ავტომატური განახლება მუშაობს." },
  idle: {
    tone: "info",
    text: "არცერთ პროდუქტს არ აქვს წყაროს ბმული — ფასებს ხელით მართავთ. ბმული იწერება პროდუქტის რედაქტორში.",
  },
  off: {
    tone: "warn",
    text: "ავტომატური განახლება ჩართული არ არის: ბაზაში საიდუმლო გასაღები არ წერია (README, „ფასების განახლება“).",
  },
  never: { tone: "warn", text: "გასაღები ჩაწერილია, მაგრამ შემოწმება ჯერ არცერთხელ გაშვებულა." },
  late: {
    tone: "warn",
    text: `ბოლო შემოწმებიდან ${SYNC_LATE_HOURS} საათზე მეტი გავიდა — განრიგი შეჩერებული ჩანს (GitHub → Actions → Price sync).`,
  },
};

export const SYNC_KIND: Record<SyncKind, string> = {
  price: "ფასი შეიცვალა",
  out: "ამოიწურა წყაროში",
  back: "ისევ მარაგშია",
  held: "დიდი ცვლილება — ელოდება დადასტურებას",
  failed: "გვერდი ვერ წაიკითხა",
};

const lari = (value: number) => {
  const [whole, cents] = (Math.round(value * 100) / 100).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, " ");
  return `${cents === "00" ? grouped : `${grouped},${cents}`} ₾`;
};

/** "1 299 ₾ → 999 ₾ (−23%)" for a price entry; the note otherwise. */
export function entryDetail(entry: Pick<SyncEntry, "oldPrice" | "newPrice" | "note">): string {
  if (entry.oldPrice !== null && entry.newPrice !== null && entry.oldPrice > 0) {
    const percent = Math.round(((entry.newPrice - entry.oldPrice) / entry.oldPrice) * 100);
    const sign = percent > 0 ? "+" : percent < 0 ? "−" : "";
    return `${lari(entry.oldPrice)} → ${lari(entry.newPrice)} (${sign}${Math.abs(percent)}%)`;
  }
  return entry.note;
}

const TBILISI = new Intl.DateTimeFormat("ka-GE", {
  timeZone: "Asia/Tbilisi",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "02.01, 12:23" in Tbilisi time. */
export const syncTime = (iso: string) => TBILISI.format(new Date(iso));
