import React, { useCallback, useEffect } from 'react'
import Box from '@mui/material/Box'
import ClickAwayListener from '@mui/material/ClickAwayListener'
import ArrowIcon from '@/components/SVG/Arrow'
import { useSecurityTheme } from '../../SecurityMonitor/hooks'
import { useAuthMetricsStyles } from '../AuthMetricsPage.style'
import type { TimeWindowMenuProps } from '../types'

const TimeWindowMenu: React.FC<TimeWindowMenuProps> = ({
  options,
  value,
  onSelect,
  onDismiss,
  ariaLabel,
}) => {
  const { themeColors, isDark } = useSecurityTheme()
  const { classes, cx } = useAuthMetricsStyles({ isDark, themeColors })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onDismiss])

  const handleSelect = useCallback(
    (next: number) => {
      onSelect(next)
      onDismiss()
    },
    [onSelect, onDismiss],
  )

  return (
    <ClickAwayListener onClickAway={onDismiss}>
      <Box className={classes.menu} role="listbox" aria-label={ariaLabel}>
        <div className={classes.menuArrow}>
          <ArrowIcon />
        </div>
        <div className={classes.menuContent}>
          {options.map((option) => {
            const isSelected = option.value === value
            return (
              <Box
                key={option.value}
                role="option"
                aria-selected={isSelected}
                tabIndex={0}
                className={cx(classes.menuOption, isSelected && 'selected')}
                onClick={() => handleSelect(option.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    handleSelect(option.value)
                  }
                }}
              >
                {option.label}
              </Box>
            )
          })}
        </div>
      </Box>
    </ClickAwayListener>
  )
}

export default React.memo(TimeWindowMenu)
