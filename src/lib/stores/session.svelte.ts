import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import type { Account } from '$lib/auth/account';
import { studio } from '$lib/stores/studio.svelte';

const REF_KEY = 'gurustudio.referral.v1';

export function captureReferral(): string | null {
  if (!browser) return null;
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get('ref')?.trim().toUpperCase();
  if (fromUrl && /^CB-[0-9A-Z]{8}$/.test(fromUrl)) {
    localStorage.setItem(REF_KEY, fromUrl);
    return fromUrl;
  }
  const stored = localStorage.getItem(REF_KEY);
  return stored && /^CB-[0-9A-Z]{8}$/.test(stored) ? stored : null;
}

export function clearReferral(): void {
  if (browser) localStorage.removeItem(REF_KEY);
}

class SessionStore {
  account = $state<Account | null>(null);
  loading = $state(true);
  error = $state('');
  private loaded = false;

  async load(force = false): Promise<Account | null> {
    if (!browser) return null;
    if (this.loaded && !force) return this.account;
    this.loading = true;
    try {
      const response = await fetch('/api/auth/me', { headers: { accept: 'application/json' } });
      const payload = (await response.json()) as { account?: Account | null; renewsAt?: number | null; planExpired?: boolean };
      this.account = payload.account ?? null;
      this.loaded = true;
      if (this.account) {
        studio.bindAccount(this.account, payload.renewsAt ?? null);
        if (payload.planExpired) {
          studio.toast('Your plan week ended — renew to keep downloads unlocked.', 'info');
        }
        this.applyTheme(this.account.theme === 'light' ? 'light' : 'dark');
      }
    } catch {
      this.account = null;
    } finally {
      this.loading = false;
    }
    return this.account;
  }

  async login(email: string, password: string): Promise<{ ok: boolean; error?: string; next?: string }> {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const payload = (await response.json()) as { ok?: boolean; error?: string; next?: string };
    if (!response.ok || !payload.ok) return { ok: false, error: payload.error ?? 'Sign-in failed.' };
    await this.load(true);
    return { ok: true, next: payload.next };
  }

  async register(input: { email: string; password: string; name: string; ref?: string | null }): Promise<{ ok: boolean; error?: string; next?: string }> {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input)
    });
    const payload = (await response.json()) as { ok?: boolean; error?: string; next?: string };
    if (!response.ok || !payload.ok) return { ok: false, error: payload.error ?? 'Could not create your account.' };
    clearReferral();
    await this.load(true);
    return { ok: true, next: payload.next };
  }

  async logout(): Promise<void> {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    this.account = null;
    this.loaded = false;
    await goto('/login');
  }

  async update(patch: { name?: string; theme?: string; onboardingSeen?: boolean }): Promise<void> {
    const response = await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch)
    });
    const payload = (await response.json()) as { account?: Account | null };
    if (payload.account) {
      this.account = payload.account;
      studio.updateProfile({ name: payload.account.name, plan: payload.account.plan });
    }
  }

  applyTheme(theme: 'light' | 'dark'): void {
    if (!browser) return;
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('light', theme === 'light');
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f6f6f2' : '#08080a');
    localStorage.setItem('gurustudio.theme', theme);
  }

  toggleTheme(): void {
    const next = this.account?.theme === 'light' ? 'dark' : 'light';
    this.applyTheme(next);
    if (this.account) {
      this.account = { ...this.account, theme: next };
      void this.update({ theme: next });
    }
  }

  get isAdmin(): boolean {
    return this.account?.role === 'superadmin' || this.account?.role === 'admin';
  }
}

export const session = new SessionStore();
