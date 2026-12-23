const js = require('@eslint/js')
const tsParser = require('@typescript-eslint/parser')
const tsPlugin = require('@typescript-eslint/eslint-plugin')
const reactPlugin = require('eslint-plugin-react')
const reactHooksPlugin = require('eslint-plugin-react-hooks')
const jestPlugin = require('eslint-plugin-jest')
const jsoncPlugin = require('eslint-plugin-jsonc')
const globals = require('globals')
const fs = require('fs')
const path = require('path')

const APP_DIR = path.join(__dirname, 'app')
const PLUGINS_DIR = path.join(__dirname, 'plugins')
const PLUGIN_NAMES = new Set(
  fs
    .readdirSync(PLUGINS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !['__tests__', 'internal'].includes(entry.name))
    .map((entry) => entry.name),
)
const JEST_MODULE_CALLS = new Set([
  'mock',
  'doMock',
  'unmock',
  'dontMock',
  'deepUnmock',
  'setMock',
  'requireActual',
  'requireMock',
  'createMockFromModule',
])

const pluginOf = (file) => {
  const relative = path.relative(PLUGINS_DIR, file)
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null
  const name = relative.split(path.sep)[0]
  return PLUGIN_NAMES.has(name) ? name : null
}

const isInside = (dir, file) => {
  const relative = path.relative(dir, file)
  return !relative.startsWith('..') && !path.isAbsolute(relative)
}

const IMPORT_ALIASES = new Map(
  Object.entries(require('./tsconfig.json').compilerOptions.paths).map(([alias, [target]]) => [
    alias.replace('/*', ''),
    path.join(__dirname, target.replace('/*', '')),
  ]),
)
const GLOB_WILDCARD = /[*?{[]/

const resolveImport = (source, file) => {
  if (source.startsWith('.')) return path.resolve(path.dirname(file), source)
  if (source.startsWith('/')) return path.join(__dirname, source)
  const [alias, ...rest] = source.split('/')
  const root = IMPORT_ALIASES.get(alias)
  return root ? path.join(root, ...rest) : null
}

const textOf = (node) => {
  if (node?.type === 'TemplateLiteral') return node.quasis[0].value.cooked
  return typeof node?.value === 'string' ? node.value : null
}

const pluginReachedByGlob = (pattern, file) => {
  const target = resolveImport(pattern, file)
  if (!target) return null
  const segments = target.split(path.sep)
  const wildcardAt = segments.findIndex((segment) => GLOB_WILDCARD.test(segment))
  if (wildcardAt === -1) return pluginOf(target)
  const base = segments.slice(0, wildcardAt).join(path.sep)
  return isInside(base, PLUGINS_DIR) ? '*' : pluginOf(base)
}

const noCrossModuleImports = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      plugin:
        'Plugin "{{from}}" must not import from plugin "{{to}}". Move the shared code to app/ and import it from there.',
      app: 'app/ must not import from plugin "{{to}}". Move the shared code to app/.',
    },
  },
  create(context) {
    const file = context.filename
    const ownPlugin = pluginOf(file)
    const inApp = isInside(APP_DIR, file)
    const report = (node, targetPlugin) => {
      if (!targetPlugin || targetPlugin === ownPlugin) return
      if (ownPlugin) {
        context.report({ node, messageId: 'plugin', data: { from: ownPlugin, to: targetPlugin } })
      } else if (inApp) {
        context.report({ node, messageId: 'app', data: { to: targetPlugin } })
      }
    }
    const check = (node) => {
      const source = textOf(node)
      const target = source && resolveImport(source, file)
      if (target) report(node, pluginOf(target))
    }
    const checkGlob = (node) => {
      for (const pattern of node?.type === 'ArrayExpression' ? node.elements : [node]) {
        const source = textOf(pattern)
        if (source && !source.startsWith('!')) report(pattern, pluginReachedByGlob(source, file))
      }
    }
    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.source),
      TSExternalModuleReference: (node) => check(node.expression),
      CallExpression: (node) => {
        const { callee } = node
        const isRequire = callee.type === 'Identifier' && callee.name === 'require'
        const isJestCall =
          callee.type === 'MemberExpression' &&
          callee.object.type === 'Identifier' &&
          callee.object.name === 'jest' &&
          callee.property.type === 'Identifier' &&
          JEST_MODULE_CALLS.has(callee.property.name)
        if (isRequire || isJestCall) check(node.arguments[0])
        const isGlob =
          callee.type === 'MemberExpression' &&
          callee.object.type === 'MetaProperty' &&
          callee.property.name === 'glob'
        if (isGlob) checkGlob(node.arguments[0])
      },
      NewExpression: (node) => {
        const [url, base] = node.arguments
        const isModuleUrl =
          node.callee.type === 'Identifier' &&
          node.callee.name === 'URL' &&
          base?.type === 'MemberExpression' &&
          base.object.type === 'MetaProperty'
        if (isModuleUrl) check(url)
      },
    }
  },
}

module.exports = [
  // Base JS recommended
  js.configs.recommended,

  // TypeScript recommended (flat)
  ...tsPlugin.configs['flat/recommended'],

  // React recommended (flat) — static version string avoids context.getFilename() bug in eslint-plugin-react@7 with eslint 10
  {
    ...reactPlugin.configs.flat.recommended,
    settings: {
      react: { version: '19' },
    },
  },

  // Main config for all files
  {
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 2020,
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: {
        ...globals.browser,
      },
    },

    plugins: {
      'react': reactPlugin,
      'react-hooks': reactHooksPlugin,
      '@typescript-eslint': tsPlugin,
    },

    settings: {
      react: { version: '19' },
    },

    rules: {
      'react/react-in-jsx-scope': 'off',
      'no-var': 'error',
      'prefer-const': 'error',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'default-param-last': 'off',
      'react/jsx-uses-react': 'error',
      'react/jsx-uses-vars': 'error',
      'react/display-name': [0, { ignoreTranspilerName: false }],
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-restricted-types': [
        'warn',
        {
          types: {
            unknown:
              'Avoid using the unknown top-type. Prefer a concrete type, a typed helper wrapper, or a validated domain-specific type instead.',
          },
        },
      ],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/set-state-in-render': 'error',
      'react-hooks/static-components': 'error',
      'react-hooks/component-hook-factories': 'error',
      'react-hooks/incompatible-library': 'error',
      'react-hooks/error-boundaries': 'error',
      'react-hooks/globals': 'error',
    },
  },

  // JS/JSX files — disable prop-types
  {
    files: ['**/*.js', '**/*.jsx'],
    rules: {
      'react/prop-types': 'off',
    },
  },

  // TS/TSX files — disable prop-types
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'react/prop-types': 'off',
    },
  },

  // Jest for test files
  {
    files: ['**/__tests__/**/*.{ts,tsx,js,jsx}', '**/*.{test,spec}.{ts,tsx,js,jsx}'],
    ...jestPlugin.configs['flat/recommended'],
    rules: {
      ...jestPlugin.configs['flat/recommended'].rules,
      ...jestPlugin.configs['flat/style'].rules,
      'jest/no-disabled-tests': 'warn',
      'jest/no-focused-tests': 'error',
      'jest/no-identical-title': 'error',
      'jest/prefer-to-have-length': 'warn',
      'jest/valid-expect': 'error',
    },
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.jest,
      },
    },
  },

  // CommonJS / config files — also add Node/CommonJS globals here.
  {
    files: ['**/*.cjs', '**/*.config.{js,cjs,mjs,ts}'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.commonjs,
      },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },

  // Node globals for test files
  {
    files: ['**/__tests__/**/*', '**/*.test.*', '**/*.spec.*'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.commonjs,
      },
    },
  },

  // Restricted imports for app/plugin source (excluding test files and special files)
  {
    files: ['app/**/*.{ts,tsx}', 'plugins/**/*.{ts,tsx}'],
    ignores: [
      'app/cedarling/**/*',
      '**/__tests__/**/*',
      '**/*.test.ts',
      '**/*.test.tsx',
      'app/utils/RouteLoader.tsx',
      'plugins/**/plugin-metadata.ts',
      'plugins/**/plugin-metadata.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@/cedarling',
              message:
                'Import Cedarling leaf modules directly, for example "@/cedarling/hooks/useCedarling" or "@/cedarling/utility", to preserve Fast Refresh boundaries.',
            },
            {
              name: '@mui/styles',
              message:
                '@mui/styles is deprecated. Use @mui/material/styles (or tss-react) instead.',
            },
            {
              name: 'lodash',
              message: "Use lodash-es instead, e.g. import { cloneDeep } from 'lodash-es'.",
            },
            {
              name: '@mui/icons-material',
              message:
                "Don't barrel-import @mui/icons-material — it re-exports thousands of icons. Import the icon directly, e.g. import Add from '@mui/icons-material/Add'.",
            },
            {
              name: '@mui/lab',
              message:
                "Don't barrel-import @mui/lab. Import the component directly, e.g. import LoadingButton from '@mui/lab/LoadingButton'.",
            },
            {
              name: '@mui/x-date-pickers',
              message:
                "Don't barrel-import @mui/x-date-pickers. Import the component/adapter directly, e.g. import { DatePicker } from '@mui/x-date-pickers/DatePicker'.",
            },
            {
              name: '@mui/x-date-pickers-pro',
              message:
                "Don't barrel-import @mui/x-date-pickers-pro. Import the component/adapter directly, e.g. import { DateRangePicker } from '@mui/x-date-pickers-pro/DateRangePicker'.",
            },
            {
              name: '@mui/x-data-grid',
              message:
                "Don't barrel-import @mui/x-data-grid. Import the component directly, e.g. import { DataGrid } from '@mui/x-data-grid/DataGrid'.",
            },
            {
              name: '@mui/x-data-grid-pro',
              message:
                "Don't barrel-import @mui/x-data-grid-pro. Import the component directly, e.g. import { DataGridPro } from '@mui/x-data-grid-pro/DataGridPro'.",
            },
            {
              name: '@mui/x-data-grid-premium',
              message:
                "Don't barrel-import @mui/x-data-grid-premium. Import the component directly, e.g. import { DataGridPremium } from '@mui/x-data-grid-premium/DataGridPremium'.",
            },
          ],
          patterns: [
            {
              group: [
                '**/routes/Dashboards/DashboardPage',
                '**/routes/Apps/Profile/ProfilePage',
                '**/routes/Pages/ByeBye',
                '**/routes/Apps/Gluu/GluuNavBar',
                '**/layout/components/DefaultSidebar',
                '**/routes/Apps/Gluu/GluuToast',
                '**/routes/Apps/Gluu/GluuWebhookExecutionDialog',
              ],
              message:
                'Do not statically import lazy route modules. Load them only through app/utils/RouteLoader.tsx to keep HMR stable.',
            },
            {
              group: ['lodash/*'],
              message: "Use lodash-es instead, e.g. import { cloneDeep } from 'lodash-es'.",
            },
          ],
        },
      ],
    },
  },

  {
    files: ['app/**/*.{ts,tsx,js,jsx}', 'plugins/**/*.{ts,tsx,js,jsx}'],
    plugins: { 'admin-ui': { rules: { 'no-cross-module-imports': noCrossModuleImports } } },
    rules: { 'admin-ui/no-cross-module-imports': 'error' },
  },

  // JSON / JSONC linting
  ...jsoncPlugin.configs['flat/recommended-with-jsonc'],
  ...jsoncPlugin.configs['flat/recommended-with-json'],
  {
    files: ['**/*.json', '**/*.jsonc'],
    rules: {
      // JSON string values legitimately contain NBSP and other whitespace
      // (e.g., French typography in locale files). The rule targets JS source.
      'no-irregular-whitespace': 'off',
    },
  },

  // Ignore build output, generated files, and any non-JS/TS payloads
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      '**/*.generated.ts',
      'jans_config_api_orval/**',
      '.check-all-out/**',
      '.fix-orval-enums-out/**',
      'package-lock.json',
    ],
  },
]
