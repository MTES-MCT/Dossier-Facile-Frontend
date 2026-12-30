import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, inject, ref } from 'vue'
import type { DfDocument } from 'df-shared-next/src/models/DfDocument'
import { documentFormKey } from '@/components/documents/documentFormState'
import { IdentityAnalysisErrorStrategy } from '../analysis/strategies/IdentityAnalysisErrorStrategy'
import UploadFilesIdentityWithAnalysis from '../identityDocument/lib/UploadFilesIdentityWithAnalysis.vue'

const NEXT_STEP = '/documents-locataire/2'

const { routerPushMock, validateFunnelStepMock, addDataMock, saveExplanationMock, state, user } =
  vi.hoisted(() => ({
    routerPushMock: vi.fn(),
    validateFunnelStepMock: vi.fn(),
    addDataMock: vi.fn(),
    saveExplanationMock: vi.fn(),
    state: { textKey: 'tenant', category: 'identification', action: 'saveTenantIdentification' },
    user: { tenantType: 'CREATE', ownerType: 'SELF', franceConnect: false }
  }))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: routerPushMock }),
  useRoute: () => ({ params: { tenantId: '2', guarantorId: '3', step: '4' } })
}))
vi.mock('@/services/AnalyticsService', () => ({
  AnalyticsService: { validateFunnelStep: validateFunnelStepMock }
}))
vi.mock('@/stores/tenant-store', () => ({
  useTenantStore: () => ({ user, isFranceConnected: user.franceConnect })
}))
const identityDocument = ref<DfDocument | undefined>({ id: 1, files: [] })
vi.mock('../identityDocument/lib/identityDocumentState', () => ({
  useIdentificationState: () => ({
    ...state,
    document: identityDocument,
    previousStep: '/type-locataire',
    nextStep: NEXT_STEP,
    userId: 42,
    addData: addDataMock
  })
}))

const failedRules = [{ rule: 'R_PASSPORT_EXPIRATION', message: '', level: 'CRITICAL' }]
const AnalysisWrapperStub = defineComponent({
  name: 'AnalysisWrapper',
  props: ['isUploading', 'strategy', 'errorHeadingLevel'],
  setup(_props, { slots, expose }) {
    expose({ beforeSubmit: () => true, saveExplanation: saveExplanationMock })
    return () =>
      h('div', [
        slots.errorGuidance?.({ failedRules }),
        slots.fileUploader?.({ analysisInProgress: false, isOvertime: false, analysisTime: 10000 })
      ])
  }
})
const IdentityAnalysisGuidanceStub = defineComponent({
  name: 'IdentityAnalysisGuidance',
  props: ['failedRules', 'documentType', 'owner', 'nameFormRoute'],
  setup: () => () => h('div')
})
let providedForm: ReturnType<typeof inject<unknown>>
const UploadFileWithAnalysisStub = defineComponent({
  name: 'UploadFileWithAnalysis',
  props: ['docCategory', 'subCategory'],
  setup(_props, { expose }) {
    providedForm = inject(documentFormKey)
    expose({ isUploading: false })
    return () => h('div')
  }
})
const AnalysisFooterStub = defineComponent({
  name: 'AnalysisFooter',
  props: ['previousStep', 'beforeSubmit', 'nextDisabled', 'nextLabel', 'onSubmitAction'],
  setup: (props) => () => h('button', { onClick: () => props.onSubmitAction?.() })
})

function mountUpload(category: 'FRENCH_IDENTITY_CARD' | 'FRENCH_PASSPORT') {
  const wrapper = mount(UploadFilesIdentityWithAnalysis, {
    props: { category },
    global: {
      stubs: {
        AnalysisWrapper: AnalysisWrapperStub,
        IdentityAnalysisGuidance: IdentityAnalysisGuidanceStub,
        UploadFileWithAnalysis: UploadFileWithAnalysisStub,
        AnalysisFooter: AnalysisFooterStub
      }
    }
  })
  return {
    wrapper,
    strategy: wrapper.getComponent(AnalysisWrapperStub).props('strategy'),
    guidance: wrapper.getComponent(IdentityAnalysisGuidanceStub).props()
  }
}

describe('UploadFilesIdentityWithAnalysis', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.assign(state, { textKey: 'tenant', category: 'identification' })
    Object.assign(user, { tenantType: 'CREATE', ownerType: 'SELF', franceConnect: false })
    saveExplanationMock.mockResolvedValue(undefined)
  })

  it.each([
    ['FRENCH_IDENTITY_CARD', 'identity-card'],
    ['FRENCH_PASSPORT', 'passport']
  ] as const)('shows the errors and the guidance of the %s', (category, documentType) => {
    const { strategy, guidance, wrapper } = mountUpload(category)

    expect(strategy).toEqual(new IdentityAnalysisErrorStrategy(documentType, 'tenant'))
    expect(guidance).toMatchObject({ failedRules, documentType, owner: 'tenant' })
    expect(wrapper.getComponent(UploadFileWithAnalysisStub).props()).toEqual({
      docCategory: 'identification',
      subCategory: category
    })
  })

  it.each([
    ['tenant', 'SELF', 'tenant', { name: 'TenantName' }],
    ['tenant', 'THIRD_PARTY', 'third-party', { name: 'TenantName' }],
    ['couple', 'SELF', 'couple', { name: 'CoupleName', params: { tenantId: '2', step: '4' } }],
    ['guarantor', 'SELF', 'guarantor', { name: 'GuarantorName', params: { guarantorId: '3' } }],
    [
      'couple-guarantor',
      'SELF',
      'couple-guarantor',
      { name: 'TenantGuarantorName', params: { tenantId: '2', guarantorId: '3', step: '4' } }
    ]
  ])(
    'addresses the texts to the right person: %s page, application for %s',
    (textKey, ownerType, owner, nameFormRoute) => {
      Object.assign(state, { textKey })
      Object.assign(user, { ownerType })
      const { strategy, guidance } = mountUpload('FRENCH_PASSPORT')

      expect(strategy).toEqual(new IdentityAnalysisErrorStrategy('passport', owner as never))
      expect(guidance).toMatchObject({ owner, nameFormRoute })
    }
  )

  it('gives no link to the name when it comes from FranceConnect', () => {
    Object.assign(user, { franceConnect: true })
    expect(mountUpload('FRENCH_IDENTITY_CARD').guidance.nameFormRoute).toBeUndefined()
  })

  it('sends the files as an identity document of the right person', () => {
    mountUpload('FRENCH_IDENTITY_CARD')

    expect(providedForm).toMatchObject({
      category: 'IDENTIFICATION',
      formFieldValue: 'typeDocumentIdentification',
      storeAction: 'saveTenantIdentification',
      textKey: 'tenant',
      userId: 42,
      document: identityDocument,
      addData: addDataMock
    })
  })

  it('saves the explanation before going to the next step', async () => {
    let explanationSaved!: () => void
    saveExplanationMock.mockReturnValue(
      new Promise<void>((resolve) => (explanationSaved = resolve))
    )
    const { wrapper } = mountUpload('FRENCH_IDENTITY_CARD')

    await wrapper.get('button').trigger('click')
    expect(routerPushMock).not.toHaveBeenCalled()

    explanationSaved()
    await vi.waitFor(() => expect(routerPushMock).toHaveBeenCalledWith(NEXT_STEP))
    expect(validateFunnelStepMock).toHaveBeenCalledWith('identification')
  })
})
