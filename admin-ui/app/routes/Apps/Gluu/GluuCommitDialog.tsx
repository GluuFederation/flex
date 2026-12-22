import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useTheme } from 'Context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { useAppSelector } from '@/redux/hooks'
import {
  CheckCircleOutline,
  Close,
  ErrorIcon,
  ErrorOutlineOutlined,
  InfoOutlined,
} from '@/components/icons'
import { useWebhookDialogAction } from 'Utils/hooks'
import { logger } from '@/utils/logger'
import { resolveApiErrorMessage } from '@/utils/apiErrorMessage'
import { focusDialog } from '@/utils/Util'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import type { JsonValue } from './types/common'
import type { GluuCommitDialogProps } from './types/index'
import { useStyles } from './styles/GluuCommitDialog.style'
import {
  getCommitMessageValidationError,
  COMMIT_MESSAGE_MIN_LENGTH,
  COMMIT_MESSAGE_MAX_LENGTH,
} from '@/utils/validation/commitMessage'
import GluuText from './GluuText'
import { GluuButton } from '@/components'
import GluuLoader from './GluuLoader'

const isEmptyOperationValue = (value: JsonValue): boolean => {
  if (value === null || value === undefined || value === '') return true
  return Array.isArray(value) && value.length === 0
}

const USER_MESSAGE = 'user_action_message'

const ALERT_ICONS = {
  error: ErrorIcon,
  warning: ErrorOutlineOutlined,
  info: InfoOutlined,
  success: CheckCircleOutline,
}

const GluuCommitDialog = ({
  handler,
  modal,
  onAccept,
  formik,
  label,
  placeholderLabel,
  feature,
  isLicenseLabel = false,
  operations = [],
  autoCloseOnAccept = false,
  alertMessage,
  alertSeverity = 'warning',
}: GluuCommitDialogProps) => {
  const { t } = useTranslation()
  const { canRead: canReadWebhooks } = usePermission(ADMIN_UI_RESOURCES.Webhooks)

  const { state: themeState } = useTheme()
  const isDark = themeState.theme === THEME_DARK
  const themeColors = useMemo(() => getThemeColor(themeState.theme), [themeState.theme])
  const hasOperations = operations.length > 0
  const { classes } = useStyles({ isDark, themeColors })
  const AlertIcon = ALERT_ICONS[alertSeverity]
  const alertIconClass = useMemo(
    () =>
      ({
        error: classes.alertIconError,
        warning: classes.alertIconWarning,
        info: classes.alertIconInfo,
        success: classes.alertIconSuccess,
      })[alertSeverity],
    [classes, alertSeverity],
  )
  const [userMessage, setUserMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const webhookModal = useAppSelector((state) => state.webhookReducer?.webhookModal ?? false)

  const { webhookTriggerModal, onCloseModal, webhookCheckComplete } = useWebhookDialogAction({
    feature,
    modal,
  })

  useEffect(() => {
    if (modal) {
      setUserMessage('')
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [modal])

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setUserMessage(e.target.value)
  }, [])

  const messageLength = userMessage.length
  const isValid =
    messageLength >= COMMIT_MESSAGE_MIN_LENGTH && messageLength <= COMMIT_MESSAGE_MAX_LENGTH
  const errorMessageText = useMemo(
    () => getCommitMessageValidationError(messageLength, t),
    [messageLength, t],
  )

  const titleText = useMemo(() => {
    if (isLicenseLabel) return t('messages.licenseAuditLog')
    if (!label || label === '') return t('messages.action_commit_question_title')
    return label
  }, [isLicenseLabel, label, t])

  const placeholderText = useMemo(
    () => placeholderLabel || t('placeholders.action_commit_message'),
    [placeholderLabel, t],
  )

  const closeModal = useCallback(() => {
    handler()
    onCloseModal()
    setUserMessage('')
  }, [handler, onCloseModal])

  const handleAccept = useCallback(async () => {
    if (isSubmitting) return
    setIsSubmitting(true)
    if (formik) {
      formik.setFieldValue('action_message', userMessage)
    }
    try {
      const result = onAccept(userMessage)
      await Promise.resolve(result)
      if (!autoCloseOnAccept) {
        closeModal()
      }
    } catch (error) {
      logger.error('Commit action failed: ' + resolveApiErrorMessage(error as Error))
    } finally {
      setIsSubmitting(false)
      if (autoCloseOnAccept) {
        closeModal()
      }
    }
  }, [formik, onAccept, userMessage, closeModal, isSubmitting, autoCloseOnAccept])

  const handleOverlayKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault()
        closeModal()
      }
    },
    [closeModal],
  )

  const handleModalKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeModal()
      }
      e.stopPropagation()
    },
    [closeModal],
  )

  if (!modal) {
    return <></>
  }

  if (!webhookCheckComplete) {
    return createPortal(<GluuLoader blocking />, document.body)
  }

  const modalContent =
    webhookModal && canReadWebhooks ? (
      <>{webhookTriggerModal({ closeModal })}</>
    ) : (
      <>
        <button
          type="button"
          className={classes.overlay}
          onClick={closeModal}
          onKeyDown={handleOverlayKeyDown}
          aria-label={t('actions.close')}
        />
        <div
          className={classes.modalScroll}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal()
          }}
          role="presentation"
        >
          <div
            ref={focusDialog}
            className={classes.modalContainer}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleModalKeyDown}
            role="dialog"
            tabIndex={-1}
            aria-labelledby="commit-dialog-title"
          >
            <button
              type="button"
              onClick={closeModal}
              className={classes.closeButton}
              aria-label={t('actions.close')}
              title={t('actions.close')}
            >
              <Close fontSize="small" aria-hidden />
            </button>
            <div className={classes.contentArea}>
              {alertMessage && (
                <div className={classes.alertBanner} role="alert">
                  <AlertIcon className={alertIconClass} aria-hidden />
                  <GluuText variant="span" className={classes.alertText} disableThemeColor>
                    {alertMessage}
                  </GluuText>
                </div>
              )}
              <GluuText variant="h2" className={classes.title} id="commit-dialog-title">
                {titleText}
              </GluuText>
              {hasOperations && (
                <div className={classes.operationsList}>
                  <GluuText variant="h5" className={classes.operationsTitle}>
                    {t('messages.list_of_changes')}
                  </GluuText>
                  <div className={classes.operationsScroll}>
                    {operations.map((operation, index) => (
                      <div key={`${operation.path}-${index}`} className={classes.operationRow}>
                        <span className={classes.operationLabel}>{t('set')}</span>
                        <span className={classes.operationBadge}>
                          {operation.label || operation.path}
                        </span>
                        <span className={classes.operationLabel}>{t('to')}</span>
                        <span
                          className={`${classes.operationBadge} ${
                            isEmptyOperationValue(operation.value)
                              ? classes.operationBadgeEmpty
                              : ''
                          }`}
                        >
                          {isEmptyOperationValue(operation.value) ? '""' : String(operation.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className={classes.textareaContainer}>
                <textarea
                  id={USER_MESSAGE}
                  name={USER_MESSAGE}
                  onChange={handleInputChange}
                  placeholder={placeholderText}
                  value={userMessage}
                  className={classes.textarea}
                  aria-invalid={!!errorMessageText}
                  aria-describedby={errorMessageText ? `${USER_MESSAGE}-error` : undefined}
                />
              </div>
              <GluuText
                variant="span"
                className={classes.errorMessage}
                style={{
                  color: themeColors.settings.removeButton.bg,
                  visibility: errorMessageText ? 'visible' : 'hidden',
                }}
                id={`${USER_MESSAGE}-error`}
              >
                {errorMessageText || '\u00A0'}
              </GluuText>
              <div className={classes.buttonRow}>
                <GluuButton
                  onClick={handleAccept}
                  disabled={!isValid || isSubmitting}
                  backgroundColor={themeColors.formFooter.back.backgroundColor}
                  textColor={themeColors.formFooter.back.textColor}
                  borderColor="transparent"
                  padding="8px 28px"
                  minHeight="40"
                  useOpacityOnHover
                  className={classes.yesButton}
                >
                  {t('actions.yes')}
                </GluuButton>
              </div>
            </div>
          </div>
        </div>
      </>
    )

  return createPortal(modalContent, document.body)
}

export default GluuCommitDialog
