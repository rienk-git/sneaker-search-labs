import { z } from "zod";

// A valid shape is not proof that a retailer's price or stock is correct.
export const offerSchema = z.object({
  retailer: z.string(),
  product_name: z.string(),
  product_url: z.string(),
  price: z.number().nullable(),
  original_price: z.number().nullable(),
  currency: z.string().nullable(),
  size_availability: z.enum(["available", "unavailable", "unconfirmed"]),
  evidence: z.string(),
  source_url: z.string(),
  shipping_availability: z.enum(["confirmed", "unavailable", "unconfirmed"]),
  shipping_cost: z.number().nullable(),
  shipping_evidence: z.string().nullable(),
});

export const resultsSchema = z.object({
  offers: z.array(offerSchema),
  limitations: z.array(z.string()),
  shops_checked: z.array(z.string()),
});

export function validateResult(value: unknown) {
  const result = resultsSchema.parse(value);
  for (const offer of result.offers) {
    for (const url of [offer.product_url, offer.source_url]) {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
        throw new Error("Offer contains an invalid source URL");
      }
    }
    if (
      (offer.price !== null && offer.price < 0) ||
      (offer.original_price !== null && offer.original_price < 0) ||
      (offer.shipping_cost !== null && offer.shipping_cost < 0)
    ) {
      throw new Error("Offer contains an invalid price");
    }
  }
  return result;
}
