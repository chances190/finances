<script lang="ts">
import iconDashboard from '@ktibow/iconset-material-symbols/dashboard-outline-rounded'
import iconDashboardActive from '@ktibow/iconset-material-symbols/dashboard-rounded'
import iconDebts from '@ktibow/iconset-material-symbols/group-outline-rounded'
import iconDebtsActive from '@ktibow/iconset-material-symbols/group-rounded'
import iconHistory from '@ktibow/iconset-material-symbols/history-rounded'
import iconTransactions from '@ktibow/iconset-material-symbols/receipt-long-outline-rounded'
import iconTransactionsActive from '@ktibow/iconset-material-symbols/receipt-long-rounded'
import iconPlanning from '@ktibow/iconset-material-symbols/savings-outline-rounded'
import iconPlanningActive from '@ktibow/iconset-material-symbols/savings-rounded'
import iconSettings from '@ktibow/iconset-material-symbols/settings-outline-rounded'
import iconSettingsActive from '@ktibow/iconset-material-symbols/settings-rounded'
import MaterialIcon from '@/components/common/MaterialIcon.svelte'
import type { NavIconName } from './nav'

interface Props {
  name: NavIconName
  active?: boolean
  class?: string
}

let { name, active = false, class: className }: Props = $props()

const icons = {
  transactions: { default: iconTransactions, active: iconTransactionsActive },
  budgets: { default: iconPlanning, active: iconPlanningActive },
  debts: { default: iconDebts, active: iconDebtsActive },
  dashboard: { default: iconDashboard, active: iconDashboardActive },
  trends: { default: iconDashboard, active: iconDashboardActive },
  history: { default: iconHistory, active: iconHistory },
  settings: { default: iconSettings, active: iconSettingsActive },
}
</script>

<span class={className}>
  <MaterialIcon icon={active ? icons[name].active : icons[name].default} size={20} />
</span>
