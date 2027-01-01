import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type JSX,
  type ReactNode,
  type TransitionEvent as ReactTransitionEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { Close } from '@/components/icons'
import customColors from '@/customColors'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_LIGHT } from '@/context/theme/constants'
import { ChevronIcon } from '../SVG'
import { MOBILE_SHEET_HEIGHT_VAR } from '@/constants'
import type { MenuItem } from '@/components/Sidebar'
import { useStyles } from './MobileNavSheet.style'
import { SHEET_ICON_BY_KEY } from './sheetIcons'
import { getMoreMenus, isMenuActive, NOTIFICATION_TILE, PRIMARY_TAB_DEFS } from './constants'
import { SHEET, SHEET_KEYS, type SheetKey } from './sheetConstants'
import type { MobileNavSheetThemeColors } from './types'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'

type MobileNavSheetProps = {
  openKey: SheetKey | null
  menus?: readonly MenuItem[] | null
  onClose: () => void
  onSelect?: (item: MenuItem) => void
  /** Custom sheet content. When provided, it replaces the navigation tiles. */
  children?: ReactNode
  /** Sheet heading. Defaults to the navigation title for the open key. */
  title?: string
}

const MobileNavSheet = ({
  openKey,
  menus,
  onClose,
  onSelect,
  children,
  title,
}: MobileNavSheetProps): JSX.Element | null => {
  const { t } = useTranslation()
  const { state } = useTheme()
  const location = useLocation()
  const isLight = state.theme === THEME_LIGHT
  const [expandedKeys, setExpandedKeys] = useState<readonly string[]>([])
  const [drillTile, setDrillTile] = useState<MenuItem | null>(null)
  const [renderKey, setRenderKey] = useState<SheetKey | null>(openKey)
  const [entered, setEntered] = useState(false)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const prevHeightRef = useRef<number | null>(null)

  const moreTiles = useMemo(() => [...getMoreMenus(menus ?? []), NOTIFICATION_TILE], [menus])

  const section = PRIMARY_TAB_DEFS.find((tab) => tab.key === renderKey)
  const sectionItems = useMemo(
    () => (section && menus?.find((menu) => menu.icon === section.iconKey)?.children) ?? [],
    [menus, section],
  )

  const toggleExpanded = useCallback((key: string): void => {
    setExpandedKeys((keys) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]))
  }, [])

  const themeColors = useMemo((): MobileNavSheetThemeColors => {
    const theme = getThemeColor(state.theme)
    return {
      background: isLight ? customColors.white : theme.navbar.background,
      border: theme.navbar.border,
      text: theme.fontColor,
      listText: isLight ? customColors.textSecondary : customColors.white,
      title: isLight ? theme.fontColor : customColors.mobileSheetTitleDark,
      chip: isLight ? customColors.mobileSheetTileChipLight : customColors.mobileSheetTileChipDark,
      active: customColors.mobileNavActive,
      white: customColors.white,
    }
  }, [state.theme, isLight])

  const { classes, cx } = useStyles({ colors: themeColors })

  useEffect(() => {
    if (!openKey) {
      const node = sheetRef.current
      if (node) {
        node.style.height = ''
        node.style.transition = ''
      }
      prevHeightRef.current = null
      setEntered(false)
      return
    }
    prevHeightRef.current = sheetRef.current?.offsetHeight ?? null
    setRenderKey(openKey)
  }, [openKey])

  useLayoutEffect(() => {
    if (!openKey || !renderKey || entered) return undefined
    void sheetRef.current?.offsetHeight
    const raf = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(raf)
  }, [openKey, renderKey, entered])

  useLayoutEffect(() => {
    const node = sheetRef.current
    const prev = prevHeightRef.current
    prevHeightRef.current = null
    if (!node || !entered || prev === null) return
    const target = node.offsetHeight
    if (prev === target) return
    node.style.transition = 'none'
    node.style.height = `${prev}px`
    void node.offsetHeight
    node.style.transition = `height ${SHEET.TRANSITION_MS}ms cubic-bezier(0.32, 0.72, 0, 1)`
    node.style.height = `${target}px`
  }, [renderKey, entered])

  useLayoutEffect(() => {
    const node = sheetRef.current
    if (!renderKey || !node || typeof document === 'undefined') return undefined
    const root = document.documentElement
    const update = (): void => {
      root.style.setProperty(MOBILE_SHEET_HEIGHT_VAR, `${node.offsetHeight}px`)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => {
      observer.disconnect()
      root.style.removeProperty(MOBILE_SHEET_HEIGHT_VAR)
    }
  }, [renderKey, entered])

  useEffect(() => {
    if (renderKey) closeButtonRef.current?.focus()
  }, [renderKey])

  useEffect(() => {
    if (!renderKey) return undefined
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [renderKey, onClose])

  const handleSheetTransitionEnd = useCallback(
    (e: ReactTransitionEvent<HTMLDivElement>): void => {
      if (e.target !== e.currentTarget) return
      if (e.propertyName === 'height') {
        const node = sheetRef.current
        if (node) {
          node.style.height = ''
          node.style.transition = ''
        }
        return
      }
      if (e.propertyName !== 'transform') return
      if (!openKey) setRenderKey(null)
    },
    [openKey],
  )

  const isItemActive = useCallback(
    (item: MenuItem): boolean => isMenuActive(item, location.pathname),
    [location.pathname],
  )

  useEffect(() => {
    if (!openKey) return
    if (openKey === SHEET_KEYS.MORE) {
      setExpandedKeys([])
      setDrillTile(moreTiles.find((tile) => tile.children && isItemActive(tile)) ?? null)
      return
    }
    setDrillTile(null)
    const activeGroups = sectionItems
      .filter((item) => item.children && isItemActive(item))
      .map((item) => item.title ?? '')
    setExpandedKeys((prev) =>
      prev.length === activeGroups.length && prev.every((key, i) => key === activeGroups[i])
        ? prev
        : activeGroups,
    )
  }, [openKey, isItemActive, moreTiles, sectionItems])

  if (!renderKey || typeof document === 'undefined') return null

  const isMore = renderKey === SHEET_KEYS.MORE
  const isDrilled = isMore && drillTile !== null

  const headerTitleKey = isDrilled
    ? (drillTile?.title ?? '')
    : isMore
      ? 'menus.allCategory'
      : (section?.titleKey ?? '')
  const headerIcon = children
    ? null
    : isDrilled
      ? SHEET_ICON_BY_KEY[drillTile?.icon ?? '']
      : isMore
        ? null
        : SHEET_ICON_BY_KEY[section?.iconKey ?? '']
  const headerTitle = title ?? t(headerTitleKey)

  const handleTileClick = (tile: MenuItem): void => {
    if (tile.children?.length) {
      setDrillTile(tile)
      return
    }
    if (!tile.path) return
    onSelect?.(tile)
  }

  return createPortal(
    <>
      <button
        type="button"
        className={cx(classes.scrim, entered && classes.scrimOpen)}
        onClick={onClose}
        aria-label={t('actions.close')}
      />
      <div
        ref={sheetRef}
        className={cx(
          classes.sheet,
          !!children && classes.sheetFlush,
          entered && classes.sheetOpen,
        )}
        onTransitionEnd={handleSheetTransitionEnd}
        role="dialog"
        aria-modal="true"
        aria-label={headerTitle}
        data-testid="mobile-nav-sheet"
      >
        <div className={cx(classes.header, isDrilled && classes.headerDrilled)}>
          {isDrilled ? (
            <button
              type="button"
              className={classes.back}
              onClick={() => setDrillTile(null)}
              aria-label={t('actions.back')}
            >
              <ArrowBackIcon />
            </button>
          ) : null}
          {isDrilled ? (
            <div className={classes.headerCenter}>
              {headerIcon ? <span className={classes.headerIcon}>{headerIcon}</span> : null}
              <span
                className={cx(classes.headerTitle, classes.headerTitleCentered)}
                data-testid="mobile-nav-sheet-title"
              >
                {headerTitle}
              </span>
            </div>
          ) : (
            <>
              {headerIcon ? <span className={classes.headerIcon}>{headerIcon}</span> : null}
              <span
                className={cx(classes.headerTitle, isMore && classes.headerTitleMuted)}
                data-testid="mobile-nav-sheet-title"
              >
                {headerTitle}
              </span>
            </>
          )}
          <button
            ref={closeButtonRef}
            type="button"
            className={classes.close}
            onClick={onClose}
            aria-label={t('actions.close')}
          >
            <Close />
          </button>
        </div>

        <div className={classes.body}>
          {children ? (
            children
          ) : !menus ? (
            <GluuLoader blocking />
          ) : isDrilled ? (
            <div className={classes.list}>
              {drillTile?.children?.map((child) => {
                const childActive = isItemActive(child)
                return (
                  <button
                    key={child.title}
                    type="button"
                    className={cx(classes.listItem, childActive && classes.listItemActive)}
                    aria-current={childActive ? 'page' : undefined}
                    onClick={() => onSelect?.(child)}
                  >
                    {t(child.title ?? '')}
                  </button>
                )
              })}
            </div>
          ) : isMore ? (
            <div className={classes.grid}>
              {moreTiles.map((tile) => {
                const active = isItemActive(tile)
                return (
                  <button
                    key={tile.title}
                    type="button"
                    className={classes.tile}
                    aria-current={active ? 'page' : undefined}
                    aria-label={t(tile.title ?? '')}
                    onClick={() => handleTileClick(tile)}
                  >
                    <span className={cx(classes.tileChip, active && classes.tileChipActive)}>
                      {SHEET_ICON_BY_KEY[tile.icon ?? '']}
                    </span>
                    <span className={cx(classes.tileLabel, active && classes.tileLabelActive)}>
                      {t(tile.title ?? '')}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : !sectionItems.length ? (
            <p className={classes.emptyMessage}>{t('messages.no_section_permission')}</p>
          ) : (
            <div className={classes.list}>
              {sectionItems.map((item) => {
                if (item.children?.length) {
                  const expanded = expandedKeys.includes(item.title ?? '')
                  return (
                    <div key={item.title} className={classes.listGroup}>
                      <button
                        type="button"
                        className={classes.listItem}
                        aria-expanded={expanded}
                        onClick={() => toggleExpanded(item.title ?? '')}
                      >
                        {t(item.title ?? '')}
                        <ChevronIcon
                          className={classes.chevron}
                          direction={expanded ? 'up' : 'down'}
                        />
                      </button>
                      <div
                        className={cx(classes.subListWrap, expanded && classes.subListWrapOpen)}
                        inert={!expanded}
                      >
                        <div className={classes.subListInner}>
                          <div className={classes.subList}>
                            {item.children.map((child) => {
                              const childActive = isItemActive(child)
                              return (
                                <button
                                  key={child.title}
                                  type="button"
                                  className={cx(
                                    classes.subListItem,
                                    childActive && classes.listItemActive,
                                  )}
                                  aria-current={childActive ? 'page' : undefined}
                                  tabIndex={expanded ? 0 : -1}
                                  onClick={() => onSelect?.(child)}
                                >
                                  {t(child.title ?? '')}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                }

                const active = isItemActive(item)
                return (
                  <button
                    key={item.title}
                    type="button"
                    className={cx(classes.listItem, active && classes.listItemActive)}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onSelect?.(item)}
                  >
                    {t(item.title ?? '')}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>,
    document.body,
  )
}

export default MobileNavSheet
