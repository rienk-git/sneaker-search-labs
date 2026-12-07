import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { SearchRequest } from "../src/search.js";
import type { SearchResult } from "../src/persistence.js";
import {
  clearSearches,
  deleteSearch,
  getFeatures,
  getHistory,
  startSearch,
  type HistoryRecord,
} from "./api";

type Offer = SearchResult["offers"][number];
const money = (value: number | null, currency: string | null) =>
  value === null
    ? "Price unconfirmed"
    : `${currency === "EUR" || currency === "€" ? "€" : currency ? `${currency} ` : ""}${value.toFixed(2).replace(".", ",")}`;
const label = (value: string) =>
  value === "available" || value === "confirmed"
    ? "Agent reports yes"
    : value === "unavailable"
      ? "Agent reports no"
      : "Unconfirmed";
function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}
function when(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? "Unknown date"
    : date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function OfferCard({ offer }: { offer: Offer }) {
  const product = safeUrl(offer.product_url),
    source = safeUrl(offer.source_url);
  return (
    <article className="offer-card">
      <div className="offer-top">
        <div>
          <div className="eyebrow">{offer.retailer}</div>
          <h3>{offer.product_name}</h3>
        </div>
        <div className="offer-price">
          <strong>{money(offer.price, offer.currency)}</strong>
          {offer.original_price !== null && (
            <span>{money(offer.original_price, offer.currency)}</span>
          )}
        </div>
      </div>
      <div className="facts">
        <div>
          <span>SIZE</span>
          <strong
            className={
              offer.size_availability === "available" ? "good" : "muted"
            }
          >
            {label(offer.size_availability)}
          </strong>
        </div>
        <div>
          <span>SHIPPING</span>
          <strong
            className={
              offer.shipping_availability === "confirmed" ? "good" : "muted"
            }
          >
            {label(offer.shipping_availability)}
          </strong>
        </div>
        <div>
          <span>SHIPPING COST</span>
          <strong>
            {offer.shipping_cost === null
              ? "Unknown"
              : money(offer.shipping_cost, offer.currency)}
          </strong>
        </div>
      </div>
      <p className="evidence">{offer.evidence}</p>
      {offer.shipping_evidence && (
        <p className="shipping-note">{offer.shipping_evidence}</p>
      )}
      <div className="offer-footer">
        {source && (
          <a href={source} target="_blank" rel="noreferrer">
            View source ↗
          </a>
        )}
        {product && (
          <a
            className="product-link"
            href={product}
            target="_blank"
            rel="noreferrer"
          >
            Visit product <span>↗</span>
            <small className="destination-host">
              {new URL(product).hostname}
            </small>
          </a>
        )}
      </div>
    </article>
  );
}

export function App() {
  const [features, setFeatures] = useState<{
    localLlmEnabled: boolean;
    openaiEnabled: boolean;
  } | null>(null);
  const [provider, setProvider] = useState<"local" | "openai">("local");
  const [productUrl, setProductUrl] = useState("");
  const [model, setModel] = useState<SearchRequest["model"]>("Superstar");
  const [size, setSize] = useState("EU 41 1/3");
  const [country, setCountry] = useState("Netherlands");
  const [shops, setShops] = useState<string[]>([]);
  const [shop, setShop] = useState("");
  const [shipping, setShipping] = useState(true);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [historyError, setHistoryError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [resultId, setResultId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [activity, setActivity] = useState<string[]>([]);
  const [thinking, setThinking] = useState(true);
  const [reasoning, setReasoning] = useState("");
  const [error, setError] = useState("");
  const resultsRef = useRef<HTMLElement>(null);
  const refresh = useCallback(async () => {
    try {
      setHistory(await getHistory());
      setHistoryError("");
    } catch (e) {
      setHistoryError(
        e instanceof Error ? e.message : "Unable to load history.",
      );
    }
  }, []);
  useEffect(() => {
    void refresh();
    void getFeatures()
      .then((settings) => {
        setFeatures(settings);
        setProvider(settings.localLlmEnabled ? "local" : "openai");
      })
      .catch(() =>
        setError(
          "Could not load search settings. Check that the backend is running.",
        ),
      );
  }, [refresh]);
  function addShop() {
    const value = shop.trim();
    if (
      value &&
      !shops.some((item) => item.toLowerCase() === value.toLowerCase())
    )
      setShops([...shops, value]);
    setShop("");
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (running) return;
    const pendingShop = shop.trim();
    const searchShops =
      pendingShop &&
      !shops.some((item) => item.toLowerCase() === pendingShop.toLowerCase())
        ? [...shops, pendingShop]
        : shops;
    setShops(searchShops);
    setShop("");
    setRunning(true);
    setError("");
    setResult(null);
    setResultId(null);
    setSelectedId(null);
    setStatus("Starting search…");
    setActivity([]);
    setReasoning("");
    try {
      await startSearch(
        {
          model,
          size: size.trim(),
          country: country.trim(),
          shops: searchShops,
          shipsToCountry: shipping,
          provider,
          ...(provider === "local"
            ? { productUrl: productUrl.trim(), thinking }
            : {}),
        },
        (update) => {
          if (update.event === "started") {
            setStatus("Search started. The agent is working through sources.");
            void refresh();
          }
          if (update.event === "progress") {
            if (update.kind === "activity")
              setActivity((items) => [...items, update.message]);
            else setReasoning((text) => text + update.delta);
          }
          if (update.event === "completed") {
            setResult(update.result);
            setResultId(update.id);
            setStatus("Search completed.");
          }
          if (update.event === "failed") {
            setError(update.error);
            setStatus("");
          }
        },
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Search failed. Check history before retrying.",
      );
      setStatus("");
    } finally {
      setRunning(false);
      await refresh();
    }
  }
  async function removeSearch(id: string) {
    setDeleting(true);
    try {
      await deleteSearch(id);
      if (selectedId === id) setSelectedId(null);
      if (resultId === id) {
        setResult(null);
        setResultId(null);
        setStatus("");
      }
      await refresh();
    } catch (e) {
      setHistoryError(
        e instanceof Error ? e.message : "Unable to remove search.",
      );
      await refresh();
      setHistoryError(
        e instanceof Error ? e.message : "Unable to remove search.",
      );
    } finally {
      setDeleting(false);
    }
  }
  async function removeAllSearches() {
    if (
      !window.confirm(
        "Remove all saved searches? Running searches will be kept.",
      )
    )
      return;
    setDeleting(true);
    try {
      const outcome = await clearSearches();
      setSelectedId(null);
      if (!running) {
        setResult(null);
        setResultId(null);
        setStatus("");
      }
      await refresh();
      if (outcome.active) setHistoryError("Running searches were kept.");
    } catch (e) {
      setHistoryError(
        e instanceof Error ? e.message : "Unable to clear history.",
      );
    } finally {
      setDeleting(false);
    }
  }
  const selected = history.find((item) => item.id === selectedId) ?? null;
  const current = result ?? selected?.result ?? null;
  const count = current?.offers.length ?? 0;
  return (
    <div className="shell">
      <header className="topbar">
        <a className="brand" href="#top">
          <span className="brand-icon">
            S<span>✳</span>
          </span>
          <span>
            SNEAKER<span className="brand-light"> / SEARCH</span>
            <small>THE SNEAKER SEARCH LABS</small>
          </span>
        </a>
        <div className="header-right">
          {features && (
            <div
              className="provider-switch"
              role="group"
              aria-label="Search mode"
            >
              {features.localLlmEnabled && (
                <button
                  type="button"
                  className={provider === "local" ? "active" : ""}
                  aria-pressed={provider === "local"}
                  disabled={running}
                  onClick={() => setProvider("local")}
                >
                  Local model
                </button>
              )}
              {features.openaiEnabled && (
                <button
                  type="button"
                  className={provider === "openai" ? "active" : ""}
                  aria-pressed={provider === "openai"}
                  disabled={running}
                  onClick={() => setProvider("openai")}
                >
                  OpenAI
                </button>
              )}
            </div>
          )}
        </div>
      </header>
      <main id="top" className="page">
        <div className="intro">
          <div>
            <div className="kicker">
              <span>●</span> INDEPENDENT SNEAKER SEARCH
            </div>
            <h1>
              Find your
              <br />
              <em>next pair.</em>
            </h1>
            <p>
              adidas classics. Real shops. One search.
              <br className="desktop" /> Your size, your call.
            </p>
          </div>
          <div className="intro-aside">
            <span>SEARCH / 001</span>
            <b>
              STREET
              <br />
              LEVEL
            </b>
            <div className="intro-line" />
            <p>BUILT FOR THE HUNT.</p>
          </div>
        </div>
        <div className="layout">
          <aside className="search-panel">
            <div className="panel-heading">
              <div>
                <div className="section-num">01 / THE BRIEF</div>
                <h2>Set up your search</h2>
              </div>
              <span className="circle-icon">↗</span>
            </div>
            <p className="panel-subtitle">Tell us what you’re looking for.</p>
            <form onSubmit={submit}>
              {features && (
                <p className="field-hint">
                  {provider === "local"
                    ? "Analyze one supported retailer product page with Ollama. No OpenAI API calls."
                    : "Search the web using the OpenAI API; usage charges apply."}
                </p>
              )}
              <div className="field-label">
                SNEAKER MODEL <span>01</span>
              </div>
              <div
                className="model-switch"
                role="group"
                aria-label="Sneaker model"
              >
                {(["Superstar", "Gazelle"] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={model === item ? "active" : ""}
                    onClick={() => setModel(item)}
                    aria-pressed={model === item}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <div className="row-fields">
                <div>
                  <label className="field-label" htmlFor="size">
                    YOUR SIZE <span>02</span>
                  </label>
                  <input
                    id="size"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    required
                    maxLength={40}
                    placeholder="EU 41 1/3"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="country">
                    COUNTRY <span>03</span>
                  </label>
                  <input
                    id="country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    required
                    maxLength={100}
                  />
                </div>
              </div>
              {provider === "local" ? (
                <>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={thinking}
                      disabled={running}
                      onChange={(e) => setThinking(e.target.checked)}
                    />
                    <span>
                      <b>Show model thinking</b>
                      <small>
                        Streams the model’s thinking; searches may take longer.
                      </small>
                    </span>
                  </label>
                  <label className="field-label" htmlFor="product-url">
                    RETAILER PRODUCT URL <span>REQUIRED</span>
                  </label>
                  <input
                    id="product-url"
                    type="url"
                    required
                    value={productUrl}
                    onChange={(e) => setProductUrl(e.target.value)}
                    placeholder="https://www.footlocker.nl/…"
                  />
                  <p className="field-hint">
                    One product page only. Availability and prices are
                    model-reported; check the retailer.
                  </p>
                </>
              ) : (
                <>
                  <label className="field-label" htmlFor="shop">
                    PRIORITY SHOPS <span>OPTIONAL</span>
                  </label>
                  <div className="shop-input">
                    <input
                      id="shop"
                      value={shop}
                      onChange={(e) => setShop(e.target.value)}
                      maxLength={200}
                      placeholder="Add a shop or website"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addShop();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={addShop}
                      aria-label="Add shop"
                    >
                      +
                    </button>
                  </div>
                  <div className="chips">
                    {shops.map((item) => (
                      <span className="chip" key={item}>
                        {item}
                        <button
                          type="button"
                          aria-label={`Remove ${item}`}
                          onClick={() =>
                            setShops(shops.filter((x) => x !== item))
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <p className="field-hint">
                    We’ll prioritize these and look elsewhere too.
                  </p>
                </>
              )}
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={shipping}
                  onChange={(e) => setShipping(e.target.checked)}
                />
                <span>
                  <b>Ships to {country.trim() || "your country"}</b>
                  <small>Look for delivery to your selected country.</small>
                </span>
              </label>
              <button
                className="search-button"
                disabled={running || !features}
                type="submit"
              >
                <span>{running ? "Searching…" : "Find my sneakers"}</span>
                <b>{running ? "···" : "↗"}</b>
              </button>
              <div className="under-button">
                <span>✳</span> AI-ASSISTED SEARCH <span>·</span>{" "}
                {provider === "local" ? "LOCAL INFERENCE" : "API USAGE APPLIES"}
              </div>
            </form>
            <div className="history">
              <div className="history-title">
                <div>
                  <div className="section-num">03 / THE ARCHIVE</div>
                  <h2>
                    Recent searches<span>.</span>
                  </h2>
                </div>
                <div className="history-actions">
                  <button
                    type="button"
                    className="refresh"
                    onClick={() => void refresh()}
                  >
                    Refresh ↻
                  </button>
                  <button
                    type="button"
                    className="refresh"
                    disabled={deleting || history.length === 0}
                    onClick={() => void removeAllSearches()}
                  >
                    Clear all
                  </button>
                </div>
              </div>
              {historyError && (
                <p className="history-error" role="alert">
                  {historyError}
                </p>
              )}
              {history.length === 0 && !historyError && (
                <p className="history-empty">
                  No searches yet. Your history will appear here.
                </p>
              )}
              <div className="history-list">
                {history.map((item) => (
                  <div className="history-row" key={item.id}>
                    <button
                      type="button"
                      disabled={running}
                      className={`history-item ${selected?.id === item.id ? "selected" : ""}`}
                      onClick={() => {
                        setSelectedId(item.id);
                        setResult(null);
                        setStatus("");
                        setError("");
                        setActivity([]);
                        const results = resultsRef.current;
                        if (results) {
                          const bounds = results.getBoundingClientRect();
                          if (
                            bounds.top < 0 ||
                            bounds.top >= window.innerHeight
                          ) {
                            const reducedMotion = window.matchMedia(
                              "(prefers-reduced-motion: reduce)",
                            ).matches;
                            results.scrollIntoView({
                              behavior: reducedMotion ? "instant" : "smooth",
                              block: "start",
                            });
                          }
                        }
                      }}
                    >
                      <span>
                        <b>{item.request.model}</b>
                        <small>
                          {item.request.size} · {item.request.country}
                        </small>
                      </span>
                      <span className="history-meta">
                        <b>
                          {item.status === "unknown"
                            ? "STATUS UNKNOWN"
                            : item.status.toUpperCase()}
                        </b>
                        <small>{when(item.createdAt)}</small>
                      </span>
                      <span className="arrow">↗</span>
                    </button>
                    <button
                      type="button"
                      className="history-delete"
                      disabled={deleting || item.status === "running"}
                      aria-label={`Remove ${item.request.model} search from ${when(item.createdAt)}`}
                      onClick={() => void removeSearch(item.id)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              {selected && !selected.result && (
                <p className="history-empty">
                  {selected.status === "running"
                    ? "This search is still running. Refresh history to check again."
                    : selected.status === "unknown"
                      ? "The status of this search is unknown. Check before starting it again."
                      : "This search has no saved results."}
                </p>
              )}
            </div>
          </aside>
          <section
            ref={resultsRef}
            className="results"
            aria-labelledby="results-heading"
          >
            <div className="result-tab">
              {selected
                ? `${selected.request.model} / ${selected.request.size}`
                : result
                  ? `${result.request.model} / ${result.request.size}`
                  : "SEARCH RESULTS"}
            </div>
            <div
              className="result-view"
              key={selected?.id ?? (result ? result.searched_at : "new")}
            >
              <div className="results-heading">
                <div>
                  <div className="section-num">02 / THE FINDS</div>
                  <h2 id="results-heading">
                    Your search results<span>.</span>
                  </h2>
                  <p>
                    {current
                      ? `${count} ${count === 1 ? "offer" : "offers"} found · ${when(current.searched_at)}`
                      : "A little patience, a lot of possibility."}
                  </p>
                </div>
                <span className="results-tag">
                  {current
                    ? `${String(count).padStart(2, "0")} FOUND`
                    : "READY TO SEARCH"}
                </span>
              </div>
              {status && (
                <div
                  className={`status ${running ? "working" : ""}`}
                  role="status"
                >
                  <span className="status-dot" />
                  {status}
                </div>
              )}
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
              {running && (
                <section
                  className="activity-panel"
                  aria-label="Search activity"
                >
                  <div className="activity-heading">
                    <strong>LIVE SEARCH / ACTIVITY</strong>
                    {running && (
                      <span
                        className="typing-bubbles"
                        role="img"
                        aria-label="Search in progress"
                      >
                        <i />
                        <i />
                        <i />
                      </span>
                    )}
                  </div>
                  {activity.length > 0 && (
                    <p className="latest-activity">
                      {activity[activity.length - 1]}
                    </p>
                  )}
                  {reasoning && (
                    <div className="reasoning">
                      <strong>MODEL-GENERATED THINKING</strong>
                      <p className="reasoning-preview">
                        {reasoning.length > 240
                          ? `…${reasoning.slice(-240)}`
                          : reasoning}
                      </p>
                      <details className="activity-details">
                        <summary>View full thinking</summary>
                        <p className="reasoning-full">{reasoning}</p>
                      </details>
                    </div>
                  )}
                  {activity.length > 1 && (
                    <details className="activity-details">
                      <summary>View earlier activity</summary>
                      {activity.slice(0, -1).map((message, index) => (
                        <p key={index}>{message}</p>
                      ))}
                    </details>
                  )}
                </section>
              )}
              {current ? (
                <>
                  <div className="results-toolbar">
                    <span>
                      OFFERS <b>{String(count).padStart(2, "0")}</b>
                    </span>
                    <span>
                      CHECKED {when(current.searched_at).toUpperCase()}
                    </span>
                  </div>
                  <div className="offers">
                    {current.offers.map((offer, i) => (
                      <OfferCard
                        key={`${offer.product_url}-${i}`}
                        offer={offer}
                      />
                    ))}
                  </div>
                  {count === 0 && (
                    <div className="empty compact">
                      <p>No offers were returned for this search.</p>
                    </div>
                  )}
                  {current.limitations.length > 0 && (
                    <div className="limitations">
                      <strong>GOOD TO KNOW</strong>
                      <ul>
                        {current.limitations.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="disclaimer">
                    Prices, availability and shipping are agent-reported and may
                    change. Confirm with the retailer before buying.
                  </p>
                </>
              ) : (
                !running && (
                  <div className="empty">
                    <div className="empty-graphic">
                      <span className="empty-cross">✳</span>
                      <span className="empty-circle">↗</span>
                    </div>
                    <div className="empty-number">
                      YOUR NEXT FIND IS OUT THERE
                    </div>
                    <h3>Let’s find your pair.</h3>
                    <p>
                      Choose your model and size, then start a search.
                      <br />
                      Your offers will show up here.
                    </p>
                    <div className="empty-bottom">
                      A GOOD FIND IS WORTH THE SEARCH <span>✳</span>
                    </div>
                  </div>
                )
              )}
            </div>
          </section>
        </div>
      </main>
      <footer>
        <span>© SNEAKER SEARCH LABS</span>
        <span>
          MADE FOR THE SEARCH, NOT THE HYPE. <b>✳</b>
        </span>
      </footer>
    </div>
  );
}
