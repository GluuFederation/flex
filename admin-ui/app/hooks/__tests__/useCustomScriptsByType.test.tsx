import React from 'react'
import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useCustomScriptsByType } from '../useCustomScriptsByType'

const mockUseGetConfigScriptsByType = jest.fn()
const mockDispatch = jest.fn()
const mockUpdateToast = jest.fn((show: boolean, type: string, message?: string) => ({
  type: 'toast/update',
  payload: { show, type, message },
}))

jest.mock('JansConfigApi', () => ({
  useGetConfigScriptsByType: (...args: Parameters<typeof mockUseGetConfigScriptsByType>) =>
    mockUseGetConfigScriptsByType(...args),
}))

jest.mock('@/redux/hooks', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: (selector: (s: { authReducer: { hasSession: boolean } }) => boolean) =>
    selector({ authReducer: { hasSession: true } }),
}))

jest.mock('@/redux/features/toastSlice', () => ({
  updateToast: (show: boolean, type: string, message?: string) =>
    mockUpdateToast(show, type, message),
}))

const createWrapper = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('useCustomScriptsByType', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseGetConfigScriptsByType.mockReturnValue({ data: undefined, error: null })
  })

  it('passes type, params and enabled flag to the underlying query', () => {
    renderHook(() => useCustomScriptsByType('person_authentication', { limit: 5 }), {
      wrapper: createWrapper(),
    })

    expect(mockUseGetConfigScriptsByType).toHaveBeenCalledWith(
      'person_authentication',
      { limit: 5 },
      expect.objectContaining({ query: expect.objectContaining({ enabled: true }) }),
    )
  })

  it('dispatches an error toast when the query errors', () => {
    mockUseGetConfigScriptsByType.mockReturnValue({ data: undefined, error: new Error('boom') })
    renderHook(() => useCustomScriptsByType('person_authentication'), {
      wrapper: createWrapper(),
    })
    expect(mockUpdateToast).toHaveBeenCalledWith(true, 'error', 'boom')
  })

  it('disables the query when external enabled is false', () => {
    renderHook(
      () => useCustomScriptsByType('person_authentication', undefined, { enabled: false }),
      {
        wrapper: createWrapper(),
      },
    )
    expect(mockUseGetConfigScriptsByType).toHaveBeenCalledWith(
      'person_authentication',
      undefined,
      expect.objectContaining({ query: expect.objectContaining({ enabled: false }) }),
    )
  })
})
