<script lang="ts">
  let { name = 'Ava Morgan', seed = 4711, size = 36, ring = false }: { name?: string; seed?: number; size?: number; ring?: boolean } = $props();
  const initials = $derived(name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join(''));
  const hue = $derived(seed % 360);
  const hue2 = $derived((seed * 7) % 360);
</script>

<span
  class="avatar"
  class:ring
  style={`--size:${size}px; --h1:${hue}; --h2:${hue2};`}
  aria-label={name}
  title={name}
>
  <span class="avatar-initials">{initials}</span>
</span>

<style>
  .avatar {
    width: var(--size); height: var(--size); border-radius: 50%; flex: none; position: relative;
    display: inline-grid; place-items: center; overflow: hidden;
    background: radial-gradient(circle at 30% 20%, hsl(var(--h1) 55% 42%), hsl(var(--h2) 35% 18%) 65%, var(--color-panel));
    border: 1px solid var(--border-strong);
  }
  .avatar::before { content: ''; position: absolute; inset: -20% 25% 45% -20%; border-radius: 50%; background: radial-gradient(circle, var(--text-secondary), transparent 65%); }
  .avatar-initials { position: relative; z-index: 1; font-size: calc(var(--size) * .3); font-weight: 680; letter-spacing: -.02em; color: var(--surface-strong); text-shadow: 0 1px 4px rgba(0,0,0,.4); }
  .avatar.ring { box-shadow: 0 0 0 2px var(--color-ink), 0 0 0 3px rgba(52,211,153,.45); }
</style>
