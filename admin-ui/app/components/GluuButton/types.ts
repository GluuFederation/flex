import type { CSSProperties, MouseEvent, ReactNode } from 'react'

type ButtonSize = 'sm' | 'md' | 'lg'
type ButtonTheme = 'light' | 'dark'

export type GluuButtonProps = {
  'children': ReactNode
  'size'?: ButtonSize
  'outlined'?: boolean
  'disabled'?: boolean
  'loading'?: boolean
  'block'?: boolean
  'theme'?: ButtonTheme
  'backgroundColor'?: string
  'textColor'?: string
  'borderColor'?: string
  'borderRadius'?: string | number
  'fontSize'?: string | number
  'fontWeight'?: number
  'padding'?: string
  'minHeight'?: string | number
  'style'?: CSSProperties
  'className'?: string
  'useOpacityOnHover'?: boolean
  'hoverOpacity'?: number
  'disableHoverStyles'?: boolean
  'onClick'?: () => void
  'onMouseDown'?: (e: MouseEvent<HTMLButtonElement>) => void
  'type'?: 'button' | 'submit' | 'reset'
  'title'?: string
  'aria-expanded'?: boolean
  'aria-haspopup'?: 'listbox'
  'aria-controls'?: string
  'aria-pressed'?: boolean
  'aria-label'?: string
}
