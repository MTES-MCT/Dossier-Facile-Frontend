import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-vue'
import { createI18n } from 'vue-i18n'
import axe from 'axe-core'
import { AxiosError, AxiosHeaders } from 'axios'
import DasStudentStatusFetch from '../mainActivity/lib/DasStudentStatusFetch.vue'

// Each case mounts the component in one visual state, with the real French texts and DSFR styles.
// The logic behind these states (eligibility, FranceConnect redirect, HTTP status mapping) is
// covered by DasStudentStatusFetch.spec.ts.

const { fetchMock, routeState } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  routeState: { path: '/etudes', query: {} as Record<string, string> }
}))

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ replace: vi.fn() })
}))
vi.mock('@/plugin/keycloak', () => ({ keycloak: { login: vi.fn() } }))
vi.mock('@/services/RegisterService', () => ({
  RegisterService: { fetchDasStudentStatus: fetchMock }
}))
vi.mock('@/stores/tenant-store', () => ({
  useTenantStore: () => ({ user: { dasStudentStatusEligible: true }, loadUserCommit: vi.fn() })
}))

function axiosError(status: number) {
  const headers = new AxiosHeaders()
  return new AxiosError('error', 'ERR', { headers }, null, {
    status,
    statusText: '',
    headers,
    config: { headers },
    data: {}
  })
}

const ENROLMENT = {
  establishmentName: 'Université de Bordeaux',
  startDate: '2026-09-01',
  endDate: '2027-08-31',
  status: 'ENROLLED'
}

type Case = {
  id: string
  // Answer of the backend on return from FranceConnect; none for the block shown before
  answer?: () => Promise<unknown>
  testId: string
  title: string
  texts: string[]
  button?: string
  disabled?: boolean
  background?: string
}

const cases: Case[] = [
  {
    id: 'idle',
    testId: 'das-student-status-fetch',
    title: 'Récupérez votre justificatif étudiant automatiquement',
    texts: ['Recommandé', 'Ce justificatif remplace tout autre document.', 'OU'],
    button: 'Récupérer via FranceConnect'
  },
  {
    id: 'loading',
    answer: () => new Promise(() => {}),
    testId: 'das-student-status-fetch',
    title: 'Récupérez votre justificatif étudiant automatiquement',
    texts: ['OU'],
    button: 'Récupération de votre statut étudiant…',
    disabled: true
  },
  {
    id: 'success-one',
    answer: () =>
      Promise.resolve({
        data: { tenant: {}, holderName: 'Camille DUPONT-MARTIN', admissions: [ENROLMENT] }
      }),
    testId: 'das-student-status-success',
    title: 'Relevé de statut étudiant généré',
    texts: [
      'Il sera ajouté à votre dossier.',
      'Le relevé doit mentionner :',
      'Votre nom : Camille DUPONT-MARTIN',
      'Le nom de l’établissement : Université de Bordeaux',
      'L’année scolaire en cours ou à venir : du 01/09/2026 au 31/08/2027',
      'Statut d’inscription : inscrit',
      'Complétez avec un autre justificatif ci-dessous.'
    ],
    background: '--success-975-75'
  },
  {
    id: 'success-several',
    answer: () =>
      Promise.resolve({
        data: {
          tenant: {},
          holderName: 'Camille DUPONT-MARTIN',
          admissions: [
            ENROLMENT,
            {
              establishmentName: 'Institut national des sciences appliquées de Lyon',
              status: 'ADMITTED'
            }
          ]
        }
      }),
    testId: 'das-student-status-success',
    title: 'Relevé de statut étudiant généré',
    texts: [
      'Vos inscriptions :',
      'Université de Bordeaux, du 01/09/2026 au 31/08/2027 (inscrit)',
      'Institut national des sciences appliquées de Lyon, dates non transmises (admis, inscription non finalisée)'
    ],
    background: '--success-975-75'
  },
  {
    id: 'success-partial-dates',
    answer: () =>
      Promise.resolve({
        data: {
          tenant: {},
          holderName: 'Camille DUPONT-MARTIN',
          admissions: [
            {
              establishmentName: 'Université de Bordeaux',
              startDate: '2026-09-01',
              status: 'ENROLLED'
            },
            {
              establishmentName: 'Institut national des sciences appliquées de Lyon',
              endDate: '2027-08-31',
              status: 'ADMITTED'
            }
          ]
        }
      }),
    testId: 'das-student-status-success',
    title: 'Relevé de statut étudiant généré',
    texts: [
      'Université de Bordeaux, à partir du 01/09/2026 (inscrit)',
      'Institut national des sciences appliquées de Lyon, jusqu’au 31/08/2027 (admis, inscription non finalisée)'
    ],
    background: '--success-975-75'
  },
  {
    id: 'not-found',
    answer: () => Promise.reject(axiosError(404)),
    testId: 'das-student-status-error',
    title: 'Informations introuvables',
    texts: [
      "Nous n'avons trouvé aucune inscription à votre nom.",
      'Que faire ? Ajoutez votre justificatif ci-dessous.'
    ],
    background: '--warning-975-75'
  },
  {
    id: 'generic',
    answer: () => Promise.reject(axiosError(500)),
    testId: 'das-student-status-error',
    title: 'Service momentanément indisponible',
    texts: ['Une erreur technique nous empêche de récupérer vos informations.'],
    button: 'Réessayer',
    background: '--error-975-75'
  },
  {
    id: 'timeout',
    answer: () => Promise.reject(axiosError(504)),
    testId: 'das-student-status-error',
    title: 'Délai de réponse dépassé',
    texts: ['La demande a été interrompue.', 'Que faire ? Relancez la demande.'],
    button: 'Relancer la demande',
    background: '--error-975-75'
  },
  {
    id: 'franceconnect',
    answer: () => Promise.reject(axiosError(409)),
    testId: 'das-student-status-error',
    title: 'Connexion FranceConnect interrompue',
    texts: ["Votre connexion FranceConnect n'a pas abouti"],
    button: 'Relancer la demande',
    background: '--error-975-75'
  },
  {
    id: 'not-eligible',
    answer: () => Promise.reject(axiosError(403)),
    testId: 'das-student-status-error',
    title: 'Récupération indisponible',
    texts: ["La récupération automatique n'est pas disponible pour votre dossier."],
    background: '--error-975-75'
  }
]

const normalize = (text?: string | null) => (text ?? '').replace(/\s+/g, ' ').trim()

// Resolves a DSFR color token the way the browser computes it, to compare with a computed style
function tokenColor(token: string) {
  const probe = document.createElement('div')
  probe.style.backgroundColor = `var(${token})`
  document.body.append(probe)
  const color = getComputedStyle(probe).backgroundColor
  probe.remove()
  return color
}

async function expectNoA11yViolations(context: Element) {
  const { violations } = await axe.run(context, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }
  })
  expect(
    violations.map((violation) => `${violation.id}: ${violation.nodes.map((n) => n.target)}`)
  ).toEqual([])
}

// A component test must not call the application API.
const xhrOpen = vi.spyOn(XMLHttpRequest.prototype, 'open')
const fetchSpy = vi.spyOn(window, 'fetch')
afterEach(() => {
  const urls = [
    ...xhrOpen.mock.calls.map(([, url]) => String(url)),
    ...fetchSpy.mock.calls.map(([input]) => (input instanceof Request ? input.url : String(input)))
  ]
  xhrOpen.mockClear()
  fetchSpy.mockClear()
  expect(urls.filter((url) => url.includes('/api/'))).toEqual([])
})

let main: HTMLElement
beforeEach(() => {
  // Headings of the studies step, above the component
  main = document.createElement('main')
  main.className = 'fr-container fr-py-3w'
  main.style.maxWidth = '50rem'
  main.innerHTML = '<h1 class="fr-h4">Votre activité</h1><h2 class="fr-h5">Études</h2>'
  document.body.append(main)
})
afterEach(() => {
  main.remove()
  fetchMock.mockReset()
  routeState.query = {}
})

for (const viewport of [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 }
]) {
  describe(`DAS student status fetch — ${viewport.name}`, () => {
    it.each(cases)(
      'renders $id',
      async ({ id, answer, testId, title, texts, button, disabled, background }) => {
        await page.viewport(viewport.width, viewport.height)
        expect(window.innerWidth).toBe(viewport.width)
        if (answer) {
          routeState.query = { dasStudentStatus: '1' }
          fetchMock.mockImplementation(answer)
        }
        await render(DasStudentStatusFetch, {
          props: {},
          container: main,
          global: {
            plugins: [createI18n({ legacy: false, locale: 'fr', fallbackLocale: 'fr' })]
          }
        })
        await document.fonts.ready

        const block = main.querySelector<HTMLElement>(`[data-testid="${testId}"]`)
        await expect.element(block).toBeVisible()

        const heading = main.querySelector<HTMLElement>('h3')!
        await expect.element(heading).toBeVisible()
        expect(normalize(heading.textContent)).toBe(title)
        for (const text of texts) {
          expect(normalize(main.textContent)).toContain(text)
        }

        const buttons = [...main.querySelectorAll<HTMLButtonElement>('button')]
        if (button) {
          expect(buttons.map((b) => normalize(b.textContent))).toEqual([button])
          await expect.element(buttons[0]).toBeVisible()
          expect(buttons[0].disabled).toBe(!!disabled)
        } else {
          expect(buttons).toEqual([])
        }

        const callout = main.querySelector<HTMLElement>('.das-student-status-callout')!
        if (testId === 'das-student-status-error') {
          expect(callout.getAttribute('role')).toBe('alert')
        } else {
          expect(callout.getAttribute('role')).toBeNull()
        }
        if (background) {
          expect(getComputedStyle(callout).backgroundColor).toBe(tokenColor(background))
        }
        if (id === 'loading') {
          expect(normalize(main.querySelector('[role="status"]')?.textContent)).toBe(
            'Récupération de votre statut étudiant…'
          )
        }

        const separator = main.querySelector<HTMLElement>('.das-student-status-separator')
        if (id === 'idle' || id === 'loading') {
          await expect.element(separator).toBeVisible()
          for (const line of main.querySelectorAll<HTMLElement>(
            '.das-student-status-separator__line'
          )) {
            expect(line.getBoundingClientRect().width).toBeGreaterThan(0)
          }
        } else {
          expect(separator).toBeNull()
        }

        for (const element of main.querySelectorAll<HTMLElement>(
          '.das-student-status-callout, .das-student-status-callout h3, .das-student-status-callout button, .das-student-status-callout li'
        )) {
          expect(element.scrollWidth, `${element.tagName}: no clipped content`).toBeLessThanOrEqual(
            element.clientWidth + 1
          )
          const box = element.getBoundingClientRect()
          expect(box.left).toBeGreaterThanOrEqual(0)
          expect(box.right).toBeLessThanOrEqual(viewport.width)
        }
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(viewport.width)

        await page.viewport(
          viewport.width,
          Math.max(viewport.height, document.documentElement.scrollHeight)
        )
        await page.screenshot({
          element: main,
          path: `__screenshots__/das-student-status/${viewport.name}-${id}.png`
        })
        await page.viewport(viewport.width, viewport.height)

        await expectNoA11yViolations(main)
      }
    )
  })
}
