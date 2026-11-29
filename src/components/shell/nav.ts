export type NavIconName =
  | 'transactions'
  | 'budgets'
  | 'debts'
  | 'dashboard'
  | 'trends'
  | 'history'
  | 'settings'

export interface NavItem {
  path: string
  label: string
  icon: NavIconName
}

export const navItems: NavItem[] = [
  { path: '/', label: 'Transactions', icon: 'transactions' },
  { path: '/debts', label: 'Debts', icon: 'debts' },
  { path: '/budgets', label: 'Planning', icon: 'budgets' },
  { path: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { path: '/history', label: 'History', icon: 'history' },
  { path: '/settings', label: 'Settings', icon: 'settings' },
]
