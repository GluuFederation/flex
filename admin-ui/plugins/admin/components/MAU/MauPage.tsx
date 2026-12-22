import React, { useState, useMemo, useCallback } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { Row, Col, Alert, GluuPageContent } from 'Components'
import { useTranslation } from 'react-i18next'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import SetTitle from 'Utils/SetTitle'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { useTheme } from '@/context/theme/themeContext'
import customColors, { hexToRgb } from '@/customColors'
import { THEME_DARK, DEFAULT_THEME } from '@/context/theme/constants'
import { GluuDateRangeSelector } from '@/components/GluuDateRangeSelector'
import { GluuSummaryCard } from '@/components/GluuSummaryCard'
import { useMauStyles } from './MauPage.style'
import type { Dayjs } from 'dayjs'
import { createDate, isSameDate, subtractDate } from '@/utils/dayjsUtils'
import { useMauStats } from '@/hooks/useMauStats'
import { DATE_PRESETS, DEFAULT_DATE_RANGE_MONTHS } from './constants'
import type { MauDateRange } from '@/utils/mau/types'
import { MauTrendChart, TokenDistributionChart, TokenTrendChart } from './components'

const mauResourceId = ADMIN_UI_RESOURCES.MAU

const MauPage: React.FC = () => {
  const { t } = useTranslation()
  SetTitle(t('titles.mau_dashboard'))
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const { state: themeState } = useTheme()
  const currentTheme = themeState?.theme || DEFAULT_THEME
  const isDark = currentTheme === THEME_DARK

  const dashboardThemeColors = useMemo(() => {
    const baseColors = isDark
      ? {
          cardBg: customColors.darkCardBg,
          cardBorder: `rgba(${hexToRgb(customColors.darkBorderGradientBase)}, 0.2)`,
          text: customColors.white,
          textSecondary: customColors.textMutedDark,
        }
      : {
          cardBg: customColors.white,
          cardBorder: customColors.lightBorder,
          text: customColors.primaryDark,
          textSecondary: customColors.textSecondary,
        }

    return {
      ...baseColors,
      statusCardBg: baseColors.cardBg,
      statusCardBorder: baseColors.cardBorder,
    }
  }, [isDark])
  const { classes: mauClasses } = useMauStyles({
    themeColors: { cardBg: dashboardThemeColors.cardBg, text: dashboardThemeColors.text },
    isDark,
  })

  const [startDate, setStartDate] = useState<Dayjs>(() =>
    subtractDate(createDate(), DEFAULT_DATE_RANGE_MONTHS, 'months'),
  )
  const [endDate, setEndDate] = useState<Dayjs>(() => createDate())
  const [selectedPreset, setSelectedPreset] = useState<number | null>(DEFAULT_DATE_RANGE_MONTHS)

  const { canRead: canViewMau } = usePermission(mauResourceId)

  const pickedRange: MauDateRange = useMemo(() => ({ startDate, endDate }), [startDate, endDate])
  const [appliedRange, setAppliedRange] = useState<MauDateRange>(pickedRange)

  const {
    data: mauData,
    summary,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useMauStats(appliedRange, { enabled: canViewMau })

  const loading = isLoading || isFetching

  const handleStartDateChange = useCallback((date: Dayjs | null) => {
    if (date) {
      setStartDate(date)
      setSelectedPreset(null)
    }
  }, [])

  const handleEndDateChange = useCallback((date: Dayjs | null) => {
    if (date) {
      setEndDate(date)
      setSelectedPreset(null)
    }
  }, [])

  const handlePresetSelect = useCallback((months: number) => {
    setStartDate(subtractDate(createDate(), months, 'months'))
    setEndDate(createDate())
    setSelectedPreset(months)
  }, [])

  const handleApply = useCallback(() => {
    const isSameMonths =
      isSameDate(pickedRange.startDate, appliedRange.startDate, 'month') &&
      isSameDate(pickedRange.endDate, appliedRange.endDate, 'month')
    if (!isSameMonths) setAppliedRange(pickedRange)
    else if (canViewMau) refetch()
  }, [canViewMau, pickedRange, appliedRange, refetch])

  const hasData = mauData.length > 0

  const summaryCards = useMemo(
    () => [
      {
        text: t('fields.total_mau'),
        tooltip: t('fields.total_mau_hint'),
        value: summary.totalMau,
      },
      {
        text: t('fields.total_tokens'),
        tooltip: t('fields.total_tokens_hint'),
        value: summary.totalTokens,
      },
      {
        text: t('fields.cc_tokens'),
        tooltip: t('fields.cc_tokens_hint'),
        value: summary.clientCredentialsTokens,
      },
      {
        text: t('fields.authz_code_tokens'),
        tooltip: t('fields.authz_code_tokens_hint'),
        value: summary.authCodeTokens,
      },
    ],
    [summary, t],
  )

  return (
    <GluuLoader blocking={loading}>
      <GluuViewWrapper canShow={canViewMau}>
        <GluuPageContent>
          <div className={mauClasses.mobileContentPad}>
            {isMobile && (
              <GluuText variant="h1" className={mauClasses.mobilePageTitle}>
                {t('titles.mau_dashboard')}
              </GluuText>
            )}
            <div className={mauClasses.sectionSpacing}>
              <GluuDateRangeSelector
                headingKey="titles.usage_token_analytics"
                presets={DATE_PRESETS}
                startDate={startDate}
                endDate={endDate}
                selectedPreset={selectedPreset}
                onStartDateChange={handleStartDateChange}
                onEndDateChange={handleEndDateChange}
                onPresetSelect={handlePresetSelect}
                onApply={handleApply}
                isLoading={loading}
              />
            </div>

            {isError && (
              <Alert color="danger" className={mauClasses.sectionSpacing} fade={false}>
                {t('messages.error_loading_data')}
              </Alert>
            )}

            {(hasData || !isError) && (
              <>
                <Row className={mauClasses.summaryRow}>
                  <Col xs={12}>
                    <Row>
                      {summaryCards.map((card) => (
                        <Col
                          key={card.text}
                          xs={12}
                          sm={6}
                          md={3}
                          className={mauClasses.summaryCol}
                        >
                          <GluuSummaryCard
                            text={card.text}
                            tooltip={card.tooltip}
                            value={card.value}
                            classes={mauClasses}
                          />
                        </Col>
                      ))}
                    </Row>
                  </Col>
                </Row>

                <MauTrendChart data={mauData} />

                <Row>
                  <Col xs={12} lg={5} className={mauClasses.chartCol}>
                    <TokenDistributionChart summary={summary} />
                  </Col>
                  <Col xs={12} lg={7}>
                    <TokenTrendChart data={mauData} />
                  </Col>
                </Row>
              </>
            )}
          </div>
        </GluuPageContent>
      </GluuViewWrapper>
    </GluuLoader>
  )
}

export default MauPage
