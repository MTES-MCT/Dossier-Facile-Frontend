import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useTenantStore } from '@/stores/tenant-store'

const { mockKeycloak } = vi.hoisted(() => {
  vi.stubEnv('VITE_TENANT_URL', 'https://locataire.example')
  vi.stubEnv('VITE_LOGOUT_REDIRECT_URL', 'https://www.example')
  return { mockKeycloak: { logout: vi.fn(() => Promise.resolve()) } }
})

vi.mock('@/plugin/keycloak', () => ({ keycloak: mockKeycloak }))

describe('tenant store logout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
  })

  it('returns to the main site by default', async () => {
    await useTenantStore().logout()

    expect(mockKeycloak.logout).toHaveBeenCalledWith({ redirectUri: 'https://www.example' })
  })

  it('returns to the given page of the tenant app, with its full address', async () => {
    await useTenantStore().logout('/ajout-couple/some-token')

    expect(mockKeycloak.logout).toHaveBeenCalledWith({
      redirectUri: 'https://locataire.example/ajout-couple/some-token'
    })
  })
})
