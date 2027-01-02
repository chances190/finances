<script lang="ts">
import { PercentIcon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Badge } from '@/components/ui/badge'
import { BADGE_GREEN, type PersonData } from './debt-helpers'

interface Props {
  person: PersonData
}

let { person }: Props = $props()
</script>

{#if person.allSettled}
  <Badge variant="outline" class={BADGE_GREEN}>Paid</Badge>
{:else if person.anySettled}
  <span title="Partially paid">
    <HugeiconsIcon
      icon={PercentIcon}
      size={16}
      class="size-3.5 text-tertiary"
      aria-label="Partially paid"
    />
  </span>
{/if}
