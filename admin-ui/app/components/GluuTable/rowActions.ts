import type { ActionDef, RowActionKind } from './types'

export const ROW_ACTION_KIND = {
  VIEW: 'view',
  EDIT: 'edit',
  CONFIGURE: 'configure',
  CREDENTIALS: 'credentials',
  DOWNLOAD: 'download',
  ACTIVATE: 'activate',
  DELETE: 'delete',
} as const

const ROW_ACTION_POSITION: Record<RowActionKind, number> = {
  [ROW_ACTION_KIND.VIEW]: 0,
  [ROW_ACTION_KIND.EDIT]: 1,
  [ROW_ACTION_KIND.CONFIGURE]: 2,
  [ROW_ACTION_KIND.CREDENTIALS]: 3,
  [ROW_ACTION_KIND.DOWNLOAD]: 4,
  [ROW_ACTION_KIND.ACTIVATE]: 5,
  [ROW_ACTION_KIND.DELETE]: 6,
}

export const sortRowActions = <T>(actions: ActionDef<T>[] | undefined): ActionDef<T>[] =>
  [...(actions ?? [])].sort((a, b) => ROW_ACTION_POSITION[a.kind] - ROW_ACTION_POSITION[b.kind])
