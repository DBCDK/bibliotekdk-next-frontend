describe("Facets", () => {
  it(`Get facets from url`, () => {
    defaultCommandTimeout: 10000;

    cy.visit("/iframe.html?id=advancedsearch-facets--facets-in-url");

    // there should be 3 accordions in this story
    cy.get("[data-cy=accordion-item]").should("have.length", 5);

    cy.get("[data-cy=router-query]").then((el) => {
      const fisk = JSON.parse(el.text());
      const facets = JSON.parse(fisk.facets);

      // there should be two in query
      expect(facets.length).to.equal(2);
    });

    // get the first accordion
    cy.get("[data-cy=accordion-item]").first().click().wait(100);

    // there should be 5
    cy.get("[data-cy=accordion-item]")
      .first()
      .find("li")
      .should("have.length", 5);

    // node and e-bog should be selected from url params
    cy.get("[data-cy=accordion-item]")
      .eq(0)
      .find("li")
      .find("[checked]")
      .should("have.length", 2);

    // uncheck one
    cy.get("[data-cy=accordion-item]")
      .eq(0)
      .find("li")
      .find("[checked]")
      .first()
      .focus()
      .click({ force: true });

    // click an item and verify url is updated
    cy.get("[data-cy=li-specificmaterialtype-artikel]")
      .find("input")
      .click({ force: true });

    cy.get("[data-cy=li-specificmaterialtype-artikel]")
      .find("input")
      .click({ force: true });

    cy.wait(20);

    // uncheck ebog
    cy.get("[data-cy=accordion-item]").contains("e-bog").click();

    cy.get("[data-cy=router-query]").then((el) => {
      const fisk = JSON.parse(el.text());
      const facets = fisk.facets;

      assert(!facets.includes("e-bog"), "E-bog is removed from url");
      assert(!facets.includes("artikel"), "Artikel is not in url");
    });

    // click an artikel item and verify url is updated
    cy.get("[data-cy=accordion-item]").contains("artikel").click();

    cy.get("[data-cy=router-query]").then((el) => {
      const fisk = JSON.parse(el.text());
      const facets = fisk.facets;
      assert(facets.includes("artikel"), "Url includes artikel");
    });

    // and again
    cy.get("[data-cy=accordion-item]").contains("bog").click();

    cy.get("[data-cy=router-query]").then((el) => {
      const fisk = JSON.parse(el.text());
      const facets = fisk.facets;
      assert(facets.includes("bog"), "Url includes bog");
    });
  });
});

const nextjsBaseUrl = Cypress.env("nextjsBaseUrl");

describe("Complex search facet selection", () => {
  const selectedFacets = [
    {
      searchIndex: "creator",
      values: [{ name: "En forfatter", value: "En forfatter" }],
    },
    {
      searchIndex: "subject",
      values: [{ name: "Valgt emne", value: "Valgt emne" }],
    },
  ];
  let facetRequests;

  beforeEach(() => {
    facetRequests = 0;
    cy.viewport(1280, 900);
    cy.intercept("POST", "**/graphql", (req) => {
      if (req.body.query?.includes("complexFacets(")) {
        facetRequests += 1;
        req.alias = "facetValues";
        req.reply({
          data: {
            complexFacets: {
              hitcount: 100,
              facets: [
                {
                  name: "facet.subject",
                  values: Array.from({ length: 40 }, (_, index) => ({
                    key: `Emne ${String(index + 1).padStart(2, "0")}`,
                    score: 100 - index,
                  })),
                },
              ],
            },
          },
        });
      }
    });
    const query = new URLSearchParams({
      cql: "hest",
      facets: JSON.stringify(selectedFacets),
      quickfilters: "[]",
    });
    cy.visit(`${nextjsBaseUrl}/find/cql?${query}`);
    cy.consentAllowAll();
    cy.wait("@facetValues");
    cy.get('[data-cy="accordion-item"]').contains("Emne").click();
    cy.get('[data-cy="subject-select-more"]').click();
    cy.get('[data-cy="select-facet-modal"]').should("be.visible");
  });

  it("applies multiple selections together and keeps the submit button visible", () => {
    cy.then(() => facetRequests).then((initialRequests) => {
      cy.get('[data-cy="list-terms"]')
        .contains('[role="checkbox"]', "Emne 01")
        .click();
      cy.get('[data-cy="list-terms"]')
        .contains('[role="checkbox"]', "Emne 02")
        .click();
      cy.get('[data-cy="list-terms"] [aria-checked="true"]').should(
        "have.length",
        3
      );
      cy.location("search").should((search) => {
        expect(
          JSON.parse(new URLSearchParams(search).get("facets"))
        ).to.deep.equal(selectedFacets);
      });
      cy.then(() => expect(facetRequests).to.equal(initialRequests));
    });
    cy.get('[data-cy="Emne-SORT"]').click();
    cy.get('[data-cy="list-terms"] [role="checkbox"]').last().scrollIntoView();
    cy.get('[data-cy="submit-facet"]').should("be.visible").click();
    cy.get('[data-cy="select-facet-modal"]').should("not.exist");
    cy.location("search").should((search) => {
      const query = new URLSearchParams(search);
      expect(query.has("modal")).to.equal(false);
      const facets = JSON.parse(query.get("facets"));
      expect(
        facets.find((facet) => facet.searchIndex === "creator")
      ).to.deep.equal(selectedFacets[0]);
      expect(
        facets
          .find((facet) => facet.searchIndex === "subject")
          .values.map((value) => value.name)
      ).to.deep.equal(["Valgt emne", "Emne 01", "Emne 02"]);
    });
  });

  it("discards draft selections when closed without submitting", () => {
    cy.get('[data-cy="list-terms"]')
      .contains('[role="checkbox"]', "Emne 01")
      .click();
    cy.get('[data-cy="close-modal"]').click();
    cy.get('[data-cy="select-facet-modal"]').should("not.exist");
    cy.location("search").should((search) => {
      expect(
        JSON.parse(new URLSearchParams(search).get("facets"))
      ).to.deep.equal(selectedFacets);
    });
    cy.get('[data-cy="subject-select-more"]').click();
    cy.get('[data-cy="list-terms"] [aria-checked="true"]')
      .should("have.length", 1)
      .and("contain", "Valgt emne");
  });
});
