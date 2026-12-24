import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  type ChartData,
  Chart as ChartJS,
  type ChartOptions,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Tooltip,
} from 'chart.js'
import annotationPlugin from 'chartjs-plugin-annotation'
import type { FutureCommitment, SpendingPaceResult } from '@/domain/calculations'
import { resolveCategoryHue } from '@/domain/category-colors'
import { CHART_COLORS } from '@/domain/constants'
import type { DisplayPaymentMethod } from '@/domain/ledger'
import { formatAxisCurrency, formatCurrency } from '@/lib/currency'
import { formatMonthShort } from '@/lib/dates'
import { appearance } from '@/lib/stores/appearance.svelte'

ChartJS.register(
  CategoryScale,
  Filler,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  BarController,
  LineController,
  PieController,
  Tooltip,
  annotationPlugin,
)

const CHART_SANS = "'Roboto', system-ui, sans-serif"
const CHART_MONO = "'Roboto Mono', ui-monospace, monospace"

ChartJS.defaults.font.family = CHART_SANS
ChartJS.defaults.font.size = 11

export interface ChartPalette {
  dark: boolean
  border: string
  grid: string
  muted: string
  foreground: string
  popover: string
  surface: string
  categoryL: string
  categoryC: string
  series: typeof CHART_COLORS
  actualBar: string
  payment: Record<DisplayPaymentMethod, string>
}

const SERIES_DARK: typeof CHART_COLORS = {
  income: '#86cfa3',
  expense: '#f0a49c',
  primary: '#8bc9c0',
  warning: '#e3b294',
  suggestion: '#a7b4af',
  projection: '#a3c4ec',
  balance: '#8bc9c0',
  budgeted: '#77847f',
  actual: '#8bc9c0',
}

const PAYMENT_METHOD_VARS: Record<DisplayPaymentMethod, string> = {
  'Debit/PIX': '--pay-debit',
  Credit: '--pay-credit',
  'Voucher Debit': '--pay-voucher',
  Cash: '--pay-cash',
  Salary: '--pay-salary',
  Transfer: '--pay-transfer',
  'Voucher Income': '--pay-voucher-income',
  'Someone else': '--pay-other',
}

export function paymentMethodChartColor(
  method: DisplayPaymentMethod,
  palette: ChartPalette,
): string {
  return palette.payment[method]
}

function readVar(style: CSSStyleDeclaration, name: string, fallback: string): string {
  return style.getPropertyValue(name).trim() || fallback
}

function withAlpha(color: string, alpha: number): string {
  const hex = color.trim().replace('#', '')
  if (!/^[0-9a-f]{3,8}$/i.test(hex)) return color
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map((part) => part + part)
          .join('')
      : hex
  const red = Number.parseInt(full.slice(0, 2), 16)
  const green = Number.parseInt(full.slice(2, 4), 16)
  const blue = Number.parseInt(full.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

let cachedPalette: { key: string; palette: ChartPalette } | null = null

export function chartPalette(): ChartPalette {
  const dark = appearance.resolved === 'dark'
  const key = `${dark ? 'dark' : 'light'}:${appearance.seed}`
  if (cachedPalette?.key === key) return cachedPalette.palette

  const style = typeof document === 'undefined' ? null : getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) =>
    style ? readVar(style, name, fallback) : fallback

  const probe = typeof document === 'undefined' ? null : document.createElement('span')
  if (probe) {
    probe.style.display = 'none'
    document.body.appendChild(probe)
  }
  const color = (name: string, fallback: string) => {
    if (!probe) return fallback
    probe.style.color = `var(${name})`
    const value = getComputedStyle(probe).color
    return value && value !== 'rgba(0, 0, 0, 0)' ? value : fallback
  }

  try {
    const series = dark ? SERIES_DARK : CHART_COLORS
    const payment = {} as Record<DisplayPaymentMethod, string>
    const paymentFallback = color('--muted-foreground', dark ? '#a7b4af' : '#5d6a66')
    for (const [method, variable] of Object.entries(PAYMENT_METHOD_VARS) as [
      DisplayPaymentMethod,
      string,
    ][]) {
      payment[method] = color(variable, paymentFallback)
    }
    const palette: ChartPalette = {
      dark,
      border: color('--hairline', dark ? 'rgba(255,255,255,0.075)' : 'rgba(24,33,31,0.075)'),
      grid: color('--chart-grid', dark ? 'rgba(233,239,236,0.10)' : 'rgba(24,33,31,0.10)'),
      muted: color('--m3c-on-surface-variant', dark ? '#a7b4af' : '#5d6a66'),
      foreground: color('--m3c-on-surface', dark ? '#e9efec' : '#18211f'),
      popover: color('--m3c-surface-container-lowest', dark ? '#191f1d' : '#ffffff'),
      surface: color('--m3c-surface-container-lowest', dark ? '#191f1d' : '#ffffff'),
      categoryL: read('--category-l', dark ? '78%' : '55%'),
      categoryC: read('--category-c', dark ? '0.1' : '0.14'),
      series: {
        income: color('--chart-income', series.income),
        expense: color('--chart-expense', series.expense),
        primary: color('--chart-3', series.primary),
        warning: color('--chart-3', series.warning),
        suggestion: color('--chart-3', series.suggestion),
        projection: color('--chart-2', series.projection),
        balance: color('--chart-1', series.balance),
        budgeted: color('--chart-budgeted', series.budgeted),
        actual: color('--chart-1', series.actual),
      },
      actualBar: color('--chart-1', dark ? SERIES_DARK.actual : CHART_COLORS.actual),
      payment,
    }
    cachedPalette = { key, palette }
    return palette
  } finally {
    probe?.remove()
  }
}

function baseOptions(palette: ChartPalette): ChartOptions {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    layout: { padding: { top: 4, right: 6, bottom: 2, left: 2 } },
    animation: { duration: 320, easing: 'easeOutQuart' },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: palette.popover,
        borderColor: palette.border,
        borderWidth: 1,
        titleColor: palette.foreground,
        bodyColor: palette.foreground,
        padding: 10,
        cornerRadius: 10,
        boxPadding: 4,
        usePointStyle: true,
        titleFont: { family: CHART_SANS, size: 11, weight: 600 },
        bodyFont: { family: CHART_MONO, size: 11, weight: 500 },
        callbacks: {
          label: (context) => {
            const parsed = context.parsed as number | { y?: number; x?: number }
            const horizontal = context.chart.options.indexAxis === 'y'
            const value =
              typeof parsed === 'number'
                ? parsed
                : horizontal
                  ? (parsed.x ?? 0)
                  : (parsed.y ?? parsed.x ?? 0)
            return `${context.dataset.label ?? ''}: ${formatCurrency(value)}`
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: palette.muted,
          font: { family: CHART_MONO, size: 10.5, weight: 500 },
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: 12,
        },
      },
      y: {
        beginAtZero: true,
        min: 0,
        grid: { color: palette.grid, drawTicks: false },
        border: { display: false },
        ticks: {
          color: palette.muted,
          font: { family: CHART_MONO, size: 10.5, weight: 500 },
          maxTicksLimit: 5,
          callback: (value) => formatAxisCurrency(Number(value)),
        },
      },
    },
  }
}

function withAnnotation(
  options: ChartOptions,
  currentDay: number,
  palette: ChartPalette,
): ChartOptions {
  return {
    ...options,
    plugins: {
      ...options.plugins,
      annotation: {
        annotations: {
          today: {
            type: 'line',
            xMin: String(currentDay),
            xMax: String(currentDay),
            borderColor: palette.muted,
            borderDash: [2, 3],
            borderWidth: 1,
            label: {
              content: 'Today',
              position: 'end',
              yAdjust: 4,
              font: { family: CHART_MONO, size: 9, weight: 500 },
              color: palette.muted,
            },
          },
        },
      },
    },
  }
}

function barDataset(label: string, data: number[], color: string) {
  return {
    type: 'bar' as const,
    label,
    data,
    backgroundColor: color,
    borderWidth: 0,
    borderRadius: 4,
    borderSkipped: false,
    maxBarThickness: 28,
    categoryPercentage: 0.72,
    barPercentage: 0.78,
  }
}

function lineDataset(
  label: string,
  data: (number | null)[],
  color: string,
  dashed: boolean | number[] = false,
) {
  return {
    type: 'line' as const,
    label,
    data,
    borderColor: color,
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderDash: Array.isArray(dashed) ? dashed : dashed ? [4, 5] : undefined,
    pointRadius: 0,
    pointHoverRadius: 3,
    pointHitRadius: 12,
    tension: 0.35,
    spanGaps: true,
  }
}

export function buildPaceChart(
  data: SpendingPaceResult['daily'],
  currentDay: number,
  palette: ChartPalette,
  mode: 'daily' | 'cumulative',
): { data: ChartData; options: ChartOptions } {
  const labels = data.map((entry) => String(entry.day))
  const datasets =
    mode === 'daily'
      ? [
          {
            ...barDataset(
              'Actual',
              data.map((entry) => entry.actual),
              palette.series.actual,
            ),
            order: 2,
          },
          {
            ...lineDataset(
              'Trend',
              data.map((entry) => entry.trend),
              palette.series.projection,
            ),
            order: 1,
          },
          {
            ...lineDataset(
              'Daily quota',
              data.map((entry) => entry.reference),
              palette.series.primary,
              true,
            ),
            order: 0,
          },
        ]
      : [
          {
            ...lineDataset(
              'Actual',
              data.map((entry) => entry.actual),
              palette.series.actual,
            ),
            fill: true,
            backgroundColor: withAlpha(palette.series.actual, palette.dark ? 0.12 : 0.1),
            order: 2,
          },
          {
            ...lineDataset(
              'Projection',
              data.map((entry) => entry.trend),
              palette.series.projection,
              [1, 3],
            ),
            order: 1,
          },
          {
            ...lineDataset(
              'Daily quota',
              data.map((entry) => entry.reference),
              palette.series.primary,
              true,
            ),
            order: 0,
          },
        ]

  const options = withAnnotation(baseOptions(palette), currentDay, palette)
  const tooltip = options.plugins?.tooltip
  return {
    data: { labels, datasets },
    options: {
      ...options,
      plugins: {
        ...options.plugins,
        tooltip: {
          ...tooltip,
          callbacks: {
            ...tooltip?.callbacks,
            title: (items) => (items.length > 0 ? `Day ${items[0].label}` : ''),
          },
        },
      },
    },
  }
}

export function buildPaymentPie(
  data: { name: string; value: number; color: string }[],
  palette: ChartPalette,
): { data: ChartData; options: ChartOptions } {
  const options = baseOptions(palette)
  return {
    data: {
      labels: data.map((entry) => entry.name),
      datasets: [
        {
          data: data.map((entry) => entry.value),
          backgroundColor: data.map((entry) => entry.color),
          borderColor: palette.surface,
          borderWidth: 2,
          hoverOffset: 3,
        },
      ],
    },
    options: {
      ...(options as ChartOptions<'doughnut'>),
      cutout: '64%',
      scales: {},
      plugins: {
        ...options.plugins,
        tooltip: {
          ...options.plugins?.tooltip,
          callbacks: {
            label: (context) => `${context.label}: ${formatCurrency(Number(context.parsed))}`,
          },
        },
      },
    } as ChartOptions,
  }
}

export function buildMonthlyChart(
  data: { referenceMonth: string; income: number; expenses: number }[],
  palette: ChartPalette,
): { data: ChartData; options: ChartOptions } {
  return {
    data: {
      labels: data.map((entry) => formatMonthShort(entry.referenceMonth)),
      datasets: [
        barDataset(
          'Income',
          data.map((entry) => entry.income),
          palette.series.income,
        ),
        barDataset(
          'Spending',
          data.map((entry) => entry.expenses),
          palette.series.expense,
        ),
      ],
    },
    options: baseOptions(palette),
  }
}

export function categoryChartColor(
  category: string,
  stored: string | undefined,
  palette: ChartPalette,
): string {
  return `oklch(${palette.categoryL} ${palette.categoryC} ${resolveCategoryHue(category, stored)})`
}

export function buildCategoryTrends(
  data: { month: string; [category: string]: number | string }[],
  series: { name: string; color: string }[],
  palette: ChartPalette,
): { data: ChartData; options: ChartOptions } {
  return {
    data: {
      labels: data.map((entry) => formatMonthShort(entry.month)),
      datasets: series.map(({ name, color }) => ({
        ...lineDataset(
          name,
          data.map((entry) => Number(entry[name] ?? 0)),
          color,
        ),
        tension: 0.2,
        pointRadius: 0,
        pointHoverRadius: 0,
      })),
    },
    options: baseOptions(palette),
  }
}

export function buildCommitmentsChart(
  data: FutureCommitment[],
  max: number,
  palette: ChartPalette,
): { data: ChartData; options: ChartOptions } {
  const options = baseOptions(palette)
  return {
    data: {
      labels: data.map((entry) => formatMonthShort(entry.referenceMonth)),
      datasets: [
        barDataset(
          'Total',
          data.map((entry) => entry.total),
          palette.series.actual,
        ),
      ],
    },
    options:
      max > 0
        ? { ...options, scales: { ...options.scales, y: { ...options.scales?.y, max } } }
        : options,
  }
}
