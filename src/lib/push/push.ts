/**
 * Push notification enrollment. Asks the browser for permission, subscribes
 * the service worker with the server's VAPID key and registers the endpoint.
 * Every step fails soft: push is a bonus, never a blocker.
 */

const SUB_KEY = 'gurustudio.push.v1';

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output;
}

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function pushState(): 'granted' | 'denied' | 'default' | 'unsupported' {
  if (!pushSupported()) return 'unsupported';
  return Notification.permission as 'granted' | 'denied' | 'default';
}

export async function enablePush(): Promise<{ ok: boolean; state: string; error?: string }> {
  if (!pushSupported()) return { ok: false, state: 'unsupported', error: 'This browser does not support push notifications.' };
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, state: permission, error: 'Notifications stay off until you allow them.' };
  try {
    const keyResponse = await fetch('/api/push/key', { headers: { accept: 'application/json' } });
    const keyPayload = (await keyResponse.json()) as { ok?: boolean; publicKey?: string };
    if (!keyPayload.ok || !keyPayload.publicKey) return { ok: false, state: permission, error: 'Push is not configured yet.' };

    const registration = await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    const subscription = existing ?? await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyPayload.publicKey) as BufferSource
    });
    const json = subscription.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    const response = await fetch('/api/push/subscribe', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys })
    });
    if (!response.ok) return { ok: false, state: permission, error: 'The server declined the subscription.' };
    localStorage.setItem(SUB_KEY, JSON.stringify(json));
    return { ok: true, state: permission };
  } catch (error) {
    return { ok: false, state: permission, error: error instanceof Error ? error.message : 'Could not enable notifications.' };
  }
}

export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  const stored = localStorage.getItem(SUB_KEY);
  if (stored) {
    try {
      await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: stored });
    } catch { /* best effort */ }
  }
  localStorage.removeItem(SUB_KEY);
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  await subscription?.unsubscribe().catch(() => undefined);
}

/** Re-registers a stored subscription after a cache clear or new session. */
export async function resubscribeIfStored(): Promise<void> {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  const stored = localStorage.getItem(SUB_KEY);
  if (!stored) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) return;
    await enablePush();
  } catch { /* silent */ }
}
