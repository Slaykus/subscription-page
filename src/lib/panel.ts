import { absoluteUrl, type Appearance } from "./appearance";

// What remnawave/subscription-page hands the page: the subscription in #sbpg's data-panel, and the app config
// (chosen by the user's external squad) at a fixed route, both from the same origin.

export const APP_CONFIG_ROUTE = "/assets/.app-config-v2.json";
// optional, next to the build: links the panel's config has no field for
export const EXTRAS_ROUTE = "/assets/remnashop.json";

export type Localized = Record<string, string>;

export interface PanelButton {
  type: "external" | "subscriptionLink" | "copyButton";
  link: string;
  text: Localized;
  svgIconKey?: string;
}

export interface PanelBlock {
  title: Localized;
  description: Localized;
  svgIconKey?: string;
  buttons: PanelButton[];
}

export interface PanelApp {
  name: string;
  featured?: boolean;
  blocks: PanelBlock[];
}

export const PLATFORM_KEYS = ["ios", "android", "windows", "macos", "linux", "androidTV", "appleTV"] as const;
export type PlatformKey = (typeof PLATFORM_KEYS)[number];

export interface PanelPlatform {
  displayName: Localized;
  svgIconKey?: string;
  apps: PanelApp[];
}

export interface AppConfig {
  locales: string[];
  // logoUrls: ours, not the panel's: every logo to try, best first (lib/appearance withBranding)
  brandingSettings: { title: string; logoUrl?: string; supportUrl?: string; logoUrls?: string[] };
  svgLibrary: Record<string, string>;
  platforms: Partial<Record<PlatformKey, PanelPlatform>>;
}

export type UserStatus = "ACTIVE" | "DISABLED" | "LIMITED" | "EXPIRED";

export interface Subscription {
  username: string;
  userStatus: UserStatus;
  isActive: boolean;
  daysLeft: number;
  expiresAt: string;
  trafficUsedBytes: string;
  trafficLimitBytes: string;
  subscriptionUrl: string;
}

export interface Extras {
  renewUrl?: string;
  botUrl?: string;
  supportUrl?: string;
  // the web cabinet whose look to take, e.g. https://cabinet.example.com
  cabinetUrl?: string;
  // set here, it wins over the cabinet's
  appearance?: Appearance;
}

/** The subscription the server rendered into the page; null when the link points at no user. */
export function readSubscription(encoded: string): Subscription | null {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const { response } = JSON.parse(new TextDecoder().decode(bytes));
  if (!response?.isFound) return null;
  return { ...response.user, subscriptionUrl: response.subscriptionUrl };
}

export async function loadAppConfig(): Promise<AppConfig> {
  const res = await fetch(APP_CONFIG_ROUTE, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`app config: ${res.status}`);
  return res.json();
}

/** remnashop.json, its links checked: a broken one is left out, not followed. */
export async function loadExtras(): Promise<Extras> {
  try {
    const res = await fetch(EXTRAS_ROUTE);
    if (!res.ok) return {};
    const raw = await res.json();
    if (!raw || typeof raw !== "object") return {};
    const cabinetUrl = absoluteUrl(raw.cabinetUrl)?.replace(/\/+$/, "");
    const renewUrl = absoluteUrl(raw.renewUrl);
    return {
      cabinetUrl,
      // the cabinet's purchase page is what the docs' example had: no link of its own, renewing goes the usual way
      renewUrl: renewUrl?.replace(/\/+$/, "") === `${cabinetUrl}/purchase` ? undefined : renewUrl,
      botUrl: absoluteUrl(raw.botUrl),
      supportUrl: absoluteUrl(raw.supportUrl),
      appearance: raw.appearance,
    };
  } catch {
    return {};
  }
}

/** The text in this language, else English, else whichever the config has. */
export function pick(text: Localized | undefined, lang: string): string {
  if (!text) return "";
  return text[lang] ?? text.en ?? Object.values(text)[0] ?? "";
}
