<script lang="ts">
import iconPlanning from '@ktibow/iconset-material-symbols/account-balance-wallet'
import iconDashboard from '@ktibow/iconset-material-symbols/dashboard'
import iconDebts from '@ktibow/iconset-material-symbols/group'
import iconHistory from '@ktibow/iconset-material-symbols/history'
import iconTransactions from '@ktibow/iconset-material-symbols/receipt-long'
import iconSettings from '@ktibow/iconset-material-symbols/settings'
import { Icon } from 'm3-svelte'
import type { NavIconName } from './nav'

interface Props {
  name: NavIconName
  class?: string
}

let { name, class: className }: Props = $props()

const icons = {
  transactions: iconTransactions,
  budgets: iconPlanning,
  debts: iconDebts,
  dashboard: iconDashboard,
  trends: iconDashboard,
  history: iconHistory,
  settings: iconSettings,
}
</script>

<span class={className}>
  <Icon icon={icons[name]} size={20} />
</span>
