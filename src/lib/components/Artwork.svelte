<script lang="ts">
  import { artworkDataUri } from '$lib/engine/artwork';
  import type { ArtworkSpec } from '$lib/engine/artwork';
  import type { Run } from '$lib/types';
  import { specFromRun } from '$lib/engine/render';

  let { run, spec, alt = '', class: className = '', loading = 'lazy' }: {
    run?: Run;
    spec?: ArtworkSpec;
    alt?: string;
    class?: string;
    loading?: 'lazy' | 'eager';
  } = $props();

  const source = $derived(run?.media?.url ?? (spec ? artworkDataUri(spec) : run ? artworkDataUri(specFromRun(run)) : ''));
  const label = $derived(alt || run?.title || spec?.title || 'GuruStudio artwork');
</script>

{#if source}
  <img src={source} alt={label} class={className} {loading} draggable="false" />
{/if}
