const viewState = new Map<string, string>()

export const getViewState = (key: string): string | undefined => viewState.get(key)

export const setViewState = (key: string, value: string): void => {
  viewState.set(key, value)
}

export const forgetViewState = (path: string): void => {
  if (window.location.pathname.endsWith(path)) return
  viewState.forEach((_value, key) => {
    const keyPath = key.split(':')[1] ?? ''
    if (keyPath.endsWith(path) || keyPath.includes(`${path}/`)) viewState.delete(key)
  })
}

export const clearViewState = (): void => {
  viewState.clear()
}
