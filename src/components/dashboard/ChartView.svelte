<script lang="ts">
import { type ChartData, Chart as ChartJS, type ChartOptions, type ChartType } from 'chart.js'
import { onMount } from 'svelte'
import './chart-config'

interface Props {
  type: ChartType
  data: ChartData
  options: ChartOptions
  label: string
}

let { type, data, options, label }: Props = $props()

let canvas = $state<HTMLCanvasElement | null>(null)
let chart: ChartJS | null = null

const table = $derived.by(() => {
  const labels = data.labels ?? []
  const series = data.datasets.map((dataset) => ({
    label: dataset.label ?? 'Value',
    values: (dataset.data ?? []) as unknown[],
  }))
  return {
    headers: series.map((entry) => entry.label),
    rows: labels.map((entry, index) => ({
      label: String(entry),
      values: series.map((entry) => {
        const value = entry.values[index]
        return value === null || value === undefined ? '—' : String(value)
      }),
    })),
  }
})

onMount(() => {
  if (!canvas) return
  chart = new ChartJS(canvas, { type, data, options })
  return () => {
    chart?.destroy()
    chart = null
  }
})

$effect(() => {
  const current = chart
  if (!current) return
  current.data = data
  current.options = options
  current.update('none')
})
</script>

<div class="contents">
  <div class="relative h-full w-full" role="img" aria-label={label}>
    <canvas bind:this={canvas} aria-hidden="true"></canvas>
  </div>
  {#if table.rows.length > 0}
    <div class="sr-only">
      <table>
        <caption>
          {label}
        </caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            {#each table.headers as header (header)}
              <th scope="col">{header}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each table.rows as row (row.label)}
            <tr>
              <th scope="row">{row.label}</th>
              {#each row.values as value, index (index)}
                <td>{value}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
