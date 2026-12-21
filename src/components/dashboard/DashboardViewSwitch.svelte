<script lang="ts">
import { SegmentedControl } from '@/components/ui/segmented-control'
import { navigate, router } from '@/lib/router.svelte'

interface Props {
  class?: string
}

let { class: className }: Props = $props()

const searchParams = $derived(new URLSearchParams(router.search))
const view = $derived(searchParams.get('view') === 'yearly' ? 'yearly' : 'monthly')

function setView(value: string) {
  const next = new URLSearchParams(router.search)
  if (value === 'yearly') next.set('view', 'yearly')
  else next.delete('view')
  const path = value === 'monthly' && router.path === '/yearly' ? '/dashboard' : router.path
  const query = next.toString()
  navigate(query ? `${path}?${query}` : path, { replace: true })
}
</script>

<SegmentedControl
  aria-label="Dashboard period"
  class={className}
  value={view}
  options={[
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly' },
  ]}
  onValueChange={setView}
/>
