const { tokenize, validateTokens, highlight } = require("../parser");
const validQueries = require("./validqueries.json");
const invalidQueries = require("./invalidqueries.json");

describe("CQL parser", () => {
  test("Valid CQL queries", () => {
    // These are some queries that FBI-SCRUM uses for testing
    // the complex search parser
    validQueries.forEach((query) => {
      const tokens = tokenize(query);
      const result = validateTokens(tokens).filter((token) => token.error);
      if (result.length > 0) {
        console.log(result);
      }
      expect(
        `'${query}' ${result.length > 0 ? "has errors" : "has no errors"}`
      ).toEqual(`'${query}' has no errors`);
    });
  });
  test("Invalid CQL queries", () => {
    // These are some queries that FBI-SCRUM uses for testing
    // the complex search parser
    invalidQueries.forEach((query) => {
      const tokens = tokenize(query);
      const result = validateTokens(tokens).filter((token) => token.error);
      expect(
        `'${query}' ${result.length > 0 ? "has errors" : "has no errors"}`
      ).toEqual(`'${query}' has errors`);
    });
  });
  test("Highlight escapes html", () => {
    const query = `(worktype=music"<svg/onload=alert(1)>)`;
    const html = highlight(validateTokens(tokenize(query)));
    expect(html).not.toContain("<svg");
    expect(html).toContain("&lt;svg/onload=alert(1)&gt;");
  });
});
