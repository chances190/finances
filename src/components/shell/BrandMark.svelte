<script lang="ts">
interface Props {
  class?: string
}

let { class: className = 'size-7' }: Props = $props()
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="0 0 512 512"
  class={className}
  role="img"
  aria-label="Finances"
>
  <rect width="512" height="512" rx="150" fill="var(--m3c-primary)" />
  <rect x="120" y="296" width="64" height="96" fill="var(--m3c-on-primary)" />
  <rect x="224" y="216" width="64" height="176" fill="var(--m3c-on-primary)" />
  <rect x="328" y="136" width="64" height="256" fill="var(--m3c-on-primary)" />
</svg>
