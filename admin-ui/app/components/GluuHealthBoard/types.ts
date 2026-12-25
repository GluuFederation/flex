import type { ReactNode } from 'react'

export type GluuHealthBoardProps = {
  title: string
  summary?: string
  loading: boolean
  onRefresh: () => void
  error?: string
  info?: string
  children?: ReactNode
}

export type GluuHealthCardProps = {
  id: string
  name: string
  message: ReactNode
  status: string
  healthy: boolean
  children?: ReactNode
}
