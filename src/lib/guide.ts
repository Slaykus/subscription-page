import { happTemplate } from "./happ";
import type { AppConfig, PanelApp, PanelBlock, PanelButton, PlatformKey } from "./panel";

const SUBSCRIPTION_LINK = "{{SUBSCRIPTION_LINK}}";

/** Best guess from the browser; null when nothing matches. iPadOS Safari claims to be a Mac: touch tells them apart. */
export function detectPlatform(userAgent: string, maxTouchPoints = 0): PlatformKey | null {
  const ua = userAgent.toLowerCase();
  if (/android/.test(ua)) return /android tv|;\s*aft[a-z]{1,4}\b|mibox|bravia|shield|smart-?tv/.test(ua) ? "androidTV" : "android";
  if (/apple ?tv|tvos/.test(ua)) return "appleTV";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/macintosh|mac os x/.test(ua)) return maxTouchPoints > 1 ? "ios" : "macos";
  if (/windows/.test(ua)) return "windows";
  if (/linux|x11/.test(ua)) return "linux";
  return null;
}

const adds = (block: PanelBlock) => block.buttons.some((b) => b.type === "subscriptionLink" || b.type === "copyButton");

export type StepKind = "install" | "add" | "text";

/** One screen of the wizard: a guide's block and its buttons by what they do. */
export interface GuideStep {
  kind: StepKind;
  /** an adding step that has the guide's first store link: the app is installed from it too */
  installs: boolean;
  block: PanelBlock;
  external: PanelButton[];
  deepLinks: PanelButton[];
}

/**
 * Every block of the guide as a step, in its order. The external links before the first adding block are the app's
 * stores; without such a block only the first of them is, and fallbackAdd follows it: a customer needs the
 * subscription whatever the guide says. A guide that stops at the adding ends with fallbackDone: the VPN is still off.
 */
export function guideSteps(blocks: PanelBlock[], fallbackAdd: PanelBlock, fallbackDone: PanelBlock): GuideStep[] {
  const isExternal = (b: PanelButton) => b.type === "external";
  const hasStore = (block: PanelBlock) => block.buttons.some(isExternal);
  const firstAdd = blocks.findIndex(adds);
  const firstStore = blocks.findIndex(hasStore);
  const kindAt = (block: PanelBlock, i: number): StepKind => {
    if (adds(block)) return "add";
    return hasStore(block) && (firstAdd === -1 ? i === firstStore : i < firstAdd) ? "install" : "text";
  };
  const toStep = (kind: StepKind, block: PanelBlock, installs = false): GuideStep => ({
    kind,
    installs,
    block,
    external: block.buttons.filter(isExternal),
    deepLinks: block.buttons.filter((b) => b.type === "subscriptionLink"),
  });
  const steps = blocks.map((block, i) => toStep(kindAt(block, i), block, adds(block) && i === firstStore));
  if (firstAdd === -1) steps.splice(firstStore === -1 ? steps.length : firstStore + 1, 0, toStep("add", fallbackAdd));
  if (steps.at(-1)?.kind === "add") steps.push(toStep("text", fallbackDone));
  return steps;
}

export function deepLink(template: string, subscriptionUrl: string): string {
  const happ = happTemplate(template, subscriptionUrl);
  if (happ !== undefined) return happ;

  // Unknown placeholders must not turn into relative requests on the subscription host.
  const parts = template.split(SUBSCRIPTION_LINK);
  if (parts.some((part) => /\{\{|%7b%7b/i.test(part))) return "";
  return parts.join(subscriptionUrl);
}

/** The app whose button builds exactly this link from this subscription, so a forged address opens nothing. */
export function appBuilding(config: AppConfig, subscriptionUrl: string, link: string): PanelApp | undefined {
  if (!link) return undefined;
  return Object.values(config.platforms)
    .flatMap((p) => p?.apps ?? [])
    .find((app) =>
      app.blocks.some((block) => block.buttons.some((b) => b.type === "subscriptionLink" && deepLink(b.link, subscriptionUrl) === link)),
    );
}

/** The featured app, else the remembered one, else the first. */
export function chooseApp(apps: PanelApp[], remembered: string | null): PanelApp | undefined {
  return apps.find((a) => a.name === remembered) ?? apps.find((a) => a.featured) ?? apps[0];
}

const UNITS: Record<string, readonly string[]> = { ru: ["Б", "КБ", "МБ", "ГБ", "ТБ"], en: ["B", "KB", "MB", "GB", "TB"] };

export function formatBytes(value: string | number, locale: string): string {
  const units = UNITS[locale] ?? UNITS.en;
  let n = Number(value);
  let unit = 0;
  while (n >= 1024 && unit < units.length - 1) {
    n /= 1024;
    unit += 1;
  }
  return `${n.toLocaleString(locale, { maximumFractionDigits: n < 100 && unit > 0 ? 1 : 0 })} ${units[unit]}`;
}
