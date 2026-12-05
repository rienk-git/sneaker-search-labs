import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSearchArgs } from "./arguments.js";

test("supports multiple shops and optional shipping preference", () => {
  assert.deepEqual(
    parseSearchArgs([
      "Superstar",
      "EU 41 1/3",
      "Netherlands",
      "--shop",
      "Zalando",
      "--shop",
      "adidas.nl",
      "--ships-to-country",
    ]),
    {
      model: "Superstar",
      size: "EU 41 1/3",
      country: "Netherlands",
      shops: ["Zalando", "adidas.nl"],
      shipsToCountry: true,
    },
  );
  assert.equal(
    parseSearchArgs(["Gazelle", "EU 42", "Netherlands"]).shipsToCountry,
    false,
  );
});
