import { lookup } from "node:dns/promises";
import { Agent, request as httpsRequest } from "node:https";
import { load } from "cheerio";
import ipaddr from "ipaddr.js";
import robotsParser from "robots-parser";

const HOSTS = new Set([
  "www.adidas.nl",
  "www.footlocker.nl",
  "www.wehkamp.nl",
  "www.zalando.nl",
  "bellerose.com",
]);
const USER_AGENT = "SneakerSearchLabs/1.0";
const MAX_BYTES = 5_000_000;
const MAX_REDIRECTS = 3;

export class RetailerRedirect extends Error {
  constructor(readonly location: string) {
    super("Retailer redirected the request.");
  }
}

export function validateProductUrl(input: string): URL {
  const url = new URL(input);
  if (
    url.protocol !== "https:" ||
    !HOSTS.has(url.hostname) ||
    url.port ||
    url.username ||
    url.password ||
    url.pathname === "/"
  )
    throw new Error("Use an HTTPS product page URL from a supported retailer.");
  url.hash = "";
  return url;
}

export function selectPublicIPv4(
  addresses: { address: string; family: number }[],
): string {
  if (
    !addresses.length ||
    addresses.some(
      ({ address, family }) =>
        family !== 4 ||
        !ipaddr.IPv4.isValid(address) ||
        ipaddr.IPv4.parse(address).range() !== "unicast",
    )
  )
    throw new Error("Retailer address is unavailable or not public.");
  return addresses[0].address;
}

async function getResource(url: URL, maxBytes: number): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const addresses = await Promise.race([
      lookup(url.hostname, { all: true, family: 4 }),
      new Promise<never>((_, reject) =>
        controller.signal.addEventListener(
          "abort",
          () => reject(new Error("Retailer request timed out.")),
          { once: true },
        ),
      ),
    ]);
    const address = selectPublicIPv4(addresses);
    return await new Promise((resolve, reject) => {
      const request = httpsRequest(
        url,
        {
          method: "GET",
          family: 4,
          agent: new Agent(),
          signal: controller.signal,
          headers: { "User-Agent": USER_AGENT, "Accept-Encoding": "identity" },
          lookup: (_host, _options, callback) => callback(null, address, 4),
        },
        (response) => {
          if (
            [301, 302, 303, 307, 308].includes(response.statusCode ?? 0) &&
            response.headers.location
          ) {
            response.resume();
            reject(new RetailerRedirect(response.headers.location));
            return;
          }
          if (
            response.statusCode !== 200 ||
            (response.headers["content-encoding"] &&
              response.headers["content-encoding"] !== "identity")
          ) {
            response.resume();
            reject(new Error("Retailer page unavailable or inaccessible."));
            return;
          }
          let bytes = 0;
          const chunks: Buffer[] = [];
          response.on("data", (chunk: Buffer) => {
            bytes += chunk.length;
            if (bytes > maxBytes) {
              response.destroy(new Error("Retailer response too large."));
              return;
            }
            chunks.push(chunk);
          });
          response.on("error", reject);
          response.on("end", () =>
            resolve(Buffer.concat(chunks).toString("utf8")),
          );
        },
      );
      request.setTimeout(12_000, () =>
        request.destroy(new Error("Retailer request timed out.")),
      );
      request.on("error", reject);
      request.end();
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchProductPage(
  input: string,
  fetchResource = getResource,
) {
  let url = validateProductUrl(input);
  const initialHost = url.hostname;
  const robotsUrl = new URL("/robots.txt", url.origin);
  const robotsText = await fetchResource(robotsUrl, 256_000);
  if (/<(?:!doctype\s+html|html|head|body)\b/i.test(robotsText))
    throw new Error("Retailer robots rules could not be determined.");
  const robots = robotsParser(robotsUrl.href, robotsText);
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    if (robots.isAllowed(url.href, USER_AGENT) !== true)
      throw new Error(
        "Retailer robots rules do not permit this page, or could not be determined.",
      );
    try {
      const html = await fetchResource(url, MAX_BYTES);
      const $ = load(html);
      $("script,style,noscript,svg,iframe,nav,footer,header").remove();
      const text = $("body").text().replace(/\s+/g, " ").trim();
      if (!text)
        throw new Error("Retailer page did not provide readable content.");
      return { url: url.href, text };
    } catch (error) {
      if (!(error instanceof RetailerRedirect)) throw error;
      if (redirects === MAX_REDIRECTS)
        throw new Error("Too many retailer redirects.");
      const destination = validateProductUrl(new URL(error.location, url).href);
      if (destination.hostname !== initialHost)
        throw new Error("Retailer redirected to a different host.");
      destination.search = "";
      url = destination;
    }
  }
  throw new Error("Too many retailer redirects.");
}
