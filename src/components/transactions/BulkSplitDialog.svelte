<script lang="ts">
import FieldError from '@/components/common/FieldError.svelte'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyInput } from '@/components/ui/money-input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import type { SplitMode } from './split-types'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: SplitMode
  people: string
  custom: string
  onSubmit: () => void
}

let {
  open,
  onOpenChange,
  mode = $bindable('none'),
  people = $bindable(''),
  custom = $bindable(''),
  onSubmit,
}: Props = $props()
</script>

<Dialog {open} {onOpenChange}>
  <DialogContent variant="sheet">
    <DialogHeader>
      <DialogTitle>Edit split / debt</DialogTitle>
    </DialogHeader>
    <form
      class="space-y-4"
      onsubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <SegmentedControl
        aria-label="Bulk split mode"
        class="w-full"
        value={mode}
        onValueChange={(value) => {
          mode = value as SplitMode
        }}
        options={[
          { value: 'none', label: 'Only me' },
          { value: 'even', label: 'Evenly' },
          { value: 'for-them', label: 'For them' },
          { value: 'custom', label: 'Custom' },
        ]}
      />
      {#if mode !== 'none'}
        <div class="space-y-1">
          <Label for="bulk-split-people">Person name(s)</Label>
          <Input
            id="bulk-split-people"
            placeholder="Pai, Carol, Marcos"
            value={people}
            oninput={(event) => {
              people = event.currentTarget.value
            }}
          />
        </div>
        {#if mode === 'custom'}
          <div class="space-y-1">
            <Label for="bulk-split-custom">Custom share per person (R$)</Label>
            <MoneyInput
              id="bulk-split-custom"
              value={custom}
              onValueChange={(value) => {
                custom = value
              }}
            />
          </div>
        {/if}
        {#if people.trim() === ''}
          <FieldError message="Enter at least one person" />
        {/if}
      {/if}
      <Button type="submit" class="w-full">Apply split</Button>
    </form>
  </DialogContent>
</Dialog>
