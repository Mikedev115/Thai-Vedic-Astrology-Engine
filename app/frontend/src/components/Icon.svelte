<script module lang="ts">
  const paths = {
    plus: 'M8 3v10M3 8h10', close: 'm4 4 8 8M12 4l-8 8', down: 'm4 6 4 4 4-4', back: 'm10 3-5 5 5 5', next: 'm6 3 5 5-5 5',
    find: 'M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM10.5 10.5l3 3', menu: 'M2 4h12M2 8h12M2 12h12', more: 'M3 8h.01M8 8h.01M13 8h.01',
    edit: 'm3 13 .6-2.8L10.7 3a1.2 1.2 0 0 1 1.7 0l.6.6a1.2 1.2 0 0 1 0 1.7l-7.2 7.1L3 13Z', bin: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8.5h6l.5-8.5',
    swap: 'M3 6h9L9 3M13 10H4l3 3', pause: 'M5.5 3.5v9M10.5 3.5v9', play: 'm5 3 8 5-8 5Z', half: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2ZM8 2v12',
  }
  export type Name = keyof typeof paths
</script>

<script lang="ts">
  let { name }: { name: Name } = $props()
</script>

<svg class={['icon', name]} viewBox="0 0 16 16" aria-hidden="true">
  <path d={paths[name]} />
  {#if name === 'half'}<path d="M8 2a6 6 0 0 1 0 12Z" fill="currentColor" />{/if}
</svg>

<style>
  .play path { fill: currentColor; }
  .more, .pause { stroke-width: 2.4; }
</style>
