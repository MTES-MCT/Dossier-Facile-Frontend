import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { AxiosError, AxiosHeaders } from 'axios'
import DasStudentStatusFetch from '../mainActivity/lib/DasStudentStatusFetch.vue'

const { loginMock, replaceMock, fetchMock, loadUserCommitMock, storeState, routeState } =
  vi.hoisted(() => ({
    loginMock: vi.fn(),
    replaceMock: vi.fn(),
    fetchMock: vi.fn(),
    loadUserCommitMock: vi.fn(),
    storeState: { user: { dasStudentStatusEligible: true as boolean | undefined } },
    routeState: { path: '/etudes', query: {} as Record<string, string> }
  }))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key })
}))

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ replace: replaceMock })
}))

vi.mock('@/plugin/keycloak', () => ({
  keycloak: { login: loginMock }
}))

vi.mock('@/services/RegisterService', () => ({
  RegisterService: { fetchDasStudentStatus: fetchMock }
}))

vi.mock('@/stores/tenant-store', () => ({
  useTenantStore: () => ({
    user: storeState.user,
    loadUserCommit: loadUserCommitMock
  })
}))

function axiosError(status: number) {
  const headers = new AxiosHeaders()
  return new AxiosError('error', 'ERR', { headers }, null, {
    status,
    statusText: '',
    headers,
    config: { headers },
    data: {}
  })
}

function mountComponent(dasStudentStatus?: { retrievedAt: string; admissionCount: number }) {
  return mount(DasStudentStatusFetch, { props: { dasStudentStatus } })
}

const STATEMENT = { retrievedAt: '2026-12-09T10:30:00', admissionCount: 2 }

const FETCH_RESULT = {
  tenant: { id: 42 },
  holderName: 'Georges MOUSTAKI',
  admissions: [
    {
      establishmentName: 'EGC AIN',
      startDate: '2026-09-01',
      endDate: '2027-08-31',
      status: 'ENROLLED'
    }
  ]
}

describe('DasStudentStatusFetch', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_FULL_TENANT_URL', 'http://localhost:9002')
    storeState.user.dasStudentStatusEligible = true
    routeState.query = {}
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.unstubAllEnvs()
  })

  it('shows the fetch block and the OR separator when the tenant is eligible', () => {
    const wrapper = mountComponent()
    expect(wrapper.find('[data-testid="das-student-status-fetch"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('recommended')
    expect(wrapper.text()).toContain('or')
  })

  it('hides the callout when the API says the tenant is not eligible', () => {
    storeState.user.dasStudentStatusEligible = false
    expect(mountComponent().find('[data-testid="das-student-status-fetch"]').exists()).toBe(false)

    storeState.user.dasStudentStatusEligible = undefined
    expect(mountComponent().find('[data-testid="das-student-status-fetch"]').exists()).toBe(false)
  })

  it('hides the fetch block once a statement is stored, the file list shows it', () => {
    expect(mountComponent(STATEMENT).find('[data-testid="das-student-status-fetch"]').exists()).toBe(false)

    storeState.user.dasStudentStatusEligible = false
    expect(mountComponent(STATEMENT).find('[data-testid="das-student-status-fetch"]').exists()).toBe(false)
  })

  it('shows the fetch block again once the statement is removed', async () => {
    const wrapper = mountComponent(STATEMENT)
    await wrapper.setProps({ dasStudentStatus: undefined })
    expect(wrapper.find('[data-testid="das-student-status-button"]').exists()).toBe(true)
  })

  it('re-logs through FranceConnect with the dasStudentStatus flag in the redirect URI', async () => {
    const wrapper = mountComponent()
    await wrapper.find('[data-testid="das-student-status-button"]').trigger('click')
    expect(loginMock).toHaveBeenCalledWith({
      idpHint: 'oidc',
      prompt: 'login',
      scope: 'das-student',
      redirectUri: 'http://localhost:9002/etudes?dasStudentStatus=1'
    })
  })

  it('fetches the status on return from FranceConnect, commits the tenant and shows what was found', async () => {
    routeState.query = { dasStudentStatus: '1', other: 'x' }
    fetchMock.mockResolvedValue({ data: FETCH_RESULT })

    const wrapper = mountComponent()
    await flushPromises()

    expect(replaceMock).toHaveBeenCalledWith({ path: '/etudes', query: { other: 'x' } })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(loadUserCommitMock).toHaveBeenCalledWith(FETCH_RESULT.tenant)
    const success = wrapper.find('[data-testid="das-student-status-success"]')
    expect(success.exists()).toBe(true)
    expect(success.text()).toContain('Georges MOUSTAKI')
    expect(success.text()).toContain('EGC AIN')
    expect(success.text()).toContain('success.statuses.ENROLLED')
    expect(wrapper.find('[data-testid="das-student-status-button"]').exists()).toBe(false)
  })

  it('lists every admission when the MESR returns several', async () => {
    routeState.query = { dasStudentStatus: '1' }
    fetchMock.mockResolvedValue({
      data: {
        ...FETCH_RESULT,
        admissions: [
          ...FETCH_RESULT.admissions,
          { establishmentName: 'LYCEE LALANDE', status: 'ADMITTED' }
        ]
      }
    })

    const wrapper = mountComponent()
    await flushPromises()

    const success = wrapper.find('[data-testid="das-student-status-success"]')
    expect(success.text()).toContain('success.enrolments')
    expect(success.findAll('ul ul li')).toHaveLength(2)
    expect(success.text()).toContain('LYCEE LALANDE')
  })

  it.each([
    [{ startDate: '2026-09-01', endDate: '2027-08-31' }, 'success.period'],
    [{ startDate: '2026-09-01' }, 'success.period-from'],
    [{ endDate: '2027-08-31' }, 'success.period-until'],
    [{}, 'success.dates-unknown']
  ])('words the period of %o as %s', async (dates, expected) => {
    routeState.query = { dasStudentStatus: '1' }
    fetchMock.mockResolvedValue({
      data: {
        ...FETCH_RESULT,
        admissions: [{ establishmentName: 'EGC AIN', status: 'ENROLLED', ...dates }]
      }
    })

    const wrapper = mountComponent()
    await flushPromises()

    // Name, establishment, school year, status
    const values = wrapper.findAll('[data-testid="das-student-status-success"] li strong')
    expect(values[2].text()).toBe(expected)
  })

  it('leaves the success panel when the statement disappears from the document', async () => {
    routeState.query = { dasStudentStatus: '1' }
    fetchMock.mockResolvedValue({ data: FETCH_RESULT })
    const wrapper = mountComponent(STATEMENT)
    await flushPromises()
    expect(wrapper.find('[data-testid="das-student-status-success"]').exists()).toBe(true)

    await wrapper.setProps({ dasStudentStatus: undefined })

    expect(wrapper.find('[data-testid="das-student-status-success"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="das-student-status-button"]').exists()).toBe(true)
  })

  it('does nothing on mount without the flag', async () => {
    mountComponent()
    await flushPromises()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(replaceMock).not.toHaveBeenCalled()
  })

  it.each([
    [404, 'not-found', false],
    [422, 'not-found', false],
    [403, 'not-eligible', false],
    [409, 'franceconnect', true],
    [504, 'timeout', true],
    [502, 'generic', true],
    [500, 'generic', true]
  ])('maps HTTP %i to the %s error', async (status, key, canRetry) => {
    routeState.query = { dasStudentStatus: '1' }
    fetchMock.mockRejectedValue(axiosError(status))

    const wrapper = mountComponent()
    await flushPromises()

    const alert = wrapper.find('[data-testid="das-student-status-error"]')
    expect(alert.exists()).toBe(true)
    expect(alert.text()).toContain(`errors.${key}.title`)
    expect(alert.classes()).toContain(
      key === 'not-found' ? 'das-student-status-callout--warning' : 'das-student-status-callout--error'
    )
    expect(wrapper.find('[data-testid="das-student-status-retry"]').exists()).toBe(canRetry)
    expect(wrapper.find('[data-testid="das-student-status-button"]').exists()).toBe(false)
    expect(loadUserCommitMock).not.toHaveBeenCalled()
  })

  it('relaunches FranceConnect from the error callout', async () => {
    routeState.query = { dasStudentStatus: '1' }
    fetchMock.mockRejectedValue(axiosError(504))

    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.find('[data-testid="das-student-status-retry"]').trigger('click')

    expect(loginMock).toHaveBeenCalledTimes(1)
  })
})
