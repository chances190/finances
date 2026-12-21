<script lang="ts" module>
import { tv, type VariantProps } from 'tailwind-variants'

export const badgeVariants = tv({
  base: 'h-6 gap-1 rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-medium transition-all [&>svg]:size-3! group/badge inline-flex w-fit shrink-0 items-center justify-center overflow-hidden whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 [&>svg]:pointer-events-none',
  variants: {
    variant: {
      default: 'bg-primary text-primary-foreground [a]:hover:bg-primary/90',
      secondary: 'bg-secondary text-secondary-foreground [a]:hover:bg-secondary/90',
      destructive: 'bg-destructive/10 text-destructive [a]:hover:bg-destructive/20',
      outline: 'border-outline-variant bg-transparent text-foreground [a]:hover:bg-primary/8',
      ghost: 'text-muted-foreground hover:bg-primary/8 hover:text-foreground',
      link: 'text-primary underline-offset-4 hover:underline',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type BadgeVariant = VariantProps<typeof badgeVariants>['variant']
</script>

<script lang="ts">
import type { HTMLAnchorAttributes } from 'svelte/elements'
import { cn, type WithElementRef } from '@/lib/utils.js'

let {
  ref = $bindable(null),
  href,
  class: className,
  variant = 'default',
  children,
  ...restProps
}: WithElementRef<HTMLAnchorAttributes> & {
  variant?: BadgeVariant
} = $props()
</script>

<svelte:element
  this={href ? 'a' : 'span'}
  bind:this={ref}
  data-slot="badge"
  {href}
  class={cn(badgeVariants({ variant }), className)}
  {...restProps}
>
  {@render children?.()}
</svelte:element>
