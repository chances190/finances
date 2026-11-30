const normalize = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path)

let path = $state(normalize(window.location.pathname))
let search = $state(window.location.search)

function sync() {
  path = normalize(window.location.pathname)
  search = window.location.search
}

export const router = {
  get path() {
    return path
  },
  get search() {
    return search
  },
  query() {
    return new URLSearchParams(search)
  },
}

export function navigate(to: string, options: { replace?: boolean } = {}) {
  const target = to.startsWith('/') ? to : `/${to}`
  if (target === path + search) return
  if (options.replace) {
    window.history.replaceState(null, '', target)
  } else {
    window.history.pushState(null, '', target)
  }
  sync()
}

export function replaceQuery(next: URLSearchParams, replace = true): void {
  const query = next.toString()
  navigate(query ? `${path}?${query}` : path, { replace })
}

export function setQueryParam(
  key: string,
  value: string | string[] | null | undefined,
  options: { removeValues?: string[] } = {},
): void {
  const next = new URLSearchParams(search)
  const remove = new Set(options.removeValues ?? [])
  if (
    value == null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0) ||
    (typeof value === 'string' && remove.has(value))
  ) {
    next.delete(key)
  } else if (Array.isArray(value)) {
    next.set(key, [...new Set(value)].join(','))
  } else {
    next.set(key, value)
  }
  replaceQuery(next)
}

export function toggleQueryParam(
  key: string,
  selected: string[],
  value: string,
  on: boolean,
): void {
  setQueryParam(key, on ? [...selected, value] : selected.filter((item) => item !== value))
}

export function initRouter() {
  const listener = () => sync()
  window.addEventListener('popstate', listener)
  return () => window.removeEventListener('popstate', listener)
}
