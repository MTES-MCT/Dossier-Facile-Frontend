<template>
  <AnalysisWrapper
    ref="analysis-wrapper"
    :is-uploading="isUploading"
    :strategy="strategy"
    :error-heading-level="2"
  >
    <template #errorGuidance="{ failedRules }">
      <IdentityAnalysisGuidance
        :failed-rules="failedRules"
        :document-type="documentType"
        :owner="owner"
        :name-form-route="nameFormRoute"
      />
    </template>
    <template #fileUploader="{ analysisInProgress, isOvertime, analysisTime }">
      <UploadFileWithAnalysis
        ref="upload-file-with-analysis"
        :doc-category="identityState.category"
        :sub-category="category"
        :analysis-in-progress="analysisInProgress"
        :is-overtime="isOvertime"
        :analysis-time="analysisTime"
      />
    </template>
  </AnalysisWrapper>
  <AnalysisFooter
    :previous-step="identityState.previousStep"
    :before-submit="analysisWrapper?.beforeSubmit"
    :next-disabled="analysisWrapper?.nextDisabled"
    :next-label="analysisWrapper?.nextLabel"
    :on-submit-action="submit"
  />
</template>

<script setup lang="ts">
import AnalysisWrapper from '@/components/analysis/AnalysisWrapper.vue'
import UploadFileWithAnalysis from '@/components/analysis/UploadFileWithAnalysis.vue'
import { IdentityAnalysisErrorStrategy } from '@/components/analysis/strategies/IdentityAnalysisErrorStrategy'
import { documentFormKey } from '@/components/documents/documentFormState'
import AnalysisFooter from '@/components/footer/AnalysisFooter.vue'
import { useDocumentOwner } from '@/composables/useDocumentOwner'
import { AnalyticsService } from '@/services/AnalyticsService'
import { computed, provide, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import IdentityAnalysisGuidance from './IdentityAnalysisGuidance.vue'
import { useIdentificationState } from './identityDocumentState'

const props = defineProps<{ category: 'FRENCH_IDENTITY_CARD' | 'FRENCH_PASSPORT' }>()

const router = useRouter()
const identityState = useIdentificationState()
const { isSelf, nameFormRoute } = useDocumentOwner(identityState.textKey)

const analysisWrapper = useTemplateRef('analysis-wrapper')
const uploadFileWithAnalysis = useTemplateRef('upload-file-with-analysis')

const isUploading = computed(() => uploadFileWithAnalysis.value?.isUploading ?? false)
const documentType = computed(() =>
  props.category === 'FRENCH_PASSPORT' ? 'passport' : 'identity-card'
)
const owner = computed(() =>
  identityState.textKey === 'tenant' && !isSelf.value ? 'third-party' : identityState.textKey
)
const strategy = computed(() => new IdentityAnalysisErrorStrategy(documentType.value, owner.value))

provide(documentFormKey, {
  category: 'IDENTIFICATION',
  textKey: identityState.textKey,
  previousStep: identityState.previousStep,
  nextStep: identityState.nextStep,
  formFieldValue: 'typeDocumentIdentification',
  document: identityState.document,
  storeAction: identityState.action,
  userId: identityState.userId,
  addData: identityState.addData
})

async function submit() {
  await analysisWrapper.value?.saveExplanation()
  AnalyticsService.validateFunnelStep(identityState.category)
  await router.push(identityState.nextStep)
}
</script>
