import { createHappCryptoLink } from "@kastov/cryptohapp";

type Version = "v3" | "v4";
const links = new Map<Version, { subscription: string; href: string }>();

/** One generated link per version for this document. Never persist personal links. */
function makeLink(subscription: string, version: Version): string {
  if (!subscription) return "";
  const previous = links.get(version);
  if (previous?.subscription === subscription) return previous.href;
  try {
    const href = createHappCryptoLink(subscription, version, true);
    if (!href || !href.startsWith("happ://crypt" + version[1] + "/")) return "";
    links.set(version, { subscription, href });
    return href;
  } catch {
    return "";
  }
}

/** Remnawave's placeholder is the entire URI. Some configurations also include its prefix. */
export function happTemplate(template: string, subscription: string): string | undefined {
  const match = /^(?:happ:\/\/crypt[34]\/)?\{\{HAPP_CRYPT([34])_LINK\}\}$/i.exec(template.trim());
  return match ? makeLink(subscription, match[1] === "4" ? "v4" : "v3") : undefined;
}

// Telegram reopens the page in another browser. Rebuild the link for its own subscription
// there, then let appBuilding check it against the current panel's configured buttons.
export function handoffTarget(href: string): string {
  for (const [version, link] of links) {
    if (href === link.href) return "happ-" + version;
  }
  return href;
}

export function restoreTarget(target: string, subscription?: string): string | null {
  if (target !== "happ-v4" && target !== "happ-v3") return target || null;
  if (!subscription) return null;
  return makeLink(subscription, target === "happ-v4" ? "v4" : "v3") || null;
}
