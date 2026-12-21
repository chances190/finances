<script lang="ts">
import { Delete02Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import { untrack } from 'svelte'
import FieldError from '@/components/common/FieldError.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { findCategory, isReservedCategory } from '@/domain/categories'
import type { Category } from '@/domain/entities'
import {
  CATEGORY_HUE_LABELS,
  CATEGORY_HUES,
  CATEGORY_ICON_OPTIONS,
  type CategoryIconName,
  categoryHueColor,
  resolveCategoryColor,
  resolveCategoryHue,
  resolveCategoryIcon,
  resolveCategoryIconName,
} from '@/lib/category-icons'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  originalName: string | null
  initialName: string
  initialIcon: string | undefined
  initialColor: string | undefined
  categories: Category[]
  onSave: (value: { name: string; icon: CategoryIconName; color: string | undefined }) => void
  onDelete?: () => void
}

let {
  open,
  onOpenChange,
  title,
  originalName,
  initialName,
  initialIcon,
  initialColor,
  categories,
  onSave,
  onDelete,
}: Props = $props()

const initial = untrack(() => ({
  name: initialName,
  icon: resolveCategoryIconName(originalName ?? initialName, initialIcon),
  color: initialColor,
}))

let name = $state(initial.name)
let icon = $state<CategoryIconName>(initial.icon)
let color = $state<string | undefined>(initial.color)
let touchedName = $state(false)

const trimmed = $derived(name.trim())
const existing = $derived(trimmed ? findCategory(categories, trimmed) : null)
const nameError = $derived.by(() => {
  if (!trimmed) return 'Name is required'
  if (existing && existing.name !== originalName) {
    if (isReservedCategory(existing.name)) return `${existing.name} is reserved`
    if (!originalName && !existing.removed) return 'Category already exists'
  }
  return null
})

const selectedHue = $derived(resolveCategoryHue(originalName ?? name, color))
const resolvedIcon = $derived(resolveCategoryIcon(originalName ?? name, icon))
const resolvedColor = $derived(
  color ? resolveCategoryColor(originalName ?? name, color) : categoryHueColor(selectedHue),
)
const canSave = $derived(!nameError)

function handleSave() {
  if (!canSave) {
    touchedName = true
    return
  }
  onSave({ name: trimmed, icon, color })
}
</script>

<Dialog {open} {onOpenChange}>
  <DialogContent class="form-surface sm:max-h-[calc(100dvh-2rem)] sm:overflow-y-auto lg:max-w-md">
    <DialogHeader>
      <DialogTitle>{title}</DialogTitle>
    </DialogHeader>

    <div class="space-y-3">
      <div class="space-y-1">
        <Label for="category-name" class="text-xs">Name</Label>
        <Input
          id="category-name"
          value={name}
          placeholder="Category name"
          aria-invalid={touchedName && Boolean(nameError)}
          aria-describedby={touchedName && nameError ? 'category-name-error' : undefined}
          oninput={(event) => {
            name = event.currentTarget.value
          }}
          onblur={() => {
            touchedName = true
          }}
        />
        {#if touchedName}
          <FieldError id="category-name-error" message={nameError} />
        {/if}
      </div>

      <div class="space-y-2.5">
        <Label class="text-xs">Icon & colour</Label>
        <div class="flex items-center gap-3">
          <span
            class="category-icon grid size-12 shrink-0 place-items-center rounded-[12px]"
            style="--category-color: {resolvedColor}"
          >
            <HugeiconsIcon icon={resolvedIcon} size={22} class="size-[22px]" />
          </span>
          <p class="text-xs text-muted-foreground">
            Choose a colour and an icon for this category.
          </p>
        </div>

        <div class="grid grid-cols-6 justify-items-center gap-1.5">
          {#each CATEGORY_HUES as hue (hue)}
            {@const active = selectedHue === hue}
            <button
              type="button"
              class="relative grid size-9 place-items-center rounded-[9px] ring-1 ring-black/10 ring-inset outline-none transition-transform after:absolute after:-inset-1 focus-visible:ring-2 focus-visible:ring-ring active:scale-95 dark:ring-white/20 {active
                ? 'ring-2 ring-primary'
                : ''}"
              style:background={categoryHueColor(hue)}
              aria-label={`Use ${CATEGORY_HUE_LABELS[hue]} category color`}
              aria-pressed={active}
              onclick={() => {
                color = String(hue)
              }}
            >
              {#if active}
                <span
                  class="grid size-4 place-items-center rounded-full bg-background/90 text-foreground"
                >
                  <HugeiconsIcon icon={Tick02Icon} size={10} class="size-2.5" />
                </span>
              {/if}
            </button>
          {/each}
        </div>

        <div
          class="grid max-h-40 grid-cols-6 justify-items-center gap-1 overflow-y-auto border-t border-border pt-2"
        >
          {#each CATEGORY_ICON_OPTIONS as option (option.name)}
            <button
              type="button"
              class={cn(
                'relative grid size-9 place-items-center rounded-[9px] outline-none transition-colors after:absolute after:-inset-1 focus-visible:ring-2 focus-visible:ring-ring',
                icon === option.name
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-primary/8 hover:text-foreground',
              )}
              aria-label={`Use ${option.name} icon`}
              aria-pressed={icon === option.name}
              onclick={() => {
                icon = option.name
              }}
            >
              <HugeiconsIcon icon={option.icon} size={16} />
            </button>
          {/each}
        </div>
      </div>
    </div>

    <DialogFooter>
      {#if onDelete}
        <Button
          variant="ghost"
          class="mr-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
          onclick={onDelete}
        >
          <HugeiconsIcon icon={Delete02Icon} size={16} /> Delete
        </Button>
      {/if}
      <Button variant="outline" onclick={() => onOpenChange(false)}>Cancel</Button>
      <Button onclick={handleSave} disabled={!canSave}>
        {originalName ? 'Save' : 'Add'}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
