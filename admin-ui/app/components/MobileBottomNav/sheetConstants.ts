export const SHEET_KEYS = {
  HOME: 'home',
  AUTH_SERVER: 'auth-server',
  USERS: 'users',
  MORE: 'more',
  /** Opens the sheet with caller-supplied content instead of a navigation menu. */
  CUSTOM: 'custom',
} as const

export type SheetKey = (typeof SHEET_KEYS)[keyof typeof SHEET_KEYS]

export const SHEET = {
  TILE_CHIP_WIDTH: 40,
  TILE_CHIP_HEIGHT: 41,
  TILE_CHIP_RADIUS: 7,
  TILE_ICON_SIZE: 24,
  TILE_GAP: 8,
  GRID_COLUMNS: 4,
  GRID_ROW_GAP: 20,
  LIST_ROW_GAP: 20,
  LIST_ITEM_GAP: 12,
  LIST_PADDING_Y: 20,
  SUBLIST_INDENT: 16,
  GRID_PADDING_TOP: 20,
  GRID_PADDING_BOTTOM: 8,
  HEADER_GAP: 8,
  HEADER_PADDING_TOP: 20,
  HEADER_PADDING_BOTTOM: 16,
  HEADER_ICON_SIZE: 24,
  CLOSE_SIZE: 22,
  BACK_SIZE: 34,
  BACK_ICON_SIZE: 20,
  MAX_HEIGHT: '80vh',
  SHADOW_OFFSET_Y: -4,
  SHADOW_BLUR: 25,
  SHADOW_OPACITY: 0.1,
  SCRIM_OPACITY: 0.6,
  TRANSITION_MS: 800,
  SUBLIST_TRANSITION_MS: 500,
  Z_SCRIM: 10001,
  Z_SHEET: 10002,
  Z_BAR_ELEVATED: 10003,
} as const
