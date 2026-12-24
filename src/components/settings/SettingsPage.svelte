<script lang="ts">
import DataSettings from '@/components/common/DataSettings.svelte'
import PageHeader from '@/components/common/PageHeader.svelte'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { appearance } from '@/lib/stores/appearance.svelte'
import { SEEDS, type ThemePreference } from '@/lib/theme'
import { cn } from '@/lib/utils'

function setTheme(value: string) {
  appearance.setTheme(value as ThemePreference)
}
</script>

<div class="space-y-4">
  <PageHeader title="Settings" description="Appearance and data" />

  <section class="panel space-y-5 p-4 sm:p-5">
    <div class="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <h2 class="text-[15px] leading-tight font-medium tracking-[-0.01em] text-foreground">
          Theme
        </h2>
        <p class="mt-1 text-[11.5px] text-muted-foreground">System, light, or dark.</p>
      </div>
      <SegmentedControl
        aria-label="Theme"
        class="w-full sm:max-w-xs lg:w-auto lg:shrink-0"
        value={appearance.theme}
        options={[
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
        onValueChange={setTheme}
      />
    </div>

    <div class="space-y-2.5 border-t border-border pt-5">
      <div>
        <h2 class="text-[15px] leading-tight font-medium tracking-[-0.01em] text-foreground">
          Accent
        </h2>
        <p class="mt-1 text-[11.5px] text-muted-foreground">
          Six muted palettes tuned for the ledger.
        </p>
      </div>
      <div class="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {#each SEEDS as seed (seed.value)}
          {@const selected = appearance.seed === seed.value}
          <button
            type="button"
            aria-pressed={selected}
            aria-label={seed.label}
            title={seed.label}
            onclick={() => appearance.setSeed(seed.value)}
            class={cn(
              'flex flex-col items-center gap-1.5 rounded-[10px] border-0 px-2 py-3 transition-colors',
              selected
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container-high text-muted-foreground hover:bg-primary/8',
            )}
          >
            <span
              class="size-8 rounded-full ring-2 ring-black/10 ring-inset dark:ring-white/20"
              style:background={seed.hex}
            ></span>
            <span class="text-[11px] leading-tight">{seed.label}</span>
          </button>
        {/each}
      </div>
    </div>
  </section>

  <section class="panel overflow-hidden">
    <div class="p-4 sm:p-5">
      <h2 class="text-[15px] leading-tight font-medium tracking-[-0.01em] text-foreground">Data</h2>
      <p class="mt-1 text-[11.5px] text-muted-foreground">Back up or restore your ledger.</p>
    </div>
    <DataSettings />
  </section>
</div>
