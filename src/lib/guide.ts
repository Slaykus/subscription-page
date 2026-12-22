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
  block: PanelBlock;
  external: PanelButton[];
  deepLinks: PanelButton[];
}

/**
 * Every block of the guide as a step, in its order. The external links before the first adding block are the app's
 * stores; without such a block only the first of them is, and fallbackAdd follows it: a customer needs the
 * subscription whatever the guide says.
 */
export function guideSteps(blocks: PanelBlock[], fallbackAdd: PanelBlock): GuideStep[] {
  const isExternal = (b: PanelButton) => b.type === "external";
  const hasStore = (block: PanelBlock) => block.buttons.some(isExternal);
  const firstAdd = blocks.findIndex(adds);
  const firstStore = blocks.findIndex(hasStore);
  const kindAt = (block: PanelBlock, i: number): StepKind => {
    if (adds(block)) return "add";
    return hasStore(block) && (firstAdd === -1 ? i === firstStore : i < firstAdd) ? "install" : "text";
  };
  const toStep = (kind: StepKind, block: PanelBlock): GuideStep => ({
    kind,
    block,
    external: block.buttons.filter(isExternal),
    deepLinks: block.buttons.filter((b) => b.type === "subscriptionLink"),
  });
  const steps = blocks.map((block, i) => toStep(kindAt(block, i), block));
  if (firstAdd === -1) steps.splice(firstStore === -1 ? steps.length : firstStore + 1, 0, toStep("add", fallbackAdd));
  return steps;
}

/**
 * An app's blocks by stage: up to the first one that adds the subscription the install, through the last such one
 * the adding, what follows (connect, pick a server) the finish.
 */
export function splitBlocks(blocks: PanelBlock[]) {
  const first = blocks.findIndex(adds);
  if (first === -1) return { install: blocks, add: [], done: [] };
  const last = blocks.findLastIndex(adds);
  return { install: blocks.slice(0, first), add: blocks.slice(first, last + 1), done: blocks.slice(last + 1) };
}

/** Store links for the install step: every external button before the adding, else the first one anywhere. */
export function installLinks(blocks: PanelBlock[]): PanelButton[] {
  const external = (list: PanelBlock[]) => list.flatMap((b) => b.buttons).filter((b) => b.type === "external");
  const first = blocks.findIndex(adds);
  const own = first === -1 ? [] : external(blocks.slice(0, first));
  return own.length ? own : external(blocks).slice(0, 1);
}

/** The button that opens the app with the subscription, if the config has one. */
export function addButton(blocks: PanelBlock[]): PanelButton | undefined {
  return blocks.flatMap((b) => b.buttons).find((b) => b.type === "subscriptionLink");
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
