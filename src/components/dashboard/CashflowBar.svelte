<script lang="ts">
interface Props {
  spent: number
  spendable: number
  total: number
  currentDay: number
  monthDays: number
}

let { spent, spendable, total, currentDay, monthDays }: Props = $props()

const scale = $derived(Math.max(total, spent, 1))
const spendablePct = $derived((spendable / scale) * 100)
const totalPct = $derived((total / scale) * 100)
const spentPct = $derived(Math.min(100, (spent / scale) * 100))
const reservePct = $derived(Math.max(0, totalPct - spendablePct))
const eatenPct = $derived(Math.min(reservePct, Math.max(0, ((spent - spendable) / scale) * 100)))
const beyondPct = $derived(Math.max(0, ((spent - total) / scale) * 100))
const pacePct = $derived(
  monthDays > 0 ? Math.min(spendablePct, (currentDay / monthDays) * spendablePct) : 0,
)
</script>

<div class="relative">
  <div
    class="relative flex h-6 w-full overflow-hidden rounded-md border border-border bg-background"
  >
    <div class="absolute inset-y-0 left-0 bg-primary" style="width: {spentPct}%"></div>
    {#if reservePct - eatenPct > 0}
      <div
        class="absolute inset-y-0 reserve-hatch"
        style="left: {spendablePct + eatenPct}%; width: {reservePct - eatenPct}%"
      ></div>
    {/if}
    {#if eatenPct > 0}
      <div
        class="absolute inset-y-0 reserve-hatch-eaten"
        style="left: {spendablePct}%; width: {eatenPct}%"
      ></div>
    {/if}
    {#if beyondPct > 0}
      <div
        class="absolute inset-y-0 bg-negative"
        style="left: {totalPct}%; width: {beyondPct}%"
      ></div>
    {/if}
  </div>
  <div
    class="pointer-events-none absolute -top-1 -bottom-1 w-[2px] bg-foreground"
    style="left: calc({totalPct}% - 1px)"
  ></div>
  <div
    class="pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 bg-foreground shadow-[0_0_0_1px_var(--background)]"
    style="left: {pacePct}%"
  ></div>
  <div
    class="pointer-events-none absolute -top-1.5 size-0 -translate-x-1/2 border-x-[5px] border-t-[6px] border-x-transparent border-t-foreground drop-shadow-[0_0_1px_var(--background)]"
    style="left: {pacePct}%"
  ></div>
</div>
