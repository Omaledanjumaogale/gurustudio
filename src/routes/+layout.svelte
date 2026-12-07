<script lang="ts">
  import { onMount } from 'svelte';
  import '../app.css';
  import '@fontsource-variable/inter';
  import '@fontsource-variable/sora';
  import '@fontsource/instrument-serif/400.css';
  import '@fontsource/instrument-serif/400-italic.css';
  import { session } from '$lib/stores/session.svelte';
  let { children } = $props();

  onMount(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    // Rebind the signed-in account on every boot — hard reloads and OAuth
    // callbacks arrive here without going through the login form.
    void session.load();
  });
</script>

<svelte:head>
  <title>GuruStudio — the agentic AI production studio</title>
  <meta name="description" content="Input a concept. GuruStudio's agents handle the script, storyboard, cast, shots, sound and final cut — across 14 studios and 800+ model routes." />
  <meta name="theme-color" content="#07090b" />
  <meta name="color-scheme" content="dark" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="GuruStudio" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/icons/icon-192.png" sizes="192x192" />
  <link rel="apple-touch-icon" href="/icons/icon-192.png" />
</svelte:head>

{@render children()}
