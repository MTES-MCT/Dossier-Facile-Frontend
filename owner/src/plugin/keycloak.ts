import Keycloak, { type KeycloakConfig } from 'keycloak-js'
import { keycloakLocale } from 'df-shared-next/src/services/KeycloakLocaleService'

const OWNER_URL = import.meta.env.VITE_OWNER_URL

const options: KeycloakConfig = {
  url: import.meta.env.VITE_SSO_ENDPOINT?.toString() || 'http://localhost:8080/auth',
  realm: import.meta.env.VITE_SSO_REALM?.toString() || 'dossier-facile-owner',
  clientId: import.meta.env.VITE_SSO_CLIENT_ID?.toString() || 'dossier-facile-vue-owner'
}

const keycloak = new Keycloak(options)

export function loginWithFranceConnect(lang: string) {
  return keycloak.login({
    idpHint: 'oidc',
    redirectUri: `${OWNER_URL}/home`,
    locale: keycloakLocale(lang)
  })
}

export default keycloak
