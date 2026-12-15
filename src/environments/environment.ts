// Public values injected by the production build. Local and Docker builds replace this file.
declare const CTT_SUPABASE_URL: string;
declare const CTT_SUPABASE_KEY: string;

export const environment = {
  production: true,
  supabaseUrl: CTT_SUPABASE_URL,
  supabaseAnonKey: CTT_SUPABASE_KEY,
  /** Session invalidated after this much inactivity (8h inactivity limit). */
  sessionIdleTimeoutMs: 8 * 60 * 60 * 1000,
  /** Session invalidated this long after it was issued, regardless of activity (24h absolute). */
  sessionAbsoluteTimeoutMs: 24 * 60 * 60 * 1000,
};
