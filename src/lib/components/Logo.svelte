<script lang="ts">
  let { href = '/', compact = false }: { href?: string; compact?: boolean } = $props();
</script>

<a {href} class="logo" aria-label="GuruStudio home">
  <span class="logo-mark" aria-hidden="true"><span></span><span></span><span></span></span>
  {#if !compact}
    <span class="logo-word">Guru<span>Studio</span></span>
    <span class="logo-beta">AGENTIC</span>
  {/if}
</a>

<style>
  .logo { display: inline-flex; align-items: center; gap: .7rem; color: var(--text-primary); }
  .logo-mark { display: grid; grid-template-columns: repeat(3, 5px); gap: 3px; align-items: end; height: 20px; }
  .logo-mark span { display: block; width: 5px; border-radius: var(--r-xs); background: #34d399; }
  .logo-mark span:nth-child(1) { height: 9px; }
  .logo-mark span:nth-child(2) { height: 20px; }
  .logo-mark span:nth-child(3) { height: 13px; background: var(--text-primary); }
  .logo-word { font-weight: 680; font-size: var(--fs-md); letter-spacing: -.035em; }
  .logo-word span { color: var(--acid-text); }
  .logo-beta { margin-left: .2rem; font-size: var(--fs-xs); letter-spacing: .18em; color: var(--text-muted); border: 1px solid var(--border); padding: .2rem .32rem .18rem; border-radius: var(--r-xs); }
  @media (max-width: 420px) { .logo-beta { display: none; } }
</style>
