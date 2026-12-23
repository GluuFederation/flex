import React, { useCallback, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Close } from '@/components/icons'
import { GluuBadge } from '@/components/GluuBadge'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuLoadError from 'Routes/Apps/Gluu/GluuLoadError'
import { useStyles as useCommitDialogStyles } from 'Routes/Apps/Gluu/styles/GluuCommitDialog.style'
import { useStyles } from './styles/ClientShowScopes.style'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import { extractDnInum } from '@/utils/Util'
import { useQuery } from '@tanstack/react-query'
import { getGetOauthScopesQueryKey, getOauthScopes } from 'JansConfigApi'
import type { Scope } from 'JansConfigApi'
import { FETCH_LIMITS } from '../constants'
import type { ClientShowScopesProps } from '../types'

const ClientShowScopes = ({
  handler,
  data,
  isOpen,
}: ClientShowScopesProps): React.ReactElement | null => {
  const { t } = useTranslation()
  const { state } = useTheme()
  const selectedTheme = state?.theme ?? DEFAULT_THEME
  const isDark = selectedTheme === THEME_DARK
  const themeColors = useMemo(() => getThemeColor(selectedTheme), [selectedTheme])
  const { classes: commitClasses } = useCommitDialogStyles({ isDark, themeColors })
  const { classes } = useStyles({ isDark, themeColors })
  const modalRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  const scopeInums = useMemo(() => {
    if (!data || data.length === 0) {
      return []
    }
    return data
      .map((scopeDn) => extractDnInum(scopeDn))
      .filter((inum): inum is string => Boolean(inum))
  }, [data])

  const scopesQueryParams = useMemo(
    () => ({ limit: FETCH_LIMITS.SCOPES, pattern: scopeInums.join(',') }),
    [scopeInums],
  )

  const {
    data: fetchedScopes = [],
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery<Scope[]>({
    queryKey: [...getGetOauthScopesQueryKey(scopesQueryParams), 'all-pages'],
    queryFn: async ({ signal }) => {
      const aggregated: Scope[] = []
      let startIndex = 0

      while (true) {
        const page = await getOauthScopes({ ...scopesQueryParams, startIndex }, undefined, signal)
        const entries = (page?.entries ?? []) as Scope[]
        aggregated.push(...entries)

        if (entries.length < FETCH_LIMITS.SCOPES) break
        const total = page?.totalEntriesCount
        if (typeof total === 'number' && aggregated.length >= total) break

        startIndex += FETCH_LIMITS.SCOPES
      }

      return aggregated
    },
    enabled: isOpen && scopeInums.length > 0,
  })

  const loading = isLoading || isFetching
  const showLoadError = !loading && isError && fetchedScopes.length === 0

  const handleRetry = useCallback(() => {
    void refetch()
  }, [refetch])

  const handleModalKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      e.stopPropagation()
      if (e.key === 'Escape') {
        e.preventDefault()
        handler()
      }
    },
    [handler],
  )

  useEffect(() => {
    if (!isOpen) return undefined
    triggerRef.current = document.activeElement as HTMLElement | null
    modalRef.current?.focus()
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        handler()
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('keydown', handleEscape)
      triggerRef.current?.focus()
    }
  }, [handler, isOpen])

  if (!isOpen) return null

  const modalContent = (
    <>
      <div className={commitClasses.overlay} onClick={handler} role="presentation" />
      <div
        className={commitClasses.modalScroll}
        onClick={(e) => {
          if (e.target === e.currentTarget) handler()
        }}
        role="presentation"
      >
        <div
          ref={modalRef}
          className={commitClasses.modalContainer}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={handleModalKeyDown}
          role="dialog"
          tabIndex={0}
          aria-labelledby="client-scopes-title"
        >
          <button
            type="button"
            onClick={handler}
            className={commitClasses.closeButton}
            aria-label={t('actions.close')}
            title={t('actions.close')}
          >
            <Close fontSize="small" aria-hidden />
          </button>
          <div className={commitClasses.contentArea}>
            <GluuText variant="h2" className={commitClasses.title} id="client-scopes-title">
              {t('fields.scopes')}
            </GluuText>
            <div className={classes.scopesLoaderScope}>
              <GluuLoader blocking={loading}>
                <div className={classes.scopesBody}>
                  {!loading && fetchedScopes.length > 0 && (
                    <div className={classes.scopesList}>
                      {fetchedScopes.map((scope, index) => (
                        <GluuBadge
                          key={scope.inum || scope.id || index}
                          size="md"
                          backgroundColor={themeColors.badges.filledBadgeBg}
                          textColor={themeColors.badges.filledBadgeText}
                          borderColor="transparent"
                          borderRadius={6}
                        >
                          {scope.displayName || scope.id}
                        </GluuBadge>
                      ))}
                    </div>
                  )}
                  {showLoadError && (
                    <GluuLoadError
                      message={t('messages.client_scopes_load_failed')}
                      onRetry={handleRetry}
                    />
                  )}
                  {!loading && !isError && fetchedScopes.length === 0 && (
                    <GluuText variant="p">{t('messages.no_scope_in_client')}</GluuText>
                  )}
                </div>
              </GluuLoader>
            </div>
          </div>
        </div>
      </div>
    </>
  )

  return createPortal(modalContent, document.body)
}

export default ClientShowScopes
