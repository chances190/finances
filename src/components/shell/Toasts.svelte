<script lang="ts">
import { Cancel01Icon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { dismissToast, toastState } from '@/lib/stores/toast.svelte'
</script>

<div
  aria-live="polite"
  class="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col gap-2 lg:bottom-4"
>
  {#each toastState.list as toast (toast.id)}
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      class="flex min-w-64 items-center gap-2 rounded-[14px] bg-inverse-surface py-1 pr-1 pl-4 text-sm text-inverse-on-surface shadow-[0_10px_28px_rgba(8,18,14,0.18)]"
    >
      {#if toast.action}
        <button
          type="button"
          class="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-full px-1 text-left transition-colors hover:bg-inverse-on-surface/10"
          aria-label={`${toast.action.label}: ${toast.message}`}
          onclick={() => {
            toast.action?.run()
            dismissToast(toast.id)
          }}
        >
          <span class="min-w-0 flex-1 truncate">{toast.message}</span>
          <span class="shrink-0 px-2 text-xs font-semibold text-inverse-primary">
            {toast.action.label}
          </span>
        </button>
      {:else}
        <span class="min-w-0 flex-1 truncate px-1">{toast.message}</span>
      {/if}
      <button
        type="button"
        onclick={() => dismissToast(toast.id)}
        aria-label="Dismiss notification"
        class="flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-inverse-on-surface/10"
      >
        <HugeiconsIcon icon={Cancel01Icon} size={16} class="size-4" />
      </button>
    </div>
  {/each}
</div>
