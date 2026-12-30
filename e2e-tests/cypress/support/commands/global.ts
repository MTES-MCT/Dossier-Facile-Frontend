/// <reference types="cypress" />

import { terminalLog } from "../accessibility";
import { UserType } from "../users";

Cypress.Commands.add("loginWithFC", (username: string, password: string) => {
  cy.get("#social-oidc").click();
  cy.submitFCForm(username, password);
});

Cypress.Commands.add("submitFCForm", (username: string, password: string) => {
  cy.get("body").then(($body) => {
    const mainProviders = '[data-testid="main-providers"]';
    if ($body.find(mainProviders).length) {
      cy.get(mainProviders).find("button").first().click();
      cy.get("#login").clear().type(username);
      cy.get("#password").clear().type(password);
      cy.get("form").submit();
    }
  });

  cy.get("form").submit();
  cy.wait(100);
});

Cypress.Commands.add(
  "loginWithFCAndDeleteAccount",
  (username: string, passowrd: string, type: UserType) => {
    ignoreErrorsOnSsoPage();

    cy.visit(
      type === UserType.TENANT
        ? Cypress.expose("mainUrl")
        : Cypress.expose("ownerUrl")
    );
    cy.contains(
      type === UserType.TENANT ? "Espace locataire" : "Se connecter"
    ).click();
    cy.loginWithFC(username, passowrd);

    cy.intercept("DELETE", "**/deleteAccount").as("deleteAccount");

    if (type === UserType.TENANT) {
      // Account deletion lives on the settings page, reached through the "Mon compte" menu.
      cy.contains(".fr-nav__btn", "Mon compte").click();
      cy.contains(".fr-nav__link", "Paramètres du compte").click();
      cy.expectPath("/settings");
      // Scope to <main>: the confirmation modal holds a button with the same label.
      cy.contains("main button", "Supprimer mon compte").click();
    } else {
      cy.get(".fr-nav__btn").click();
      cy.get(".fr-nav__link")
        .contains("Supprimer mon compte")
        .click();
    }
    cy.get("#modal-delete-account")
      .find("button")
      .contains("Supprimer mon compte")
      .click();

    cy.wait("@deleteAccount").its("response.statusCode").should("eq", 200);
  }
);

Cypress.Commands.add("expectPath", (path: string) => {
  cy.location("pathname").should("contains", path);
});

// The next button is disabled while a file is uploading and while the document analysis report is
// being polled (up to 30s on residency steps). Clicking during that window is a no-op, so wait for
// the button to become actionable first.
const NEXT_BTN_TIMEOUT_MS = 40000;

Cypress.Commands.add("clickOnNext", () => {
  cy.get('[data-cy="next-btn"]', { timeout: NEXT_BTN_TIMEOUT_MS })
    .should("not.be.disabled")
    .and("not.have.attr", "aria-disabled", "true")
    .click();
});

Cypress.Commands.add("testAccessibility", () => {
  cy.wait(500);
  cy.injectAxe();
  cy.checkA11y(null, null, terminalLog);
});

Cypress.Commands.add("rejectCookies", () => {
  cy.contains("button", "Refuser tout").click();
});

Cypress.Commands.add('ValidateAloneFile', (email: string) => {
  cy.request({
    method: 'POST',
    url: `${Cypress.expose('boUrl')}/api/testing/tenant/${email}/validate`,
    failOnStatusCode: false
  }).then((response) => {
    expect(response.status).to.eq(200)
  })
})

Cypress.Commands.add('declineAloneFile', (email: string, messageBody: string, documentCategories: string[] = []) => {
  cy.request({
    method: 'POST',
    url: `${Cypress.expose('boUrl')}/api/testing/tenant/${email}/decline`,
    body: { messageBody, documentCategories },
    failOnStatusCode: false
  }).then((response) => {
    expect(response.status).to.eq(200)
  })
})

function ignoreErrorsOnSsoPage() {
  if (Cypress.expose("configName") === "local") {
    cy.origin("https://sso-preprod.dossierfacile.fr", () => {
      cy.on("uncaught:exception", (_) => {
        return false;
      });
    });
  }
}

export function getInputByLabel(label: string) {
  return cy
    .contains(label)
    .invoke("attr", "for")
    .then((id) => cy.get("#" + id));
}
