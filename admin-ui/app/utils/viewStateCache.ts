const viewState = new Map<string, string>()

export const getViewState = (key: string): string | undefined => viewState.get(key)

export const setViewState = (key: string, value: string): void => {
  viewState.set(key, value)
}

export const clearViewState = (): void => {
  viewState.clear()
}
