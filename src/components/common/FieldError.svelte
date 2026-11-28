<script lang="ts">
interface Props {
  id?: string
  message: string | null | undefined
}

let { id, message }: Props = $props()
</script>

{#if message}
  <p {id} class="text-xs text-destructive">{message}</p>
{/if}
