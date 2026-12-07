import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fetchProductPage,
  RetailerRedirect,
  selectPublicIPv4,
  validateProductUrl,
} from "./retailer-page.js";

const product = "https://www.adidas.nl/superstar/AB123.html";
test("accepts only HTTPS product pages from supported retailers", () => {
  assert.equal(validateProductUrl(`${product}#size`).href, product);
  for (const url of [
    "https://www.footlocker.nl/product/test",
    "https://www.zalando.nl/product.html",
    "https://www.wehkamp.nl/product",
    "https://bellerose.com/products/test",
  ])
    assert.equal(validateProductUrl(url).href, url);
  for (const url of [
    "http://www.adidas.nl/x.html",
    "https://www.adidas.nl.evil.example/x.html",
    "https://user@www.adidas.nl/x.html",
    "https://www.adidas.nl:8443/x.html",
    "https://127.0.0.1/x.html",
    "https://www.adidas.nl/",
    "https://www.footlocker.nl.evil.example/product",
  ])
    assert.throws(() => validateProductUrl(url));
});
test("rejects private, mixed or empty DNS answers", () => {
  assert.equal(
    selectPublicIPv4([{ address: "8.8.8.8", family: 4 }]),
    "8.8.8.8",
  );
  for (const address of [
    "127.0.0.1",
    "10.0.0.1",
    "169.254.169.254",
    "100.64.0.1",
    "192.168.1.1",
    "0.0.0.0",
    "224.0.0.1",
    "::ffff:127.0.0.1",
  ])
    assert.throws(() => selectPublicIPv4([{ address, family: 4 }]));
  assert.throws(() => selectPublicIPv4([]));
  assert.throws(() =>
    selectPublicIPv4([
      { address: "8.8.8.8", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ]),
  );
});
test("honors robots rules and extracts readable product text", async () => {
  const calls: string[] = [];
  const result = await fetchProductPage(product, async (url) => {
    calls.push(url.href);
    return url.pathname === "/robots.txt"
      ? "User-agent: *\nAllow: /"
      : "<html><body><nav>ignore</nav><main>Gazelle €70</main><script>hidden</script></body></html>";
  });
  assert.deepEqual(calls, ["https://www.adidas.nl/robots.txt", product]);
  assert.equal(result.text, "Gazelle €70");
  await assert.rejects(
    fetchProductPage(product, async () => "User-agent: *\nDisallow: /"),
    /robots/,
  );
});

test("does not fetch a product when robots returns an HTML challenge", async () => {
  let calls = 0;
  await assert.rejects(
    fetchProductPage(product, async () => {
      calls++;
      return "<!doctype html><html><body>Access denied</body></html>";
    }),
    /robots/,
  );
  assert.equal(calls, 1);
});

test("checks robots on the selected retailer host before fetching its product", async () => {
  const calls: string[] = [];
  const url = "https://www.footlocker.nl/product/test";
  await fetchProductPage(url, async (resource) => {
    calls.push(resource.href);
    return resource.pathname === "/robots.txt"
      ? "User-agent: *\nAllow: /"
      : "<body>Superstar</body>";
  });
  assert.deepEqual(calls, ["https://www.footlocker.nl/robots.txt", url]);
});

test("follows same-host product redirects after checking robots", async () => {
  const start = "https://www.footlocker.nl/nl/product/original.html";
  const final = "https://www.footlocker.nl/nl/product/~/314312619704.html";
  const calls: string[] = [];
  const page = await fetchProductPage(start, async (url) => {
    calls.push(url.href);
    if (url.pathname === "/robots.txt") return "User-agent: *\nAllow: /";
    if (url.href === start)
      throw new RetailerRedirect("/nl/product/~/314312619704.html?tracking=1");
    return "<body>Superstar</body>";
  });
  assert.deepEqual(calls, [
    "https://www.footlocker.nl/robots.txt",
    start,
    final,
  ]);
  assert.equal(page.url, final);
});

test("rejects disallowed, cross-host and looping redirects", async () => {
  const start = "https://www.footlocker.nl/product/start";
  for (const [location, rules] of [
    ["https://www.zalando.nl/product", "User-agent: *\nAllow: /"],
    ["http://www.footlocker.nl/product", "User-agent: *\nAllow: /"],
    ["/blocked", "User-agent: *\nDisallow: /blocked"],
    ["/product/start", "User-agent: *\nAllow: /"],
  ]) {
    await assert.rejects(
      fetchProductPage(start, async (url) => {
        if (url.pathname === "/robots.txt") return rules;
        throw new RetailerRedirect(location);
      }),
    );
  }
});
