<script lang="ts" module>
import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements'
import { tv, type VariantProps } from 'tailwind-variants'
import { cn, type WithElementRef } from '@/lib/utils.js'

export const buttonVariants = tv({
  base: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 rounded-[10px] border-0 text-sm font-medium [&_svg:not([class*='size-'])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform,opacity] outline-none select-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  variants: {
    variant: {
      default: 'bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80',
      outline:
        'bg-surface-container-high text-on-surface hover:bg-primary/8 active:bg-primary/12 aria-expanded:bg-primary/10',
      secondary:
        'bg-secondary text-secondary-foreground hover:bg-secondary/90 aria-expanded:bg-secondary/90',
      ghost: 'text-primary hover:bg-primary/8 active:bg-primary/12 aria-expanded:bg-primary/10',
      destructive:
        'bg-error-container text-on-error-container hover:bg-error-container/90 focus-visible:ring-destructive/30',
      link: 'text-primary underline-offset-4 hover:underline',
    },
    size: {
      default: 'h-[var(--control-h)] gap-2 px-6',
      xs: "h-8 gap-1 px-3 text-xs [&_svg:not([class*='size-'])]:size-3",
      sm: "h-10 gap-1.5 px-4 text-xs [&_svg:not([class*='size-'])]:size-4",
      lg: 'h-12 gap-2 px-8 text-base',
      icon: 'size-11 lg:size-10',
      'icon-xs': 'size-8',
      'icon-sm': 'size-10',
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
