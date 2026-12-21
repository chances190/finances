<script lang="ts">
import iconPlanning from '@ktibow/iconset-material-symbols/account-balance-wallet'
import iconDashboard from '@ktibow/iconset-material-symbols/dashboard'
import iconDebts from '@ktibow/iconset-material-symbols/group'
import iconTransactions from '@ktibow/iconset-material-symbols/receipt-long'
import { Icon } from 'm3-svelte'
import { cn } from '@/lib/utils'

interface Props {
  active: string
  onChange: (path: string) => void
}

let { active, onChange }: Props = $props()

const items = [
  { path: '/', label: 'Transactions', icon: iconTransactions },
  { path: '/debts', label: 'Debts', icon: iconDebts },
  { path: '/budgets', label: 'Planning', icon: iconPlanning },
  { path: '/dashboard', label: 'Dashboard', icon: iconDashboard },
]
</script>

<nav
  aria-label="Primary navigation"
  class="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t border-border bg-surface-container px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] lg:hidden"
>
  {#each items as item (item.path)}
    {@const selected = active === item.path || (item.path === '/' && active === '/yearly')}
    <button
      type="button"
      aria-current={selected ? 'page' : undefined}
      class="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors"
      onclick={() => onChange(item.path)}
    >
      <span
        class={cn(
          'flex h-8 w-16 items-center justify-center rounded-full transition-colors',
          selected
            ? 'bg-secondary-container text-on-secondary-container'
            : 'text-on-surface-variant',
        )}
      >
        <Icon icon={item.icon} size={24} />
      </span>
      <span
        class={cn(
          'text-[11px] leading-tight',
          selected ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground',
        )}
      >
        {item.label}
      </span>
    </button>
  {/each}
</nav>
