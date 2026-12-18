<template>
  <BackLinkRow :label="t('passport')" :to="parent" category="passport" />
  <i18n-t tag="p" class="fr-mb-0" :keypath="`add-${textKey}`" scope="parent">
    <template #document>
      <strong>{{ t('document') }}</strong>
    </template>
  </i18n-t>
  <ul>
    <li class="bold">{{ t('valid') }}</li>
    <li class="bold">{{ t('double-page') }}</li>
  </ul>
  <InfoVisa />
  <IdentityHelpLink
    href="https://aide.dossierfacile.logement.gouv.fr/fr/article/passeport-16shlnc/"
  />
  <UploadFilesIdentityWithAnalysis category="FRENCH_PASSPORT" />
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useParentRoute } from '@/components/common/lib/useParentRoute'
import BackLinkRow from './lib/IdentityBackRow.vue'
import IdentityHelpLink from './lib/IdentityHelpLink.vue'
import UploadFilesIdentityWithAnalysis from './lib/UploadFilesIdentityWithAnalysis.vue'
import { useIdentificationState } from './lib/identityDocumentState'
import InfoVisa from './lib/InfoVisa.vue'

const parent = useParentRoute()
const { t } = useI18n()
const { textKey } = useIdentificationState()
</script>

<i18n lang="json">
{
  "en": {
    "document": "passport",
    "add-tenant": "Add your French or foreign {document}:",
    "add-couple": "Add your spouse's French or foreign {document}:",
    "add-guarantor": "Add your guarantor's French or foreign {document}:",
    "add-couple-guarantor": "Add their guarantor's French or foreign {document}:",
    "valid": "valid",
    "double-page": "the double page with the photo and signature"
  },
  "fr": {
    "document": "passeport",
    "add-tenant": "Ajoutez votre {document} français ou étranger :",
    "add-couple": "Ajoutez le {document} français ou étranger de votre conjoint :",
    "add-guarantor": "Ajoutez le {document} français ou étranger de votre garant :",
    "add-couple-guarantor": "Ajoutez le {document} français ou étranger de son garant :",
    "valid": "en cours de validité",
    "double-page": "la double page avec la photo et la signature"
  }
}
</i18n>
