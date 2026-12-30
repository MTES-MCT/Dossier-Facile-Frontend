import { getOwnerUser, UserType } from "../../support/users";

describe("basic owner scenario", () => {
  const user = getOwnerUser();
  const propertyName = "Appartement 123";

  it("create a property", () => {
    cy.loginWithFCAndDeleteAccount(
      user.username,
      user.password,
      UserType.OWNER,
    );
    cy.ownerLoginWithFC(user.username, user.password);
    cy.rejectCookies();

    cy.get("button").contains("Ajouter une propriété").click();

    cy.get('input[name="name"]').type(propertyName).clickOnNext();

    cy.contains("Un appartement").click().clickOnNext();

    cy.get('input[name="address"]').type("42 rue de la paix").clickOnNext();

    cy.contains("Vide").click().clickOnNext();

    cy.get('input[name="living-space"]').type("30").clickOnNext();

    cy.get('input[name="rent"]').type("600");
    cy.get('input[name="charges"]').type("50").clickOnNext();

    // Manual DPE entry: a DPE number lookup would call the ADEME API, which is often down
    cy.contains("button", "Vous n'avez pas de numéro de DPE").click();
    cy.get("#noDPE").within(() => {
      cy.get('input[name="energy"]').type("210");
      cy.get('input[name="co2"]').type("6");
      cy.get('input[name="dpeDate"]').type("2024-01-15");
      cy.intercept("POST", "**/api/property").as("saveDpe");
      cy.contains("button", "Enregistrer").click();
    });
    cy.wait("@saveDpe").its("response.statusCode").should("eq", 200);

    cy.clickOnNext();

    cy.get('label[for="authorize"]').click().clickOnNext();

    cy.get("h2").contains("Mes propriétés").should("be.visible");

    cy.contains(propertyName).should("be.visible").click();
    cy.expectPath("/consulte-propriete");

    cy.contains("Partager ma propriété").click();
    cy.contains("Copier").click();
    cy.get("dialog[open] .fr-btn--close").click();
    cy.get("dialog[open]").should("not.exist");

    cy.intercept("DELETE", "**/property/*").as("deleteProperty");
    cy.contains("Supprimer ma propriété").click();
    cy.get("dialog[open]").contains("Valider").click();
    cy.wait("@deleteProperty").its("response.statusCode").should("eq", 200);
  });

  it("logs in with the FranceConnect button of the landing page", () => {
    cy.visit(Cypress.expose("ownerUrl"));
    cy.rejectCookies();
    cy.get("button.fr-connect").filter(":visible").first().click();
    cy.submitFCForm(user.username, user.password);

    cy.contains("Se déconnecter").should("be.visible");
  });

  it("should error on invalid password token", () => {
    cy.visit(Cypress.expose("ownerUrl") + "/modifier-mot-de-passe/bad_token");
    cy.rejectCookies();
    const password = "password1!";
    cy.get("#password").type(password);
    cy.get("#confirm-password").type(password);
    cy.contains("Valider").click();
    cy.contains(
      "Le lien a expiré, veuillez lancer la procédure de mot de passe oublié",
    );
  });
});
