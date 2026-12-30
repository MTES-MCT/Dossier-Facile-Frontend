<template>
  <div v-if="kind !== 'unknown'" class="identity-analysis-guidance fr-mt-2w">
    <template v-if="kind === 'classification'">
      <h3 class="fr-text--md fr-text--bold fr-mb-1w">{{ t('before-title') }}</h3>
      <ul role="list">
        <li>{{ t(`${documentType}.visible`) }}</li>
        <li>{{ t('sharp') }}</li>
      </ul>
    </template>
    <template v-else-if="kind === 'names'">
      <h3 class="fr-text--md fr-text--bold fr-mb-1w">{{ t('situations') }}</h3>
      <ul role="list">
        <li>{{ t(`${documentType}.wrong-person.${owner}`) }}</li>
        <i18n-t v-if="nameFormRoute" tag="li" :keypath="`missing-name-${suffix}`" scope="parent">
          <template #link>
            <RouterLink :to="nameFormRoute">{{ t(`missing-name-link-${suffix}`) }}</RouterLink>
          </template>
        </i18n-t>
        <li v-else>{{ t(`${documentType}.franceconnect-name`) }}</li>
      </ul>
    </template>
    <template v-else-if="kind === 'expiration'">
      <h3 class="fr-text--md fr-text--bold fr-mb-1w">{{ t('one-situation') }}</h3>
      <ul role="list">
        <i18n-t tag="li" :keypath="`${documentType}.renewal-${suffix}`" scope="parent">
          <template #receipt>
            <strong>{{ t(`receipt-${suffix}`) }}</strong>
          </template>
        </i18n-t>
      </ul>
    </template>
    <p v-else class="check-owner">
      <VIcon
        name="ri:information-line"
        color="var(--text-action-high-blue-france)"
        class="check-owner-icon"
        aria-hidden="true"
      />
      {{ t(`${documentType}.check-owner.${owner}`) }}
    </p>
  </div>
</template>

<script setup lang="ts">
import {
  getIdentityErrorKind,
  type AnalysedIdentityDocument,
  type IdentityDocumentOwner
} from '@/components/analysis/strategies/IdentityAnalysisErrorStrategy'
import { VIcon } from '@gouvminint/vue-dsfr'
import type { DocumentRule } from 'df-shared-next/src/models/DocumentRule'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

const props = defineProps<{
  failedRules: DocumentRule[]
  documentType: AnalysedIdentityDocument
  owner: IdentityDocumentOwner
  // Undefined when the name cannot be edited (FranceConnect)
  nameFormRoute?: RouteLocationRaw
}>()
const { t } = useI18n()

const kind = computed(() => getIdentityErrorKind(props.failedRules))
const suffix = computed(() => (props.owner === 'tenant' ? 'self' : 'other'))
</script>

<style scoped>
.identity-analysis-guidance {
  background-color: var(--background-alt-blue-france);
  padding: 0.75rem;
}
.identity-analysis-guidance > ul[role='list'] {
  list-style-type: disc;
  margin-bottom: 0;
  padding-inline-start: 1.5rem;
}
.identity-analysis-guidance > ul > li::marker {
  content: normal;
}
.check-owner {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin-bottom: 0;
}
.check-owner-icon {
  flex-shrink: 0;
  margin-top: 0.125rem;
}
</style>

<i18n lang="json">
{
  "en": {
    "before-title": "Before uploading again",
    "sharp": "The photo must be sharp, without glare.",
    "one-situation": "Common situation",
    "situations": "Common situations",
    "receipt-self": "receipt for your application",
    "receipt-other": "receipt for their application",
    "missing-name-self": "Your preferred name or birth name is missing: {link}.",
    "missing-name-link-self": "add it to your application",
    "missing-name-other": "Their preferred name or birth name is missing: {link}.",
    "missing-name-link-other": "add it to their application",
    "identity-card": {
      "visible": "The front and back must be fully visible.",
      "wrong-person": {
        "tenant": "You uploaded someone else's identity card (spouse, guarantor): upload yours here.",
        "couple": "You uploaded someone else's identity card: upload your spouse's identity card here.",
        "guarantor": "You uploaded someone else's identity card: upload your guarantor's identity card here.",
        "couple-guarantor": "You uploaded someone else's identity card: upload their guarantor's identity card here.",
        "third-party": "You uploaded someone else's identity card: upload the identity card of the person concerned here."
      },
      "check-owner": {
        "tenant": "Check that the identity card you uploaded is yours.",
        "couple": "Check that the identity card you uploaded is your spouse's identity card.",
        "guarantor": "Check that the identity card you uploaded is your guarantor's identity card.",
        "couple-guarantor": "Check that the identity card you uploaded is their guarantor's identity card.",
        "third-party": "Check that the identity card you uploaded is the identity card of the person concerned."
      },
      "franceconnect-name": "Your name comes from FranceConnect. If your identity card shows a different name, explain the difference in the field below.",
      "renewal-self": "Your identity card is being renewed: add the {receipt} with this identity card, then mention it in the field below.",
      "renewal-other": "Their identity card is being renewed: add the {receipt} with this identity card, then mention it in the field below."
    },
    "passport": {
      "visible": "The double page must be fully visible, with the lines of code at the bottom.",
      "wrong-person": {
        "tenant": "You uploaded someone else's passport (spouse, guarantor): upload yours here.",
        "couple": "You uploaded someone else's passport: upload your spouse's passport here.",
        "guarantor": "You uploaded someone else's passport: upload your guarantor's passport here.",
        "couple-guarantor": "You uploaded someone else's passport: upload their guarantor's passport here.",
        "third-party": "You uploaded someone else's passport: upload the passport of the person concerned here."
      },
      "check-owner": {
        "tenant": "Check that the passport you uploaded is yours.",
        "couple": "Check that the passport you uploaded is your spouse's passport.",
        "guarantor": "Check that the passport you uploaded is your guarantor's passport.",
        "couple-guarantor": "Check that the passport you uploaded is their guarantor's passport.",
        "third-party": "Check that the passport you uploaded is the passport of the person concerned."
      },
      "franceconnect-name": "Your name comes from FranceConnect. If your passport shows a different name, explain the difference in the field below.",
      "renewal-self": "Your passport is being renewed: add the {receipt} with this passport, then mention it in the field below.",
      "renewal-other": "Their passport is being renewed: add the {receipt} with this passport, then mention it in the field below."
    }
  },
  "fr": {
    "before-title": "Avant de redéposer",
    "sharp": "La photo doit être nette, sans reflet.",
    "one-situation": "Situation fréquente",
    "situations": "Situations fréquentes",
    "receipt-self": "récépissé de votre demande",
    "receipt-other": "récépissé de sa demande",
    "missing-name-self": "Il manque votre nom d'usage ou votre nom de naissance : {link}.",
    "missing-name-link-self": "ajoutez-le à votre dossier",
    "missing-name-other": "Il manque son nom d'usage ou son nom de naissance : {link}.",
    "missing-name-link-other": "ajoutez-le à son dossier",
    "identity-card": {
      "visible": "Le recto et le verso doivent être visibles, en entier.",
      "wrong-person": {
        "tenant": "Vous avez déposé la carte d'une autre personne (conjoint, garant) : déposez la vôtre ici.",
        "couple": "Vous avez déposé la carte d'une autre personne : déposez celle de votre conjoint ici.",
        "guarantor": "Vous avez déposé la carte d'une autre personne : déposez celle de votre garant ici.",
        "couple-guarantor": "Vous avez déposé la carte d'une autre personne : déposez celle de son garant ici.",
        "third-party": "Vous avez déposé la carte d'une autre personne : déposez celle de la personne concernée ici."
      },
      "check-owner": {
        "tenant": "Vérifiez que la carte déposée est la vôtre.",
        "couple": "Vérifiez que la carte déposée est bien celle de votre conjoint.",
        "guarantor": "Vérifiez que la carte déposée est bien celle de votre garant.",
        "couple-guarantor": "Vérifiez que la carte déposée est bien celle de son garant.",
        "third-party": "Vérifiez que la carte déposée est bien celle de la personne concernée."
      },
      "franceconnect-name": "Votre identité provient de FranceConnect. Si le nom sur votre carte d'identité est différent, expliquez pourquoi dans le champ ci-dessous.",
      "renewal-self": "Votre carte est en cours de renouvellement : ajoutez le {receipt} avec cette carte, puis indiquez-le dans le champ ci-dessous.",
      "renewal-other": "Sa carte est en cours de renouvellement : ajoutez le {receipt} avec cette carte, puis indiquez-le dans le champ ci-dessous."
    },
    "passport": {
      "visible": "La double page doit être visible en entier, avec les lignes de code en bas.",
      "wrong-person": {
        "tenant": "Vous avez déposé le passeport d'une autre personne (conjoint, garant) : déposez le vôtre ici.",
        "couple": "Vous avez déposé le passeport d'une autre personne : déposez celui de votre conjoint ici.",
        "guarantor": "Vous avez déposé le passeport d'une autre personne : déposez celui de votre garant ici.",
        "couple-guarantor": "Vous avez déposé le passeport d'une autre personne : déposez celui de son garant ici.",
        "third-party": "Vous avez déposé le passeport d'une autre personne : déposez celui de la personne concernée ici."
      },
      "check-owner": {
        "tenant": "Vérifiez que le passeport déposé est le vôtre.",
        "couple": "Vérifiez que le passeport déposé est bien celui de votre conjoint.",
        "guarantor": "Vérifiez que le passeport déposé est bien celui de votre garant.",
        "couple-guarantor": "Vérifiez que le passeport déposé est bien celui de son garant.",
        "third-party": "Vérifiez que le passeport déposé est bien celui de la personne concernée."
      },
      "franceconnect-name": "Votre identité provient de FranceConnect. Si le nom sur votre passeport est différent, expliquez pourquoi dans le champ ci-dessous.",
      "renewal-self": "Votre passeport est en cours de renouvellement : ajoutez le {receipt} avec ce passeport, puis indiquez-le dans le champ ci-dessous.",
      "renewal-other": "Son passeport est en cours de renouvellement : ajoutez le {receipt} avec ce passeport, puis indiquez-le dans le champ ci-dessous."
    }
  }
}
</i18n>
