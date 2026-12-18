import type { DocumentOwnerKey } from '@/composables/useDocumentOwner'
import type { DocumentRule, NamesRuleData } from 'df-shared-next/src/models/DocumentRule'
import {
  BaseAnalysisErrorStrategy,
  escapeHtml,
  type TranslationFunction
} from './BaseAnalysisErrorStrategy'

export type AnalysedIdentityDocument = 'identity-card' | 'passport'
// "third-party": the tenant fills in the application for someone else
export type IdentityDocumentOwner = DocumentOwnerKey | 'third-party'
type IdentityErrorKind = 'classification' | 'names' | 'expiration' | 'unknown'

function getRuleKind(rule: DocumentRule): IdentityErrorKind {
  switch (rule.rule) {
    case 'R_DOCUMENT_IA_CLASSIFICATION':
      return 'classification'
    case 'R_FRENCH_IDENTITY_CARD_NAME_MATCH':
    case 'R_PASSPORT_NAME_MATCH':
      return 'names'
    case 'R_FRENCH_IDENTITY_CARD_EXPIRATION':
    case 'R_PASSPORT_EXPIRATION':
      return 'expiration'
    default:
      return 'unknown'
  }
}

export function getIdentityErrorKind(failedRules: DocumentRule[]): IdentityErrorKind | 'multiple' {
  return failedRules.length === 1 ? getRuleKind(failedRules[0]) : 'multiple'
}

export class IdentityAnalysisErrorStrategy extends BaseAnalysisErrorStrategy {
  constructor(
    private readonly documentType: AnalysedIdentityDocument,
    private readonly owner: IdentityDocumentOwner
  ) {
    super()
  }

  private key(name: string): string {
    return `identity-errors.${this.documentType}.${name}`
  }

  private ownerKey(name: string): string {
    return this.key(`${name}.${this.owner}`)
  }

  private getNamesData(rule?: DocumentRule): NamesRuleData | undefined {
    return rule?.ruleData?.type === 'R_NAMES' ? rule.ruleData : undefined
  }

  getHeaderTitle(failedRules: DocumentRule[], t: TranslationFunction): string {
    const kind = getIdentityErrorKind(failedRules)
    if (kind === 'multiple' || kind === 'unknown') return t(`identity-errors.${kind}-title`)
    if (kind === 'names') {
      const extractedName = this.getNamesData(failedRules[0])?.extractedNames[0]
      return extractedName
        ? t(this.ownerKey('names-title'), { name: this.formatExtractedName(extractedName) })
        : t(this.key('names-default'))
    }
    return t(this.key(`${kind}-title`))
  }

  getBulletText(rule: DocumentRule, t: TranslationFunction): string {
    switch (getRuleKind(rule)) {
      case 'classification':
        return t(this.key('classification-bullet'))
      case 'expiration':
        return rule.ruleData?.type === 'R_EXPIRATION'
          ? t(this.key('expiration-bullet'), { date: this.formatDate(rule.ruleData.extractedDate) })
          : t(this.key('expiration-title'))
      case 'names': {
        const data = this.getNamesData(rule)
        const extractedName = data?.extractedNames[0]
        return extractedName
          ? t(this.ownerKey('names-bullet'), {
              name: escapeHtml(this.formatExtractedName(extractedName)),
              expectedName: escapeHtml(this.formatExpectedName(data.expectedName))
            })
          : t(this.key('names-default'))
      }
      default:
        return t('identity-errors.unknown-bullet')
    }
  }

  override getBulletList(failedRules: DocumentRule[], t: TranslationFunction): string[] {
    return failedRules.map((rule) => this.getBulletText(rule, t))
  }

  getExpectedDocumentHtml(failedRules: DocumentRule[], t: TranslationFunction): string {
    const kinds = failedRules.map(getRuleKind)
    const namesData = this.getNamesData(failedRules.find((rule) => getRuleKind(rule) === 'names'))
    if (kinds.includes('classification')) return t(this.ownerKey('expected-classification'))
    if (!namesData) return t(this.ownerKey('expected-expiration'))
    return t(this.ownerKey(kinds.includes('expiration') ? 'expected-multiple' : 'expected-names'), {
      name: escapeHtml(this.formatExpectedName(namesData.expectedName))
    })
  }
}
