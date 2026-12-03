<script lang="ts">
  import { artworkDataUri } from '$lib/engine/artwork';
  import type { ArtworkSpec } from '$lib/engine/artwork';
  import type { Run } from '$lib/types';
  import { specFromRun } from '$lib/engine/render';

  let { run, spec, src, alt = '', class: className = '', loading = 'lazy' }: {
    run?: Run;
    spec?: ArtworkSpec;
    /** Static URL (real generated render) that wins over every procedural fallback. */
    src?: string;
    alt?: string;
    class?: string;
    loading?: 'lazy' | 'eager';
  } = $props();

  const source = $derived(src ?? run?.media?.url ?? (spec ? artworkDataUri(spec) : run ? artworkDataUri(specFromRun(run)) : ''));
  const label = $derived(alt || run?.title || spec?.title || 'GuruStudio artwork');
</script>

{#if source}
  <img src={source} alt={label} class={className} {loading} draggable="false" />
{/if}
