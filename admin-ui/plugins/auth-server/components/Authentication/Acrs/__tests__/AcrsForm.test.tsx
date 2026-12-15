import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

let mockIsMobile = false
jest.mock('@mui/material/useMediaQuery', () => ({
  __esModule: true,
  default: () => mockIsMobile,
}))

let mockLocationState: { authnTab?: string } | null = null
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useLocation: () => ({ state: mockLocationState, pathname: '/auth-server/authn/edit/test' }),
}))

import {
  createAuthenticationTestStore,
  createAuthenticationTestWrapper,
  mockAppNavigation,
} from '../../__tests__/helpers/authenticationTestUtils'
import AcrsForm from '../AcrsForm'
import type { AuthNItem } from '../../types'
import { AUTH_METHOD_NAMES } from '../../constants'

const simplePasswordItem: AuthNItem = {
  name: AUTH_METHOD_NAMES.SIMPLE_PASSWORD,
  acrName: AUTH_METHOD_NAMES.SIMPLE_PASSWORD,
  level: -1,
  description: 'Built-in default password authentication',
  samlACR: 'urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport',
  primaryKey: 'uid',
  passwordAttribute: 'userPassword',
  hashAlgorithm: 'bcrypt',
}

const ldapItem: AuthNItem = {
  name: AUTH_METHOD_NAMES.DEFAULT_LDAP,
  acrName: AUTH_METHOD_NAMES.DEFAULT_LDAP,
  level: 1,
  description: 'LDAP authentication',
  configId: 'test-ldap',
  bindDN: 'cn=directory manager',
  bindPassword: 'secret',
  maxConnections: 10,
  primaryKey: 'uid',
  localPrimaryKey: 'uid',
  servers: ['localhost:1636'],
  baseDNs: ['ou=people,o=jans'],
  useSSL: true,
  enabled: true,
}

const scriptItem: AuthNItem = {
  inum: 'test-inum',
  name: 'myAuthnScript',
  acrName: 'test_otp',
  isCustomScript: true,
  level: 5,
  description: 'Test OTP authentication script',
  enabled: true,
  configurationProperties: [{ key: 'k1', value: 'v1' }],
}

describe('AcrsForm', () => {
  let Wrapper: React.ComponentType<{ children: React.ReactNode }>

  beforeEach(() => {
    jest.clearAllMocks()
    mockIsMobile = false
    mockLocationState = null
    const store = createAuthenticationTestStore()
    Wrapper = createAuthenticationTestWrapper(store)
  })

  describe('rendering', () => {
    it('renders without crashing for a simple password item', () => {
      render(<AcrsForm item={simplePasswordItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByText(/Level/i)).toBeInTheDocument()
    })

    it('renders the acr field as disabled and populated', () => {
      render(<AcrsForm item={simplePasswordItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      const acrInput = screen.getByDisplayValue(AUTH_METHOD_NAMES.SIMPLE_PASSWORD)
      expect(acrInput).toBeDisabled()
    })

    it('renders footer Back, Cancel and Apply buttons', () => {
      render(<AcrsForm item={simplePasswordItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByText(/Back/i)).toBeInTheDocument()
      expect(screen.getByText(/Cancel/i)).toBeInTheDocument()
      expect(screen.getByText(/Apply/i)).toBeInTheDocument()
    })
  })

  describe('view mode', () => {
    it('disables every field and shows only Back', () => {
      render(<AcrsForm item={ldapItem} handleSubmit={jest.fn()} viewOnly />, { wrapper: Wrapper })
      expect(screen.getByDisplayValue('cn=directory manager')).toBeDisabled()
      expect(screen.getByDisplayValue('10')).toBeDisabled()
      expect(screen.getByText(/Back/i)).toBeInTheDocument()
      expect(screen.queryByText(/Apply/i)).not.toBeInTheDocument()
      expect(screen.queryByText(/Cancel/i)).not.toBeInTheDocument()
    })

    it('shows No data available when a script has no properties', () => {
      render(
        <AcrsForm
          item={{ ...scriptItem, configurationProperties: [] }}
          handleSubmit={jest.fn()}
          viewOnly
        />,
        { wrapper: Wrapper },
      )
      expect(screen.getByText('No data available', { selector: 'span' })).toBeInTheDocument()
    })

    it('puts empty script properties in a box under their title', () => {
      const { container } = render(
        <AcrsForm
          item={{ ...scriptItem, configurationProperties: [] }}
          handleSubmit={jest.fn()}
          viewOnly
        />,
        { wrapper: Wrapper },
      )
      const boxes = container.querySelectorAll('[class*="emptyReadOnlyBox"]')
      expect(boxes).toHaveLength(1)
      boxes.forEach((box) => expect(box).toHaveTextContent(/^No data available$/))
      expect(boxes[0]?.closest('[class*="formLabels"]')).not.toBeNull()
    })

    it('shows LDAP servers and base DNs without remove buttons', () => {
      render(<AcrsForm item={ldapItem} handleSubmit={jest.fn()} viewOnly />, { wrapper: Wrapper })
      expect(screen.getByText('localhost:1636')).toBeInTheDocument()
      expect(screen.getByText('ou=people,o=jans')).toBeInTheDocument()
      expect(screen.queryAllByRole('button', { name: /remove/i })).toHaveLength(0)
    })

    it('keeps the LDAP remove buttons in edit mode', () => {
      render(<AcrsForm item={ldapItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getAllByRole('button', { name: /remove/i })).toHaveLength(2)
    })
  })

  describe('simple password fields', () => {
    it('renders the primary key field populated', () => {
      render(<AcrsForm item={simplePasswordItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByDisplayValue('uid')).toBeInTheDocument()
    })

    it('renders the password attribute field populated', () => {
      render(<AcrsForm item={simplePasswordItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByDisplayValue('userPassword')).toBeInTheDocument()
    })
  })

  describe('ldap fields', () => {
    it('renders ldap-specific fields when item is default ldap', () => {
      render(<AcrsForm item={ldapItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByDisplayValue('cn=directory manager')).toBeInTheDocument()
    })

    it('renders max connections value for ldap item', () => {
      render(<AcrsForm item={ldapItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByDisplayValue('10')).toBeInTheDocument()
    })
  })

  describe('custom script properties', () => {
    it('renders the add property button for a custom script item', () => {
      render(<AcrsForm item={scriptItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByText(/Add Property/i)).toBeInTheDocument()
    })

    it('adds a configuration property row when add button is clicked', async () => {
      render(<AcrsForm item={scriptItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      const initialRemove = screen.getAllByText(/Remove/i).length
      fireEvent.click(screen.getByText(/Add Property/i))
      await waitFor(() => {
        expect(screen.getAllByText(/Remove/i)).toHaveLength(initialRemove + 1)
      })
    })
  })

  describe('footer state', () => {
    it('disables Cancel button when the form is not dirty', () => {
      render(<AcrsForm item={simplePasswordItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByText(/Cancel/i).closest('button')).toBeDisabled()
    })

    it('disables Apply button when the form is not dirty', () => {
      render(<AcrsForm item={simplePasswordItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByText(/Apply/i).closest('button')).toBeDisabled()
    })
  })

  describe('mobile is read-only', () => {
    beforeEach(() => {
      mockIsMobile = true
    })

    // GluuSelectRow renders a read-only select as aria-disabled + tabindex=-1
    // rather than the disabled attribute, so accept either form.
    const expectNonEditable = (control: Element): void => {
      const nonEditable =
        (control as HTMLInputElement).disabled || control.getAttribute('aria-disabled') === 'true'
      expect(nonEditable).toBe(true)
    }

    it('disables every LDAP field and toggle', () => {
      const { container } = render(<AcrsForm item={ldapItem} handleSubmit={jest.fn()} />, {
        wrapper: Wrapper,
      })
      const controls = container.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
        'input, select, textarea',
      )
      expect(controls.length).toBeGreaterThan(0)
      controls.forEach(expectNonEditable)
    })

    it('disables the script property inputs', () => {
      const { container } = render(<AcrsForm item={scriptItem} handleSubmit={jest.fn()} />, {
        wrapper: Wrapper,
      })
      const controls = container.querySelectorAll<HTMLInputElement>('input')
      expect(controls.length).toBeGreaterThan(0)
      controls.forEach(expectNonEditable)
    })

    it('does not offer Add Property or Remove controls', () => {
      render(<AcrsForm item={scriptItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.queryByText(/Add Property/i)).not.toBeInTheDocument()
      expect(screen.queryByText(/Remove/i)).not.toBeInTheDocument()
    })

    it('does not open the commit dialog when the form is submitted', () => {
      const handleSubmit = jest.fn()
      const { container } = render(<AcrsForm item={scriptItem} handleSubmit={handleSubmit} />, {
        wrapper: Wrapper,
      })
      const form = container.querySelector('form')
      expect(form).not.toBeNull()
      fireEvent.submit(form as HTMLFormElement)
      expect(handleSubmit).not.toHaveBeenCalled()
      expect(screen.queryByText(/Apply/i)).not.toBeInTheDocument()
    })

    it('shows a Back-only footer', () => {
      render(<AcrsForm item={simplePasswordItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      expect(screen.getByText(/Back/i)).toBeInTheDocument()
      expect(screen.queryByText(/Apply/i)).not.toBeInTheDocument()
      expect(screen.queryByText(/Cancel/i)).not.toBeInTheDocument()
    })
  })

  describe('back navigation', () => {
    const mockNavigateToRoute = jest.fn()

    beforeEach(() => {
      mockAppNavigation(mockNavigateToRoute)
    })

    it.each(['builtIn', 'acrs'])('returns to the %s tab it was opened from', (authnTab) => {
      mockLocationState = { authnTab }
      render(<AcrsForm item={scriptItem} handleSubmit={jest.fn()} />, { wrapper: Wrapper })
      fireEvent.click(screen.getByRole('button', { name: /back/i }))
      expect(mockNavigateToRoute).toHaveBeenCalledWith('/auth-server/authn', {
        state: { authnTab },
      })
    })
  })
})
