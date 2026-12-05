import { parseArgs } from "node:util";
import type { SearchRequest } from "./search.js";

export function parseSearchArgs(args: string[]): SearchRequest {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      shop: { type: "string", multiple: true },
      "ships-to-country": { type: "boolean", default: false },
    },
  });
  const [model, size, ...countryParts] = positionals;
  if (
    (model !== "Superstar" && model !== "Gazelle") ||
    !size ||
    countryParts.length === 0
  ) {
    throw new Error(
      "Usage: npm run search -- <Superstar|Gazelle> <size> <country> [--shop <name>] [--ships-to-country]",
    );
  }
  const country = countryParts.join(" ").trim();
  const shops = (values.shop ?? []).map((shop) => shop.trim());
  if (
    !size.trim() ||
    !country ||
    size.length > 40 ||
    country.length > 100 ||
    shops.some((shop) => !shop || shop.length > 200)
  )
    throw new Error("Invalid size, country or shop");
  return {
    model,
    size: size.trim(),
    country,
    shops,
    shipsToCountry: values["ships-to-country"] ?? false,
  };
}
