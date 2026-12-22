// PLACEHOLDER — replace with generated types before writing any query:
//
//   npx supabase start && npx supabase db reset && npm run db:types
//
// The real file is produced by `supabase gen types` from the local database
// (requires Docker). Until then tables and functions are intentionally empty,
// so any query against them fails typecheck instead of being silently untyped.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
