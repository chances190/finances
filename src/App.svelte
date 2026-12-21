<script lang="ts">
import iconHistory from '@ktibow/iconset-material-symbols/history'
import iconSettings from '@ktibow/iconset-material-symbols/settings'
import { Icon } from 'm3-svelte'
import { onMount } from 'svelte'
import BudgetPage from '@/components/budgets/BudgetPage.svelte'
import AuditLogPanel from '@/components/common/AuditLogPanel.svelte'
import DashboardPage from '@/components/dashboard/DashboardPage.svelte'
import DebtPage from '@/components/debts/DebtPage.svelte'
import SettingsPage from '@/components/settings/SettingsPage.svelte'
import BottomNav from '@/components/shell/BottomNav.svelte'
import BrandMark from '@/components/shell/BrandMark.svelte'
import NavIcon from '@/components/shell/NavIcon.svelte'
import { navItems } from '@/components/shell/nav'
import SyncControl from '@/components/shell/SyncControl.svelte'
import Toasts from '@/components/shell/Toasts.svelte'
import TransactionsPage from '@/components/transactions/TransactionsPage.svelte'
import { initRouter, navigate, router } from '@/lib/router.svelte'
import { initAppearance } from '@/lib/stores/appearance.svelte'
import { finance, flushFinance, loadFinance } from '@/lib/stores/finance.svelte'
import { toast } from '@/lib/stores/toast.svelte'
import { initViewport } from '@/lib/viewport'

const monthLabel = new Date().toLocaleDateString('en-GB', {
  month: 'long',
  year: 'numeric',
})

const activeItem = $derived(navItems.find((item) => item.path === router.path) ?? navItems[0])
const activePath = $derived(activeItem.path)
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
  const disposeRouter = initRouter()
  const stopViewport = initViewport()
  window.addEventListener('pagehide', flushFinance)
  return () => {
    disposeRouter()
    stopViewport()
    stopAppearance()
    window.removeEventListener('pagehide', flushFinance)
  }
})
</script>

<svelte:window onkeydown={handleKeydown} />

<a
  href="#main-content"
  class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow"
>
  Skip to content
</a>

<div class="min-h-dvh">
  <header class="app-header sticky top-0 z-40 border-b border-border pt-[env(safe-area-inset-top)]">
    <div
      class="mx-auto flex max-w-7xl items-center justify-between gap-3.5 px-4 py-3 max-lg:gap-3 max-lg:px-3 max-lg:py-2.5"
    >
      <a
        href="/"
        class="flex min-w-0 items-center gap-2.5"
        onclick={(event) => {
          event.preventDefault()
          navigate('/')
        }}
      >
        <BrandMark class="size-8 shrink-0" />
        <span class="min-w-0">
          <span class="brand-name">Finances</span>
          <span class="brand-sub hidden md:block">{monthLabel} · personal ledger</span>
        </span>
      </a>

      <nav class="hidden items-center gap-0.5 lg:flex" aria-label="Main">
        {#each navItems as item (item.path)}
          <button
            type="button"
            aria-current={activePath === item.path ? 'page' : undefined}
            class="nav-item"
            class:is-active={activePath === item.path}
            onclick={() => navigate(item.path)}
          >
            <NavIcon name={item.icon} />
            {item.label}
          </button>
        {/each}
      </nav>

      <div class="flex items-center gap-0.5">
        <SyncControl />
        <button
          type="button"
          aria-label="History"
          title="History"
          class="inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-primary/8 hover:text-foreground lg:hidden"
          onclick={() => navigate('/history')}
        >
          <Icon icon={iconHistory} size={22} />
        </button>
        <button
          type="button"
          aria-label="Settings"
          title="Settings"
          class="inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-primary/8 hover:text-foreground lg:hidden"
          onclick={() => navigate('/settings')}
        >
          <Icon icon={iconSettings} size={22} />
        </button>
      </div>
    </div>
  </header>

  <main
    id="main-content"
    tabindex="-1"
    aria-label={activeItem.label}
    class="mx-auto max-w-7xl px-4 py-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] outline-none max-lg:px-3 max-lg:py-3 lg:pb-6"
  >
    <svelte:boundary onerror={(error) => console.error(error)}>
      {#if router.path === '/budgets'}
        <BudgetPage />
      {:else if router.path === '/debts'}
        <DebtPage />
      {:else if router.path === '/dashboard'}
        <DashboardPage />
      {:else if router.path === '/yearly'}
        <DashboardPage />
      {:else if router.path === '/history'}
        <AuditLogPanel />
      {:else if router.path === '/settings'}
        <SettingsPage />
      {:else}
        <TransactionsPage />
      {/if}

      {#snippet failed(_error, reset)}
        <div
          class="flex min-h-64 flex-col items-center justify-center gap-3 text-sm text-muted-foreground"
        >
          <p>Something went wrong.</p>
          <button type="button" class="underline hover:text-foreground" onclick={reset}>
            Try again
          </button>
        </div>
      {/snippet}
    </svelte:boundary>
  </main>

  <BottomNav active={activePath} onChange={navigate} />
  <Toasts />
</div>
