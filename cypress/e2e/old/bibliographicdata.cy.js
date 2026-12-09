/**
 * @file
 * Test functionality of bibliographic data
 */

describe("bibliographic data", () => {
  it("open edition - check contents", () => {
    cy.visit("/iframe.html?id=work-bibliographic-data--bib-data");
    // get first edition
    cy.get("[data-cy=accordion-item]").first().click();
    cy.get("[data-cy=edition-data-skabere]", { timeout: 10000 })
      .find("a")
      .should("have.attr", "href")
      .should("not.be.empty")
      .and("contain", "/find/simpel?q.all=");
    cy.get("[data-cy=link-references]").contains("Hent reference");

    cy.contains("Kopier link til udgave");
  });

  // TODO: Skipped until the story mocks holdings.publicLibraries, which the localizations link now uses
  it.skip("Full manifestation - check localizationlink", () => {
    cy.visit("/iframe.html?id=work-bibliographic-data--full-manifestation");

    cy.contains("Se hvor den er hjemme");
    cy.contains("Kopier link til udgave");
  });
});
