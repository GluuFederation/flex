# Styling, theming and responsive design

How a page gets its look. Three layers, in the order you will meet them: component styles written with tss-react, a theme that supplies every colour, and a set of media queries that decide what renders on a phone.

## Component styles: `*.style.ts` + `useStyles`

Styles live in a file named after the component, usually in a `styles/` subfolder next to it: `Foo.tsx` has `styles/Foo.style.ts`. Some sit beside the component as `Foo.style.ts`. Around 139 style files follow this shape:

```ts
import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import { BORDER_RADIUS, MOBILE_MEDIA_QUERY } from '@/constants'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { fontFamily, fontSizes } from '@/styles/fonts'

export const useStyles = makeStyles<{ isDark: boolean; themeColors: ThemeConfig }>()(
  (theme, { isDark, themeColors }) => ({
    root: {
      backgroundColor: themeColors.background,
      color: themeColors.fontColor,
      fontFamily,
      fontSize: fontSizes.md,
      padding: theme.spacing(2),
      ...getCardBorderStyle({ isDark, borderRadius: BORDER_RADIUS.DEFAULT }),
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        padding: 0,
      },
    },
    rootActive: {
      borderColor: themeColors.borderColor,
    },
  }),
)
```

The component calls it and spreads the returned classes:

```tsx
const { classes, cx } = useStyles({ isDark, themeColors })

return <div className={cx(classes.root, isActive && classes.rootActive)}>…</div>
```

Two parameters arrive in the callback. `theme` is the MUI theme, useful for `theme.breakpoints`, `theme.zIndex` and spacing. The second is whatever the component passes in, which is usually `{ isDark, themeColors }`: the dark-mode flag and the resolved theme colors. Some files take only `themeColors` or only `isDark`, some take other values, and some take no parameters.

Rules:

- `makeStyles` comes from `tss-react/mui`. `@mui/styles` is deprecated and blocked by `no-restricted-imports`.
- Use `cx` from the same hook to combine classes, not template strings.
- Reach for the `sx` prop only for a one-off tweak that is not worth a style file. Anything reused, conditional on theme, or longer than a couple of properties belongs in `*.style.ts`.
- Never hard-code a colour. Take it from the theme (below) or from [`app/customColors.ts`](../app/customColors.ts).
- Font family, sizes, weights, letter spacing and line heights come from [`app/styles/fonts.ts`](../app/styles/fonts.ts).
- Reuse the shared style fragments in `app/styles/*.ts` (`formStyles`, `accordionStyles`, `cardBorderStyles`, `dynamicListStyles` and others) and `getScrollbarStyles` in `app/constants/ui.ts` before writing your own.

## Theming

Two themes, light and dark. **Dark is the default** (`DEFAULT_THEME` in [`app/context/theme/constants.ts`](../app/context/theme/constants.ts)).

`ThemeProvider` wraps the app and keeps the current theme in a reducer. Read it with `useTheme`, then resolve it to a colour set:

```tsx
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK, DEFAULT_THEME } from '@/context/theme/constants'

const { state } = useTheme()
const isDark = (state.theme ?? DEFAULT_THEME) === THEME_DARK
const themeColors = getThemeColor(state.theme)
```

`getThemeColor` returns a [`ThemeConfig`](../app/context/theme/types/ThemeConfigTypes.ts): a flat record of named colors (`background`, `fontColor`, `borderColor`, `inputBackground`, `errorColor`) plus nested groups for specific surfaces (`menu`, `navbar`, `card`, `infoAlert`, `checkbox`). An unrecognised value falls back to the default theme, so it is safe to pass whatever is in state.

Pass the resolved colors into `useStyles` rather than resolving them inside the style file. Style files stay pure functions of their parameters, which is what keeps them testable. This says nothing about the MUI `theme` argument: reading `theme.breakpoints`, `theme.zIndex` or spacing inside a style file is the intended pattern.

The selected theme also lands on `document.documentElement` as a `theme-light` / `theme-dark` class, which is what the SCSS layer hooks into. It is persisted under the `INIT_THEME` storage key (`initTheme`), and `index.html` carries a small pre-paint script that reads that key directly and sets the class before the bundle loads, so there is no flash of the wrong theme. See [auth.md](./auth.md#storage-keys) for the storage keys.

Opacity values and scrollbar styling are centralised in [`app/constants/ui.ts`](../app/constants/ui.ts), including theme-aware helpers such as `getHoverOpacity(isDark)` and `getDividerOpacity(isDark)`. Use them instead of inventing per-component alpha values.

## Responsive design

The app supports **320px to 1440px**: small phones at the bottom end, phones and tablets in portrait, tablets in landscape, and laptops at the top. A layout is not finished until it holds together across that whole range. Tablet widths are the ones that get skipped, because work usually gets checked on a desktop and then on a phone, with nothing in between.

Named breakpoints live in [`app/constants/ui.ts`](../app/constants/ui.ts) (all exported from `@/constants`). Each `*_MEDIA_QUERY` is a bare media condition:

| Constant                           | Value                                           | Meaning                                      |
| ---------------------------------- | ----------------------------------------------- | -------------------------------------------- |
| **Mobile boundary**                |                                                 |                                              |
| `MOBILE_MEDIA_QUERY`               | `(max-width:767px)`                             | Phone layout                                 |
| `NON_MOBILE_MIN_MEDIA_QUERY`       | `(min-width:768px)`                             | Tablet and up                                |
| `MOBILE_BOTTOM_NAV_HEIGHT`         | `64`                                            | Height the bottom nav occupies               |
| **Smaller phones**                 |                                                 |                                              |
| `SMALL_MAX_MEDIA_QUERY`            | `(max-width:575.98px)`                          | Small phones                                 |
| `EXTRA_SMALL_MAX_MEDIA_QUERY`      | `(max-width:480px)`                             | Extra-small phones                           |
| `TINY_MAX_MEDIA_QUERY`             | `(max-width:379.98px)`                          | Smallest phones                              |
| **Tablet**                         |                                                 |                                              |
| `TABLET_MAX_MEDIA_QUERY`           | `(max-width:1024px)`                            | Tablet and down                              |
| `TABLET_BAND_MEDIA_QUERY`          | `(min-width:768px) and (max-width:1024px)`      | Tablet only                                  |
| `TABLET_COLLAPSE_BAND_MEDIA_QUERY` | `(min-width:768px) and (max-width:991.98px)`    | Narrow tablet                                |
| `SIDEBAR_OVERLAY_MAX_MEDIA_QUERY`  | `(max-width:1023.98px)`                         | Sidebar overlays the content (`Layout.tsx`)  |
| `SIDEBAR_TOGGLE_BAND_MEDIA_QUERY`  | `(min-width:768px) and (max-width:1023.98px)`   | Navbar with the sidebar toggle               |
| `TOOLBAR_DENSE_BAND_MEDIA_QUERY`   | `(min-width:768px) and (max-width:1200px)`      | Dense toolbar between phone and desktop      |
| **Desktop**                        |                                                 |                                              |
| `DESKTOP_MIN_MEDIA_QUERY`          | `(min-width:992px)`                             | Desktop and up                               |
| `NAVBAR_TITLE_MD_MEDIA_QUERY`      | `(max-width:992px)`                             | Navbar title, medium step                    |
| `NAVBAR_TITLE_LG_MEDIA_QUERY`      | `(max-width:1200px)`                            | Navbar title, large step                     |
| `DESKTOP_NARROW_MEDIA_QUERY`       | `(min-width:1025px) and (max-width:1140px)`     | Narrow desktop (dashboard)                   |
| `STATUS_GRID_MEDIA_QUERY`          | `(min-width:1025px) and (max-width:1199.98px)`  | Dashboard status grid                        |
| `WIDE_MAX_MEDIA_QUERY`             | `(max-width:1400px)`                            | Up to wide desktop                           |
| `STACKED_CHART_MAX_MEDIA_QUERY`    | `(max-width:1499.98px)`                         | Charts stack instead of sitting side by side |
| **Prebuilt and options**           |                                                 |                                              |
| `MOBILE_QUERY`                     | `` `@media ${MOBILE_MEDIA_QUERY}` ``            | Ready-made style-object key                  |
| `TABLET_MAX_QUERY`                 | `` `@media ${TABLET_MAX_MEDIA_QUERY}` ``        | Ready-made style-object key                  |
| `WIDE_MAX_QUERY`                   | `` `@media ${WIDE_MAX_MEDIA_QUERY}` ``          | Ready-made style-object key                  |
| `STACKED_CHART_QUERY`              | `` `@media ${STACKED_CHART_MAX_MEDIA_QUERY}` `` | Ready-made style-object key                  |
| `MEDIA_QUERY_OPTIONS`              | `{ noSsr: true }`                               | Second argument to `useMediaQuery`           |

Two ways to respond to them, and the choice matters:

**In components, branch on `useMediaQuery`.** This is the common case, used in about 50 files, and it is how a component decides to render something different rather than merely look different:

```tsx
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY } from '@/constants'

const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
```

Some callers pass `MEDIA_QUERY_OPTIONS` as the second argument, so the first render already has the right value.

**In style files, use the same constants as a computed key.** For pure presentation, keep the responsiveness in CSS so it costs no re-render. This is the most common pattern in style files:

```ts
[`@media ${MOBILE_MEDIA_QUERY}`]: { paddingLeft: MOBILE_PAGE_PADDING_X.SM }
```

Because the style file and the component read the same constant, the CSS and the `useMediaQuery` branch switch at the same 767px boundary.

A minority of style files use `theme.breakpoints` instead. No custom breakpoints are configured, so it uses the MUI defaults: `xs` 0, `sm` 600, `md` 900, `lg` 1200, `xl` 1536. These do not line up with `MOBILE_MEDIA_QUERY` at 767px, so a component that branches on `useMediaQuery` and styles itself with `down('sm')` will change behaviour at two different widths. Prefer the named constants, and pick one boundary per element.

Raw media-query strings remain in a few style files (`GluuSearchToolbar.style.ts`, `UserForm.style.ts` and others). Prefer a named constant, and add one to `app/constants/ui.ts` if the width you need is missing.

### Mobile-only components

Below the mobile breakpoint the app swaps in dedicated components rather than reflowing the desktop ones:

| Component                                                                               | Replaces                             |
| --------------------------------------------------------------------------------------- | ------------------------------------ |
| [`MobileBottomNav`](../app/components/MobileBottomNav/MobileBottomNav.tsx)              | Sidebar navigation                   |
| [`MobileNavSheet`](../app/components/MobileBottomNav/MobileNavSheet.tsx)                | Sidebar submenus (as a bottom sheet) |
| [`MobileProfileDropdown`](../app/routes/components/Dropdowns/MobileProfileDropdown.tsx) | Desktop profile dropdown             |

Only `MobileBottomNav` gates itself. [`app/layout/default.tsx`](../app/layout/default.tsx) renders it (lazy-loaded) only when `useMediaQuery(MOBILE_MEDIA_QUERY)` is true, and the component also returns `null` otherwise. [`GluuNavBar`](../app/routes/Apps/Gluu/GluuNavBar.tsx) gates `MobileProfileDropdown`: it renders the dropdown only when its own `isMobile` check is true. `MobileNavSheet` does not check the viewport. It is a generic sheet that its parent opens: `MobileBottomNav` uses it for submenus, and `GluuFilterPopover`, `GluuSearchToolbar` and the FIDO Metrics and Security Monitor pages reuse it. For new mobile-only UI, follow the `MobileBottomNav` pattern and have the component return `null` off mobile.

### Widths to check

Nothing in CI catches a broken layout, so check by hand. These six widths cover the range and the places things usually break:

| Width    | What it represents                       |
| -------- | ---------------------------------------- |
| `320px`  | Smallest supported phone                 |
| `375px`  | Common phone                             |
| `768px`  | Tablet portrait, and the mobile boundary |
| `1024px` | Tablet landscape / small laptop          |
| `1280px` | Laptop                                   |
| `1440px` | Largest supported width                  |

`768px` deserves particular attention: it is exactly where `MOBILE_MEDIA_QUERY` stops matching and `NON_MOBILE_MIN_MEDIA_QUERY` starts, so the mobile components disappear and the desktop layout takes over. Check a pixel either side of it.

A page that only works on a desktop is an incomplete page.

## The SCSS layer

Alongside the CSS-in-JS there is a small stylesheet layer under [`app/styles/`](../app/styles/). [`app/layout/default.tsx`](../app/layout/default.tsx) imports three entry files, in this order:

1. `bootstrap-overrides.scss` pulls in `miltonbo/scss/bootstrap/overrides.scss`: the app's own rules for Bootstrap markup, such as buttons, form controls, tabs, modals, alerts, badges, cards and tables.
2. `main.scss` holds global keyframes and element styles, and it pulls in the `miltonbo/` bundle and `custom/sidebar.scss`. Partials under `components/` are not imported here; a component imports them directly when it needs one, as `Wizard.tsx` does with `components/wizard.scss`.
3. `bootstrap.scss` is a pruned Bootstrap build from `miltonbo/scss/bootstrap/bootstrap.scss`. Only the utility classes the app actually uses are generated. Do not re-enable the full utility API or the per-colour loops; they produced hundreds of unused selectors and were deliberately removed.

The order is part of the look. When two rules have the same specificity, the one loaded later wins, so Bootstrap's own rules win over the same selectors in `overrides.scss` and `main.scss`. Moving an import changes which rule wins, so leave the order as it is. To restyle a Bootstrap element, use a more specific selector or a `*.style.ts` file.

The Bootstrap build uses Bootstrap's stock variables. The only one it changes is `$link-hover-decoration: none`, set in `bootstrap.scss`. The miltonbo theme variables in `miltonbo/scss/bootstrap/_variables.scss` feed `overrides.scss` and the `miltonbo/` partials, but not the Bootstrap build. So changing a colour there does not change Bootstrap's own classes, such as `.btn-primary`.

Prefer a `*.style.ts` file for anything new. The SCSS layer exists for global resets and legacy markup, and it is not theme-aware beyond the `theme-*` class on the root element.

## Checklist for a new page

1. Styles in a `*.style.ts` file, usually in a `styles/` subfolder next to the component, using `makeStyles` from `tss-react/mui`.
2. Colours from `getThemeColor(state.theme)`, never literals.
3. Verify both themes. Dark is the default, so light is the one people forget.
4. Verify the full 320-1440px range, not just desktop and phone. Tablet widths break most often. Swap in the mobile component if the desktop one does not fit.
5. Sizes, weights and spacing from `@/styles/fonts` and `@/constants`.
