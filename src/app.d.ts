/// <reference types="@cloudflare/workers-types" />

import type { AiLike, KvLike, R2Like } from '$lib/server/media';
import type { D1Database, RateLimiter, SendEmailBinding } from '$lib/server/env';
import type { AccountRow } from '$lib/server/crypto';

declare global {
  namespace App {
    interface Error {
      message: string;
      code?: string;
    }

    interface Locals {
      requestId: string;
      account: AccountRow | null;
    }

    interface PageData {}
    interface PageState {}

    interface Platform {
      env: {
        DB?: D1Database;
        MEDIA_KV?: KvLike;
        R2_BUCKET?: R2Like;
        AI?: AiLike;
        AUTH_LIMITER?: RateLimiter;
        EMAIL?: SendEmailBinding;
        CLOUDFLARE_ACCOUNT_ID?: string;
        WORKERS_AI_TOKEN?: string;
        REMOTE_IMAGE_ENDPOINT?: string;
        REMOTE_IMAGE_TOKEN?: string;
        MEDIA_SIGNING_KEY?: string;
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
      };
      context?: {
        waitUntil(promise: Promise<unknown>): void;
      };
      caches?: CacheStorage;
    }
  }
}

export {};
