<script lang="ts">
import iconHistory from '@ktibow/iconset-material-symbols/history-rounded'
import iconSettings from '@ktibow/iconset-material-symbols/settings-outline-rounded'
import type { Snippet } from 'svelte'
import { MediaQuery } from 'svelte/reactivity'
import MaterialIcon from '@/components/common/MaterialIcon.svelte'
import BrandMark from '@/components/shell/BrandMark.svelte'
import SyncControl from '@/components/shell/SyncControl.svelte'
import { DESKTOP_QUERY } from '@/lib/breakpoints'
import { navigate } from '@/lib/router.svelte'
import { cn } from '@/lib/utils'

interface Props {
  title: string
  description?: string
  actions?: Snippet
  actionsClass?: string
}

let { title, description, actions, actionsClass }: Props = $props()
const desktop = new MediaQuery(DESKTOP_QUERY)
</script>

<div class="flex h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2">
  <div class="flex min-w-0 flex-1 basis-56 items-center gap-2.5">
    {#if !desktop.current}
      <BrandMark class="size-7 shrink-0" />
    {/if}
    <div class="min-w-0">
      <h1 class="text-[22px] leading-[1.06] font-normal tracking-[-0.015em] text-foreground">
        {title}
      </h1>
      {#if description}
        <p class="mt-0.5 text-[10.5px] leading-tight tracking-[0.01em] text-muted-foreground">
          {description}
        </p>
      {/if}
    </div>
  </div>
  {#if !desktop.current}
    <div class="ml-auto flex shrink-0 items-center gap-0.5">
      <SyncControl />
      <button
        type="button"
        aria-label="History"
        title="History"
        class="inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-primary/8 hover:text-foreground"
        onclick={() => navigate('/history')}
      >
        <MaterialIcon icon={iconHistory} size={20} />
      </button>
      <button
        type="button"
        aria-label="Settings"
        title="Settings"
        class="inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-primary/8 hover:text-foreground"
        onclick={() => navigate('/settings')}
      >
        <MaterialIcon icon={iconSettings} size={20} />
      </button>
    </div>
  {/if}
  {#if actions}
    <div class={cn('page-header-actions ml-auto flex shrink-0 items-center gap-1', actionsClass)}>
      {@render actions()}
    </div>
  {/if}
</div>
