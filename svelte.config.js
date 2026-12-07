import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// Default to the Cloudflare adapter so a plain "vite build" can never produce
// a non-deployable bundle that silently ships without an adapter.
const building = process.env.DISABLE_ADAPTER !== '1';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: building ? adapter({ platformProxy: { persist: false } }) : undefined,
    alias: {
      $lib: './src/lib'
    },
    csp: {
      mode: 'auto',
      directives: {
        'default-src': ['self'],
        'script-src': ['self'],
        'style-src': ['self', 'unsafe-inline'],
        'img-src': ['self', 'data:', 'blob:', 'https://i.ytimg.com', 'https://img.youtube.com'],
        'media-src': ['self', 'data:', 'blob:'],
        'font-src': ['self', 'data:'],
        'connect-src': ['self', 'https://*.convex.cloud', 'wss://*.convex.cloud', 'https://*.convex.site'],
        'worker-src': ['self', 'blob:'],
        'manifest-src': ['self'],
        'frame-src': ['none'],
        'frame-ancestors': ['none'],
        'object-src': ['none'],
        'base-uri': ['self'],
        'form-action': ['self']
      }
    }
  }
};

export default config;