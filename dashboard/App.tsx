import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { SearchRequest } from "../src/search.js";
import type { SearchResult } from "../src/persistence.js";
import { getHistory, startSearch, type HistoryRecord } from "./api";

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
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [activity, setActivity] = useState<string[]>([]);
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
          <span className="live-dot" /> LOCAL WORKSPACE{" "}
          <span className="header-line" />{" "}
          <span className="header-mark">SS / 01</span>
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
                <button type="button" onClick={addShop} aria-label="Add shop">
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
                      onClick={() => setShops(shops.filter((x) => x !== item))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <p className="field-hint">
                We’ll prioritize these and look elsewhere too.
              </p>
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
                disabled={running}
                type="submit"
              >
                <span>{running ? "Searching…" : "Find my sneakers"}</span>
                <b>{running ? "···" : "↗"}</b>
              </button>
              <div className="under-button">
                <span>✳</span> AI-ASSISTED SEARCH <span>·</span> API USAGE
                APPLIES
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
                <button
                  type="button"
                  className="refresh"
                  onClick={() => void refresh()}
                >
                  Refresh ↻
                </button>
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
                  <button
                    key={item.id}
                    type="button"
                    disabled={running}
                    className={`history-item ${selected?.id === item.id ? "selected" : ""}`}
                    onClick={() => {
                      setSelectedId(item.id);
                      setResult(null);
                      setStatus("");
                      setError("");
                      setActivity([]);
                      setReasoning("");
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
              {(running || activity.length > 0 || reasoning) && (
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
                      <strong>MODEL-GENERATED REASONING SUMMARY</strong>
                      <p className="reasoning-preview">
                        {reasoning.length > 240
                          ? `…${reasoning.slice(-240)}`
                          : reasoning}
                      </p>
                    </div>
                  )}
                  {(activity.length > 1 || reasoning.length > 240) && (
                    <details className="activity-details">
                      <summary>View earlier activity</summary>
                      {activity.slice(0, -1).map((message, index) => (
                        <p key={index}>{message}</p>
                      ))}
                      {reasoning.length > 240 && (
                        <div className="reasoning-full">
                          <strong>FULL REASONING SUMMARY</strong>
                          <p>{reasoning}</p>
                        </div>
                      )}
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
