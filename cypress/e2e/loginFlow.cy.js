const nextjsBaseUrl = Cypress.env("nextjsBaseUrl");
const fbiApiPath = Cypress.env("fbiApiPath");

function mockFfuLibrarySearch() {
  cy.fixture("librarySearchFfu.json").then((fixture) => {
    cy.intercept("POST", fbiApiPath, (req) => {
      if (req.body?.query?.includes("LibraryFragmentsSearch")) {
        req.reply(fixture);
      }
    });
  });
}

describe(`Different ways to open login modal with library that has borrowerCheck `, () => {
  //TODO fix with https://dbcjira.atlassian.net/browse/BIBDK2021-2027
  it("Plain login from login button in header", () => {
    cy.visit(nextjsBaseUrl);
    cy.consentAllowAll(); //allow cookies
    cy.get("[data-cy=header-link-login]").should("be.visible").click();
    cy.get("[data-cy=pickup-search-input]").should("be.visible").type("Val");
    cy.contains("Valby Bibliotek").click();
    cy.get("[data-cy=go-to-library-login]").should("be.visible");
  });

  it("Plain login from login button on profile page", () => {
    cy.visit(nextjsBaseUrl + "/profil");
    cy.consentAllowAll();
    cy.get("[data-cy=profile-layout-button-login]").click();
    cy.get("[data-cy=text-log-ind]").should("be.visible");
  });

  it("Retriever shows correct login modal", () => {
    cy.fixture("articlepublicdata.json").then((fixture) => {
      cy.intercept("POST", `${fbiApiPath}`, (req) => {
        if (req?.body?.variables?.workId === "work-of:870971-tsart:39160846") {
          req.reply(fixture);
        }
      });
    });
    cy.visit(
      `${nextjsBaseUrl}/retriever/en-artikel/work-of:870971-tsart:39160846/e842b5ee`,
    );
    cy.consentAllowAll();
    cy.get("[data-cy=article-prompt-button-log-ind]")
      .should("be.visible")
      .click();
    cy.get("[data-cy=text-log-ind]").should("be.visible");
    cy.get("[data-cy=pickup-search-input]").should("be.visible").type("Val");
    cy.contains("Valby Bibliotek").should("be.visible").click();
  });
  //bestil should open login modal directly --> test in reservation button
});

describe(`Different ways to open login modal with a (FFU) library that does NOT have borrowerCheck`, () => {
  it("Plain login from login button in header not supported & back button leads back to pick up branch search", () => {
    mockFfuLibrarySearch();
    cy.visit(nextjsBaseUrl);
    cy.consentAllowAll();
    cy.get("[data-cy=header-link-login]").should("be.visible").click();
    cy.get("[data-cy=pickup-search-input]")
      .should("be.visible")
      .type("Sankt Annæ");
    cy.get('[data-cy="text-Sankt Annæ Gymnasiebibliotek"]')
      .should("be.visible")
      .click();
    cy.get(
      '[data-cy="text-sankt-annæ-gymnasiebibliotek-login-kan-ikke-bruges-på-bibliotek.dk"]',
    ).should("be.visible");
    cy.get("[data-cy=button-tilbage]").should("be.visible").click();
    cy.get("[data-cy=pickup-search-input]").should("be.visible");
  });

  it("Retriever login not supported & back button leads back to pick up branch search", () => {
    mockFfuLibrarySearch();
    cy.fixture("articlepublicdata.json").then((fixture) => {
      cy.intercept("POST", `${fbiApiPath}`, (req) => {
        if (req?.body?.variables?.workId === "work-of:870971-tsart:39160846") {
          req.reply(fixture);
        }
      });
    });
    cy.visit(
      `${nextjsBaseUrl}/retriever/en-artikel/work-of:870971-tsart:39160846/e842b5ee`,
    );
    cy.consentAllowAll();
    cy.get("[data-cy=article-prompt-button-log-ind]")
      .should("be.visible")
      .click();
    cy.get("[data-cy=text-log-ind]").should("be.visible");
    cy.get("[data-cy=pickup-search-input]")
      .should("be.visible")
      .type("Sankt Annæ");
    cy.get('[data-cy="text-Sankt Annæ Gymnasiebibliotek"]')
      .should("be.visible")
      .click();
    cy.get(
      '[data-cy="text-sankt-annæ-gymnasiebibliotek-login-kan-ikke-bruges-på-bibliotek.dk"]',
    ).should("be.visible");
    cy.get("[data-cy=button-tilbage]").should("be.visible").click();
    cy.get("[data-cy=pickup-search-input]").should("be.visible");
  });

  it("FFU login should not have acces to profile button in header", () => {
    cy.visit(
      "/iframe.html?id=layout-header--header-no-unique-id&viewMode=story",
    );

    cy.get("[data-cy=header-link-logout] p").should("have.text", "Log ud");
  });

  it("opens MitID modal when borrowerCheckUsePincode is false", () => {
    cy.intercept("POST", fbiApiPath, (req) => {
      if (req.body?.query?.includes("LibraryFragmentsSearch")) {
        req.continue((res) => {
          res.body?.data?.branches?.result?.forEach((branch) => {
            branch.borrowerCheck = true;
            branch.borrowerCheckUsePincode = false;
          });
        });
      }
    });

    cy.visit(nextjsBaseUrl);
    cy.consentAllowAll();
    cy.get("[data-cy=header-link-login]").should("be.visible").click();
    cy.get("[data-cy=pickup-search-input]").should("be.visible").type("Val");
    cy.contains("Valby Bibliotek").click();
    cy.contains("benytter MitID til login").should("be.visible");
    cy.get("[data-cy=mitid-button]").should("be.visible");
  });
});
