import type { ReactNode } from 'react'
import type { ServiceStatusValue } from '@/constants'

export type GluuHealthBoardProps = {
  title: string
  summary?: string
  loading: boolean
  onRefresh: () => void
  error?: string
  info?: string
  className?: string
  children?: ReactNode
}

export type GluuHealthCardProps = {
  id: string
  name: string
  status: ServiceStatusValue
  message?: string
  children?: ReactNode
}
