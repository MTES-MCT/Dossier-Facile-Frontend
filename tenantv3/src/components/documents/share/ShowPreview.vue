<template>
  <div class="preview">
    <!-- If a preview is available display it or if it's an image diplay id -->
    <AuthImage v-if="hasToDisplayImage()" :src="getPreviewImage()!" />
    <!-- If there is no preview available and the file is not an image preview pdf-->
    <div v-else-if="!isImage()">
      <vue-pdf-embed
        v-if="isPreviewPdfLoaded"
        :page="0"
        :source="pdfPreviewContent"
        :width="96"
      ></vue-pdf-embed>
      <p v-else-if="isPreviewUnavailable" class="fr-text--xs fr-mb-0">{{ t('showdoc.error') }}</p>
      <div v-else class="preview-loading">
        <VIcon
          name="ri:loader-4-line"
          :scale="1.5"
          color="var(--blue-france-sun-113-625)"
          class="preview-loading-spinner"
          aria-hidden="true"
        />
        <span class="fr-sr-only">{{ t('showdoc.loading') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { DfFile } from 'df-shared-next/src/models/DfFile'
import AuthImage from 'df-shared-next/src/components/AuthImage.vue'
import { VIcon } from '@gouvminint/vue-dsfr'
import { ImageService } from '../../../services/ImageService'
import axios from 'axios'
import { defineAsyncComponent, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const VuePdfEmbed = defineAsyncComponent(() => import('@/components/vue-pdf'))

const { t } = useI18n()

const props = defineProps<{ file: DfFile }>()

const isPreviewPdfLoaded = ref(false)
const isPreviewUnavailable = ref(false)
const pdfPreviewContent = ref('empty')

function isImage() {
  if (!props.file) {
    return false
  }
  return ImageService.isImage(props.file)
}

function hasToDisplayImage() {
  if (props.file?.preview) {
    return true
  }

  return props.file?.path && isImage()
}

function getPreviewImage() {
  if (props.file?.preview) {
    return props.file.preview
  }

  return props.file?.path
}

async function getData() {
  if (!props.file?.path) return
  try {
    const response = await axios.get<Blob>(props.file.path, { responseType: 'blob' })
    const blob = new Blob([response.data], { type: 'application/pdf' })
    pdfPreviewContent.value = window.URL.createObjectURL(blob)
    isPreviewPdfLoaded.value = true
  } catch {
    // The spinner would otherwise turn forever
    isPreviewUnavailable.value = true
  }
}
// Loaded once mounted rather than with a top-level await: an async setup renders nothing without a <Suspense>
onMounted(() => {
  if (!isImage()) {
    void getData()
  }
})
</script>

<style scoped>
.preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: left top;
}

.preview-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 6rem;
}

.preview-loading-spinner {
  animation: spin 1s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .preview-loading-spinner {
    animation: none;
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
