<script lang="ts">
  import { app } from '../lib/app.svelte'
  import type { Body } from '../lib/types'

  // The numeral of a body with its name. The numeral is a picture of the name, so it is not read out.
  let { body, outline = false, bare = false }: { body: Body; outline?: boolean; bare?: boolean } = $props()
</script>

<span class="body">
  <span class={['num', { out: outline }]} aria-hidden="true">{app.names.numerals[body]}</span>
  <span class={{ sr: bare }}>{app.names.bodies[body]}</span>
</span>
