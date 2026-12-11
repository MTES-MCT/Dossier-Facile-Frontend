import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import DasStudentStatementListItem from '../mainActivity/lib/DasStudentStatementListItem.vue'
import ListItem from '../uploads/ListItem.vue'
import type { DfDocument } from 'df-shared-next/src/models/DfDocument'

const { deleteMock, loadUserMock, loadUserCommitMock, toastMock } = vi.hoisted(() => ({
  deleteMock: vi.fn(),
  loadUserMock: vi.fn(),
  loadUserCommitMock: vi.fn(),
  toastMock: { deleteSuccess: vi.fn(), deleteFileFailed: vi.fn() }
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key })
}))

vi.mock('@/services/RegisterService', () => ({
  RegisterService: { deleteDasStudentStatus: deleteMock }
}))

vi.mock('@/services/AnalyticsService', () => ({
  AnalyticsService: { deleteDocument: vi.fn(), cancelDelete: vi.fn() }
}))

vi.mock('@/components/toast/toastUtils', () => ({ toast: toastMock }))

vi.mock('@/stores/tenant-store', () => ({
  useTenantStore: () => ({ loadUser: loadUserMock, loadUserCommit: loadUserCommitMock })
}))

const STATEMENT = { retrievedAt: '2026-12-09T10:30:00', admissionCount: 1 }
const PDF_URL = 'http://localhost:8090/api/document/resource/abc.pdf'

function mountItem(document: DfDocument) {
  return shallowMount(DasStudentStatementListItem, {
    props: { document, docCategory: 'professional' }
  })
}

describe('DasStudentStatementListItem', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    loadUserMock.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  it('shows the statement as a PDF file whose preview is the document PDF', () => {
    const item = mountItem({ dasStudentStatus: STATEMENT, name: PDF_URL }).findComponent(ListItem)
    expect(item.props('details')).toBe('PDF')
    expect(item.props('watermarkUrl')).toBe(PDF_URL)
    expect(item.props('file')).toMatchObject({ name: 'file-name', path: PDF_URL })
  })

  it('has no path while the PDF is being generated, so there is no "Voir" button yet', () => {
    const item = mountItem({ dasStudentStatus: STATEMENT }).findComponent(ListItem)
    expect(item.props('details')).toBe('generating')
    expect(item.props('file').path).toBeUndefined()
  })

  it('reloads the tenant until the PDF exists, then stops', async () => {
    const wrapper = mountItem({ dasStudentStatus: STATEMENT })

    await vi.advanceTimersByTimeAsync(5000)
    expect(loadUserMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(5000)
    expect(loadUserMock).toHaveBeenCalledTimes(2)

    await wrapper.setProps({ document: { dasStudentStatus: STATEMENT, name: PDF_URL } })
    await vi.advanceTimersByTimeAsync(20000)
    expect(loadUserMock).toHaveBeenCalledTimes(2)
  })

  it('gives up reloading after two minutes', async () => {
    mountItem({ dasStudentStatus: STATEMENT })
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000)
    expect(loadUserMock).toHaveBeenCalledTimes(24)
  })

  it('stops reloading when the row goes away', async () => {
    const wrapper = mountItem({ dasStudentStatus: STATEMENT })
    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(20000)
    expect(loadUserMock).not.toHaveBeenCalled()
  })

  it('does not reload when the PDF already exists', async () => {
    mountItem({ dasStudentStatus: STATEMENT, name: PDF_URL })
    await vi.advanceTimersByTimeAsync(20000)
    expect(loadUserMock).not.toHaveBeenCalled()
  })

  it('removes the statement and commits the tenant', async () => {
    const tenant = { id: 42 }
    deleteMock.mockResolvedValue({ data: tenant })
    const item = mountItem({ dasStudentStatus: STATEMENT, name: PDF_URL }).findComponent(ListItem)

    item.vm.$emit('remove')
    await flushPromises()

    expect(deleteMock).toHaveBeenCalledTimes(1)
    expect(loadUserCommitMock).toHaveBeenCalledWith(tenant)
    expect(toastMock.deleteSuccess).toHaveBeenCalled()
  })

  it('tells when the removal fails', async () => {
    deleteMock.mockRejectedValue(new Error('boom'))
    const item = mountItem({ dasStudentStatus: STATEMENT, name: PDF_URL }).findComponent(ListItem)

    item.vm.$emit('remove')
    await flushPromises()

    expect(loadUserCommitMock).not.toHaveBeenCalled()
    expect(toastMock.deleteFileFailed).toHaveBeenCalled()
  })
})
