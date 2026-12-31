import React, { useMemo } from 'react'
import Paper from '@mui/material/Paper'
import { ErrorOutlineOutlined, InfoOutlined } from '@/components/icons'
import { RefreshIcon } from '@/components/SVG'
import { GluuPageContent } from '@/components/GluuPageContent'
import { GluuRefreshButton } from '@/components/GluuSearchToolbar'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useStyles } from './GluuHealthBoard.style'
import type { GluuHealthBoardProps } from './types'

const GluuHealthBoard = ({
  title,
  summary,
  loading,
  onRefresh,
  error,
  info,
  className,
  children,
}: GluuHealthBoardProps) => {
  const { state } = useTheme()
  const currentTheme = state?.theme || DEFAULT_THEME
  const styleParams = useMemo(
    () => ({ themeColors: getThemeColor(currentTheme), isDark: currentTheme === THEME_DARK }),
    [currentTheme],
  )
  const { classes, cx } = useStyles(styleParams)

  return (
    <GluuLoader blocking={loading}>
      <GluuPageContent>
        <div className={classes.mobileContentPad}>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {title}
          </GluuText>
          <Paper elevation={0} className={cx(classes.healthCard, className)}>
            <div className={classes.header}>
              {summary && (
                <GluuText variant="div" className={classes.headerTitle}>
                  {summary}
                </GluuText>
              )}
              <div className={classes.refreshButtonWrapper}>
                <GluuRefreshButton
                  className={classes.refreshButton}
                  onClick={onRefresh}
                  loading={loading}
                  icon={<RefreshIcon width={22} height={22} className={classes.refreshIcon} />}
                />
              </div>
              <div className={classes.headerDivider} />
            </div>

            {error && (
              <div role="alert" className={cx(classes.messageBlock, classes.errorMessage)}>
                <ErrorOutlineOutlined className={classes.errorIcon} />
                <GluuText variant="span">{error}</GluuText>
              </div>
            )}

            {info && (
              <div className={cx(classes.messageBlock, classes.infoMessage)}>
                <InfoOutlined className={classes.infoIcon} />
                <GluuText variant="span" secondary>
                  {info}
                </GluuText>
              </div>
            )}

            {children && <div className={classes.grid}>{children}</div>}
          </Paper>
        </div>
      </GluuPageContent>
    </GluuLoader>
  )
}

export default GluuHealthBoard
