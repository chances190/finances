<script lang="ts" module>
import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements'
import { tv, type VariantProps } from 'tailwind-variants'
import { cn, type WithElementRef } from '@/lib/utils.js'

export const buttonVariants = tv({
  base: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 aria-invalid:border-destructive rounded-full border border-transparent text-sm font-medium [&_svg:not([class*='size-'])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  variants: {
    variant: {
      default: 'bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80',
      outline:
        'border-outline-variant bg-transparent text-primary hover:bg-primary/8 hover:border-outline active:bg-primary/12 aria-expanded:bg-primary/10',
      secondary:
        'bg-secondary text-secondary-foreground hover:bg-secondary/90 aria-expanded:bg-secondary/90',
      ghost: 'text-primary hover:bg-primary/8 active:bg-primary/12 aria-expanded:bg-primary/10',
      destructive:
        'bg-destructive/10 text-destructive hover:bg-destructive/20 active:bg-destructive/25 focus-visible:ring-destructive/30',
      link: 'text-primary underline-offset-4 hover:underline',
    },
    size: {
      default: 'h-10 gap-2 px-6',
      xs: "h-8 gap-1 px-3 text-xs [&_svg:not([class*='size-'])]:size-3",
      sm: "h-9 gap-1.5 px-4 text-xs [&_svg:not([class*='size-'])]:size-4",
      lg: 'h-12 gap-2 px-8 text-base',
      icon: 'size-10',
      'icon-xs': 'size-8',
      'icon-sm': 'size-9',
      'icon-lg': 'size-12',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'default',
  },
})

export type ButtonVariant = VariantProps<typeof buttonVariants>['variant']
export type ButtonSize = VariantProps<typeof buttonVariants>['size']

export type ButtonProps = WithElementRef<HTMLButtonAttributes> &
  WithElementRef<HTMLAnchorAttributes> & {
    variant?: ButtonVariant
    size?: ButtonSize
  }
</script>

<script lang="ts">
let {
  class: className,
  variant = 'default',
  size = 'default',
  ref = $bindable(null),
  href = undefined,
  type = 'button',
  disabled,
  children,
  ...restProps
}: ButtonProps = $props()
</script>

{#if href}
  <a
    bind:this={ref}
    data-slot="button"
    class={cn(buttonVariants({ variant, size }), className)}
    href={disabled ? undefined : href}
    aria-disabled={disabled}
    role={disabled ? 'link' : undefined}
    tabindex={disabled ? -1 : undefined}
    {...restProps}
  >
    {@render children?.()}
  </a>
{:else}
  <button
    bind:this={ref}
    data-slot="button"
    class={cn(buttonVariants({ variant, size }), className)}
    {type}
    {disabled}
    {...restProps}
  >
    {@render children?.()}
  </button>
{/if}
