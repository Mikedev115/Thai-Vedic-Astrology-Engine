<script lang="ts">
  import { app } from '../lib/app.svelte'
  import type { Body } from '../lib/types'

  // The numeral of a body. It is a picture of the name beside it, so it is not read out.
  let { body }: { body: Body } = $props()
</script>

<span class={['num', { lagna: body === 'Lagna' }]} aria-hidden="true">{app.names.numerals[body]}</span>
