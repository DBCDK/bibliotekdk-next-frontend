describe("Localizations", () => {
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
    cy.contains("Materialet findes et sted uden publikumsadgang.");
  });

  it("Show unlisted branch message when the material is restricted on the unlisted branch", () => {
    cy.visit("/iframe.html?id=localizations-base--localizations-base-flow");
    cy.contains("Localizations", { timeout: 15000 }).should("exist");
    openLocalizationsFlow();

    cy.contains("Restricted Agency", { timeout: 10000 }).click();

    cy.contains("Materialet findes et sted uden publikumsadgang.");
  });

  it("Hide unlisted branch message when a listed branch has the material on the shelf", () => {
    cy.visit("/iframe.html?id=localizations-base--localizations-base-flow");
    cy.contains("Localizations", { timeout: 15000 }).should("exist");
    openLocalizationsFlow();

    cy.get("[id=LocalizationsBase__search]").type("rap");
    cy.contains("BalleRipRapRup", { timeout: 10000 }).click();

    cy.contains("Ripper Bib", { timeout: 10000 })
      .parent()
      .contains("2 på hylden");
    cy.contains("uden publikumsadgang").should("not.exist");
  });

  it("Show a branch that holds the material as an agency with itself as branch", () => {
    cy.visit("/iframe.html?id=localizations-base--localizations-base-flow");
    cy.contains("Localizations", { timeout: 15000 }).should("exist");
    openLocalizationsFlow();

    cy.contains("Det Kgl. Bibliotek - materiale ikke til udlån", {
      timeout: 10000,
    }).click();
    cy.contains("På hylden").should("be.visible");
  });

  it("Show a branch that holds the material as an agency with itself and the branches under it", () => {
    cy.visit("/iframe.html?id=localizations-base--localizations-base-flow");
    cy.contains("Localizations", { timeout: 15000 }).should("exist");
    openLocalizationsFlow();

    cy.contains("Universitetsinstitutter - begrænset udlån", {
      timeout: 10000,
    }).click();
    cy.contains("KU Nordiske studier")
      .parents("ul")
      .contains("Universitetsinstitutter - begrænset udlån");
  });

  it("Show unknown status for branches when the agency status is unknown", () => {
    cy.visit("/iframe.html?id=localizations-base--localizations-base-flow");
    cy.contains("Localizations", { timeout: 15000 }).should("exist");
    openLocalizationsFlow();

    cy.contains("Duo without holdings FFUs", { timeout: 10000 }).click();
    cy.contains("Vi har ikke status for disse afdelinger").should("be.visible");
    cy.contains("Ying FFU").scrollIntoView().should("be.visible");
    cy.contains("Yang FFU").scrollIntoView().should("be.visible");
    cy.contains(/har ikke materialet/i).should("not.exist");
    cy.contains("Biblioteket har indkøbt").should("not.exist");
  });

  it("Show partial result when some agencies have not answered", () => {
    cy.visit("/iframe.html?id=localizations-base--localizations-base-flow");
    cy.contains("Localizations", { timeout: 15000 }).should("exist");
    openLocalizationsFlow();

    cy.contains("BalleRipRapRup", { timeout: 10000 })
      .parent()
      .contains("Hjemme på 3 afdelinger");
    cy.contains("Test Agency")
      .parent()
      .contains("Hjemme på én eller flere afdelinger");

    cy.contains("Grullinger").parent().should("not.contain", "Hjemme");
    cy.contains("Grullinger").click();
    cy.contains("Grull Ly", { timeout: 10000 })
      .parent()
      .contains("1 på hylden");
  });
});
