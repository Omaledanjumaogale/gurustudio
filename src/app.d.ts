// See https://svelte.dev/docs/kit/types#app
declare global {
  namespace App {
    interface Error {
      message: string;
      code?: string;
    }
    interface Locals {
      requestId: string;
    }
    interface PageData {}
    interface PageState {}
    interface Platform {
      env: Record<string, string>;
      context?: {
        waitUntil(promise: Promise<unknown>): void;
      };
      caches?: CacheStorage;
    }
  }
}

export {};