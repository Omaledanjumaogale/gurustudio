<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import Glyph from './Glyph.svelte';
</script>

<div class="toasts" aria-live="polite" aria-atomic="false">
  {#each studio.toasts as toast (toast.id)}
    <div class="toast" class:success={toast.tone === 'success'} class:error={toast.tone === 'error'}>
      <span class="toast-icon"><Glyph name={toast.tone === 'success' ? 'checkCircle' : toast.tone === 'error' ? 'warning' : 'info'} size={17} /></span>
      <p>{toast.message}</p>
      <button onclick={() => studio.dismissToast(toast.id)} aria-label="Dismiss"><Glyph name="close" size={14} /></button>
    </div>
  {/each}
</div>

<style>
  .toasts { position: fixed; z-index: 120; right: 1rem; bottom: calc(1rem + var(--safe-bottom)); display: flex; flex-direction: column; gap: .5rem; width: min(380px, calc(100vw - 2rem)); pointer-events: none; }
  .toast { pointer-events: auto; display: flex; align-items: flex-start; gap: .6rem; padding: .7rem .75rem; border-radius: var(--r-md); border: 1px solid var(--border); background: rgba(18,18,22,.95); box-shadow: 0 18px 50px rgba(0,0,0,.45); backdrop-filter: blur(18px); animation: rise .25s ease both; }
  .toast-icon { color: var(--color-sky); margin-top: .05rem; flex: none; }
  .toast.success .toast-icon { color: var(--acid-text); }
  .toast.error .toast-icon { color: #f97316; }
  .toast p { margin: 0; font-size: var(--fs-xs); line-height: 1.45; color: var(--text-primary); flex: 1; }
  .toast button { border: 0; background: none; color: var(--text-muted); padding: .12rem; flex: none; }
  .toast button:hover { color: var(--text-primary); }
  @media (max-width: 900px) { .toasts { bottom: calc(74px + var(--safe-bottom)); } }
</style>
