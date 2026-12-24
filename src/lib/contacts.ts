import { absoluteUrl } from "./appearance";
import type { Extras } from "./panel";

/** What the shop says through its cabinet: where to get help, and whether it is open. */
export interface Contacts {
  supportUrl?: string;
  // a restricted shop: no bot, no cabinet, no renewing
  serviceOpen: boolean;
  // payments switched off: no renewing
  purchasesOpen: boolean;
}

/** The links the page shows; a missing one has no button. */
export interface Links {
  renewUrl?: string;
  botUrl?: string;
  supportUrl?: string;
  cabinetUrl?: string;
  // the shop sells now: false while it is restricted or its payments are off
  canBuy: boolean;
}

const TIMEOUT_MS = 2000;
const STORAGE_KEY = "subpage_shop_contacts";

function sanitize(raw: unknown): Contacts | null {
  if (!raw || typeof raw !== "object") return null;
  const shop = raw as Record<string, unknown>;
  return {
    supportUrl: absoluteUrl(shop.support_url),
    serviceOpen: shop.service_open !== false,
    purchasesOpen: shop.purchases_open !== false,
  };
}

/** The contacts the cabinet gave on an earlier visit, if any. */
export function rememberedContacts(): Contacts | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** The shop's contacts through the cabinet's proxy; null when it is down, slow or refuses CORS. */
export async function fetchContacts(cabinetUrl: string): Promise<Contacts | null> {
  try {
    const res = await fetch(`${cabinetUrl}/api/shop/contacts`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const raw = await res.json();
    const contacts = sanitize(raw);
    try {
      if (contacts) localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
    } catch {
      // private mode: no memory between visits
    }
    return contacts;
  } catch {
    return null;
  }
}

// the shop's id of the subscription isn't known here: the cabinet finds it among the customer's own by its link's code
function renewInCabinet(cabinetUrl: string, subscriptionUrl = ""): string {
  const code = subscriptionUrl.split("/").pop();
  return code ? `${cabinetUrl}/?link=${encodeURIComponent(code)}&renew=1` : cabinetUrl;
}

/**
 * Support: remnashop.json first, then the shop, then the panel config's link; the bot only from remnashop.json. A shop
 * that says it is closed takes away what leads into it, whoever named the link: the bot, the cabinet, renewing.
 * Renewing: a link of its own, then this very subscription in the cabinet, then the bot.
 */
export function resolveLinks(extras: Extras, contacts: Contacts | null, panelSupportUrl?: string, subscriptionUrl?: string): Links {
  const open = contacts?.serviceOpen ?? true;
  const buying = open && (contacts?.purchasesOpen ?? true);
  const botUrl = open ? extras.botUrl : undefined;
  return {
    renewUrl: buying ? (extras.renewUrl ?? (extras.cabinetUrl && renewInCabinet(extras.cabinetUrl, subscriptionUrl)) ?? botUrl) : undefined,
    botUrl,
    cabinetUrl: open ? extras.cabinetUrl : undefined,
    supportUrl: extras.supportUrl ?? contacts?.supportUrl ?? absoluteUrl(panelSupportUrl),
    canBuy: buying,
  };
}
