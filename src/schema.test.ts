import { test } from "node:test";
import assert from "node:assert/strict";
import { validateResult } from "./schema.js";

const offer = {
  retailer: "Example",
  product_name: "Adidas Gazelle",
  product_url: "https://example.com/shoe",
  price: 75,
  original_price: null,
  currency: "EUR",
  size_availability: "unconfirmed",
  evidence: "Size is not stated.",
  source_url: "https://example.com/shoe",
  shipping_availability: "unconfirmed",
  shipping_cost: null,
  shipping_evidence: null,
};

test("accepts uncertain stock and missing prices", () => {
  const result = validateResult({
    offers: [{ ...offer, price: null }],
    limitations: ["Size not confirmed"],
    shops_checked: ["Example"],
  });
  assert.equal(result.offers[0].size_availability, "unconfirmed");
  assert.equal(result.offers[0].price, null);
});

test("rejects unsafe URLs and negative prices", () => {
  assert.throws(() =>
    validateResult({
      offers: [{ ...offer, product_url: "javascript:alert(1)" }],
      limitations: [],
      shops_checked: [],
    }),
  );
  assert.throws(() =>
    validateResult({
      offers: [{ ...offer, price: -1 }],
      limitations: [],
      shops_checked: [],
    }),
  );
});
