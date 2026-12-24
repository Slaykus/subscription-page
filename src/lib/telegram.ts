import { handoffTarget, restoreTarget } from "./happ";

// Telegram passes its launch parameters in the hash the page is opened with
const IN_MINI_APP = location.hash.includes("tgWebAppPlatform");

type Opener = { event: "web_app_open_link"; data: { url: string } } | { event: "web_app_open_tg_link"; data: { path_full: string } };

const OPEN_PREFIX = "#open=";

/**
 * How the Mini App hands a link to Telegram; null for one the webview follows itself (this page, plain http).
 * An app scheme goes to the browser, onto this page, which opens it from there: not every webview hands it to the OS.
 */
export function opener(href: string, page: string): Opener | null {
  let url: URL;
  const here = new URL(page);
  try {
    url = new URL(href, here);
  } catch {
    return null;
  }
  if (url.protocol === "http:" || url.protocol === "javascript:" || url.origin === here.origin) return null;
  if (url.protocol !== "https:") {
    const target = encodeURIComponent(handoffTarget(href));
    return { event: "web_app_open_link", data: { url: `${here.origin}${here.pathname}${here.search}${OPEN_PREFIX}${target}` } };
  }
  // t.me belongs to Telegram itself; open_link would bounce it through the browser
  if (url.host === "t.me") return { event: "web_app_open_tg_link", data: { path_full: url.pathname + url.search } };
  return { event: "web_app_open_link", data: { url: url.href } };
}

/** The app link a Mini App sent this page to open; whoever wrote the address could put anything here. */
export function linkToOpen(hash: string, subscription?: string): string | null {
  if (!hash.startsWith(OPEN_PREFIX)) return null;
  try {
    return restoreTarget(decodeURIComponent(hash.slice(OPEN_PREFIX.length)), subscription);
  } catch {
    return null;
  }
}

function postEvent({ event, data }: Opener): void {
  // web clients run the app in an iframe, the others inject a proxy
  if (window.parent !== window) {
    window.parent.postMessage(JSON.stringify({ eventType: event, eventData: data }), "https://web.telegram.org");
    return;
  }
  const proxy = (window as { TelegramWebviewProxy?: { postEvent(event: string, data: string): void } }).TelegramWebviewProxy;
  proxy?.postEvent(event, JSON.stringify(data));
}

/** Inside a Mini App some clients ignore target="_blank" and some (Desktop) drop app schemes: such links go through Telegram. */
export function routeLinksThroughTelegram(): void {
  if (!IN_MINI_APP) return;
  document.addEventListener("click", (e) => {
    const anchor = (e.target as Element | null)?.closest?.("a[href]");
    const target = anchor && opener(anchor.getAttribute("href")!, location.href);
    if (!target) return;
    e.preventDefault();
    postEvent(target);
  });
}
