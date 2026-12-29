<script lang="ts">
import { type Component, onMount } from 'svelte'
import { MediaQuery } from 'svelte/reactivity'
import BottomNav from '@/components/shell/BottomNav.svelte'
import BrandMark from '@/components/shell/BrandMark.svelte'
import NavIcon from '@/components/shell/NavIcon.svelte'
import { navItems } from '@/components/shell/nav'
import SyncControl from '@/components/shell/SyncControl.svelte'
import Toasts from '@/components/shell/Toasts.svelte'
import { preloadGoogleIdentity } from '@/data/sync/googleIdentity'
import { DESKTOP_QUERY } from '@/lib/breakpoints'
import { formatMonthLabel } from '@/lib/dates'
import { initRouter, navigate, router } from '@/lib/router.svelte'
import { initAppearance } from '@/lib/stores/appearance.svelte'
import { finance, flushFinance, loadFinance } from '@/lib/stores/finance.svelte'
import { startSync } from '@/lib/stores/sync.svelte'
import { toast } from '@/lib/stores/toast.svelte'

const loadDashboard = () =>
  import('@/components/dashboard/DashboardPage.svelte').then((module) => module.default)

const routes: Record<string, () => Promise<Component>> = {
  '/': () =>
    import('@/components/transactions/TransactionsPage.svelte').then((module) => module.default),
  '/budgets': () =>
    import('@/components/budgets/BudgetPage.svelte').then((module) => module.default),
  '/debts': () => import('@/components/debts/DebtPage.svelte').then((module) => module.default),
  '/dashboard': loadDashboard,
  '/yearly': loadDashboard,
  '/history': () =>
    import('@/components/common/AuditLogPanel.svelte').then((module) => module.default),
  '/settings': () =>
    import('@/components/settings/SettingsPage.svelte').then((module) => module.default),
}

const desktop = new MediaQuery(DESKTOP_QUERY)

const monthLabel = formatMonthLabel()

const activeItem = $derived(navItems.find((item) => item.path === router.path) ?? navItems[0])
const activePath = $derived(activeItem.path)
const pageLoader = $derived(routes[router.path] ?? routes['/'])
const stopAppearance = initAppearance()

let lastPath = router.path
let focusFrame = 0
$effect(() => {
  const path = router.path
  if (path === lastPath) return
  lastPath = path
  cancelAnimationFrame(focusFrame)
  focusFrame = requestAnimationFrame(() => {
    window.scrollTo({ top: 0 })
    document.getElementById('main-content')?.focus({ preventScroll: true })
  })
  return () => cancelAnimationFrame(focusFrame)
})

function handleKeydown(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey)) return
  const target = event.target
  const isTextEntry =
    target instanceof HTMLElement &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable)
  const isInteractiveControl =
    target instanceof HTMLElement &&
    target.closest(
      'button, a, [role="button"], [role="checkbox"], [role="combobox"], [role="switch"]',
    )
  if (isTextEntry || isInteractiveControl) return

  if (event.key === 'z' && !event.shiftKey) {
    event.preventDefault()
    const latest = finance.state.auditLog[0]
    if (latest) {
      finance.dispatch({ type: 'UNDO', payload: latest.id })
      toast(`Undo: ${latest.description}`, 'info')
    }
  }
  if (event.key === 'y' || (event.key === 'z' && event.shiftKey)) {
    event.preventDefault()
    if (finance.state.redoStack.length > 0) {
      finance.dispatch({ type: 'REDO' })
      toast('Redo', 'info')
    }
  }
}

onMount(() => {
  loadFinance()
  preloadGoogleIdentity()
  const stopSync = startSync()
  const disposeRouter = initRouter()
  window.addEventListener('pagehide', flushFinance)
  return () => {
    disposeRouter()
    stopSync()
    stopAppearance()
    window.removeEventListener('pagehide', flushFinance)
  }
})
</script>

<svelte:window onkeydown={handleKeydown} />

{#snippet pageError(retry: () => void)}
  <div
    class="flex min-h-64 flex-col items-center justify-center gap-3 text-sm text-muted-foreground"
  >
    <p>Something went wrong.</p>
    <button type="button" class="underline hover:text-foreground" onclick={retry}>Try again</button>
  </div>
{/snippet}

<a
  href="#main-content"
  class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-[8px] focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow"
>
  Skip to content
</a>

<div class="min-h-dvh">
  {#if desktop.current}
    <header
      class="app-header sticky top-0 z-40 border-b border-border pt-[env(safe-area-inset-top)]"
    >
      <div class="mx-auto flex max-w-7xl items-center justify-between gap-3.5 px-4 py-3">
        <a
          href="/"
          class="flex min-w-0 items-center gap-2.5"
          onclick={(event) => {
            event.preventDefault()
            navigate('/')
          }}
        >
          <BrandMark class="size-7 shrink-0" />
          <span class="min-w-0">
            <span class="brand-name">Finances</span>
            <span class="brand-sub block">{monthLabel} · personal ledger</span>
          </span>
        </a>

        <nav class="flex items-center gap-0.5" aria-label="Main">
          {#each navItems as item (item.path)}
            <button
              type="button"
              aria-current={activePath === item.path ? 'page' : undefined}
              class="nav-item"
              class:is-active={activePath === item.path}
              onclick={() => navigate(item.path)}
            >
              <NavIcon name={item.icon} active={activePath === item.path} />
              {item.label}
            </button>
          {/each}
        </nav>

        <div class="flex items-center gap-0.5">
          <SyncControl />
        </div>
      </div>
    </header>
  {/if}

  <main
    id="main-content"
    tabindex="-1"
    aria-label={activeItem.label}
    class="mx-auto max-w-7xl px-4 py-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))] outline-none max-lg:px-3 max-lg:pt-[calc(0.75rem+env(safe-area-inset-top))] lg:pb-6"
  >
    <svelte:boundary onerror={(error) => console.error(error)}>
      {#await pageLoader() then Page}
        <Page />
      {:catch}
        {@render pageError(() => location.reload())}
      {/await}

      {#snippet failed(_error, reset)}
        {@render pageError(reset)}
      {/snippet}
    </svelte:boundary>
  </main>

  <BottomNav active={activePath} onChange={navigate} />
  <Toasts />
</div>
