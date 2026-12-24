<script lang="ts">
import iconDashboard from '@ktibow/iconset-material-symbols/dashboard-outline-rounded'
import iconDashboardActive from '@ktibow/iconset-material-symbols/dashboard-rounded'
import iconDebts from '@ktibow/iconset-material-symbols/group-outline-rounded'
import iconDebtsActive from '@ktibow/iconset-material-symbols/group-rounded'
import iconTransactions from '@ktibow/iconset-material-symbols/receipt-long-outline-rounded'
import iconTransactionsActive from '@ktibow/iconset-material-symbols/receipt-long-rounded'
import iconPlanning from '@ktibow/iconset-material-symbols/savings-outline-rounded'
import iconPlanningActive from '@ktibow/iconset-material-symbols/savings-rounded'
import MaterialIcon from '@/components/common/MaterialIcon.svelte'
import { cn } from '@/lib/utils'

interface Props {
  active: string
  onChange: (path: string) => void
}

let { active, onChange }: Props = $props()

const items = [
  { path: '/', label: 'Transactions', icon: iconTransactions, activeIcon: iconTransactionsActive },
  { path: '/debts', label: 'Debts', icon: iconDebts, activeIcon: iconDebtsActive },
  { path: '/budgets', label: 'Planning', icon: iconPlanning, activeIcon: iconPlanningActive },
  { path: '/dashboard', label: 'Dashboard', icon: iconDashboard, activeIcon: iconDashboardActive },
]
</script>

<nav
  aria-label="Primary navigation"
  class="fixed right-0 bottom-0 left-0 z-40 grid h-[calc(76px+env(safe-area-inset-bottom))] grid-cols-4 border-t border-border bg-surface-container-lowest px-2 pb-[env(safe-area-inset-bottom)] lg:hidden"
>
  {#each items as item (item.path)}
    {@const selected = active === item.path || (item.path === '/' && active === '/yearly')}
    <button
      type="button"
      aria-current={selected ? 'page' : undefined}
      class="flex h-full flex-col items-center justify-center gap-px px-1 transition-colors"
      onclick={() => onChange(item.path)}
    >
      <span
        class={cn(
          'flex h-[30px] w-[58px] items-center justify-center rounded-[8px] transition-colors',
          selected ? 'bg-secondary-container text-primary' : 'text-on-surface-variant',
        )}
      >
        <MaterialIcon icon={selected ? item.activeIcon : item.icon} size={21} />
      </span>
      <span
        class={cn(
          'text-[11px] leading-none',
          selected ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground',
        )}
      >
        {item.label}
      </span>
    </button>
  {/each}
</nav>
