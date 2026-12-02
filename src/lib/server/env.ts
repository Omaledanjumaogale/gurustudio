export interface D1Result<T = Record<string, unknown>> {
  success: boolean;
  results: T[];
  meta?: { changes?: number; last_row_id?: number };
}

export interface D1Prepared {
  bind(...values: unknown[]): D1Prepared;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1Prepared;
  batch<T = Record<string, unknown>>(statements: D1Prepared[]): Promise<Array<D1Result<T>>>;
  exec(query: string): Promise<{ count: number; duration: number }>;
}

export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface SendEmailBinding {
  send(message: { to: string; from: { email: string; name?: string }; subject: string; html?: string; text?: string }): Promise<unknown>;
}

export interface AppEnv {
  DB?: D1Database;
  MEDIA_KV?: import('$lib/server/media').KvLike;
  R2_BUCKET?: import('$lib/server/media').R2Like;
  AI?: import('$lib/server/media').AiLike;
  AUTH_LIMITER?: RateLimiter;
  EMAIL?: SendEmailBinding;
  CLOUDFLARE_ACCOUNT_ID?: string;
  WORKERS_AI_TOKEN?: string;
  APP_ORIGIN?: string;
  EWIN_PORTAL_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  SUPER_ADMIN_EMAIL?: string;
  SUPER_ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  SESSION_SECRET?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  [key: string]: unknown;
}
