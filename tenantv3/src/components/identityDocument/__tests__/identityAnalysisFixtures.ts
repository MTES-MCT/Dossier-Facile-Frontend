import { h } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { DocumentRule, Name } from 'df-shared-next/src/models/DocumentRule'
import { SafeHtmlPlugin } from 'df-shared-next/src/services/SanitizeService'
import {
  IdentityAnalysisErrorStrategy,
  type AnalysedIdentityDocument,
  type IdentityDocumentOwner
} from '../../analysis/strategies/IdentityAnalysisErrorStrategy'
import IdentityAnalysisGuidance from '../lib/IdentityAnalysisGuidance.vue'

const RULE_PREFIX = { 'identity-card': 'R_FRENCH_IDENTITY_CARD', passport: 'R_PASSPORT' }

export function rule(rule: string, ruleData: DocumentRule['ruleData'] = null): DocumentRule {
  return { rule, ruleData, message: 'Technical backend message', level: 'CRITICAL' }
}
export const classification = rule('R_DOCUMENT_IA_CLASSIFICATION')

export const expectedName: Name = {
  firstNames: 'Christophe',
  lastName: 'Leconte',
  preferredName: null
}
export const extractedName: Name = { firstNames: 'Laura', lastName: 'RECOBER', preferredName: null }

export function nameMismatch(
  documentType: AnalysedIdentityDocument,
  extractedNames: Name[] = [extractedName]
): DocumentRule {
  return rule(`${RULE_PREFIX[documentType]}_NAME_MATCH`, {
    type: 'R_NAMES',
    expectedName,
    extractedNames
  })
}

export function expired(documentType: AnalysedIdentityDocument): DocumentRule {
  return rule(`${RULE_PREFIX[documentType]}_EXPIRATION`, {
    type: 'R_EXPIRATION',
    extractedDate: '2024-03-15'
  })
}

export function identityErrorBlockOptions(
  failedRules: DocumentRule[],
  documentType: AnalysedIdentityDocument,
  owner: IdentityDocumentOwner = 'tenant',
  {
    locale = 'fr',
    nameFormRoute = '/nom-locataire'
  }: { locale?: string; nameFormRoute?: string | null } = {}
) {
  return {
    props: {
      failedRules,
      headingLevel: 2 as const,
      strategy: new IdentityAnalysisErrorStrategy(documentType, owner)
    },
    slots: {
      guidance: ({ failedRules }: { failedRules: DocumentRule[] }) =>
        h(IdentityAnalysisGuidance, {
          failedRules,
          documentType,
          owner,
          nameFormRoute: nameFormRoute ?? undefined
        })
    },
    global: {
      plugins: [
        createI18n({ legacy: false, locale, fallbackLocale: 'fr', warnHtmlMessage: false }),
        SafeHtmlPlugin,
        createRouter({
          history: createMemoryHistory(),
          routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }]
        })
      ]
    }
  }
}
