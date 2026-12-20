<template>
  <div
    ref="cardRef"
    tabindex="-1"
    class="analysis-error-block fr-mb-3w"
    role="alert"
  >
    <!-- Header banner with warning icon and main title -->
    <div class="analysis-error-header">
      <VIcon
        name="ri:alert-fill"
        :scale="1.2"
        color="var(--text-default-warning)"
        class="analysis-error-header-icon"
        aria-hidden="true"
      />
      <component :is="`h${headingLevel}`" class="analysis-error-header-title">
        {{ strategy.getHeaderTitle(failedRules, t) }}
      </component>
    </div>

    <div class="analysis-error-body">
      <!-- Bullet list when bullets exist -->
      <ul v-if="bullets.length > 0" class="analysis-error-bullets">
        <li v-for="(bulletHtml, index) in bullets" :key="index">
          <span v-safe-html="bulletHtml"></span>
        </li>
      </ul>

      <!-- Expected Document Section -->
      <div class="analysis-error-section fr-mt-2w">
        <component :is="`h${headingLevel + 1}`" class="analysis-error-section-title fr-text--bold">
          {{ t('expected-document-title') }}
        </component>
        <p
          v-safe-html="strategy.getExpectedDocumentHtml(failedRules, t)"
          class="analysis-error-expected-text"
          @click="onExpectedTextClick"
        ></p>
      </div>

      <slot name="guidance" :failed-rules="failedRules" />

      <!-- Action section (only if strategy defines an action) -->
      <template v-if="action">
        <hr class="analysis-error-hr fr-pb-0" />
        <div class="analysis-error-section">
          <component :is="`h${headingLevel + 1}`" class="analysis-error-section-title fr-text--bold">
            {{ action.title }}
          </component>
          <p class="analysis-error-section-text">
            {{ action.description }}
          </p>
          <DsfrButton
            type="button"
            secondary
            class="continue-without-btn fr-mt-2w fr-mb-2w"
            :label="action.buttonLabel"
            @click="onCtaClick"
          />
          <p v-if="action.subtext" class="analysis-error-subtext">
            {{ action.subtext }}
          </p>
        </div>
      </template>

      <!-- OU separator -->
      <div class="analysis-error-separator">
        <div class="separator-line"></div>
        <p class="separator-text">{{ t('or') }}</p>
        <div class="separator-line"></div>
      </div>

      <!-- Situation explanation section -->
      <div class="analysis-error-explain">
        <div class="fr-input-group" :class="{ 'fr-input-group--error': isExplainError }">
          <label for="explainText" class="fr-label explain-label">
            {{ t('explain-question') }}
          </label>
          <textarea
            id="explainText"
            ref="explainTextarea"
            v-model="explainTextModel"
            class="fr-input fr-mt-1w"
            :class="{ 'fr-input--error': isExplainError }"
            rows="3"
            :placeholder="t('explain-placeholder')"
            :aria-invalid="isExplainError"
            :aria-describedby="isExplainError ? 'explainText-error explain-info-text' : 'explain-info-text'"
            @blur="emit('explainBlur')"
          />
          <p v-if="isExplainError" id="explainText-error" class="fr-error-text">
            {{ explainErrorMessage }}
          </p>
        </div>
        <div class="explain-info-box fr-mt-2w">
          <VIcon
            name="ri:information-fill"
            color="var(--text-default-info)"
            class="explain-info-icon"
            aria-hidden="true"
          />
          <span id="explain-info-text" class="explain-info-text fr-mb-2w">
            {{ t('explain-info') }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { AnalyticsService } from '@/services/AnalyticsService'
import { DsfrButton, VIcon } from '@gouvminint/vue-dsfr'
import type { DocumentRule } from 'df-shared-next/src/models/DocumentRule'
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseAnalysisErrorStrategy } from './strategies/BaseAnalysisErrorStrategy'

const props = withDefaults(defineProps<{
  failedRules: DocumentRule[]
  strategy: BaseAnalysisErrorStrategy
  hasExplainError?: boolean
  headingLevel?: 2 | 3
}>(), { headingLevel: 3 })

const explainTextModel = defineModel<string>({ default: '' })

const emit = defineEmits<{
  customEvent: [eventName: string]
  explainBlur: []
}>()

const { t } = useI18n()

const bullets = computed(() =>
  props.strategy.getBulletList?.(props.failedRules, t) ??
  (props.failedRules.length > 1 ? props.failedRules.map((rule) => props.strategy.getBulletText(rule, t)) : [])
)
const action = computed(() => props.strategy.getAction(props.failedRules, t))

const cardRef = useTemplateRef<HTMLElement>('cardRef')
const explainTextarea = useTemplateRef<HTMLTextAreaElement>('explainTextarea')


// We detect if inside the block there is a <a> element and trigger the strategy onLinkClick method
function onExpectedTextClick(event: MouseEvent) {
  const anchor = (event.target as HTMLElement | null)?.closest('a')
  if (anchor && props.strategy.onLinkClick) {
    props.strategy.onLinkClick(anchor.href)
  }
}

function onCtaClick() {
  if (props.strategy.subCategory) {
    AnalyticsService.document_ia_error_cta_click(props.strategy.subCategory)
  }
  if (action.value) {
    emit('customEvent', action.value.customEventName)
  }
}

const isExplainError = computed(() => {
  if (props.hasExplainError) {
    return explainTextModel.value.trim().length < 10
  }
  return false
})

const explainErrorMessage = computed(() => {
  if (explainTextModel.value.trim().length === 0) {
    return t('explain-error')
  }
  return t('explain-error-min-length')
})

function focus() {
  cardRef.value?.focus()
}

function focusExplain() {
  explainTextarea.value?.focus()
}

defineExpose({
  focus,
  focusExplain
})
</script>

<style scoped>
.analysis-error-block {
  border: 1px solid var(--border-plain-warning);
  background-color: var(--background-default-grey, #ffffff);
  overflow: hidden;
}

.analysis-error-block:focus {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.analysis-error-header {
  background-color: var(--background-contrast-warning);
  padding: 1rem 1.25rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.analysis-error-header-icon {
  flex-shrink: 0;
}

.analysis-error-header-title {
  margin: 0;
  font-size: 1.125rem;
  line-height: 1.5rem;
  font-weight: 700;
  color: var(--text-default-warning);
}

.analysis-error-body {
  padding-left: 1.25rem;
  padding-right: 1.25rem;
  padding-top: 1rem;
}

.analysis-error-bullets {
  margin: 0 0 1rem 1.25rem;
  padding: 0;
  color: var(--text-default-warning);
  font-size: 1rem;
  line-height: 1.5rem;
  list-style-type: disc;
}

.analysis-error-bullets li {
  margin-bottom: 0.25rem;
}

.analysis-error-bullets :deep(strong) {
  font-weight: 700;
}

.analysis-error-section-title {
  font-size: 1rem;
  line-height: 1.5rem;
  font-weight: 700;
  color: var(--text-title-grey);
  margin: 0 0 0.5rem 0;
}

.analysis-error-section-text {
  font-size: 1rem;
  line-height: 1.5rem;
  color: var(--text-default-grey);
  margin: 0;
}

.analysis-error-section-text :deep(strong) {
  font-weight: 700;
}

.analysis-error-expected-text {
  font-size: 1rem;
  line-height: 1.5rem;
  color: var(--text-action-high-blue-france);
  margin: 0;
}

.analysis-error-expected-text :deep(strong) {
  font-weight: 700;
  color: var(--text-action-high-blue-france);
}

.analysis-error-expected-text :deep(a) {
  color: var(--text-action-high-blue-france);
  text-decoration: underline;
  background-image: none;
  border-bottom: none;
  box-shadow: none;
  font-weight: 700;
}

.analysis-error-subtext {
  font-size: 0.9375rem;
  line-height: 1.375rem;
  color: var(--text-mention-grey);
  margin: 0;
}

.analysis-error-hr {
  border: none;
  border-top: 1px solid var(--border-default-grey);
  margin: 1rem 0;
}

.analysis-error-separator {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin: 1.5rem 0;
}

.separator-line {
  flex: 1;
  height: 1px;
  background-color: var(--border-default-grey);
}

.separator-text {
  margin: 0;
  font-weight: 700;
  font-size: 0.875rem;
  color: var(--text-title-grey);
}

.explain-label {
  font-size: 1rem;
  line-height: 1.5rem;
  color: var(--text-title-grey);
}

.explain-info-box {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  color: var(--text-default-info);
  font-size: 0.875rem;
  line-height: 1.25rem;
}

.explain-info-icon {
  flex-shrink: 0;
  margin-top: 0.125rem;
}
</style>

<i18n lang="json">
{
  "en": {
    "expected-document-title": "Expected document",
    "or": "OR",
    "explain-question": "Does this document look correct to you? Add an explanation of your situation:",
    "explain-placeholder": "Text entered",
    "explain-info": "This explanation will be transmitted to our team only. It will not appear in your tenant file.",
    "explain-error": "Please describe your situation before continuing.",
    "explain-error-min-length": "Your explanation must contain at least 10 characters.",
    "visale-errors": {
      "multiple-header": "Errors detected on document",
      "bad-classification-header": "This is not the expected certificate",
      "expiration-header": "This document expired on {date}",
      "name-header": "Name error detected on document",
      "default-header": "Error on document",
      "expiration-bullet": "Expired since <strong>{date}</strong>",
      "name-bullet": "Certificate in the name of <strong>{name}</strong> different from yours",
      "bad-classification-bullet": "Incorrect document type",
      "expected-classification": "Add your Visale guarantee certificate, see an example in <a href=\"https://aide.dossierfacile.logement.gouv.fr/fr/article/organisme-garant-1ne3cvn/\" target=\"_blank\" rel=\"noopener noreferrer\">our online help</a>",
      "expected-name-and-expiration": "Add your Visale guarantee certificate in the name of <strong>{name}</strong> and <strong>currently valid</strong>",
      "expected-name": "Add your Visale guarantee certificate in the name of <strong>{name}</strong>",
      "expected-expiration": "Add your Visale guarantee certificate <strong>currently valid</strong>",
      "expected-default": "Add your Visale guarantee certificate",
      "action-title": "Waiting for your new certificate?",
      "action-description": "You can continue your application without a Visale guarantor and add it as soon as it is issued.",
      "action-button": "Continue without guarantor for now",
      "action-subtext": "You will be able to inform at the end of the process that your Visale is being renewed."
    },
    "professional-errors": {
      "multiple-header": "Errors detected on document",
      "issue-date-header": "Certificate too old",
      "name-header": "The name {name} on the document does not match yours",
      "default-name-header": "Name error detected on document",
      "default-header": "Error on document",
      "issue-date-bullet": "Certificate downloaded on <strong>{date}</strong>: it must be less than <strong>one month old</strong>",
      "name-bullet": "Certificate in the name of <strong>{name}</strong> different from yours",
      "expected-name-and-issue-date": "Add a proof of professional activity in the name of <strong>{name}</strong>, downloaded before <strong>{minDate}</strong> from <a href=\"{url}\" target=\"_blank\" rel=\"noopener noreferrer\">mesdroitssociaux.gouv.fr</a>",
      "expected-name": "Add a proof of professional activity in the name of <strong>{name}</strong> from <a href=\"{url}\" target=\"_blank\" rel=\"noopener noreferrer\">mesdroitssociaux.gouv.fr</a>",
      "expected-issue-date": "Add a proof of professional activity downloaded before <strong>{minDate}</strong> from <a href=\"{url}\" target=\"_blank\" rel=\"noopener noreferrer\">mesdroitssociaux.gouv.fr</a>",
      "expected-default": "Add a proof of professional activity from <a href=\"{url}\" target=\"_blank\" rel=\"noopener noreferrer\">mesdroitssociaux.gouv.fr</a>"
    },
    "tax-errors": {
      "multiple-title": "Errors detected on the document",
      "declarative-title": "A declarative situation notice is not accepted",
      "classification-title": "This document is not a tax notice",
      "pages-title": "Some pages are missing from the tax notice",
      "old-year-title": "This tax notice is too old",
      "year-title": "This tax notice is not for the expected year",
      "names-title-tenant": "The name {name} on the tax notice does not match yours",
      "names-title-other": "The name {name} on the tax notice does not match the person concerned",
      "names-title": "The name on the tax notice does not match the application",
      "unreadable-title": "The tax notice is unreadable",
      "unreadable-bullet": "The information on the uploaded notice is blurry or corrupted",
      "missing-year-bullet": "No notice was found for the required income year",
      "old-year-bullet": "An uploaded notice is older than the accepted period",
      "unknown-title": "Your tax notice could not be validated",
      "declarative-bullet": "Uploaded document: <strong>declarative situation notice</strong> for income tax",
      "classification-bullet": "Document not recognized as a tax notice",
      "single-page-bullet": "Tax notice uploaded with only one page",
      "pages-bullet": "Incomplete tax notice (missing pages)",
      "year-bullet": "The year of the tax notice could not be validated",
      "year-with-value-bullet": "<strong>{taxYear}</strong> tax notice on <strong>{incomeYear}</strong> income",
      "names-bullet": "The name on the tax notice could not be matched to the application",
      "named-bullet": "Tax notice in the name of <strong>{name}</strong>, which differs from the application",
      "unknown-bullet": "The automatic check of this tax notice was unsuccessful",
      "notice-label": "a {taxYear} tax notice on {incomeYear} income",
      "with-pages": "{document} with all its pages",
      "or": " or ",
      "expected-name": " in the name of {name}",
      "expected": "Add <strong>{document}{name}</strong>, available to download from <a href=\"https://www.impots.gouv.fr\" target=\"_blank\" rel=\"noopener noreferrer\">impots.gouv.fr<span class=\"fr-sr-only\"> (new window)</span></a>."
    },
    "identity-errors": {
      "multiple-title": "Errors detected on the document",
      "unknown-title": "The document could not be validated",
      "unknown-bullet": "The automatic check of the document was unsuccessful",
      "identity-card": {
        "classification-title": "This document is not recognized as an identity card",
        "classification-bullet": "Document <strong>not recognized</strong> as an identity card",
        "expiration-title": "This identity card has expired",
        "expiration-bullet": "Identity card valid until <strong>{date}</strong>",
        "names-default": "The name on the identity card does not match the application",
        "names-title": {
          "tenant": "The name {name} on the identity card does not match yours",
          "couple": "The name {name} on the identity card does not match your spouse's",
          "guarantor": "The name {name} on the identity card does not match your guarantor's",
          "couple-guarantor": "The name {name} on the identity card does not match their guarantor's",
          "third-party": "The name {name} on the identity card does not match the person concerned"
        },
        "names-bullet": {
          "tenant": "Identity card in the name of <strong>{name}</strong>. Your application is in the name of <strong>{expectedName}</strong>.",
          "couple": "Identity card in the name of <strong>{name}</strong>. Your spouse's application is in the name of <strong>{expectedName}</strong>.",
          "guarantor": "Identity card in the name of <strong>{name}</strong>. Your guarantor's application is in the name of <strong>{expectedName}</strong>.",
          "couple-guarantor": "Identity card in the name of <strong>{name}</strong>. Their guarantor's application is in the name of <strong>{expectedName}</strong>.",
          "third-party": "Identity card in the name of <strong>{name}</strong>. The application is in the name of <strong>{expectedName}</strong>."
        },
        "expected-classification": {
          "tenant": "Add your <strong>valid identity card</strong>, <strong>front and back</strong>",
          "couple": "Add your spouse's <strong>valid identity card</strong>, <strong>front and back</strong>",
          "guarantor": "Add your guarantor's <strong>valid identity card</strong>, <strong>front and back</strong>",
          "couple-guarantor": "Add their guarantor's <strong>valid identity card</strong>, <strong>front and back</strong>",
          "third-party": "Add a <strong>valid identity card</strong>, <strong>front and back</strong>"
        },
        "expected-expiration": {
          "tenant": "Add your <strong>valid identity card</strong>, <strong>front and back</strong>",
          "couple": "Add your spouse's <strong>valid identity card</strong>, <strong>front and back</strong>",
          "guarantor": "Add your guarantor's <strong>valid identity card</strong>, <strong>front and back</strong>",
          "couple-guarantor": "Add their guarantor's <strong>valid identity card</strong>, <strong>front and back</strong>",
          "third-party": "Add a <strong>valid identity card</strong>, <strong>front and back</strong>"
        },
        "expected-names": {
          "tenant": "Add your <strong>identity card</strong> in the name of <strong>{name}</strong>",
          "couple": "Add your spouse's <strong>identity card</strong> in the name of <strong>{name}</strong>",
          "guarantor": "Add your guarantor's <strong>identity card</strong> in the name of <strong>{name}</strong>",
          "couple-guarantor": "Add their guarantor's <strong>identity card</strong> in the name of <strong>{name}</strong>",
          "third-party": "Add the <strong>identity card</strong> in the name of <strong>{name}</strong>"
        },
        "expected-multiple": {
          "tenant": "Add your <strong>valid identity card</strong> in the name of <strong>{name}</strong>, <strong>front and back</strong>",
          "couple": "Add your spouse's <strong>valid identity card</strong> in the name of <strong>{name}</strong>, <strong>front and back</strong>",
          "guarantor": "Add your guarantor's <strong>valid identity card</strong> in the name of <strong>{name}</strong>, <strong>front and back</strong>",
          "couple-guarantor": "Add their guarantor's <strong>valid identity card</strong> in the name of <strong>{name}</strong>, <strong>front and back</strong>",
          "third-party": "Add the <strong>valid identity card</strong> in the name of <strong>{name}</strong>, <strong>front and back</strong>"
        }
      },
      "passport": {
        "classification-title": "This document is not recognized as a passport",
        "classification-bullet": "Document <strong>not recognized</strong> as a passport",
        "expiration-title": "This passport has expired",
        "expiration-bullet": "Passport valid until <strong>{date}</strong>",
        "names-default": "The name on the passport does not match the application",
        "names-title": {
          "tenant": "The name {name} on the passport does not match yours",
          "couple": "The name {name} on the passport does not match your spouse's",
          "guarantor": "The name {name} on the passport does not match your guarantor's",
          "couple-guarantor": "The name {name} on the passport does not match their guarantor's",
          "third-party": "The name {name} on the passport does not match the person concerned"
        },
        "names-bullet": {
          "tenant": "Passport in the name of <strong>{name}</strong>. Your application is in the name of <strong>{expectedName}</strong>.",
          "couple": "Passport in the name of <strong>{name}</strong>. Your spouse's application is in the name of <strong>{expectedName}</strong>.",
          "guarantor": "Passport in the name of <strong>{name}</strong>. Your guarantor's application is in the name of <strong>{expectedName}</strong>.",
          "couple-guarantor": "Passport in the name of <strong>{name}</strong>. Their guarantor's application is in the name of <strong>{expectedName}</strong>.",
          "third-party": "Passport in the name of <strong>{name}</strong>. The application is in the name of <strong>{expectedName}</strong>."
        },
        "expected-classification": {
          "tenant": "Add your <strong>valid passport</strong>, the double page with your photo and signature",
          "couple": "Add your spouse's <strong>valid passport</strong>, the double page with their photo and signature",
          "guarantor": "Add your guarantor's <strong>valid passport</strong>, the double page with their photo and signature",
          "couple-guarantor": "Add their guarantor's <strong>valid passport</strong>, the double page with their photo and signature",
          "third-party": "Add a <strong>valid passport</strong>, the double page with the photo and signature"
        },
        "expected-expiration": {
          "tenant": "Add your <strong>valid passport</strong>",
          "couple": "Add your spouse's <strong>valid passport</strong>",
          "guarantor": "Add your guarantor's <strong>valid passport</strong>",
          "couple-guarantor": "Add their guarantor's <strong>valid passport</strong>",
          "third-party": "Add a <strong>valid passport</strong>"
        },
        "expected-names": {
          "tenant": "Add your <strong>passport</strong> in the name of <strong>{name}</strong>",
          "couple": "Add your spouse's <strong>passport</strong> in the name of <strong>{name}</strong>",
          "guarantor": "Add your guarantor's <strong>passport</strong> in the name of <strong>{name}</strong>",
          "couple-guarantor": "Add their guarantor's <strong>passport</strong> in the name of <strong>{name}</strong>",
          "third-party": "Add the <strong>passport</strong> in the name of <strong>{name}</strong>"
        },
        "expected-multiple": {
          "tenant": "Add your <strong>valid passport</strong> in the name of <strong>{name}</strong>",
          "couple": "Add your spouse's <strong>valid passport</strong> in the name of <strong>{name}</strong>",
          "guarantor": "Add your guarantor's <strong>valid passport</strong> in the name of <strong>{name}</strong>",
          "couple-guarantor": "Add their guarantor's <strong>valid passport</strong> in the name of <strong>{name}</strong>",
          "third-party": "Add the <strong>valid passport</strong> in the name of <strong>{name}</strong>"
        }
      }
    }
  },
  "fr": {
    "expected-document-title": "Document attendu",
    "or": "OU",
    "explain-question": "Ce document vous paraît correct ? Ajouter une explication sur votre situation :",
    "explain-placeholder": "Texte saisi",
    "explain-info": "Cette explication sera transmise à notre équipe uniquement. Elle n'apparaîtra pas dans votre dossier locataire.",
    "explain-error": "Veuillez décrire votre situation avant de continuer.",
    "explain-error-min-length": "Votre explication doit contenir au moins 10 caractères.",
    "visale-errors": {
      "multiple-header": "Des erreurs sont détectées sur le document",
      "bad-classification-header": "Ce n’est pas le certificat attendu",
      "expiration-header": "Ce document est expiré depuis le {date}",
      "name-header": "Une erreur de nom détectée sur le document",
      "default-header": "Erreur sur le document",
      "expiration-bullet": "Expiré depuis le <strong>{date}</strong>",
      "name-bullet": "Attestation au nom de <strong>{name}</strong> différent du vôtre",
      "bad-classification-bullet": "Type de document incorrect",
      "expected-classification": "Ajoutez votre certificat de garantie Visale, voir un exemple dans <a href=\"https://aide.dossierfacile.logement.gouv.fr/fr/article/organisme-garant-1ne3cvn/\" target=\"_blank\" rel=\"noopener noreferrer\">notre aide en ligne</a>",
      "expected-name-and-expiration": "Ajoutez votre certificat de garantie Visale au nom de <strong>{name}</strong> et <strong>en cours de validité</strong>",
      "expected-name": "Ajoutez votre certificat de garantie Visale au nom de <strong>{name}</strong>",
      "expected-expiration": "Ajoutez votre certificat de garantie Visale <strong>en cours de validité</strong>",
      "expected-default": "Ajoutez votre certificat de garantie Visale",
      "action-title": "En attente de votre nouvelle attestation ?",
      "action-description": "Vous pouvez continuer votre dossier sans garant Visale et l’ajouter dès qu’elle sera délivrée.",
      "action-button": "Continuer sans garant pour l’instant",
      "action-subtext": "Vous pourrez informer à la fin du parcours que votre Visale est en cours de renouvellement."
    },
    "professional-errors": {
      "multiple-header": "Des erreurs sont détectées sur le document",
      "issue-date-header": "Attestation trop ancienne",
      "name-header": "Le nom {name} sur le document ne correspond pas au vôtre",
      "default-name-header": "Une erreur de nom détectée sur le document",
      "default-header": "Erreur sur le document",
      "issue-date-bullet": "Attestation téléchargée le <strong>{date}</strong> : elle doit dater de <strong>moins d’un mois</strong>",
      "name-bullet": "Attestation au nom de <strong>{name}</strong> différent du vôtre",
      "expected-name-and-issue-date": "Ajoutez un justificatif d'activité professionnelle au nom de <strong>{name}</strong>, téléchargée avant le <strong>{minDate}</strong> depuis <a href=\"{url}\" target=\"_blank\" rel=\"noopener noreferrer\">mesdroitssociaux.gouv.fr</a>",
      "expected-name": "Ajoutez un justificatif d'activité professionnelle au nom de <strong>{name}</strong> depuis <a href=\"{url}\" target=\"_blank\" rel=\"noopener noreferrer\">mesdroitssociaux.gouv.fr</a>",
      "expected-issue-date": "Ajoutez un justificatif d'activité professionnelle téléchargée avant le <strong>{minDate}</strong> depuis <a href=\"{url}\" target=\"_blank\" rel=\"noopener noreferrer\">mesdroitssociaux.gouv.fr</a>",
      "expected-default": "Ajoutez un justificatif d'activité professionnelle depuis <a href=\"{url}\" target=\"_blank\" rel=\"noopener noreferrer\">mesdroitssociaux.gouv.fr</a>"
    },
    "tax-errors": {
      "multiple-title": "Des erreurs sont détectées sur le document",
      "declarative-title": "L'avis de situation déclarative n'est pas accepté",
      "classification-title": "Ce document n'est pas un avis d'impôt",
      "pages-title": "Il manque des pages à votre avis d'impôt",
      "old-year-title": "Cet avis d'impôt est trop ancien",
      "year-title": "L'année de cet avis d'impôt ne correspond pas à l'année attendue",
      "names-title-tenant": "Le nom {name} sur l'avis d'impôt ne correspond pas au vôtre",
      "names-title-other": "Le nom {name} sur l'avis d'impôt ne correspond pas à celui de la personne concernée",
      "names-title": "Le nom sur l'avis d'impôt ne correspond pas à celui du dossier",
      "unreadable-title": "L'avis d'impôt est illisible",
      "unreadable-bullet": "Les informations de l'avis déposé sont floues ou corrompues",
      "missing-year-bullet": "Aucun avis ne correspond à l'année de revenus attendue",
      "old-year-bullet": "Un avis déposé est antérieur à la période acceptée",
      "unknown-title": "Votre avis d'impôt n'a pas pu être validé",
      "declarative-bullet": "Document déposé : <strong>avis de situation déclarative</strong> à l'impôt sur le revenu",
      "classification-bullet": "Document non reconnu comme un avis d'impôt",
      "single-page-bullet": "Avis d'impôt déposé avec une seule page",
      "pages-bullet": "Avis d'impôt incomplet (pages manquantes)",
      "year-bullet": "L'année de l'avis d'impôt n'a pas pu être validée",
      "year-with-value-bullet": "Avis d'impôt <strong>{taxYear}</strong> sur les revenus de <strong>{incomeYear}</strong>",
      "names-bullet": "Le nom sur l'avis d'impôt n'a pas pu être associé à celui du dossier",
      "named-bullet": "Avis d'impôt au nom de <strong>{name}</strong> différent de celui du dossier",
      "unknown-bullet": "La vérification automatique de cet avis d'impôt n'a pas abouti",
      "notice-label": "un avis d'impôt {taxYear} sur les revenus de {incomeYear}",
      "with-pages": "{document} avec toutes ses pages",
      "or": " ou ",
      "expected-name": " au nom de {name}",
      "expected": "Ajoutez <strong>{document}{name}</strong>, à télécharger sur <a href=\"https://www.impots.gouv.fr\" target=\"_blank\" rel=\"noopener noreferrer\">impots.gouv.fr<span class=\"fr-sr-only\"> (nouvelle fenêtre)</span></a>."
    },
    "identity-errors": {
      "multiple-title": "Des erreurs sont détectées sur le document",
      "unknown-title": "Le document n'a pas pu être validé",
      "unknown-bullet": "La vérification automatique du document n'a pas abouti",
      "identity-card": {
        "classification-title": "Ce document n'est pas reconnu comme une carte d'identité",
        "classification-bullet": "Document <strong>non reconnu</strong> comme une carte d'identité",
        "expiration-title": "Cette carte d'identité est expirée",
        "expiration-bullet": "Carte valable jusqu'au <strong>{date}</strong>",
        "names-default": "Le nom sur la carte d'identité ne correspond pas à celui du dossier",
        "names-title": {
          "tenant": "Le nom {name} sur la carte d'identité ne correspond pas au vôtre",
          "couple": "Le nom {name} sur la carte d'identité ne correspond pas à celui de votre conjoint",
          "guarantor": "Le nom {name} sur la carte d'identité ne correspond pas à celui de votre garant",
          "couple-guarantor": "Le nom {name} sur la carte d'identité ne correspond pas à celui de son garant",
          "third-party": "Le nom {name} sur la carte d'identité ne correspond pas à celui de la personne concernée"
        },
        "names-bullet": {
          "tenant": "Carte d'identité au nom de <strong>{name}</strong>. Votre dossier est au nom de <strong>{expectedName}</strong>.",
          "couple": "Carte d'identité au nom de <strong>{name}</strong>. Le dossier de votre conjoint est au nom de <strong>{expectedName}</strong>.",
          "guarantor": "Carte d'identité au nom de <strong>{name}</strong>. Le dossier de votre garant est au nom de <strong>{expectedName}</strong>.",
          "couple-guarantor": "Carte d'identité au nom de <strong>{name}</strong>. Le dossier de son garant est au nom de <strong>{expectedName}</strong>.",
          "third-party": "Carte d'identité au nom de <strong>{name}</strong>. Le dossier est au nom de <strong>{expectedName}</strong>."
        },
        "expected-classification": {
          "tenant": "Ajoutez votre <strong>carte d'identité en cours de validité</strong>, <strong>recto et verso</strong>",
          "couple": "Ajoutez la <strong>carte d'identité</strong> de votre conjoint, <strong>en cours de validité</strong>, <strong>recto et verso</strong>",
          "guarantor": "Ajoutez la <strong>carte d'identité</strong> de votre garant, <strong>en cours de validité</strong>, <strong>recto et verso</strong>",
          "couple-guarantor": "Ajoutez la <strong>carte d'identité</strong> de son garant, <strong>en cours de validité</strong>, <strong>recto et verso</strong>",
          "third-party": "Ajoutez une <strong>carte d'identité en cours de validité</strong>, <strong>recto et verso</strong>"
        },
        "expected-expiration": {
          "tenant": "Ajoutez votre <strong>carte d'identité en cours de validité</strong>, <strong>recto et verso</strong>",
          "couple": "Ajoutez la <strong>carte d'identité</strong> de votre conjoint, <strong>en cours de validité</strong>, <strong>recto et verso</strong>",
          "guarantor": "Ajoutez la <strong>carte d'identité</strong> de votre garant, <strong>en cours de validité</strong>, <strong>recto et verso</strong>",
          "couple-guarantor": "Ajoutez la <strong>carte d'identité</strong> de son garant, <strong>en cours de validité</strong>, <strong>recto et verso</strong>",
          "third-party": "Ajoutez une <strong>carte d'identité en cours de validité</strong>, <strong>recto et verso</strong>"
        },
        "expected-names": {
          "tenant": "Ajoutez votre <strong>carte d'identité</strong> au nom de <strong>{name}</strong>",
          "couple": "Ajoutez la <strong>carte d'identité</strong> de votre conjoint, au nom de <strong>{name}</strong>",
          "guarantor": "Ajoutez la <strong>carte d'identité</strong> de votre garant, au nom de <strong>{name}</strong>",
          "couple-guarantor": "Ajoutez la <strong>carte d'identité</strong> de son garant, au nom de <strong>{name}</strong>",
          "third-party": "Ajoutez la <strong>carte d'identité</strong> au nom de <strong>{name}</strong>"
        },
        "expected-multiple": {
          "tenant": "Ajoutez votre <strong>carte d'identité en cours de validité</strong> au nom de <strong>{name}</strong>, <strong>recto et verso</strong>",
          "couple": "Ajoutez la <strong>carte d'identité</strong> de votre conjoint, <strong>en cours de validité</strong>, au nom de <strong>{name}</strong>, <strong>recto et verso</strong>",
          "guarantor": "Ajoutez la <strong>carte d'identité</strong> de votre garant, <strong>en cours de validité</strong>, au nom de <strong>{name}</strong>, <strong>recto et verso</strong>",
          "couple-guarantor": "Ajoutez la <strong>carte d'identité</strong> de son garant, <strong>en cours de validité</strong>, au nom de <strong>{name}</strong>, <strong>recto et verso</strong>",
          "third-party": "Ajoutez la <strong>carte d'identité en cours de validité</strong> au nom de <strong>{name}</strong>, <strong>recto et verso</strong>"
        }
      },
      "passport": {
        "classification-title": "Ce document n'est pas reconnu comme un passeport",
        "classification-bullet": "Document <strong>non reconnu</strong> comme un passeport",
        "expiration-title": "Ce passeport est expiré",
        "expiration-bullet": "Passeport valable jusqu'au <strong>{date}</strong>",
        "names-default": "Le nom sur le passeport ne correspond pas à celui du dossier",
        "names-title": {
          "tenant": "Le nom {name} sur le passeport ne correspond pas au vôtre",
          "couple": "Le nom {name} sur le passeport ne correspond pas à celui de votre conjoint",
          "guarantor": "Le nom {name} sur le passeport ne correspond pas à celui de votre garant",
          "couple-guarantor": "Le nom {name} sur le passeport ne correspond pas à celui de son garant",
          "third-party": "Le nom {name} sur le passeport ne correspond pas à celui de la personne concernée"
        },
        "names-bullet": {
          "tenant": "Passeport au nom de <strong>{name}</strong>. Votre dossier est au nom de <strong>{expectedName}</strong>.",
          "couple": "Passeport au nom de <strong>{name}</strong>. Le dossier de votre conjoint est au nom de <strong>{expectedName}</strong>.",
          "guarantor": "Passeport au nom de <strong>{name}</strong>. Le dossier de votre garant est au nom de <strong>{expectedName}</strong>.",
          "couple-guarantor": "Passeport au nom de <strong>{name}</strong>. Le dossier de son garant est au nom de <strong>{expectedName}</strong>.",
          "third-party": "Passeport au nom de <strong>{name}</strong>. Le dossier est au nom de <strong>{expectedName}</strong>."
        },
        "expected-classification": {
          "tenant": "Ajoutez votre <strong>passeport en cours de validité</strong>, la double page avec votre photo et votre signature",
          "couple": "Ajoutez le <strong>passeport</strong> de votre conjoint, <strong>en cours de validité</strong>, la double page avec sa photo et sa signature",
          "guarantor": "Ajoutez le <strong>passeport</strong> de votre garant, <strong>en cours de validité</strong>, la double page avec sa photo et sa signature",
          "couple-guarantor": "Ajoutez le <strong>passeport</strong> de son garant, <strong>en cours de validité</strong>, la double page avec sa photo et sa signature",
          "third-party": "Ajoutez un <strong>passeport en cours de validité</strong>, la double page avec la photo et la signature"
        },
        "expected-expiration": {
          "tenant": "Ajoutez votre <strong>passeport en cours de validité</strong>",
          "couple": "Ajoutez le <strong>passeport</strong> de votre conjoint, <strong>en cours de validité</strong>",
          "guarantor": "Ajoutez le <strong>passeport</strong> de votre garant, <strong>en cours de validité</strong>",
          "couple-guarantor": "Ajoutez le <strong>passeport</strong> de son garant, <strong>en cours de validité</strong>",
          "third-party": "Ajoutez un <strong>passeport en cours de validité</strong>"
        },
        "expected-names": {
          "tenant": "Ajoutez votre <strong>passeport</strong> au nom de <strong>{name}</strong>",
          "couple": "Ajoutez le <strong>passeport</strong> de votre conjoint, au nom de <strong>{name}</strong>",
          "guarantor": "Ajoutez le <strong>passeport</strong> de votre garant, au nom de <strong>{name}</strong>",
          "couple-guarantor": "Ajoutez le <strong>passeport</strong> de son garant, au nom de <strong>{name}</strong>",
          "third-party": "Ajoutez le <strong>passeport</strong> au nom de <strong>{name}</strong>"
        },
        "expected-multiple": {
          "tenant": "Ajoutez votre <strong>passeport en cours de validité</strong> au nom de <strong>{name}</strong>",
          "couple": "Ajoutez le <strong>passeport</strong> de votre conjoint, <strong>en cours de validité</strong>, au nom de <strong>{name}</strong>",
          "guarantor": "Ajoutez le <strong>passeport</strong> de votre garant, <strong>en cours de validité</strong>, au nom de <strong>{name}</strong>",
          "couple-guarantor": "Ajoutez le <strong>passeport</strong> de son garant, <strong>en cours de validité</strong>, au nom de <strong>{name}</strong>",
          "third-party": "Ajoutez le <strong>passeport en cours de validité</strong> au nom de <strong>{name}</strong>"
        }
      }
    }
  }
}
</i18n>
