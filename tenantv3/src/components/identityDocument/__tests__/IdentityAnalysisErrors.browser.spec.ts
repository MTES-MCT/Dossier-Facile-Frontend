import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-vue'
import type { DocumentRule } from 'df-shared-next/src/models/DocumentRule'
import AnalysisErrorBlock from '../../analysis/AnalysisErrorBlock.vue'
import type { AnalysedIdentityDocument } from '../../analysis/strategies/IdentityAnalysisErrorStrategy'
import {
  classification,
  expired,
  identityErrorBlockOptions,
  nameMismatch
} from './identityAnalysisFixtures'

const cases: {
  documentType: AnalysedIdentityDocument
  id: string
  rules: DocumentRule[]
  title: string
  bullets: string[]
  expectedDocument: string
  guidance: string[]
}[] = [
  {
    documentType: 'identity-card',
    id: 'classification',
    rules: [classification],
    title: "Ce document n'est pas reconnu comme une carte d'identité",
    bullets: ["Document non reconnu comme une carte d'identité"],
    expectedDocument: "Ajoutez votre carte d'identité en cours de validité, recto et verso",
    guidance: [
      'Avant de redéposer',
      'Le recto et le verso doivent être visibles, en entier.',
      'La photo doit être nette, sans reflet.'
    ]
  },
  {
    documentType: 'identity-card',
    id: 'names',
    rules: [nameMismatch('identity-card')],
    title: "Le nom RECOBER Laura sur la carte d'identité ne correspond pas au vôtre",
    bullets: [
      "Carte d'identité au nom de RECOBER Laura. Votre dossier est au nom de Christophe Leconte."
    ],
    expectedDocument: "Ajoutez votre carte d'identité au nom de Christophe Leconte",
    guidance: [
      'Situations fréquentes',
      "Vous avez déposé la carte d'une autre personne (conjoint, garant) : déposez la vôtre ici.",
      "Il manque votre nom d'usage ou votre nom de naissance : ajoutez-le à votre dossier."
    ]
  },
  {
    documentType: 'identity-card',
    id: 'expiration',
    rules: [expired('identity-card')],
    title: "Cette carte d'identité est expirée",
    bullets: ["Carte valable jusqu'au 15/03/2024"],
    expectedDocument: "Ajoutez votre carte d'identité en cours de validité, recto et verso",
    guidance: [
      'Situation fréquente',
      'Votre carte est en cours de renouvellement : ajoutez le récépissé de votre demande avec cette carte, puis indiquez-le dans le champ ci-dessous.'
    ]
  },
  {
    documentType: 'identity-card',
    id: 'multiple',
    rules: [nameMismatch('identity-card'), expired('identity-card')],
    title: 'Des erreurs sont détectées sur le document',
    bullets: [
      "Carte d'identité au nom de RECOBER Laura. Votre dossier est au nom de Christophe Leconte.",
      "Carte valable jusqu'au 15/03/2024"
    ],
    expectedDocument:
      "Ajoutez votre carte d'identité en cours de validité au nom de Christophe Leconte, recto et verso",
    guidance: ['Vérifiez que la carte déposée est la vôtre.']
  },
  {
    documentType: 'passport',
    id: 'classification',
    rules: [classification],
    title: "Ce document n'est pas reconnu comme un passeport",
    bullets: ['Document non reconnu comme un passeport'],
    expectedDocument:
      'Ajoutez votre passeport en cours de validité, la double page avec votre photo et votre signature',
    guidance: [
      'Avant de redéposer',
      'La double page doit être visible en entier, avec les lignes de code en bas.',
      'La photo doit être nette, sans reflet.'
    ]
  },
  {
    documentType: 'passport',
    id: 'names',
    rules: [nameMismatch('passport')],
    title: 'Le nom RECOBER Laura sur le passeport ne correspond pas au vôtre',
    bullets: ['Passeport au nom de RECOBER Laura. Votre dossier est au nom de Christophe Leconte.'],
    expectedDocument: 'Ajoutez votre passeport au nom de Christophe Leconte',
    guidance: [
      'Situations fréquentes',
      "Vous avez déposé le passeport d'une autre personne (conjoint, garant) : déposez le vôtre ici.",
      "Il manque votre nom d'usage ou votre nom de naissance : ajoutez-le à votre dossier."
    ]
  },
  {
    documentType: 'passport',
    id: 'expiration',
    rules: [expired('passport')],
    title: 'Ce passeport est expiré',
    bullets: ["Passeport valable jusqu'au 15/03/2024"],
    expectedDocument: 'Ajoutez votre passeport en cours de validité',
    guidance: [
      'Situation fréquente',
      'Votre passeport est en cours de renouvellement : ajoutez le récépissé de votre demande avec ce passeport, puis indiquez-le dans le champ ci-dessous.'
    ]
  },
  {
    documentType: 'passport',
    id: 'multiple',
    rules: [nameMismatch('passport'), expired('passport')],
    title: 'Des erreurs sont détectées sur le document',
    bullets: [
      'Passeport au nom de RECOBER Laura. Votre dossier est au nom de Christophe Leconte.',
      "Passeport valable jusqu'au 15/03/2024"
    ],
    expectedDocument: 'Ajoutez votre passeport en cours de validité au nom de Christophe Leconte',
    guidance: ['Vérifiez que le passeport déposé est le vôtre.']
  }
]

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 }
]
type Viewport = (typeof viewports)[number]

async function expectNoA11yViolations(context: Element) {
  const { violations } = await axe.run(context, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }
  })
  expect(
    violations.map((violation) => `${violation.id}: ${violation.nodes.map((n) => n.target)}`)
  ).toEqual([])
}

function expectNoHorizontalOverflow(root: Element, selector: string, viewport: Viewport) {
  for (const element of root.querySelectorAll<HTMLElement>(selector)) {
    expect(element.scrollWidth, `${element.className}: no clipped content`).toBeLessThanOrEqual(
      element.clientWidth + 1
    )
    const box = element.getBoundingClientRect()
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.right).toBeLessThanOrEqual(viewport.width)
  }
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(viewport.width)
}

// Icons are downloaded from the Iconify API: give them time, without failing offline.
async function waitForIcons(root: Element) {
  const deadline = performance.now() + 2000
  const pending = () =>
    [...root.querySelectorAll('svg.vicon')].some((icon) => !icon.childElementCount)
  while (pending() && performance.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

async function takeFullScreenshot(root: Element, viewport: Viewport, path: string) {
  await document.fonts.ready
  await page.viewport(
    viewport.width,
    Math.max(viewport.height, document.documentElement.scrollHeight)
  )
  await waitForIcons(root)
  await page.screenshot({ element: root, path: `__screenshots__/${path}.png` })
  await page.viewport(viewport.width, viewport.height)
}

const textOf = (element?: Element | null) => element?.textContent?.replace(/\s+/g, ' ').trim()

let main: HTMLElement
beforeEach(() => {
  main = document.createElement('main')
  main.className = 'fr-container fr-py-3w'
  main.style.maxWidth = '50rem'
  main.innerHTML = '<h1 class="fr-h4">Votre pièce d’identité</h1>'
  document.body.append(main)
})
afterEach(() => main.remove())

for (const viewport of viewports) {
  describe(`identity document errors, ${viewport.name}`, () => {
    it.each(cases)(
      'shows the $id error of the $documentType',
      async ({ documentType, id, rules, title, bullets, expectedDocument, guidance }) => {
        await page.viewport(viewport.width, viewport.height)
        await render(AnalysisErrorBlock, {
          ...identityErrorBlockOptions(rules, documentType),
          container: main
        })

        const block = main.querySelector<HTMLElement>('.analysis-error-block')!
        await expect.element(block).toBeVisible()
        expect(block.getAttribute('role')).toBe('alert')
        const heading = main.querySelector('.analysis-error-header-title')!
        expect(heading.tagName).toBe('H2')
        expect(textOf(heading)).toBe(title)
        expect([...main.querySelectorAll('.analysis-error-bullets li')].map(textOf)).toEqual(
          bullets
        )
        expect(textOf(main.querySelector('.analysis-error-expected-text'))).toBe(expectedDocument)

        const box = main.querySelector<HTMLElement>('.identity-analysis-guidance')!
        await expect.element(box).toBeVisible()
        expect([...box.querySelectorAll('h3, li, p')].map(textOf)).toEqual(guidance)
        for (const item of box.querySelectorAll('li')) {
          expect(getComputedStyle(item).listStyleType).toBe('disc')
          expect(getComputedStyle(item, '::marker').content).toBe('normal')
        }
        expect(main.textContent).not.toContain('Technical backend message')

        expectNoHorizontalOverflow(
          main,
          '.analysis-error-header-title, .analysis-error-body, .identity-analysis-guidance, #explainText',
          viewport
        )
        await takeFullScreenshot(
          main,
          viewport,
          `identity-errors/${documentType}-${id}-${viewport.name}`
        )
        await expectNoA11yViolations(main)
      }
    )
  })
}
