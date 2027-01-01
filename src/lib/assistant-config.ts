// Whether the shop assistant is switched on, read from the server's settings.
// No imports: the launch list and the layout both ask.

export type AssistantMode = "live" | "fake" | "off";

type Env = Record<string, string | undefined>;

/**
 * "live" once the API key is set. "fake" is a scripted stand-in for local work
 * and browser tests (it still searches the real catalogue); it can never be
 * turned on in production.
 */
export function assistantMode(env: Env = process.env): AssistantMode {
  if (env.ANTHROPIC_API_KEY) return "live";
  if (env.ASSISTANT_FAKE === "1" && env.VERCEL_ENV !== "production") return "fake";
  return "off";
}

export const DEFAULT_MODEL = "claude-opus-5-6";
export const DEFAULT_DAILY_LIMIT = 300;

export function assistantModel(env: Env = process.env): string {
  return env.ASSISTANT_MODEL?.trim() || DEFAULT_MODEL;
}

/** How many messages the assistant answers per day before it asks visitors to come back later. */
export function assistantDailyLimit(env: Env = process.env): number {
  const value = Number(env.ASSISTANT_DAILY_LIMIT);
  return Number.isInteger(value) && value >= 1 && value <= 100_000 ? value : DEFAULT_DAILY_LIMIT;
}
