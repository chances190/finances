<script lang="ts">
import iconCloudCheck from '@ktibow/iconset-material-symbols/cloud-done'
import iconCloudOff from '@ktibow/iconset-material-symbols/cloud-off'
import iconCloudUpload from '@ktibow/iconset-material-symbols/cloud-upload'
import iconAlert from '@ktibow/iconset-material-symbols/error'
import iconSync from '@ktibow/iconset-material-symbols/sync'
import { Icon } from 'm3-svelte'
import { onMount } from 'svelte'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { preloadGoogleIdentity } from '@/data/sync/googleIdentity'
import { startSync, sync } from '@/lib/stores/sync.svelte'

const STATUS_LABEL: Record<string, string> = {
  disconnected: 'Not connected',
  'needs-reconnect': 'Reconnect required',
  idle: 'Up to date',
  syncing: 'Syncing…',
  error: 'Sync error',
  conflict: 'Needs review',
}

onMount(() => {
  preloadGoogleIdentity()
  return startSync()
})

let open = $state(false)
const connected = $derived(sync.meta.fileId !== null)
const busy = $derived(sync.status === 'syncing')

function formatLastSynced(timestamp: number | null): string {
  if (!timestamp) return 'Never'
  return new Date(timestamp).toLocaleString()
}
</script>

{#snippet statusIcon(value: string)}
  {#if value === 'syncing'}
    <span class="animate-spin"><Icon icon={iconSync} size={22} /></span>
  {:else if value === 'idle'}
    <Icon icon={iconCloudCheck} size={22} />
  {:else if value === 'error' || value === 'conflict'}
    <Icon icon={iconAlert} size={22} />
  {:else}
    <Icon icon={iconCloudOff} size={22} />
  {/if}
{/snippet}

<Button
  variant="ghost"
  size="icon"
  class={sync.status === 'needs-reconnect' ? 'text-muted-foreground' : ''}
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

    <div class="panel grid gap-2 p-3">
      <div class="flex items-center justify-between gap-2">
        <span class="text-muted-foreground">Status</span>
        <span class="flex items-center gap-1 font-medium">
          {@render statusIcon(sync.status)}
          {STATUS_LABEL[sync.status] ?? sync.status}
        </span>
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="text-muted-foreground">Last synced</span>
        <span>{formatLastSynced(sync.meta.lastSyncedAt)}</span>
      </div>
      {#if sync.status === 'needs-reconnect'}
        <p class="text-muted-foreground">
          Google sign-in expired. Reconnect to resume syncing — your local data is safe.
        </p>
      {:else if sync.error}
        <p class="text-destructive">{sync.error}</p>
      {/if}
      {#if !sync.configured}
        <p class="text-muted-foreground">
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
          <Icon icon={iconCloudUpload} size={18} />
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
