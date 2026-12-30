import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { config, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import AnalysisWrapper from '../analysis/AnalysisWrapper.vue'
import { TaxAnalysisErrorStrategy } from '../analysis/strategies/TaxAnalysisErrorStrategy'
import { AnalysisService, AnalysisStatus } from '@/services/AnalysisService'
import { AnalyticsService } from '@/services/AnalyticsService'
import { toast } from '@/components/toast/toastUtils'
import type { DfDocument } from 'df-shared-next/src/models/DfDocument'
import { SafeHtmlPlugin } from 'df-shared-next/src/services/SanitizeService'

config.global.plugins = [SafeHtmlPlugin]

enableAutoUnmount(afterEach)

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key
  })
}))

vi.mock('@/services/AnalysisService', () => ({
  AnalysisStatus: {
    NO_ANALYSIS_SCHEDULED: 'NO_ANALYSIS_SCHEDULED',
    IN_PROGRESS: 'IN_PROGRESS',
    COMPLETED: 'COMPLETED'
  },
  AnalysisService: {
    getDocumentAnalysisStatus: vi.fn()
  }
}))

vi.mock('@/services/AnalyticsService', () => ({
  AnalyticsService: {
    document_analysis_timeout: vi.fn(),
    document_analysis_show_comment: vi.fn(),
    document_analysis_show_comment_from_link: vi.fn(),
    document_analysis_save_comment: vi.fn()
  }
}))

const saveDocumentCommentImpl = async (params: {
  documentId: number
  tenantId: number
  comment: string
}) => {
  const report = mockStoreDocument.value?.documentAnalysisReport
  if (report) {
    report.comment = params.comment
  }
}
const mockSaveDocumentComment = vi.fn(saveDocumentCommentImpl)
const mockUpdateDocumentAnalysisReport = vi.fn()

vi.mock('@/stores/tenant-store', () => ({
  useTenantStore: () => ({
    user: { id: 123 },
    saveDocumentComment: mockSaveDocumentComment,
    updateDocumentAnalysisReport: mockUpdateDocumentAnalysisReport
  })
}))

vi.mock('@/components/toast/toastUtils', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn()
  }
}))

const mockStoreDocument = ref<DfDocument | undefined>({
  id: 42,
  files: [{ id: 1, name: 'tax.pdf', size: 1000 }],
  documentStatus: 'TO_PROCESS',
  documentAnalysisReport: undefined
} as unknown as DfDocument)

vi.mock('../documents/documentFormState', () => ({
  useDocumentFormKey: () => ({
    document: mockStoreDocument
  })
}))

const mockBannersFocus = vi.fn()

const AnalysisBannersStub = defineComponent({
  name: 'AnalysisBanners',
  props: {
    failedRules: { type: Array, default: () => [] }
  },
  emits: ['explain'],
  setup(_, { emit, expose }) {
    expose({
      focus: mockBannersFocus
    })
    return () =>
      h('button', {
        type: 'button',
        class: 'emit-explain',
        onClick: () => emit('explain')
      })
  }
})

const DsfrButtonStub = defineComponent({
  name: 'DsfrButton',
  props: {
    label: { type: String, default: '' }
  },
  emits: ['click'],
  setup(props, { emit, attrs }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          type: 'button',
          onClick: () => emit('click')
        },
        props.label
      )
  }
})

function mountComponent(props?: { isUploading?: boolean; pollingTimeoutMs?: number }) {
  return mount(AnalysisWrapper, {
    props,
    slots: {
      fileSpecificDescription: '<div class="description-slot"></div>',
      fileUploader: '<div class="uploader-slot"></div>'
    },
    global: {
      stubs: {
        AnalysisBanners: AnalysisBannersStub,
        DsfrBadge: true,
        DsfrButton: DsfrButtonStub
      }
    }
  })
}

function mockAnalysisResponse(status: string, failedRules?: unknown[]) {
  vi.mocked(AnalysisService.getDocumentAnalysisStatus).mockResolvedValue({
    data: {
      documentId: 42,
      status,
      analysisReport: failedRules ? { failedRules } : undefined
    }
  } as never)
}

// A successful upload adds its file to the document before the upload state ends.
function addUploadedFile(id: number) {
  const doc = mockStoreDocument.value!
  doc.files = [...(doc.files ?? []), { id, name: `file${id}.pdf`, size: 1000 }]
}

function mockAnalysisStatusOnce(data: {
  documentId: number
  status: AnalysisStatus | string
  analysisReport?: unknown
  totalFiles?: number
  analyzedFiles?: number
}) {
  vi.mocked(AnalysisService.getDocumentAnalysisStatus).mockResolvedValueOnce({
    data
  } as never)
}

describe('analysisWrapper', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Restore the default impl: a previous test may have overridden it via mockReturnValue.
    mockSaveDocumentComment.mockImplementation(saveDocumentCommentImpl)
    vi.useFakeTimers()
    mockStoreDocument.value = {
      id: 42,
      files: [{ id: 1, name: 'tax.pdf', size: 1000 }],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: undefined
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.NO_ANALYSIS_SCHEDULED)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('saves a tax explanation when leaving before the debounce expires', async () => {
    const rules = [{ rule: 'R_TAX_BAD_CLASSIFICATION', message: '', level: 'ERROR', ruleData: null }]
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)
    const wrapper = mount(AnalysisWrapper, {
      props: { strategy: new TaxAnalysisErrorStrategy() },
      global: { stubs: { VIcon: true } }
    })
    await flushPromises()
    await wrapper.get('#explainText').setValue('Mon explication fiscale personnelle')
    expect(mockSaveDocumentComment).not.toHaveBeenCalled()
    await wrapper.get('#explainText').trigger('blur')
    wrapper.unmount()
    await flushPromises()
    expect(mockSaveDocumentComment).toHaveBeenCalledWith({
      documentId: 42, tenantId: 123, comment: 'Mon explication fiscale personnelle'
    })
  })

  it('requires a manual tax explanation, forwards guidance and saves before continuing', async () => {
    const rules = [{ rule: 'R_TAX_BAD_CLASSIFICATION', message: '', level: 'ERROR', ruleData: null }]
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)
    const wrapper = mount(AnalysisWrapper, {
      attachTo: document.body,
      props: { strategy: new TaxAnalysisErrorStrategy() },
      slots: {
        errorGuidance: ({ failedRules }) =>
          h('p', { class: 'tax-guidance' }, failedRules[0]?.rule)
      },
      global: { stubs: { VIcon: true } }
    })
    await flushPromises()
    expect(wrapper.get('.tax-guidance').text()).toBe('R_TAX_BAD_CLASSIFICATION')
    const textarea = wrapper.get<HTMLTextAreaElement>('#explainText')
    expect(textarea.element.value).toBe('')
    expect(wrapper.findAll('button')).toHaveLength(0)
    expect(wrapper.vm.beforeSubmit()).toBe(false)
    await flushPromises()
    expect(document.activeElement).toBe(textarea.element)
    expect(textarea.attributes('aria-invalid')).toBe('true')
    await textarea.setValue('  court  ')
    expect(wrapper.vm.beforeSubmit()).toBe(false)
    await vi.advanceTimersByTimeAsync(1000)
    expect(mockSaveDocumentComment).not.toHaveBeenCalled()
    await textarea.setValue('Mon explication fiscale personnelle')
    expect(wrapper.vm.beforeSubmit()).toBe(true)
    await wrapper.vm.saveExplanation()
    expect(mockSaveDocumentComment).toHaveBeenCalledWith({
      documentId: 42, tenantId: 123, comment: 'Mon explication fiscale personnelle'
    })
    wrapper.unmount()
  })

  it('restores the saved tax explanation and retains edits when saving fails', async () => {
    const rules = [{ rule: 'R_TAX_NAMES', message: '', level: 'ERROR', ruleData: null }]
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentAnalysisReport: {
        id: 726,
        analysisStatus: 'DENIED',
        failedRules: rules,
        passedRules: [],
        inconclusiveRules: [],
        comment: 'Mon explication déjà enregistrée',
        createdAt: '2026-09-15T10:00:00.000Z'
      }
    }
    const wrapper = mount(AnalysisWrapper, {
      props: { strategy: new TaxAnalysisErrorStrategy() },
      global: { stubs: { VIcon: true } }
    })
    await flushPromises()
    expect(AnalysisService.getDocumentAnalysisStatus).not.toHaveBeenCalled()
    expect(mockUpdateDocumentAnalysisReport).not.toHaveBeenCalled()
    expect(wrapper.vm.analysisInProgress).toBe(false)
    expect(wrapper.vm.analysisFailedRules).toEqual(rules)
    expect(wrapper.get<HTMLTextAreaElement>('#explainText').element.value).toBe('Mon explication déjà enregistrée')
    expect(wrapper.vm.beforeSubmit()).toBe(true)
    mockSaveDocumentComment.mockRejectedValueOnce(new Error('network error'))
    await wrapper.get('#explainText').setValue('Mon explication modifiée')
    await expect(wrapper.vm.saveExplanation()).rejects.toThrow('save-failed')
    expect(wrapper.get<HTMLTextAreaElement>('#explainText').element.value).toBe('Mon explication modifiée')
    wrapper.unmount()
  })

  it('calls getDocumentAnalysisStatus on mount', async () => {
    mountComponent()
    await flushPromises()

    expect(AnalysisService.getDocumentAnalysisStatus).toHaveBeenCalledTimes(1)
    expect(AnalysisService.getDocumentAnalysisStatus).toHaveBeenCalledWith(42)
  })

  it('stops polling and populates analysisFailedRules on COMPLETED', async () => {
    const rules = [{ rule: 'R_TAX_YEARS', message: 'Bad year', level: 'ERROR', ruleData: null }]
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.vm.analysisFailedRules).toEqual(rules)
    expect(wrapper.vm.analysisInProgress).toBe(false)

    const initialCallCount = vi.mocked(AnalysisService.getDocumentAnalysisStatus).mock.calls.length

    await vi.advanceTimersByTimeAsync(6000)
    await flushPromises()
    expect(AnalysisService.getDocumentAnalysisStatus).toHaveBeenCalledTimes(initialCallCount)
  })

  it('continues polling while IN_PROGRESS then switches to overtime on timeout without stopping polling', async () => {
    mockAnalysisResponse(AnalysisStatus.IN_PROGRESS)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.isOvertime).toBe(false)
    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.nextLabel).toBe('analyzing')
    expect(wrapper.vm.beforeSubmit()).toBe(false)

    const initialCallCount = vi.mocked(AnalysisService.getDocumentAnalysisStatus).mock.calls.length

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()
    expect(vi.mocked(AnalysisService.getDocumentAnalysisStatus).mock.calls.length).toBeGreaterThan(
      initialCallCount
    )

    await vi.advanceTimersByTimeAsync(8000)
    await flushPromises()

    // On timeout, isOvertime becomes true and button is re-enabled
    expect(wrapper.vm.isOvertime).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(false)
    expect(wrapper.vm.nextLabel).toBeUndefined()
    expect(wrapper.vm.beforeSubmit()).toBe(true)
    expect(AnalyticsService.document_analysis_timeout).toHaveBeenCalled()

    // Polling continues in background!
    const countAtTimeout = vi.mocked(AnalysisService.getDocumentAnalysisStatus).mock.calls.length
    await vi.advanceTimersByTimeAsync(6000)
    await flushPromises()
    expect(vi.mocked(AnalysisService.getDocumentAnalysisStatus).mock.calls.length).toBeGreaterThan(
      countAtTimeout
    )

    // When analysis finally completes:
    mockAnalysisResponse(AnalysisStatus.COMPLETED)
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(wrapper.vm.analysisInProgress).toBe(false)
    expect(wrapper.vm.isOvertime).toBe(false)
  })

  it('blocks submit and focuses banners when unresolved errors remain', async () => {
    const rules = [{ rule: 'R_TAX_YEARS', message: 'Bad year', level: 'ERROR', ruleData: null }]
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentAnalysisReport: { failedRules: rules }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()

    // No auto-focus on mount: banners were already present from the document report
    expect(mockBannersFocus).not.toHaveBeenCalled()

    expect(wrapper.vm.beforeSubmit()).toBe(false)
    expect(mockBannersFocus).toHaveBeenCalledOnce()
  })

  it('blocks submit when upload is in progress', async () => {
    const wrapper = mountComponent({ isUploading: true })
    await flushPromises()

    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.nextLabel).toBe('uploading')
    expect(wrapper.vm.beforeSubmit()).toBe(false)
  })

  it('saves explanation when text is provided', async () => {
    const rules = [{ rule: 'R_TAX_YEARS', message: 'Bad year', level: 'ERROR', ruleData: null }]
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()

    await wrapper.find('.emit-explain').trigger('click')
    await flushPromises()

    const textarea = wrapper.find('#explainText')
    await textarea.setValue('Mon explication')

    expect(wrapper.vm.beforeSubmit()).toBe(true)
    await wrapper.vm.saveExplanation()
    await flushPromises()

    expect(mockSaveDocumentComment).toHaveBeenCalledWith({
      documentId: 42,
      tenantId: 123,
      comment: 'Mon explication'
    })
    expect(wrapper.vm.explanationSubmitted).toBe(true)
  })

  it('blocks submit and shows error when explain form is open but text is empty', async () => {
    const rules = [{ rule: 'R_TAX_YEARS', message: 'Bad year', level: 'ERROR', ruleData: null }]
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()

    await wrapper.find('.explain-btn').trigger('click')
    await flushPromises()

    const textarea = wrapper.find('#explainText')
    await textarea.setValue('   ')

    expect(wrapper.vm.beforeSubmit()).toBe(false)
    await flushPromises()
    expect(wrapper.find('#explainText-error').exists()).toBe(true)
    expect(mockSaveDocumentComment).not.toHaveBeenCalled()
  })

  it('skips save when no explain form is shown', async () => {
    mockAnalysisResponse(AnalysisStatus.NO_ANALYSIS_SCHEDULED)

    const wrapper = mountComponent()
    await flushPromises()

    await wrapper.vm.saveExplanation()
    await flushPromises()

    expect(mockSaveDocumentComment).not.toHaveBeenCalled()
  })

  // This test simulates a user clicking twice on the next button
  it('does not save twice when called concurrently', async () => {
    let resolveApi!: () => void
    const rules = [{ rule: 'R_TAX_YEARS', message: 'Bad year', level: 'ERROR', ruleData: null }]
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentAnalysisReport: { failedRules: rules }
    } as unknown as DfDocument
    // Keep the first POST in flight so the second call lands while a save is still running.
    mockSaveDocumentComment.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveApi = resolve
        })
    )
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()

    await wrapper.find('.emit-explain').trigger('click')
    await flushPromises()
    await wrapper.find('#explainText').setValue('Mon explication')

    // First call flushes the debounce and starts the single in-flight POST.
    const first = wrapper.vm.saveExplanation()
    await flushPromises()
    // Second concurrent call finds nothing pending to flush and just awaits the same save.
    const second = wrapper.vm.saveExplanation()

    resolveApi()
    await first
    await second
    await flushPromises()

    expect(mockSaveDocumentComment).toHaveBeenCalledTimes(1)
  })

  it('saves updated explanation when comment was already submitted', async () => {
    const rules = [{ rule: 'R_TAX_YEARS', message: 'Bad year', level: 'ERROR', ruleData: null }]
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentAnalysisReport: { failedRules: rules, comment: 'ancien commentaire' }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.find('#explainText').element).toHaveProperty('value', 'ancien commentaire')
    expect(wrapper.vm.explanationSubmitted).toBe(true)

    await wrapper.find('#explainText').setValue('nouveau commentaire')
    await wrapper.vm.saveExplanation()
    await flushPromises()

    expect(mockSaveDocumentComment).toHaveBeenCalledWith({
      documentId: 42,
      tenantId: 123,
      comment: 'nouveau commentaire'
    })
  })

  it('skips save when text matches the existing document comment', async () => {
    const rules = [{ rule: 'R_TAX_YEARS', message: 'Bad year', level: 'ERROR', ruleData: null }]
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentAnalysisReport: { failedRules: rules, comment: 'même texte' }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.find('#explainText').element).toHaveProperty('value', 'même texte')

    await wrapper.vm.saveExplanation()
    await flushPromises()

    expect(mockSaveDocumentComment).not.toHaveBeenCalled()
  })

  async function mountWithOpenExplainForm() {
    const rules = [{ rule: 'R_TAX_YEARS', message: 'Bad year', level: 'ERROR', ruleData: null }]
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentAnalysisReport: { failedRules: rules }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.find('.emit-explain').trigger('click')
    await flushPromises()
    return wrapper
  }

  it('auto-saves while typing after the debounce delay', async () => {
    const wrapper = await mountWithOpenExplainForm()

    await wrapper.find('#explainText').setValue('Explication auto')
    expect(mockSaveDocumentComment).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()

    expect(mockSaveDocumentComment).toHaveBeenCalledTimes(1)
    expect(mockSaveDocumentComment).toHaveBeenCalledWith({
      documentId: 42,
      tenantId: 123,
      comment: 'Explication auto'
    })
  })

  it('coalesces rapid keystrokes into a single save', async () => {
    const wrapper = await mountWithOpenExplainForm()

    const textarea = wrapper.find('#explainText')
    await textarea.setValue('Explication A')
    await textarea.setValue('Explication AB')
    await textarea.setValue('Explication ABC')

    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()

    expect(mockSaveDocumentComment).toHaveBeenCalledTimes(1)
    expect(mockSaveDocumentComment).toHaveBeenCalledWith({
      documentId: 42,
      tenantId: 123,
      comment: 'Explication ABC'
    })
  })

  it('flushes the pending save immediately on blur', async () => {
    const wrapper = await mountWithOpenExplainForm()

    const textarea = wrapper.find('#explainText')
    await textarea.setValue('Avant navigation')
    expect(mockSaveDocumentComment).not.toHaveBeenCalled()

    await textarea.trigger('blur')
    await flushPromises()

    expect(mockSaveDocumentComment).toHaveBeenCalledTimes(1)
    expect(mockSaveDocumentComment).toHaveBeenCalledWith({
      documentId: 42,
      tenantId: 123,
      comment: 'Avant navigation'
    })
  })

  it('shows a success toast when the explanation is saved', async () => {
    const wrapper = await mountWithOpenExplainForm()

    const textarea = wrapper.find('#explainText')
    await textarea.setValue('Texte enregistré')
    await textarea.trigger('blur')
    await flushPromises()

    expect(toast.success).toHaveBeenCalledWith('explanation-saved', undefined)
  })

  it('does not auto-save empty text', async () => {
    const wrapper = await mountWithOpenExplainForm()

    await wrapper.find('#explainText').setValue('   ')
    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()

    expect(mockSaveDocumentComment).not.toHaveBeenCalled()
  })

  it('cancels the pending debounced save on unmount', async () => {
    const wrapper = await mountWithOpenExplainForm()

    await wrapper.find('#explainText').setValue('Sera annulé')
    wrapper.unmount()

    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()

    expect(mockSaveDocumentComment).not.toHaveBeenCalled()
  })

  // "Continue" awaits saveExplanation; a rejection lets the footer block navigation.
  it('rejects and shows a toast when the save fails', async () => {
    mockSaveDocumentComment.mockRejectedValueOnce(new Error('network'))
    const wrapper = await mountWithOpenExplainForm()

    await wrapper.find('#explainText').setValue('Explication')

    await expect(wrapper.vm.saveExplanation()).rejects.toThrow()
    await flushPromises()

    expect(toast.error).toHaveBeenCalled()
  })

  it('blocks submit when a previously-saved explanation is cleared', async () => {
    const rules = [{ rule: 'R_TAX_YEARS', message: 'Bad year', level: 'ERROR', ruleData: null }]
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentAnalysisReport: { failedRules: rules, comment: 'ancien commentaire' }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()

    // Pre-filled with the saved explanation: submit is allowed.
    expect(wrapper.find('#explainText').element).toHaveProperty('value', 'ancien commentaire')
    expect(wrapper.vm.beforeSubmit()).toBe(true)

    // Clearing the field must block submit again and surface the error.
    await wrapper.find('#explainText').setValue('')
    expect(wrapper.vm.beforeSubmit()).toBe(false)
    await flushPromises()
    expect(wrapper.find('#explainText-error').exists()).toBe(true)
  })

  it('focuses AnalysisErrorBlock when beforeSubmit fails and strategy is provided', async () => {
    const rules = [
      { rule: 'R_VISALE_CERTIFICATE_EXPIRATION', message: 'Expired', level: 'CRITICAL', ruleData: null }
    ]
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentAnalysisReport: { failedRules: rules, comment: '' }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const mockAnalysisErrorBlockFocus = vi.fn()
    const AnalysisErrorBlockStub = defineComponent({
      name: 'AnalysisErrorBlock',
      setup(_, { expose }) {
        expose({ focus: mockAnalysisErrorBlockFocus })
        return () => h('div', { id: 'analysis-error-block-stub' })
      }
    })

    const dummyStrategy = {
      getHeaderTitle: () => 'Error header',
      getBulletText: () => 'Bullet text',
      getExpectedDocumentHtml: () => 'Expected doc',
      getAction: () => undefined
    }

    const wrapper = mount(AnalysisWrapper, {
      props: { strategy: dummyStrategy as any },
      global: {
        stubs: {
          AnalysisErrorBlock: AnalysisErrorBlockStub,
          AnalysisBanners: AnalysisBannersStub,
          DsfrBadge: true,
          DsfrButton: true,
          VIcon: true
        }
      }
    })
    await flushPromises()

    expect(wrapper.vm.beforeSubmit()).toBe(false)
    expect(mockAnalysisErrorBlockFocus).toHaveBeenCalled()
  })

  it('saves explanation on continue when strategy is provided', async () => {
    const rules = [
      { rule: 'R_VISALE_CERTIFICATE_EXPIRATION', message: 'Expired', level: 'CRITICAL', ruleData: null }
    ]
    mockStoreDocument.value = {
      id: 42,
      files: [{ id: 1, name: 'visale.pdf', size: 1000 }],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: { failedRules: rules, comment: '' }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const dummyStrategy = {
      getHeaderTitle: () => 'Error header',
      getBulletText: () => 'Bullet text',
      getExpectedDocumentHtml: () => 'Expected doc',
      getAction: () => undefined
    }

    const wrapper = mount(AnalysisWrapper, {
      props: { strategy: dummyStrategy as any },
      global: {
        stubs: {
          AnalysisBanners: AnalysisBannersStub,
          DsfrBadge: true,
          DsfrButton: true,
          VIcon: true
        }
      }
    })
    await flushPromises()

    const textarea = wrapper.find('#explainText')
    await textarea.setValue('Mon explication Visale')
    await flushPromises()
    expect(wrapper.vm.beforeSubmit()).toBe(true)

    await wrapper.vm.saveExplanation()
    await flushPromises()

    expect(mockSaveDocumentComment).toHaveBeenCalledWith({
      documentId: 42,
      tenantId: 123,
      comment: 'Mon explication Visale'
    })
  })

  it('blocks submit and shows error if explanation has fewer than 10 characters', async () => {
    const rules = [
      { rule: 'R_VISALE_CERTIFICATE_EXPIRATION', message: 'Expired', level: 'CRITICAL', ruleData: null }
    ]
    mockStoreDocument.value = {
      id: 42,
      files: [{ id: 1, name: 'file.pdf', size: 1000 }],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: { failedRules: rules, comment: '' }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.COMPLETED, rules)

    const wrapper = mountComponent()
    await flushPromises()

    await wrapper.vm.openExplainSection(false)
    await flushPromises()

    await wrapper.find('#explainText').setValue('Court')
    expect(wrapper.vm.beforeSubmit()).toBe(false)
    await flushPromises()
    expect(wrapper.find('#explainText-error').exists()).toBe(true)
    expect(wrapper.find('#explainText-error').text()).toBe('explain-error-min-length')
  })

  it('triggers validation and blocks saving during debounced auto-save if explanation has fewer than 10 characters', async () => {
    const wrapper = await mountWithOpenExplainForm()

    await wrapper.find('#explainText').setValue('Trois')
    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()

    expect(mockSaveDocumentComment).not.toHaveBeenCalled()
    expect(wrapper.find('#explainText-error').exists()).toBe(true)
    expect(wrapper.find('#explainText-error').text()).toBe('explain-error-min-length')
  })

  it('displays analysis completed card when completed without failed rules even if inconclusive rules exist', async () => {
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentAnalysisReport: {
        id: 726,
        analysisStatus: 'UNDEFINED',
        failedRules: [],
        passedRules: [],
        inconclusiveRules: [
          { rule: 'R_DOCUMENT_IA_ANALYSED', message: 'Not analyzed', level: 'INFO', ruleData: null }
        ]
      }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.COMPLETED)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.find('.analysis-success-card').exists()).toBe(true)
  })

  it('shows the operator denied reasons and hides the success card on a declined document', async () => {
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentStatus: 'DECLINED',
      documentDeniedReasons: {
        selectedOptions: [{ id: 54, label: 'Le contrat de travail est incomplet.' }],
        comment: undefined
      },
      documentAnalysisReport: {
        id: 727,
        analysisStatus: 'CHECKED',
        failedRules: [],
        passedRules: [{ rule: 'R_DOCUMENT_IA_ANALYSED', message: 'ok', level: 'INFO' }],
        inconclusiveRules: []
      }
    } as unknown as DfDocument

    const wrapper = mountComponent()
    await flushPromises()

    const declined = wrapper.find('.declined')
    expect(declined.exists()).toBe(true)
    expect(declined.classes()).toContain('fr-mb-3w')
    expect(declined.text()).toContain('declined-messages.header')
    expect(declined.text()).toContain('Le contrat de travail est incomplet.')
    expect(wrapper.find('.analysis-success-card').exists()).toBe(false)
  })

  it('does not show denied reasons once the document is validated', async () => {
    mockStoreDocument.value = {
      ...mockStoreDocument.value,
      documentStatus: 'VALIDATED',
      documentDeniedReasons: {
        selectedOptions: [{ id: 54, label: 'Le contrat de travail est incomplet.' }]
      }
    } as unknown as DfDocument

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.find('.declined').exists()).toBe(false)
  })

  it('resets analysisInProgress to false when upload fails or completes without a pending analysis document', async () => {
    mockStoreDocument.value = {
      id: 42,
      files: [{ id: 1, name: 'tax.pdf', size: 1000 }],
      documentStatus: 'VALIDATED',
      documentAnalysisReport: undefined
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.IN_PROGRESS)

    const wrapper = mountComponent({ isUploading: true })
    await flushPromises()
    expect(wrapper.vm.analysisInProgress).toBe(true)

    mockAnalysisResponse(AnalysisStatus.NO_ANALYSIS_SCHEDULED)
    await wrapper.setProps({ isUploading: false })
    await flushPromises()

    expect(wrapper.vm.analysisInProgress).toBe(false)
    expect(wrapper.vm.nextDisabled).toBe(false)
  })

  it('keeps analysisInProgress true when upload finishes on a pending document to prevent button flickering', async () => {
    mockStoreDocument.value = {
      id: 42,
      files: [{ id: 1, name: 'tax.pdf', size: 1000 }],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: undefined
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.IN_PROGRESS)

    const wrapper = mountComponent({ isUploading: true })
    await flushPromises()
    expect(wrapper.vm.analysisInProgress).toBe(true)

    await wrapper.setProps({ isUploading: false })
    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(true)
  })

  it('lets the user continue right after the upload when no analysis is scheduled', async () => {
    mockAnalysisResponse(AnalysisStatus.NO_ANALYSIS_SCHEDULED)
    const wrapper = mountComponent({ isUploading: true })
    await flushPromises()
    vi.mocked(AnalysisService.getDocumentAnalysisStatus).mockClear()

    await wrapper.setProps({ isUploading: false })
    await flushPromises()

    expect(AnalysisService.getDocumentAnalysisStatus).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.currentState).toBe('IDLE')
    expect(wrapper.vm.nextDisabled).toBe(false)

    // The polling has stopped
    await vi.advanceTimersByTimeAsync(6000)
    expect(AnalysisService.getDocumentAnalysisStatus).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['in error', [{ rule: 'R_PASSPORT_EXPIRATION', message: '', level: 'CRITICAL', ruleData: null }]],
    ['valid', []]
  ])('keeps the previous result %s when a new upload fails', async (_result, failedRules) => {
    mockStoreDocument.value = {
      id: 42,
      files: [{ id: 1, name: 'file1.pdf', size: 1000 }],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: {
        id: 10,
        analysisStatus: failedRules.length ? 'DENIED' : 'CHECKED',
        failedRules,
        passedRules: [{ rule: 'R_DOCUMENT_IA_CLASSIFICATION', message: '', level: 'CRITICAL' }],
        inconclusiveRules: [],
        createdAt: '2026-09-15T10:00:00.000Z'
      }
    } as unknown as DfDocument
    const wrapper = mountComponent()
    await flushPromises()
    vi.mocked(AnalysisService.getDocumentAnalysisStatus).mockClear()

    // The upload starts, then fails: the document gets no new file
    await wrapper.setProps({ isUploading: true })
    await wrapper.setProps({ isUploading: false })
    await flushPromises()

    expect(wrapper.vm.currentState).toBe(failedRules.length ? 'FAILED' : 'SUCCESS')
    expect(wrapper.vm.analysisFailedRules).toEqual(failedRules)
    expect(wrapper.vm.nextDisabled).toBe(false)
    expect(mockUpdateDocumentAnalysisReport).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(60000)
    expect(wrapper.vm.nextDisabled).toBe(false)
    expect(AnalysisService.getDocumentAnalysisStatus).not.toHaveBeenCalled()
  })

  it('lets the user continue after the timeout when no new result ever comes', async () => {
    const oldReport = {
      id: 10,
      analysisStatus: 'DENIED' as const,
      failedRules: [{ rule: 'R_PASSPORT_EXPIRATION', message: '', level: 'CRITICAL', ruleData: null }],
      passedRules: [],
      inconclusiveRules: [],
      createdAt: '2026-09-15T10:00:00.000Z'
    }
    mockStoreDocument.value = {
      id: 42,
      files: [{ id: 1, name: 'file1.pdf', size: 1000 }],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: oldReport
    } as unknown as DfDocument
    // The new file is not analysed (analysis switched off meanwhile): the back end keeps
    // answering with the report of the first file.
    vi.mocked(AnalysisService.getDocumentAnalysisStatus).mockResolvedValue({
      data: { documentId: 42, status: AnalysisStatus.COMPLETED, analysisReport: oldReport }
    } as never)
    const wrapper = mountComponent()
    await flushPromises()

    await wrapper.setProps({ isUploading: true })
    addUploadedFile(2)
    await wrapper.setProps({ isUploading: false })
    await flushPromises()
    expect(wrapper.vm.currentState).toBe('ANALYZING')
    expect(wrapper.vm.nextDisabled).toBe(true)

    await vi.advanceTimersByTimeAsync(10000)
    expect(wrapper.vm.currentState).toBe('OVERTIME')
    expect(wrapper.vm.nextDisabled).toBe(false)

    await vi.advanceTimersByTimeAsync(60000)
    expect(wrapper.vm.currentState).toBe('OVERTIME')
    expect(wrapper.vm.nextDisabled).toBe(false)
  })

  it('resets old analysis report, keeps analysisInProgress true and starts polling when uploading a new file to an already analyzed document', async () => {
    const rules = [
      { rule: 'R_SALARY_OLD', message: 'Old error', level: 'CRITICAL', ruleData: null }
    ]
    mockStoreDocument.value = {
      id: 42,
      files: [{ id: 1, name: 'salary1.pdf', size: 1000 }],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: { failedRules: rules, analysisStatus: 'DENIED' }
    } as unknown as DfDocument
    mockAnalysisResponse(AnalysisStatus.IN_PROGRESS)

    const wrapper = mountComponent({ isUploading: true })
    await flushPromises()
    expect(wrapper.vm.analysisInProgress).toBe(true)

    addUploadedFile(2)
    await wrapper.setProps({ isUploading: false })
    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.analysisFailedRules).toEqual([])
    expect(mockUpdateDocumentAnalysisReport).toHaveBeenCalledWith(42, undefined)

    const newRules = [
      { rule: 'R_SALARY_NEW', message: 'New result', level: 'CRITICAL', ruleData: null }
    ]
    mockAnalysisResponse(AnalysisStatus.COMPLETED, newRules)
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(wrapper.vm.analysisInProgress).toBe(false)
    expect(wrapper.vm.analysisFailedRules).toEqual(newRules)
  })

  it('ignores premature COMPLETED response if report is from before upload and continues polling', async () => {
    const initialCreatedAt = '2026-09-15T10:00:00.000Z'
    const newCreatedAt = '2026-09-15T10:05:00.000Z'

    mockStoreDocument.value = {
      id: 42,
      files: [
        { id: 1, name: 'salary1.pdf', size: 1000 },
        { id: 2, name: 'salary2.pdf', size: 1000 }
      ],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: {
        id: 10,
        createdAt: initialCreatedAt,
        analysisStatus: 'DENIED',
        failedRules: [{ rule: 'OLD_RULE', message: 'Old', level: 'CRITICAL', ruleData: null }],
        passedRules: [],
        inconclusiveRules: []
      }
    } as unknown as DfDocument

    mockAnalysisResponse(AnalysisStatus.IN_PROGRESS)
    const wrapper = mountComponent({ isUploading: true })
    await flushPromises()

    addUploadedFile(3)
    await wrapper.setProps({ isUploading: false })
    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(true)

    mockAnalysisStatusOnce({
      documentId: 42,
      status: AnalysisStatus.COMPLETED,
      analysisReport: {
        id: 10,
        analysisStatus: 'DENIED',
        failedRules: [{ rule: 'OLD_RULE', message: 'Old', level: 'CRITICAL', ruleData: null }],
        passedRules: [],
        inconclusiveRules: [],
        createdAt: initialCreatedAt
      }
    })

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(true)

    const freshRules = [{ rule: 'NEW_RULE', message: 'New', level: 'CRITICAL', ruleData: null }]
    mockAnalysisStatusOnce({
      documentId: 42,
      status: AnalysisStatus.COMPLETED,
      analysisReport: {
        id: 10,
        analysisStatus: 'DENIED',
        failedRules: freshRules,
        passedRules: [],
        inconclusiveRules: [],
        createdAt: newCreatedAt
      }
    })

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(wrapper.vm.analysisInProgress).toBe(false)
    expect(wrapper.vm.nextDisabled).toBe(false)
    expect(wrapper.vm.analysisFailedRules).toEqual(freshRules)
  })

  it('handles state transitions and continue button when uploading a file then a second file', async () => {
    const report1CreatedAt = '2026-09-15T10:00:00.000Z'
    const report2CreatedAt = '2026-09-15T10:05:00.000Z'

    mockStoreDocument.value = {
      id: 42,
      files: [],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: undefined
    } as unknown as DfDocument

    const wrapper = mountComponent({ isUploading: false })
    await flushPromises()

    // 0. État initial : IDLE, bouton continuer activé
    expect(wrapper.vm.currentState).toBe('IDLE')
    expect(wrapper.vm.nextDisabled).toBe(false)
    expect(wrapper.vm.nextLabel).toBeUndefined()

    mockAnalysisResponse(AnalysisStatus.IN_PROGRESS)
    // 1. Début upload du 1er fichier
    await wrapper.setProps({ isUploading: true })
    await flushPromises()

    expect(wrapper.vm.currentState).toBe('UPLOADING')
    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.nextLabel).toBe('uploading')

    // 2. Fin upload du 1er fichier -> transition ANALYZING
    addUploadedFile(1)
    await wrapper.setProps({ isUploading: false })
    await flushPromises()

    expect(wrapper.vm.currentState).toBe('ANALYZING')
    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.nextLabel).toBe('analyzing')

    // 3. Résultat analyse du 1er fichier reçu avec succès
    const report1 = {
      id: 10,
      analysisStatus: 'CHECKED' as const,
      failedRules: [],
      passedRules: [{ rule: 'R1', message: 'Valid', level: 'INFO', ruleData: null }],
      inconclusiveRules: [],
      createdAt: report1CreatedAt
    }
    mockAnalysisStatusOnce({
      documentId: 42,
      status: AnalysisStatus.COMPLETED,
      analysisReport: report1
    })

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(wrapper.vm.currentState).toBe('SUCCESS')
    expect(wrapper.vm.analysisInProgress).toBe(false)
    expect(wrapper.vm.nextDisabled).toBe(false)
    expect(wrapper.vm.nextLabel).toBeUndefined()

    // Le document a maintenant le rapport 1 en store
    mockStoreDocument.value.documentAnalysisReport = report1

    // 4. Début upload du 2e fichier -> repasse en UPLOADING
    await wrapper.setProps({ isUploading: true })
    await flushPromises()

    expect(wrapper.vm.currentState).toBe('UPLOADING')
    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.nextLabel).toBe('uploading')

    // 5. Fin upload du 2e fichier -> transition ANALYZING
    addUploadedFile(2)
    await wrapper.setProps({ isUploading: false })
    await flushPromises()

    expect(wrapper.vm.currentState).toBe('ANALYZING')
    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.nextLabel).toBe('analyzing')

    // 6. 1er poll : renvoie prématurément le rapport 1 (même createdAt que report1)
    mockAnalysisStatusOnce({
      documentId: 42,
      status: AnalysisStatus.COMPLETED,
      analysisReport: report1
    })

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    // Rapport prématuré ignoré : reste en ANALYZING, bouton toujours désactivé
    expect(wrapper.vm.currentState).toBe('ANALYZING')
    expect(wrapper.vm.analysisInProgress).toBe(true)
    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.nextLabel).toBe('analyzing')

    // 7. 2e poll : renvoie le nouveau rapport 2 (avec une nouvelle date createdAt)
    const report2 = {
      id: 10,
      analysisStatus: 'CHECKED' as const,
      failedRules: [],
      passedRules: [{ rule: 'R2', message: 'Valid 2', level: 'INFO', ruleData: null }],
      inconclusiveRules: [],
      createdAt: report2CreatedAt
    }
    mockAnalysisStatusOnce({
      documentId: 42,
      status: AnalysisStatus.COMPLETED,
      analysisReport: report2
    })

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    // Nouveau rapport accepté : transition en SUCCESS, bouton réactivé
    expect(wrapper.vm.currentState).toBe('SUCCESS')
    expect(wrapper.vm.analysisInProgress).toBe(false)
    expect(wrapper.vm.nextDisabled).toBe(false)
    expect(wrapper.vm.nextLabel).toBeUndefined()
  })

  it('handles second upload initiated while first analysis is still in progress', async () => {
    mockStoreDocument.value = {
      id: 42,
      files: [{ id: 1, name: 'file1.pdf', size: 1000 }],
      documentStatus: 'TO_PROCESS',
      documentAnalysisReport: undefined
    } as unknown as DfDocument

    mockAnalysisResponse(AnalysisStatus.IN_PROGRESS)
    const wrapper = mountComponent({ isUploading: true })
    await flushPromises()

    // Fin upload 1 -> passe en ANALYZING
    await wrapper.setProps({ isUploading: false })
    expect(wrapper.vm.currentState).toBe('ANALYZING')
    expect(wrapper.vm.nextDisabled).toBe(true)

    // Pendant l'analyse 1, l'utilisateur lance un 2e upload
    mockStoreDocument.value.files = [
      { id: 1, name: 'file1.pdf', size: 1000 },
      { id: 2, name: 'file2.pdf', size: 1000 }
    ]
    await wrapper.setProps({ isUploading: true })
    expect(wrapper.vm.currentState).toBe('UPLOADING')
    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.nextLabel).toBe('uploading')

    // Fin upload 2 -> repasse en ANALYZING
    await wrapper.setProps({ isUploading: false })
    expect(wrapper.vm.currentState).toBe('ANALYZING')
    expect(wrapper.vm.nextDisabled).toBe(true)
    expect(wrapper.vm.nextLabel).toBe('analyzing')

    // Réception du résultat final
    mockAnalysisStatusOnce({
      documentId: 42,
      status: AnalysisStatus.COMPLETED,
      analysisReport: {
        id: 10,
        analysisStatus: 'CHECKED',
        failedRules: [],
        passedRules: [],
        inconclusiveRules: [],
        createdAt: '2026-09-15T12:00:00.000Z'
      }
    })
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(wrapper.vm.currentState).toBe('SUCCESS')
    expect(wrapper.vm.nextDisabled).toBe(false)
    expect(wrapper.vm.nextLabel).toBeUndefined()
  })
})

