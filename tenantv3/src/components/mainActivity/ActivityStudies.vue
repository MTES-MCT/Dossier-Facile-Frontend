<template>
  <BackLinkRow :label="t('studies')" :to="parent" category="STUDENT" />
  <DasStudentStatusFetch v-if="suffix === 'tenant'" :das-student-status="document?.dasStudentStatus" />
  <h2 v-if="hasDasStudentStatus" class="fr-h5">{{ t('complete-optional') }}</h2>
  <p class="fr-mb-0">{{ t('please-provide') }}</p>
  <ul>
    <li>
      <i18n-t :keypath="'row-1-' + suffix">
        <strong>{{ t('student-card') }}</strong>
      </i18n-t>
    </li>
    <li>
      <i18n-t :keypath="'row-2-' + suffix">
        <strong>{{ t('school-certificate') }}</strong>
      </i18n-t>
    </li>
    <li>
      <i18n-t keypath="row-3">
        <strong>{{ t('parcoursup') }}</strong>
      </i18n-t>
    </li>
  </ul>
  <p>{{ t('note-' + suffix) }}</p>
  <UploadFilesMainActivity category="STUDENT" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import BackLinkRow from '@/components/mainActivity/lib/ProfessionalBackRow.vue'
import { useParentRoute } from '@/components/common/lib/useParentRoute'
import { useMainActivityState } from '@/components/mainActivity/lib/mainActivityState'
import { useI18n } from 'vue-i18n'
import UploadFilesMainActivity from './lib/UploadFilesMainActivity.vue'
import DasStudentStatusFetch from './lib/DasStudentStatusFetch.vue'
const { t } = useI18n()
const { suffix, document } = useMainActivityState()
const parent = useParentRoute()

// The MESR statement is enough: any other document becomes optional
const hasDasStudentStatus = computed(() => suffix === 'tenant' && !!document.value?.dasStudentStatus)
</script>

<i18n>
{
  "en": {
    "studies": "Studies",
    "please-provide":"Please provide one of the following:",
    "row-1-tenant": "your {0}",
    "row-1-other": "their {0}",
    "student-card": "student card",
    "row-2-tenant": "your {0}",
    "row-2-other": "their {0}",
    "school-certificate": "school certificate",
    "row-3": "{0}",
    "parcoursup": "Parcoursup registration certificate",
    "note-tenant": "The document must include your name, the name of the school and the current or forthcoming school year.",
    "note-other": "The document must include their name, the name of the school and the current or forthcoming school year.",
    "complete-optional": "Add another document (optional)",
  },
  "fr": {
    "studies": "Études",
    "please-provide":"Veuillez fournir l’un des documents suivants :",
    "row-1-tenant": "votre {0}",
    "row-1-other": "sa {0}",
    "student-card": "carte d’étudiant",
    "row-2-tenant": "votre {0}",
    "row-2-other": "son {0}",
    "school-certificate": "certificat de scolarité",
    "row-3": "une {0}",
    "parcoursup": "attestation d’inscription Parcoursup",
    "note-tenant": "Le document doit mentionner votre nom, le nom de l’établissement et l’année scolaire en cours ou à venir.",
    "note-other": "Le document doit mentionner son nom, le nom de l’établissement et l’année scolaire en cours ou à venir.",
    "complete-optional": "Compléter avec un autre justificatif (facultatif)",
  }
}
</i18n>
