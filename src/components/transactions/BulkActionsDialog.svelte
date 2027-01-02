<script lang="ts">
import iconCallSplit from '@ktibow/iconset-material-symbols/call-split'
import iconCategory from '@ktibow/iconset-material-symbols/category'
import iconCheckCircle from '@ktibow/iconset-material-symbols/check-circle'
import iconDelete from '@ktibow/iconset-material-symbols/delete'
import MaterialIcon from '@/components/common/MaterialIcon.svelte'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  count: number
  onEditCategory: () => void
  onEditSplit: () => void
  onReimburse: () => void
  onDelete: () => void
}

let { open, onOpenChange, count, onEditCategory, onEditSplit, onReimburse, onDelete }: Props =
  $props()
</script>

<Dialog {open} {onOpenChange}>
  <DialogContent variant="sheet">
    <DialogHeader>
      <DialogTitle>{count} selected</DialogTitle>
    </DialogHeader>
    <div class="panel mt-1 flex flex-col divide-y divide-border overflow-hidden">
      <button
        type="button"
        class="flex min-h-[52px] items-center gap-2.5 px-3.5 text-left text-[14px] font-medium transition-colors hover:bg-primary/8"
        onclick={onEditCategory}
      >
        <MaterialIcon icon={iconCategory} size={20} class="text-muted-foreground" />
        <span>Edit category</span>
      </button>
      <button
        type="button"
        class="flex min-h-[52px] items-center gap-2.5 px-3.5 text-left text-[14px] font-medium transition-colors hover:bg-primary/8"
        onclick={onEditSplit}
      >
        <MaterialIcon icon={iconCallSplit} size={20} class="text-muted-foreground" />
        <span>Edit split / debt</span>
      </button>
      <button
        type="button"
        class="flex min-h-[52px] items-center gap-2.5 px-3.5 text-left text-[14px] font-medium transition-colors hover:bg-primary/8"
        onclick={onReimburse}
      >
        <MaterialIcon icon={iconCheckCircle} size={20} class="text-muted-foreground" />
        <span>Reimburse purchases</span>
      </button>
      <button
        type="button"
        class="flex min-h-[52px] items-center gap-2.5 px-3.5 text-left text-[14px] font-medium text-destructive transition-colors hover:bg-destructive/10"
        onclick={onDelete}
      >
        <MaterialIcon icon={iconDelete} size={20} />
        <span>Delete selected</span>
      </button>
    </div>
  </DialogContent>
</Dialog>
