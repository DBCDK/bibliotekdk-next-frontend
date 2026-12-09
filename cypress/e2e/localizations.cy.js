// TODO: Skipped until the stories mock holdings.publicLibraries, which the localizations now use
describe.skip("Localizations", () => {
  function openLocalizationsFlow() {
    cy.contains("a", "Se hvor den er hjemme", { timeout: 15000 })
      .should("be.visible")
      .click();
  }

  it("Show error message when temporarily closed", () => {
    cy.visit("/iframe.html?id=localizations-base--localizations-base-flow");
    cy.contains("Localizations", { timeout: 15000 }).should("exist");
    openLocalizationsFlow();

    cy.contains("Se hvor materialet er på hylden");

    cy.get("[id=LocalizationsBase__search]").type("rap");
    cy.contains("BalleRipRapRup", { timeout: 10000 }).click();
    cy.contains("Ripper Bib", { timeout: 10000 }).click();

    cy.contains(
      "OBS: Biblioteket modtager ikke bestillinger fra bibliotek.dk."
    );

    // link to openinghours
    cy.contains("Se bibliotekets åbningstider");
  });

  it("Show holdings with different statuses", () => {
    cy.visit("/iframe.html?id=localizations-base--localizations-base-flow");
    cy.contains("Localizations", { timeout: 15000 }).should("exist");
    openLocalizationsFlow();

    cy.contains("Se hvor materialet er på hylden");

    cy.get("[id=LocalizationsBase__search]").type("rap");
    cy.contains("BalleRipRapRup", { timeout: 10000 }).click();

    const branches = [
      { name: "Ripper Bib", holdings: "2 på hylden" },
      { name: "Rapper Bib", holdings: "Ikke på hylden" },
      { name: "Rupper Bib", holdings: "Afdelingen har ikke materialet" },
      { name: "Bubber Bib", holdings: "På hylden, men udlånes ikke" },
      {
        name: "Bobber Bib",
        holdings: "1 på hylden, men udlånes kun til egne brugere",
      },
    ];

    // Iterér over branch-listen og valider hver entry
    branches.forEach((branch) => {
      cy.contains(branch.name)
        .parent() // Find parent container
        .contains(branch.holdings); // Check that holdings status is correct
    });
  });

  it("Show unlisted branch message", () => {
    cy.visit("/iframe.html?id=localizations-base--localizations-base-flow");
    cy.contains("Localizations", { timeout: 15000 }).should("exist");
    openLocalizationsFlow();

    cy.contains("Se hvor materialet er på hylden");

    cy.get("[id=LocalizationsBase__search]").type("test");
    cy.contains("Test Agency", { timeout: 10000 }).click();

    cy.contains("Ikke på hylden");
    cy.contains(
      "Materialet findes på Materiale hotel, hvor der ikke er publikumsadgang, og skal derfor bestilles."
    );
  });
});
