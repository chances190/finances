<script lang="ts">
import { HugeiconsIcon as Base, type IconSvgElement } from '@hugeicons/svelte'

interface Props {
  icon: IconSvgElement
  size?: string | number
  class?: string
  label?: string
  [key: string]: unknown
}

let { icon, size, class: className, label, ...rest }: Props = $props()

const name = $derived(label ?? (rest['aria-label'] as string | undefined))
</script>

<Base
  {...rest}
  {icon}
  {size}
  class={className}
  role={name ? 'img' : undefined}
  aria-label={name}
  aria-hidden={name ? undefined : true}
/>
