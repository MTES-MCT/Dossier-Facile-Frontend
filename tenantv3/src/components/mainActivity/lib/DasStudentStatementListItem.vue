<template>
  <li data-testid="das-student-status-item">
    <ListItem
      :key="watermarkUrl ?? 'pending'"
      :file="file"
      :watermark-url="watermarkUrl"
      :doc-category="docCategory"
      :details="watermarkUrl ? 'PDF' : t('generating')"
      @remove="removeDasStudentStatus"
      @ask-confirm="AnalyticsService.deleteDocument(docCategory)"
      @cancel="AnalyticsService.cancelDelete(docCategory)"
    />
  </li>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ListItem from '@/components/uploads/ListItem.vue'
import { toast } from '@/components/toast/toastUtils'
import { AnalyticsService, type DocumentCategory } from '@/services/AnalyticsService'
import { RegisterService } from '@/services/RegisterService'
import { useTenantStore } from '@/stores/tenant-store'
import type { DfDocument } from 'df-shared-next/src/models/DfDocument'
import type { DfFile } from 'df-shared-next/src/models/DfFile'

// The API exposes no file for the MESR student status statement. The pdf-generator renders it into
// the document PDF, so this row shows it like an uploaded file and "Voir" opens the document PDF.
const POLL_INTERVAL_MS = 5000
const MAX_POLLS = 24

const props = defineProps<{
  document: DfDocument
  docCategory: DocumentCategory
}>()

const { t } = useI18n()
const store = useTenantStore()

// The document name is the URL of its PDF, and stays empty until the pdf-generator has run
const watermarkUrl = computed(() => props.document.name || undefined)
const file = computed<DfFile>(() => ({
  name: t('file-name'),
  originalName: 'Statut-etudiant.pdf',
  path: watermarkUrl.value
}))

let pollTimer: ReturnType<typeof setTimeout> | undefined
let polls = 0

function stopPolling() {
  clearTimeout(pollTimer)
  pollTimer = undefined
}

function scheduleReload() {
  if (pollTimer || polls >= MAX_POLLS) return
  pollTimer = setTimeout(async () => {
    pollTimer = undefined
    polls++
    try {
      await store.loadUser()
    } finally {
      if (!watermarkUrl.value) scheduleReload()
    }
  }, POLL_INTERVAL_MS)
}

watch(
  watermarkUrl,
  (url) => {
    if (url) {
      stopPolling()
    } else {
      scheduleReload()
    }
  },
  { immediate: true }
)

onBeforeUnmount(stopPolling)

async function removeDasStudentStatus() {
  try {
    const response = await RegisterService.deleteDasStudentStatus()
    store.loadUserCommit(response.data)
    toast.deleteSuccess()
  } catch {
    toast.deleteFileFailed()
  }
}
</script>

<i18n>
{
  "en": {
    "file-name": "Student-status.pdf",
    "generating": "PDF - being generated"
  },
  "fr": {
    "file-name": "Statut-etudiant.pdf",
    "generating": "PDF - en cours de génération"
  }
}
</i18n>
