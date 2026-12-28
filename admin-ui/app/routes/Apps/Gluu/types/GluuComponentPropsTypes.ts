import type { CSSProperties, ReactNode, HTMLAttributes, Ref } from 'react'
import type { AlertProps } from '@mui/material/Alert'
import type { FormikProps } from 'formik'
import type { Accept, FileRejection } from '@/hooks/useFileDrop'
import type { JsonPatch } from 'JansConfigApi'
import type { JsonValue } from './common'

export type GluuAlertProps = {
  severity?: AlertProps['severity']
  message?: string
  show?: boolean
}

export type GluuMuiAlertProps = AlertProps & {
  ref?: Ref<HTMLDivElement>
}

type DialogRow = {
  name?: string
  inum?: string
  id?: string
}

export type GluuDialogProps = {
  row: DialogRow
  handler: () => void
  modal: boolean
  onAccept: (message: string) => void
  subject: string
  name?: string
  feature: string
}

export type GluuFormDetailRowProps = {
  label: string
  value?: string | number | boolean | null
  valueNode?: ReactNode
  isBadge?: boolean
  badgeColor?: string
  badgeBackgroundColor?: string
  badgeTextColor?: string
  lsize?: number
  rsize?: number
  doc_category?: string
  doc_entry?: string
  isDirect?: boolean
  labelStyle?: CSSProperties
  labelClassName?: string
  valueStyle?: CSSProperties
  rowClassName?: string
  layout?: 'row' | 'column'
}

export type GluuInlineInputProps = {
  label: string
  name: string
  type?: 'text' | 'number' | 'email' | 'password' | 'tel' | 'url'
  value?: string | number | boolean | string[]
  required?: boolean
  lsize?: number
  rsize?: number
  isBoolean?: boolean
  isArray?: boolean
  handler: (patch: JsonPatch) => void
  options?: string[]
  path?: string
  doc_category?: string
  disabled?: boolean
  id?: string
  parentIsArray?: boolean
  showSaveButtons?: boolean
  placeholder?: string
}

export type ThemeContextValue = {
  state: {
    theme: string
  }
}

export type GluuLabelProps = {
  label: string
  htmlFor?: string
  required?: boolean
  size?: number
  doc_category?: string
  doc_entry?: string
  style?: CSSProperties
  allowColon?: boolean
  isDark?: boolean
  isDirect?: boolean
}

type CountryOption = {
  name: string
  cca2: string
}

type RemovableModifiedFieldValue = string | string[] | boolean

export type GluuRemovableSelectRowProps = {
  label: string
  name: string
  value?: string
  formik: FormikProps<Record<string, JsonValue>>
  values?: CountryOption[]
  lsize?: number
  handler: () => void
  doc_category?: string
  isDirect?: boolean
  hideRemoveButton?: boolean
  disabled?: boolean
  modifiedFields?: Record<string, RemovableModifiedFieldValue>
  setModifiedFields?: React.Dispatch<
    React.SetStateAction<Record<string, RemovableModifiedFieldValue>>
  >
}

export type GluuScriptErrorModalProps = {
  title?: string
  error: string
  isOpen: boolean
  handler: () => void
}

export type SessionTimeoutDialogProps = {
  open: boolean
  countdown: number
  onLogout: () => void
  onContinue: () => void
  themeOverride?: 'light' | 'dark'
}

export type GluuStatusMessageProps = {
  message: string
  type: 'loading' | 'error' | 'success' | 'info'
  labelSize?: number
  colSize?: number
  inline?: boolean
}

type NamedTab = {
  name: string
  path?: string | null
  id?: string
}

export type NavigationTab = NamedTab & {
  path: string
}

export type TabItem = string | NamedTab

export type TabPanelProps = {
  children?: ReactNode
  value: number
  px?: number
  pt?: number
  index: number
  idPrefix: string
}

export type GluuTabsProps = {
  tabNames: TabItem[]
  tabToShow: (tabName: string) => ReactNode
  withNavigation?: boolean
  defaultTab?: number
  rightAction?: ReactNode
  onTabChange?: (index: number) => void
  panelPx?: number
  panelPt?: number
  idPrefix?: string
  spaceBetween?: boolean
}

type GluuTextVariant = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span' | 'small' | 'div'

export type GluuTextProps = HTMLAttributes<HTMLElement> & {
  variant?: GluuTextVariant
  children?: ReactNode
  secondary?: boolean
  disableThemeColor?: boolean
  onLightSurface?: boolean
}

type GluuThemeFormFooterStepNavigation = {
  currentIndex: number
  total: number
  onPrev: () => void
  onNextStep: () => void
}

type GluuThemeFormFooterBaseProps = {
  showBack?: boolean
  backButtonLabel?: string
  onBack?: () => void
  disableBack?: boolean
  showCancel?: boolean
  cancelButtonLabel?: string
  onCancel?: () => void
  disableCancel?: boolean
  showApply?: boolean
  disableApply?: boolean
  applyButtonLabel?: string
  applyButtonIcon?: ReactNode
  isLoading?: boolean
  className?: string
  hideDivider?: boolean
  stepNavigation?: GluuThemeFormFooterStepNavigation
}

export type GluuThemeFormFooterProps = GluuThemeFormFooterBaseProps &
  (
    | { applyButtonType?: 'submit'; onApply?: () => void }
    | { applyButtonType: 'button'; onApply: () => void }
  )

export type GluuTooltipProps = {
  doc_category?: string
  doc_entry: string
  isDirect?: boolean
  children?: ReactNode
  tooltipOnly?: boolean
  zIndex?: number
  place?:
    | 'top'
    | 'top-start'
    | 'top-end'
    | 'right'
    | 'right-start'
    | 'right-end'
    | 'bottom'
    | 'bottom-start'
    | 'bottom-end'
    | 'left'
    | 'left-start'
    | 'left-end'
  content?: ReactNode
  positionStrategy?: 'absolute' | 'fixed'
  offset?: number
}

export type GluuUploadFileProps = {
  accept?: Accept
  onDrop: (files: File[]) => void
  onDropRejected?: (rejections: FileRejection[]) => void
  placeholder: string
  onClearFiles: () => void
  disabled?: boolean
  fileName?: string | null
  showClearButton?: boolean
}

export type GluuViewDetailModalProps = {
  isOpen: boolean
  handleClose: () => void
  children: ReactNode
  hideFooter?: boolean
  title?: string
  contentClassName?: string
  contentStyle?: CSSProperties
  headerClassName?: string
  headerStyle?: CSSProperties
  modalClassName?: string
  modalStyle?: CSSProperties
  customHeader?: ReactNode
}
