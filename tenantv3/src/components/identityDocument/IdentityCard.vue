<template>
  <BackLinkRow :label="t('identity-card')" :to="parent" category="identity-card" />
  <i18n-t tag="p" class="fr-mb-0" :keypath="`add-${textKey}`" scope="parent">
    <template #document>
      <strong>{{ t('document') }}</strong>
    </template>
  </i18n-t>
  <ul>
    <li class="bold">{{ t('valid') }}</li>
    <li class="bold">{{ t('both-sides') }}</li>
  </ul>
  <IdentityHelpLink
    href="https://aide.dossierfacile.logement.gouv.fr/fr/article/carte-didentite-j1w579/#1-i-documents-justifiant-votre-identite"
  />
  <UploadFilesIdentityWithAnalysis category="FRENCH_IDENTITY_CARD" />
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useParentRoute } from '@/components/common/lib/useParentRoute'
import BackLinkRow from './lib/IdentityBackRow.vue'
import IdentityHelpLink from './lib/IdentityHelpLink.vue'
import UploadFilesIdentityWithAnalysis from './lib/UploadFilesIdentityWithAnalysis.vue'
import { useIdentificationState } from './lib/identityDocumentState'

const parent = useParentRoute()
const { t } = useI18n()
const { textKey } = useIdentificationState()
</script>

<i18n lang="json">
{
  "en": {
    "document": "identity card",
    "add-tenant": "Add your French or foreign {document}:",
    "add-couple": "Add your spouse's French or foreign {document}:",
    "add-guarantor": "Add your guarantor's French or foreign {document}:",
    "add-couple-guarantor": "Add their guarantor's French or foreign {document}:",
    "valid": "valid",
    "both-sides": "front and back"
  },
  "fr": {
    "document": "carte d'identité",
    "add-tenant": "Ajoutez votre {document} française ou étrangère :",
    "add-couple": "Ajoutez la {document} française ou étrangère de votre conjoint :",
    "add-guarantor": "Ajoutez la {document} française ou étrangère de votre garant :",
    "add-couple-guarantor": "Ajoutez la {document} française ou étrangère de son garant :",
    "valid": "en cours de validité",
    "both-sides": "recto et verso"
  }
}
</i18n>
