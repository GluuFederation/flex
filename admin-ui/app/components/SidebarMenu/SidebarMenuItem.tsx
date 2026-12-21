import React, {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  useEffect,
  useId,
  use,
  useMemo,
} from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { MenuContext } from './MenuContext'
import customColors from '@/customColors'
import { forgetViewState } from '@/utils/viewStateCache'
import { ThemeContext } from '@/context/theme/themeContext'
import { THEME_DARK, DEFAULT_THEME } from '@/context/theme/constants'
import { ChevronIcon } from '../SVG/Chevron'
import type {
  SidebarMenuContext,
  SidebarMenuEntry,
  SidebarMenuItemLinkProps,
  SidebarMenuItemProps,
} from './types'

const SidebarMenuItemLink: React.FC<SidebarMenuItemLinkProps> = (props) => {
  return props.to || props.href ? (
    props.to !== 'logout' ? (
      <Link
        to={props.to as string}
        style={props.textStyle}
        className={`${props.classBase}__entry__link`}
        onClick={(e: MouseEvent<HTMLAnchorElement>) => {
          const opensElsewhere = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
          if (!opensElsewhere && props.to) forgetViewState(props.to)
        }}
        viewTransition
      >
        {props.children}
      </Link>
    ) : props.to === 'logout' ? (
      <Link
        to={'#'}
        style={props.textStyle}
        className={`${props.classBase}__entry__link`}
        onClick={(e: MouseEvent<HTMLAnchorElement>) => {
          e.preventDefault()
          if (props.handleClick) {
            props.handleClick()
          }
        }}
      >
        {props.children}
      </Link>
    ) : (
      <a
        href={props.href || undefined}
        target="_blank"
        rel="noopener noreferrer"
        className={`${props.classBase}__entry__link`}
        style={props.textStyle}
      >
        {props.children}
      </a>
    )
  ) : (
    <a
      className={`${props.classBase}__entry__link ${props.sidebarMenuActive}`}
      role="button"
      tabIndex={0}
      aria-expanded={props.expanded}
      onClick={() => props.onToggle && props.onToggle()}
      onKeyDown={(e: KeyboardEvent<HTMLAnchorElement>) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        props.onToggle?.()
      }}
      style={props.textStyle}
    >
      {props.children}
    </a>
  )
}

export const SidebarMenuItem: React.FC<SidebarMenuItemProps> = ({
  parentId,
  children,
  isSubNode,
  currentUrl,
  slim,
  icon,
  title,
  to,
  href,
  exact = true,
  noCaret,
  textStyle,
  handleClick,
  sidebarMenuActiveClass,
  isEmptyNode = false,
}) => {
  const menuContext = use(MenuContext)
  const { entries, addEntry, updateEntry, removeEntry } = menuContext
  const theme = use(ThemeContext)
  const selectedTheme = theme?.state.theme || DEFAULT_THEME
  const id = useId()

  useEffect(() => {
    const entry: SidebarMenuEntry = {
      id,
      parentId,
      exact: !!exact,
    }

    if (to) {
      entry.url = to
    }

    addEntry(entry)

    return () => {
      removeEntry(id)
    }
  }, [id, parentId, exact, to, addEntry, removeEntry])

  const getEntry = () => {
    return entries[id]
  }

  const toggleNode = () => {
    const entry = getEntry()
    if (entry) {
      updateEntry(id, { open: !entry.open })
    }
  }

  const entry = getEntry()
  const sidebarMenuActive =
    entry && entry.active && sidebarMenuActiveClass ? sidebarMenuActiveClass : ''
  const classBase = isSubNode ? 'sidebar-submenu' : `sidebar-menu`
  const itemClass = clsx(`${classBase}__entry cursor-pointer`, {
    [`${classBase}__entry--nested`]: !!children,
    open: entry && entry.open,
    active: entry && entry.active,
  })
  const activeMenu: CSSProperties = {
    color: customColors.darkGray,
  }
  const nonaActiveMenu: CSSProperties = {}

  const iconFillColor = useMemo(() => {
    const isActive = entry?.active
    if (isActive) {
      return selectedTheme === THEME_DARK ? customColors.white : customColors.primaryDark
    }
    return selectedTheme === THEME_DARK ? customColors.white : customColors.textSecondary
  }, [entry?.active, selectedTheme])

  const getStyle = (itemClass: string): CSSProperties => {
    if (
      itemClass.includes('active') &&
      itemClass.includes('submenu__entry') &&
      !itemClass.includes('open')
    ) {
      return activeMenu
    }
    return nonaActiveMenu
  }

  const getTextStyle = (itemClass: string): CSSProperties | null => {
    if (itemClass.includes('active') && itemClass.includes('submenu__entry')) {
      return { fontWeight: 'bold' }
    }
    return null
  }

  return (
    <li
      style={getStyle(itemClass)}
      className={clsx(itemClass, {
        'sidebar-menu__entry--no-caret': noCaret,
        'sidebar-menu__entry--with-icon': !!icon,
      })}
    >
      {!isEmptyNode && (
        <SidebarMenuItemLink
          to={to || null}
          href={href || null}
          onToggle={toggleNode}
          expanded={children ? !!entry?.open : undefined}
          classBase={classBase}
          textStyle={getTextStyle(itemClass) || textStyle}
          sidebarMenuActive={sidebarMenuActive}
          handleClick={handleClick}
        >
          {icon &&
            React.cloneElement(icon as React.ReactElement<{ className?: string; fill?: string }>, {
              className: clsx(
                (icon as React.ReactElement<{ className?: string }>).props.className,
                `${classBase}__entry__icon`,
              ),
              fill: iconFillColor,
            })}
          {typeof title === 'string' ? <span style={textStyle}>{title}</span> : title}
          {children && !noCaret && (
            <span
              className={`${classBase}__entry__chevron`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '22px',
                height: '22px',
                flexShrink: 0,
                transition: 'transform 0.2s ease',
                transformOrigin: 'center center',
                ...(entry?.open ? { transform: 'rotate(0deg)' } : { transform: 'rotate(-90deg)' }),
              }}
            >
              <ChevronIcon width={22} height={22} />
            </span>
          )}
        </SidebarMenuItemLink>
      )}
      {children && (
        <ul className="sidebar-submenu">
          {React.Children.map(children, (child) =>
            child && React.isValidElement(child)
              ? React.cloneElement(
                  child as React.ReactElement<SidebarMenuItemProps & SidebarMenuContext>,
                  {
                    isSubNode: true,
                    parentId: id,
                    currentUrl,
                    slim,
                  },
                )
              : child,
          )}
        </ul>
      )}
    </li>
  )
}

SidebarMenuItem.displayName = 'SidebarMenuItem'
