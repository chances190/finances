<script lang="ts">
import type { SVGAttributes } from 'svelte/elements'

interface IconifyIcon {
  width?: number
  height?: number
  body: string
}

interface Props extends Omit<SVGAttributes<SVGElement>, 'width' | 'height'> {
  icon: IconifyIcon
  size?: number
  label?: string
}

let { icon, size = 24, label, ...rest }: Props = $props()

const name = $derived(label ?? (rest['aria-label'] as string | undefined))
</script>

<svg
  {...rest}
  width={size}
  height={size}
  viewBox={`0 0 ${icon.width ?? 24} ${icon.height ?? 24}`}
  role={name ? 'img' : undefined}
  aria-label={name}
  aria-hidden={name ? undefined : true}
>
  {@html icon.body}
</svg>

<style>
svg {
  flex-shrink: 0;
  overflow: visible;
}
</style>
