import React, { ReactNode, Suspense, lazy } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { Layout, ThemeProvider } from 'Components'
import LicenseExpiryNotice from '@/routes/License/components/LicenseExpiryNotice'
import { DEFAULT_THEME, isValidTheme } from '@/context/theme/constants'
import { logger } from '@/utils/logger'
import { storage } from '@/utils/storage'
import { MOBILE_MEDIA_QUERY, STORAGE_KEYS } from '@/constants'

import 'Styles/bootstrap-overrides.scss'
import 'Styles/main.scss'
import 'Styles/bootstrap.scss'

import { RoutedNavbars, RoutedSidebars } from '../routes'

import faviconIco from '../images/favicons/favicon.ico'
import appleTouchIcon from '../images/favicons/apple-touch-icon.png'
import favicon32x32 from '../images/favicons/favicon-32x32.png'
import favicon16x16 from '../images/favicons/favicon-16x16.png'

const MobileBottomNav = lazy(() =>
  import('@/components/MobileBottomNav/MobileBottomNav').catch(() => ({ default: () => null })),
)

interface FavIcon {
  rel: string
  type?: string
  sizes?: string
  href: string
}

interface AppLayoutProps {
  children: ReactNode
}

const getInitialThemeStyle = (): string => {
  if (typeof window === 'undefined') {
    return DEFAULT_THEME
  }

  try {
    const savedTheme = storage.get(STORAGE_KEYS.INIT_THEME)
    if (savedTheme && isValidTheme(savedTheme)) {
      return savedTheme
    }
    return DEFAULT_THEME
  } catch (e) {
    logger.error(
      'Failed to get initial theme from localStorage:',
      e instanceof Error ? e : String(e),
    )
    return DEFAULT_THEME
  }
}

const favIcons: FavIcon[] = [
  {
    rel: 'icon',
    type: 'image/x-icon',
    href: faviconIco,
  },
  {
    rel: 'apple-touch-icon',
    sizes: '180x180',
    href: appleTouchIcon,
  },
  {
    rel: 'icon',
    type: 'image/png',
    sizes: '32x32',
    href: favicon32x32,
  },
  {
    rel: 'icon',
    type: 'image/png',
    sizes: '16x16',
    href: favicon16x16,
  },
]

const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const initialTheme = getInitialThemeStyle()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)

  return (
    <ThemeProvider initialStyle={initialTheme} initialColor="primary">
      <Layout sidebarSlim favIcons={favIcons}>
        <Layout.Navbar>
          <RoutedNavbars />
        </Layout.Navbar>
        <Layout.Sidebar>
          <RoutedSidebars />
        </Layout.Sidebar>
        <Layout.Content>
          <LicenseExpiryNotice />
          {children}
        </Layout.Content>
        {/* Not a Navbar/Sidebar/Content slot — Layout renders it via otherChildren
            at the root, where it self-positions fixed at the viewport bottom on
            mobile only. */}
        {isMobile && (
          <Suspense fallback={null}>
            <MobileBottomNav />
          </Suspense>
        )}
      </Layout>
    </ThemeProvider>
  )
}

export default AppLayout
