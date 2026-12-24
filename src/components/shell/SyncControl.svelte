<script lang="ts">
import iconCloudCheck from '@ktibow/iconset-material-symbols/cloud-done-outline-rounded'
import iconCloudOff from '@ktibow/iconset-material-symbols/cloud-off-outline-rounded'
import iconCloudUpload from '@ktibow/iconset-material-symbols/cloud-upload'
import iconAlert from '@ktibow/iconset-material-symbols/error-outline-rounded'
import iconSync from '@ktibow/iconset-material-symbols/sync-rounded'
import MaterialIcon from '@/components/common/MaterialIcon.svelte'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { sync } from '@/lib/stores/sync.svelte'

const STATUS_LABEL: Record<string, string> = {
  disconnected: 'Not connected',
  'needs-reconnect': 'Reconnect required',
  idle: 'Up to date',
  syncing: 'Syncing…',
  error: 'Sync error',
  conflict: 'Needs review',
}

let open = $state(false)
const connected = $derived(sync.meta.fileId !== null)
const busy = $derived(sync.status === 'syncing')
const warningTone = $derived(
  sync.status === 'error' || sync.status === 'needs-reconnect' || sync.status === 'conflict'
    ? 'text-tertiary'
    : '',
)

function formatLastSynced(timestamp: number | null): string {
  if (!timestamp) return 'Never'
  return new Date(timestamp).toLocaleString()
}
</script>

{#snippet statusIcon(value: string)}
  {#if value === 'syncing'}
    <span class="animate-spin"><MaterialIcon icon={iconSync} size={20} /></span>
  {:else if value === 'idle'}
    <MaterialIcon icon={iconCloudCheck} size={20} />
  {:else if value === 'error' || value === 'conflict'}
    <MaterialIcon icon={iconAlert} size={20} />
  {:else}
    <MaterialIcon icon={iconCloudOff} size={20} />
  {/if}
{/snippet}

<Button
  variant="ghost"
  size="icon"
  class="size-10 rounded-full text-on-surface-variant {warningTone}"
  aria-label={`Backup and sync: ${STATUS_LABEL[sync.status] ?? sync.status}`}
  onclick={() => {
    open = true
  }}
>
  {@render statusIcon(sync.status)}
</Button>

<Dialog bind:open>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Sync</DialogTitle>
      <DialogDescription>Backup and sync your transactions through Google Drive.</DialogDescription>
    </DialogHeader>

    <div class="panel divide-y divide-border px-3.5 py-1 text-[12.5px]">
      <div class="flex items-center justify-between gap-2 py-2.5">
        <span class="text-muted-foreground">Status</span>
        <span class="flex items-center gap-1.5 font-medium {warningTone}">
          {@render statusIcon(sync.status)}
          {STATUS_LABEL[sync.status] ?? sync.status}
        </span>
      </div>
      <div class="flex items-center justify-between gap-2 py-2.5">
        <span class="text-muted-foreground">Last synced</span>
        <span class="font-mono text-xs tabular-nums"
          >{formatLastSynced(sync.meta.lastSyncedAt)}</span
        >
      </div>
      {#if sync.status === 'needs-reconnect'}
        <p class="py-2.5 text-muted-foreground">
          Google sign-in expired. Reconnect to resume syncing — your local data is safe.
        </p>
      {:else if sync.error}
        <p class="py-2.5 text-xs text-tertiary">{sync.error}</p>
      {/if}
      {#if !sync.configured}
        <p class="py-2.5 text-muted-foreground">
          Set `VITE_GOOGLE_CLIENT_ID` on the client and `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
          on the Pages Function to enable sync.
        </p>
      {/if}
    </div>

    <DialogFooter>
      {#if connected}
        <Button variant="outline" onclick={sync.disconnect}>Disconnect</Button>
        <Button onclick={() => void sync.syncNow()} disabled={busy || !sync.configured}>
          {busy ? 'Syncing…' : sync.status === 'needs-reconnect' ? 'Reconnect' : 'Sync now'}
        </Button>
      {:else}
        <Button onclick={() => void sync.connect()} disabled={busy || !sync.configured}>
          <MaterialIcon icon={iconCloudUpload} size={18} />
          {busy ? 'Connecting…' : 'Connect Google Drive'}
        </Button>
      {/if}
    </DialogFooter>
  </DialogContent>
</Dialog>

{#if sync.conflict}
  <Dialog
    open
    onOpenChange={(next) => {
      if (!next) sync.dismissConflict()
    }}
  >
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Backup changed</DialogTitle>
        <DialogDescription>
          <span class="block">
            The remote backup is newer than the last sync on this device, and you have local changes
            that have not been uploaded.
          </span>
          <span class="mt-2 block">
            Pull replaces this device's data with the remote backup. Push keeps this device's data
            and replaces the remote backup.
          </span>
        </DialogDescription>
      </DialogHeader>

      <DialogFooter>
        <Button variant="outline" onclick={() => void sync.resolveConflict('push')} disabled={busy}>
          Push to Remote
        </Button>
        <Button onclick={() => void sync.resolveConflict('pull')} disabled={busy}>
          Pull from Remote
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
{/if}
