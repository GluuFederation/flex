import React from 'react'
import { renderHook, act, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import {
  useCreateAssetWithAudit,
  useUpdateAssetWithAudit,
  useDeleteAssetWithAudit,
} from '../useAssetMutations'
import type { AssetFormData } from '../../types'

const mockCustomInstance = jest.fn()
const mockDeleteMutateAsync = jest.fn()
const mockLogAction = jest.fn()
const mockInvalidate = jest.fn()

jest.mock('Orval', () => ({
  ...jest.requireActual('Orval'),
  customInstance: (config: { url: string; method: string; data: FormData }) =>
    mockCustomInstance(config),
}))

jest.mock('JansConfigApi', () => ({
  useDeleteAsset: () => ({
    mutateAsync: (vars: { inum: string }) => mockDeleteMutateAsync(vars),
    isPending: false,
    isError: false,
    error: null,
  }),
  getGetAllAssetsQueryKey: () => ['/api/v1/jans-assets'],
  getGetAssetByInumQueryKey: (inum: string) => [`/api/v1/jans-assets/${inum}`],
}))

jest.mock('../useAssetAudit', () => ({
  useAssetAudit: () => ({
    logAction: (actionType: string, resource: string, payload: object) =>
      mockLogAction(actionType, resource, payload),
  }),
}))

jest.mock('@/utils/queryUtils', () => ({
  invalidateQueriesByKey: (queryClient: object, queryKey: readonly string[]) =>
    mockInvalidate(queryClient, queryKey),
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

const buildStore = () =>
  configureStore({
    reducer: combineReducers({
      authReducer: (state = { hasSession: true }) => state,
      toastReducer: (state = { showToast: false, message: '', type: 'success' }) => state,
      noReducer: (state = {}) => state,
    }),
  })

const createWrapper = (store: ReturnType<typeof buildStore>) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>{children}</Provider>
    </QueryClientProvider>
  )
}

const formData: AssetFormData = {
  fileName: 'logo.png',
  description: 'company logo',
  document: 'inline-content',
  service: 'jans-auth',
  enabled: true,
}

const sentForm = (): FormData => mockCustomInstance.mock.calls[0][0].data

const readSentDocument = (): Promise<Record<string, string | number | boolean>> =>
  new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(JSON.parse(String(reader.result)))
    reader.readAsText(sentForm().get('document') as Blob)
  })

describe('useAssetMutations', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCustomInstance.mockResolvedValue({ inum: 'asset-1' })
    mockDeleteMutateAsync.mockResolvedValue({})
    mockLogAction.mockResolvedValue(undefined)
    mockInvalidate.mockResolvedValue(undefined)
  })

  describe('useCreateAssetWithAudit', () => {
    it('uploads via POST, logs the audit, shows a success toast and invalidates the list', async () => {
      const onSuccess = jest.fn()
      const store = buildStore()
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      const { result } = renderHook(() => useCreateAssetWithAudit({ onSuccess }), {
        wrapper: createWrapper(store),
      })

      await act(async () => {
        await result.current.createAsset(formData, 'created')
      })

      expect(mockCustomInstance).toHaveBeenCalledWith(
        expect.objectContaining({ url: '/api/v1/jans-assets/upload', method: 'POST' }),
      )
      expect(mockLogAction).toHaveBeenCalledWith(
        'CREATE',
        'asset',
        expect.objectContaining({ action_message: 'created', action_data: formData }),
      )
      expect(dispatchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            showToast: true,
            type: 'success',
            message: 'messages.asset_created_successfully',
          }),
        }),
      )
      expect(mockInvalidate).toHaveBeenCalled()
      expect(onSuccess).toHaveBeenCalledTimes(1)
    })

    it('always sends a file when creating', async () => {
      const { result } = renderHook(() => useCreateAssetWithAudit(), {
        wrapper: createWrapper(buildStore()),
      })

      await act(async () => {
        await result.current.createAsset(formData)
      })

      expect(sentForm().has('assetFile')).toBe(true)
    })

    it('dispatches an error toast and calls onError when upload fails', async () => {
      mockCustomInstance.mockRejectedValueOnce({
        response: { data: { responseMessage: 'upload boom' } },
      })
      const onError = jest.fn()
      const store = buildStore()
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      const { result } = renderHook(() => useCreateAssetWithAudit({ onError }), {
        wrapper: createWrapper(store),
      })

      await act(async () => {
        await expect(result.current.createAsset(formData)).rejects.toBeDefined()
      })

      await waitFor(() => {
        expect(dispatchSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            payload: expect.objectContaining({
              showToast: true,
              type: 'error',
              message: 'upload boom',
            }),
          }),
        )
      })
      expect(onError).toHaveBeenCalledTimes(1)
      expect(mockLogAction).not.toHaveBeenCalled()
    })

    it('shows the reason the server gives for a failed upload', async () => {
      mockCustomInstance.mockRejectedValueOnce({
        message: 'Request failed with status code 500',
        response: {
          status: 500,
          data: { message: 'APPLICATION_ERROR', description: 'asset type is not configured' },
        },
      })
      const store = buildStore()
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      const { result } = renderHook(() => useCreateAssetWithAudit(), {
        wrapper: createWrapper(store),
      })

      await act(async () => {
        await expect(result.current.createAsset(formData)).rejects.toBeDefined()
      })

      expect(dispatchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            type: 'error',
            message: 'asset type is not configured',
          }),
        }),
      )
    })

    it('falls back to a translated error toast when the server sends no message', async () => {
      mockCustomInstance.mockRejectedValueOnce({})
      const store = buildStore()
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      const { result } = renderHook(() => useCreateAssetWithAudit(), {
        wrapper: createWrapper(store),
      })

      await act(async () => {
        await expect(result.current.createAsset(formData)).rejects.toBeDefined()
      })

      expect(dispatchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            showToast: true,
            type: 'error',
            message: 'messages.failed_to_create_asset',
          }),
        }),
      )
    })
  })

  describe('useUpdateAssetWithAudit', () => {
    const updateWith = async (changes: Partial<AssetFormData>) => {
      const { result } = renderHook(() => useUpdateAssetWithAudit(), {
        wrapper: createWrapper(buildStore()),
      })
      await act(async () => {
        await result.current.updateAsset({ ...formData, inum: 'asset-1', ...changes })
      })
    }

    it('leaves the stored file alone when no new file was picked', async () => {
      await updateWith({ document: 'c3RvcmVkIGNvbnRlbnQ=' })

      expect(sentForm().has('assetFile')).toBe(false)
    })

    it('uploads the new file when one was picked', async () => {
      const file = new File(['new content'], 'logo.png', { type: 'image/png' })

      await updateWith({ document: file })

      expect((sentForm().get('assetFile') as File).name).toBe('logo.png')
    })

    it('sends the stored fields the form does not edit', async () => {
      await updateWith({ creationDate: '2026-10-29T05:40:47', level: 3, revision: 2 })

      await expect(readSentDocument()).resolves.toEqual(
        expect.objectContaining({ creationDate: '2026-10-29T05:40:47', level: 3, revision: 2 }),
      )
    })

    it('leaves out an empty creation date', async () => {
      await updateWith({ creationDate: '' })

      await expect(readSentDocument()).resolves.not.toHaveProperty('creationDate')
    })

    it('refreshes the asset details after saving', async () => {
      await updateWith({})

      expect(mockInvalidate).toHaveBeenCalledWith(expect.anything(), [
        '/api/v1/jans-assets/asset-1',
      ])
    })

    it('uploads via PUT, logs an UPDATE audit and shows a success toast', async () => {
      const store = buildStore()
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      const { result } = renderHook(() => useUpdateAssetWithAudit(), {
        wrapper: createWrapper(store),
      })

      await act(async () => {
        await result.current.updateAsset({ ...formData, inum: 'asset-1' }, 'updated')
      })

      expect(mockCustomInstance).toHaveBeenCalledWith(
        expect.objectContaining({ url: '/api/v1/jans-assets/upload', method: 'PUT' }),
      )
      expect(mockLogAction).toHaveBeenCalledWith('UPDATE', 'asset', expect.any(Object))
      expect(dispatchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            showToast: true,
            type: 'success',
            message: 'messages.asset_updated_successfully',
          }),
        }),
      )
    })
  })

  describe('useDeleteAssetWithAudit', () => {
    it('deletes by inum, logs a DELETION audit and shows a success toast', async () => {
      const onSuccess = jest.fn()
      const store = buildStore()
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      const { result } = renderHook(() => useDeleteAssetWithAudit({ onSuccess }), {
        wrapper: createWrapper(store),
      })

      await act(async () => {
        await result.current.deleteAsset('asset-1', 'removed')
      })

      expect(mockDeleteMutateAsync).toHaveBeenCalledWith({ inum: 'asset-1' })
      expect(mockLogAction).toHaveBeenCalledWith(
        'DELETION',
        'asset',
        expect.objectContaining({ action_data: { inum: 'asset-1' } }),
      )
      expect(mockInvalidate).toHaveBeenCalledWith(expect.any(Object), ['/api/v1/jans-assets'])
      expect(dispatchSpy).toHaveBeenCalled()
      expect(onSuccess).toHaveBeenCalledTimes(1)
    })

    it('dispatches an error toast and calls onError when delete fails', async () => {
      mockDeleteMutateAsync.mockRejectedValueOnce(new Error('delete boom'))
      const onError = jest.fn()
      const store = buildStore()
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      const { result } = renderHook(() => useDeleteAssetWithAudit({ onError }), {
        wrapper: createWrapper(store),
      })

      await act(async () => {
        await expect(result.current.deleteAsset('asset-1')).rejects.toBeDefined()
      })

      expect(dispatchSpy).toHaveBeenCalled()
      expect(onError).toHaveBeenCalledTimes(1)
    })
  })
})
