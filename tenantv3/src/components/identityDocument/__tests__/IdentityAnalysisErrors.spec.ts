import { config, enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AnalysisErrorBlock from '../../analysis/AnalysisErrorBlock.vue'
import type {
  AnalysedIdentityDocument,
  IdentityDocumentOwner
} from '../../analysis/strategies/IdentityAnalysisErrorStrategy'
import {
  classification,
  expired,
  identityErrorBlockOptions,
  nameMismatch,
  rule
} from './identityAnalysisFixtures'

enableAutoUnmount(afterEach)
const originalMocks = { ...config.global.mocks }
beforeEach(() => {
  config.global.mocks = {}
})
afterEach(() => {
  config.global.mocks = originalMocks
  vi.restoreAllMocks()
})

function mountBlock(...args: Parameters<typeof identityErrorBlockOptions>) {
  const options = identityErrorBlockOptions(...args)
  return mount(AnalysisErrorBlock, {
    ...options,
    global: { ...options.global, stubs: { VIcon: true } }
  })
}

const documentTypes: AnalysedIdentityDocument[] = ['identity-card', 'passport']
const owners: IdentityDocumentOwner[] = [
  'tenant',
  'couple',
  'guarantor',
  'couple-guarantor',
  'third-party'
]

describe('identity analysis errors', () => {
  describe.each(documentTypes)('%s', (documentType) => {
    const errors = [
      [classification],
      [nameMismatch(documentType)],
      [expired(documentType)],
      [nameMismatch(documentType), expired(documentType)]
    ]

    it.each(owners.flatMap((owner) => ['fr', 'en'].map((locale) => ({ owner, locale }))))(
      'has every text for the $owner in $locale',
      ({ owner, locale }) => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        for (const rules of errors) {
          const text = mountBlock(rules, documentType, owner, { locale }).text()
          expect(text).not.toContain('identity-errors.')
          expect(text).not.toMatch(/[{}]/)
          if (owner === 'third-party' && locale === 'fr') {
            expect(text.split('OU')[0]).not.toMatch(/votre|vôtre/i)
          }
        }
        expect(warn.mock.calls.flat().filter((m) => String(m).includes('Not found'))).toEqual([])
      }
    )

    it('escapes the names read on the document', () => {
      const wrapper = mountBlock(
        [
          nameMismatch(documentType, [
            {
              firstNames: 'Laura',
              lastName: '<b class="injected">RECOBER</b>',
              preferredName: null
            }
          ])
        ],
        documentType
      )
      expect(wrapper.find('.injected').exists()).toBe(false)
      expect(wrapper.get('.analysis-error-header-title').text()).toContain('<b class="injected">')
      expect(wrapper.get('.analysis-error-bullets').text()).toContain('<b class="injected">')
    })

    it('stays understandable when no name could be read', () => {
      const wrapper = mountBlock([nameMismatch(documentType, [])], documentType)
      expect(wrapper.get('.analysis-error-header-title').text()).toContain(
        'ne correspond pas à celui du dossier'
      )
      expect(wrapper.text()).not.toContain('undefined')
    })
  })

  it('shows a generic error without guidance for a rule added later by the back end', () => {
    const wrapper = mountBlock([rule('R_NEW_RULE')], 'identity-card')
    expect(wrapper.get('.analysis-error-header-title').text()).toBe(
      "Le document n'a pas pu être validé"
    )
    expect(wrapper.find('.identity-analysis-guidance').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Technical backend message')
    expect(wrapper.find('textarea').exists()).toBe(true)
  })

  it.each([
    ['fr', 'expliquez pourquoi dans le champ ci-dessous'],
    ['en', 'explain the difference in the field below']
  ])('explains a name that cannot be edited in %s', (locale, instruction) => {
    const wrapper = mountBlock([nameMismatch('passport')], 'passport', 'tenant', {
      locale,
      nameFormRoute: null
    })
    expect(wrapper.get('.identity-analysis-guidance').text()).toContain(instruction)
    expect(wrapper.find('.identity-analysis-guidance a').exists()).toBe(false)
  })
})
