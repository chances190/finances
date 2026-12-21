<script lang="ts">
import DataSettings from '@/components/common/DataSettings.svelte'
import PageHeader from '@/components/common/PageHeader.svelte'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { appearance, SEEDS, type ThemePreference } from '@/lib/stores/appearance.svelte'
import { cn } from '@/lib/utils'

function setTheme(value: string) {
  appearance.setTheme(value as ThemePreference)
}
</script>

<div class="space-y-4">
  <PageHeader title="Settings" description="Appearance and data" />

  <section class="panel space-y-5 p-4 sm:p-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-base font-semibold text-foreground">Theme</h2>
        <p class="text-xs text-muted-foreground">System, light, or dark Material You.</p>
      </div>
      <SegmentedControl
        aria-label="Theme"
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
        <h2 class="text-base font-semibold text-foreground">Seed colour</h2>
        <p class="text-xs text-muted-foreground">
          Material You builds the full palette from one source colour.
        </p>
      </div>
      <div class="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {#each SEEDS as seed (seed.value)}
          {@const selected = appearance.seed === seed.value}
          <button
            type="button"
            aria-pressed={selected}
            aria-label={seed.label}
            title={seed.label}
            onclick={() => appearance.setSeed(seed.value)}
            class={cn(
              'flex flex-col items-center gap-1.5 rounded-2xl border-0 px-2 py-3 transition-colors',
              selected
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container-high text-muted-foreground hover:bg-primary/8',
            )}
          >
            <span
              class="size-8 rounded-full ring-2 ring-inset ring-black/10 dark:ring-white/20"
              style:background={seed.hex}
            ></span>
            <span class="text-[11px] leading-tight">{seed.label}</span>
          </button>
        {/each}
      </div>
    </div>
  </section>

  <section class="panel space-y-3 p-4 sm:p-5">
    <div>
      <h2 class="text-base font-semibold text-foreground">Data</h2>
      <p class="text-xs text-muted-foreground">Back up or restore your ledger.</p>
    </div>
    <DataSettings />
  </section>
</div>
