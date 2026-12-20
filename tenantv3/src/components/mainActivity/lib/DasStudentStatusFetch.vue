<template>
  <div v-if="visible" class="fr-mb-3w" data-testid="das-student-status-fetch">
    <div
      v-if="state === 'success' && result"
      class="fr-callout das-student-status-callout das-student-status-callout--success"
      data-testid="das-student-status-success"
    >
      <h3 class="fr-callout__title fr-h5">{{ t('success.title') }}</h3>
      <div class="fr-callout__text">
        <p class="fr-mb-3w">{{ t('success.check') }}</p>
        <p class="fr-mb-3w">{{ t('success.must-mention') }}</p>
        <ul class="fr-mb-3w">
          <li>
            {{ t('success.name') }} <strong>{{ result.holderName }}</strong>
          </li>
          <template v-if="result.admissions.length === 1">
            <li>
              {{ t('success.establishment') }}
              <strong>{{ establishmentName(result.admissions[0]) }}</strong>
            </li>
            <li>
              {{ t('success.school-year') }} <strong>{{ period(result.admissions[0]) }}</strong>
            </li>
            <li>
              {{ t('success.status') }} <strong>{{ statusLabel(result.admissions[0]) }}</strong>
            </li>
          </template>
          <li v-else>
            {{ t('success.enrolments') }}
            <ul>
              <li v-for="(admission, index) in result.admissions" :key="index">
                <strong>{{ establishmentName(admission) }}</strong
                >{{ t('success.enrolment-detail', { period: period(admission), status: statusLabel(admission) }) }}
              </li>
            </ul>
          </li>
        </ul>
        <p class="fr-mb-0">{{ t('success.incorrect') }}</p>
      </div>
    </div>

    <div
      v-else-if="state === 'error'"
      class="fr-callout das-student-status-callout"
      :class="errorKey === 'not-found' ? 'das-student-status-callout--warning' : 'das-student-status-callout--error'"
      role="alert"
      data-testid="das-student-status-error"
    >
      <h3 class="fr-callout__title fr-h5">{{ t(`errors.${errorKey}.title`) }}</h3>
      <div class="fr-callout__text">
        <p>{{ t(`errors.${errorKey}.text`) }}</p>
        <p :class="{ 'fr-mb-0': !retryLabel }">
          <strong>{{ t('errors.what-to-do') }}</strong> {{ t(`errors.${errorKey}.action`) }}
        </p>
      </div>
      <button
        v-if="retryLabel"
        type="button"
        class="fr-btn fr-btn--secondary fr-btn--icon-left fr-icon-refresh-line"
        data-testid="das-student-status-retry"
        @click="startFranceConnect"
      >
        {{ retryLabel }}
      </button>
    </div>

    <template v-else>
      <div class="fr-callout das-student-status-callout">
        <p class="fr-badge fr-badge--sm fr-badge--info">{{ t('recommended') }}</p>
        <h3 class="fr-callout__title fr-h5 fr-mt-1w">{{ t('title') }}</h3>
        <p class="fr-callout__text">{{ t('text') }}</p>
        <button
          type="button"
          class="fr-btn fr-btn--icon-left fr-icon-download-line"
          :disabled="state === 'loading'"
          data-testid="das-student-status-button"
          @click="startFranceConnect"
        >
          {{ state === 'loading' ? t('loading') : t('button') }}
        </button>
        <output v-if="state === 'loading'" class="fr-sr-only">{{ t('loading') }}</output>
      </div>
      <div class="das-student-status-separator fr-mt-3w" aria-hidden="true">
        <div class="das-student-status-separator__line"></div>
        <p class="das-student-status-separator__text">{{ t('or') }}</p>
        <div class="das-student-status-separator__line"></div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import { keycloak } from '@/plugin/keycloak'
import { RegisterService } from '@/services/RegisterService'
import { useTenantStore } from '@/stores/tenant-store'
import type { DasStudentStatusSummary } from 'df-shared-next/src/models/DfDocument'
import type { DasStudentAdmission, DasStudentStatusFetchResult } from './dasStudentStatus'

// "Statut étudiant à la source": re-login through FranceConnect to get a fresh token (it lives about 60 s),
// then ask the backend to fetch the MESR student status and store it on the STUDENT document.
const QUERY_FLAG = 'dasStudentStatus'
// Keycloak client scope: FranceConnect is asked for the MESR data here only, never on a plain login
const DAS_STUDENT_SCOPE = 'das-student'
type State = 'idle' | 'loading' | 'success' | 'error'
type ErrorKey = 'not-eligible' | 'not-found' | 'franceconnect' | 'timeout' | 'generic'

const props = defineProps<{
  // Statement already stored on the PROFESSIONAL document being edited
  dasStudentStatus?: DasStudentStatusSummary
}>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useTenantStore()

const state = ref<State>('idle')
const errorKey = ref<ErrorKey>('generic')
const result = ref<DasStudentStatusFetchResult>()

// The API computes eligibility (feature flag, FranceConnect, own ALONE application), so the fetch
// block only shows when the call would succeed. A stored statement is a row of the file list,
// where the tenant views or removes it, so the fetch block stays hidden.
const visible = computed(() => {
  if (state.value === 'success' || state.value === 'error') return true
  return !props.dasStudentStatus && store.user.dasStudentStatusEligible === true
})

const retryLabel = computed(() => {
  switch (errorKey.value) {
    case 'generic':
      return t('retry')
    case 'timeout':
    case 'franceconnect':
      return t('relaunch')
    default:
      return undefined
  }
})

// The statement may also go when the tenant declares another situation
watch(
  () => props.dasStudentStatus,
  (statement) => {
    if (!statement && state.value === 'success') {
      state.value = 'idle'
      result.value = undefined
    }
  }
)

function startFranceConnect() {
  // prompt=login forces Keycloak to go through FranceConnect again even if the SSO session is
  // still valid. Without it, Keycloak answers from its session and the stored FC token stays stale.
  keycloak.login({
    idpHint: 'oidc',
    prompt: 'login',
    scope: DAS_STUDENT_SCOPE,
    redirectUri: `${import.meta.env.VITE_FULL_TENANT_URL}${route.path}?${QUERY_FLAG}=1`
  })
}

function toErrorKey(error: unknown): ErrorKey {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined
  switch (status) {
    case 403:
      return 'not-eligible'
    case 404:
    case 422:
      return 'not-found'
    // FranceConnect token missing or expired, which is also what happens when the user cancels FranceConnect
    case 409:
      return 'franceconnect'
    case 504:
      return 'timeout'
    default:
      return 'generic'
  }
}

async function fetchDasStudentStatus() {
  state.value = 'loading'
  try {
    const response = await RegisterService.fetchDasStudentStatus()
    store.loadUserCommit(response.data.tenant)
    result.value = response.data
    state.value = 'success'
  } catch (error) {
    errorKey.value = toErrorKey(error)
    state.value = 'error'
  }
}

function formatDate(isoDate: string) {
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
}

// The MESR may send both dates, one of them or none
function period({ startDate, endDate }: DasStudentAdmission) {
  if (startDate && endDate) {
    return t('success.period', { start: formatDate(startDate), end: formatDate(endDate) })
  }
  if (startDate) return t('success.period-from', { start: formatDate(startDate) })
  if (endDate) return t('success.period-until', { end: formatDate(endDate) })
  return t('success.dates-unknown')
}

function establishmentName(admission: DasStudentAdmission) {
  return admission.establishmentName || t('success.establishment-unknown')
}

function statusLabel(admission: DasStudentAdmission) {
  return t(`success.statuses.${admission.status}`)
}

onMounted(() => {
  if (route.query[QUERY_FLAG] !== '1') return
  const query = { ...route.query }
  delete query[QUERY_FLAG]
  router.replace({ path: route.path, query })
  if (store.user.dasStudentStatusEligible === true) void fetchDasStudentStatus()
})
</script>

<style scoped>
.das-student-status-callout--success {
  background-color: var(--success-975-75);
  box-shadow: inset 0.25rem 0 0 0 var(--border-plain-success);
}

.das-student-status-callout--warning {
  background-color: var(--warning-975-75);
  box-shadow: inset 0.25rem 0 0 0 var(--border-plain-warning);
}

.das-student-status-callout--error {
  background-color: var(--error-975-75);
  box-shadow: inset 0.25rem 0 0 0 var(--border-plain-error);
}

.das-student-status-separator {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.das-student-status-separator__line {
  flex: 1;
  height: 1px;
  background-color: var(--border-default-grey);
}

.das-student-status-separator__text {
  margin: 0;
  font-weight: 700;
  font-size: 1.125rem;
  line-height: 1.75rem;
  color: var(--text-default-grey);
}
</style>

<i18n>
{
  "en": {
    "recommended": "Recommended",
    "title": "Retrieve your student certificate automatically",
    "text": "With FranceConnect, DossierFacile can retrieve your higher education enrolment. This certificate replaces any other document.",
    "button": "Retrieve via FranceConnect",
    "loading": "Retrieving your student status…",
    "or": "OR",
    "retry": "Try again",
    "relaunch": "Relaunch the request",
    "success": {
      "title": "Student status statement generated",
      "check": "Check that the statement matches your current situation before continuing. It will be added to your file.",
      "must-mention": "The statement must mention:",
      "name": "Your name:",
      "establishment": "The name of the establishment:",
      "school-year": "The current or forthcoming school year:",
      "status": "Enrolment status:",
      "enrolments": "Your enrolments:",
      "enrolment-detail": ", {period} ({status})",
      "period": "from {start} to {end}",
      "period-from": "from {start}",
      "period-until": "until {end}",
      "dates-unknown": "dates not provided",
      "establishment-unknown": "establishment not provided",
      "statuses": {
        "ENROLLED": "enrolled",
        "ADMITTED": "admitted, enrolment not finalised",
        "UNKNOWN": "status not provided"
      },
      "incorrect": "Is any information missing or incorrect? Add another document below."
    },
    "errors": {
      "what-to-do": "What to do?",
      "not-found": {
        "title": "Information not found",
        "text": "We found no enrolment in your name.",
        "action": "Add your document below."
      },
      "generic": {
        "title": "Service temporarily unavailable",
        "text": "A technical error prevents us from retrieving your information.",
        "action": "Try again in a few minutes, or add your document below."
      },
      "timeout": {
        "title": "Response time exceeded",
        "text": "Retrieving your information took too long. The request was interrupted.",
        "action": "Relaunch the request. If the problem persists, add your document below."
      },
      "franceconnect": {
        "title": "FranceConnect connection interrupted",
        "text": "Your FranceConnect connection did not complete or expired before we could retrieve your information.",
        "action": "Relaunch the request, or add your document below."
      },
      "not-eligible": {
        "title": "Retrieval unavailable",
        "text": "Automatic retrieval is not available for your file.",
        "action": "Add your document below."
      }
    }
  },
  "fr": {
    "recommended": "Recommandé",
    "title": "Récupérez votre justificatif étudiant automatiquement",
    "text": "Avec FranceConnect, DossierFacile peut récupérer votre inscription dans l'enseignement supérieur. Ce justificatif remplace tout autre document.",
    "button": "Récupérer via FranceConnect",
    "loading": "Récupération de votre statut étudiant…",
    "or": "OU",
    "retry": "Réessayer",
    "relaunch": "Relancer la demande",
    "success": {
      "title": "Relevé de statut étudiant généré",
      "check": "Vérifiez que le relevé correspond bien à votre situation actuelle avant de continuer. Il sera ajouté à votre dossier.",
      "must-mention": "Le relevé doit mentionner :",
      "name": "Votre nom :",
      "establishment": "Le nom de l’établissement :",
      "school-year": "L’année scolaire en cours ou à venir :",
      "status": "Statut d’inscription :",
      "enrolments": "Vos inscriptions :",
      "enrolment-detail": ", {period} ({status})",
      "period": "du {start} au {end}",
      "period-from": "à partir du {start}",
      "period-until": "jusqu’au {end}",
      "dates-unknown": "dates non transmises",
      "establishment-unknown": "établissement non transmis",
      "statuses": {
        "ENROLLED": "inscrit",
        "ADMITTED": "admis, inscription non finalisée",
        "UNKNOWN": "statut non transmis"
      },
      "incorrect": "Une information manque ou est incorrecte ? Complétez avec un autre justificatif ci-dessous."
    },
    "errors": {
      "what-to-do": "Que faire ?",
      "not-found": {
        "title": "Informations introuvables",
        "text": "Nous n'avons trouvé aucune inscription à votre nom.",
        "action": "Ajoutez votre justificatif ci-dessous."
      },
      "generic": {
        "title": "Service momentanément indisponible",
        "text": "Une erreur technique nous empêche de récupérer vos informations.",
        "action": "Réessayez dans quelques minutes, ou ajoutez votre justificatif ci-dessous."
      },
      "timeout": {
        "title": "Délai de réponse dépassé",
        "text": "La récupération de vos informations a pris trop de temps. La demande a été interrompue.",
        "action": "Relancez la demande. Si le problème persiste, ajoutez votre justificatif ci-dessous."
      },
      "franceconnect": {
        "title": "Connexion FranceConnect interrompue",
        "text": "Votre connexion FranceConnect n'a pas abouti ou a expiré avant la récupération de vos informations.",
        "action": "Relancez la demande, ou ajoutez votre justificatif ci-dessous."
      },
      "not-eligible": {
        "title": "Récupération indisponible",
        "text": "La récupération automatique n'est pas disponible pour votre dossier.",
        "action": "Ajoutez votre justificatif ci-dessous."
      }
    }
  }
}
</i18n>
