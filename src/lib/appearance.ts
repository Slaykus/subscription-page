import { deriveTheme } from "./color";
import type { AppConfig } from "./panel";
import { resolveShaderStops } from "./shaderPalette";

/** The look, as remnashop.json sets it or the shop's cabinet appearance gives it; an empty field falls through. */
export interface Appearance {
  brandName?: string | null;
  logoUrl?: string | null;
  // every logo the layers name, best first: a later one shows when an earlier fails to load (its host is down)
  logoUrls?: string[];
  faviconUrl?: string | null;
  // the phone's browser bar; else the shader's base
  themeColor?: string | null;
  primaryColor?: string | null;
  backgroundMode?: BackgroundMode;
  shaderBase?: string | null;
  shaderTones?: (string | null)[] | null;
  // the cabinet's theme: only the variables this page has
  themeColors?: Record<string, string>;
  // only :root/html declarations of those variables, rebuilt as one rule
  customCss?: string;
}

export type BackgroundMode = "ANIMATED" | "STATIC" | "SOLID";
const BACKGROUND_MODES: readonly BackgroundMode[] = ["ANIMATED", "STATIC", "SOLID"];

// the cabinet's theme colors, declared with the same names in styles.css
const THEME_COLORS: ReadonlySet<string> = new Set([
  "foreground",
  "muted-foreground",
  "surface",
  "popover",
  "border",
  "glass-border",
  "tint",
  "well",
  "success",
  "warning",
  "error",
]);
// what a custom CSS may set here: the variables the page paints with; a selector or property of the cabinet's markup
// has nothing to match on this page (--color-canvas is covered by the background, set inline)
const CSS_VARIABLES: ReadonlySet<string> = new Set([
  ...[...THEME_COLORS].map((name) => `--color-${name}`),
  "--color-primary",
  "--color-primary-hover",
  "--color-primary-foreground",
  "--color-accent",
  "--radius-card",
]);
const ROOT_SELECTORS: ReadonlySet<string> = new Set([":root", "html"]);

interface ShopAppearance {
  brand_name: string | null;
  primary_color: string | null;
  shader_base: string | null;
  shader_tones: (string | null)[] | null;
  shader_enabled: boolean;
  // absent before Remnashop 1.3
  background_mode?: BackgroundMode;
  theme_colors?: Record<string, string>;
  custom_css?: string | null;
  has_logo: boolean;
  has_favicon: boolean;
}

// a first visit waits this long for the cabinet, then shows with what it has
const CABINET_TIMEOUT_MS = 2000;
const STORAGE_KEY = "subpage_cabinet_appearance";

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (value: unknown) => (typeof value === "string" && HEX.test(value) ? value : undefined);
const HEX_ALPHA = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;

function themeColors(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const colors = Object.entries(value).filter(
    ([name, color]) => THEME_COLORS.has(name) && typeof color === "string" && HEX_ALPHA.test(color),
  );
  return colors.length ? Object.fromEntries(colors) : undefined;
}

// a value that can't leave its declaration or load anything
const SAFE_VALUE = /^[^;{}<>\\]+$/;

/** The custom CSS's top-level :root/html declarations of this page's variables, as one rule; the rest dropped. */
export function supportedCss(css: unknown): string | undefined {
  if (typeof css !== "string") return undefined;
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const declarations = new Map<string, string>();
  let depth = 0;
  let start = 0;
  let selector = "";
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === "{") {
      if (depth === 0) {
        selector = source.slice(start, i);
        start = i + 1;
      }
      depth++;
    } else if (char === "}" && depth > 0) {
      depth--;
      if (depth > 0) continue;
      const body = source.slice(start, i);
      start = i + 1;
      // a nested block (@media, &:hover) applies only somewhere: the page can't tell where
      const selectors = selector.split(",").map((part) => part.trim());
      if (body.includes("{") || !selectors.every((part) => ROOT_SELECTORS.has(part))) continue;
      for (const declaration of body.split(";")) {
        const colon = declaration.indexOf(":");
        if (colon < 0) continue;
        const name = declaration.slice(0, colon).trim();
        const value = declaration.slice(colon + 1).trim();
        if (CSS_VARIABLES.has(name) && SAFE_VALUE.test(value) && !/url\(|@import/i.test(value))
          declarations.set(name, value);
      }
    } else if (char === ";" && depth === 0) {
      // a top-level @import or @charset
      start = i + 1;
    }
  }
  if (!declarations.size) return undefined;
  return `:root{${[...declarations].map(([name, value]) => `${name}:${value}`).join(";")}}`;
}

function backgroundMode(look: Record<string, unknown>): BackgroundMode | undefined {
  const mode = look.backgroundMode;
  if (BACKGROUND_MODES.includes(mode as BackgroundMode)) return mode as BackgroundMode;
  // remnashop.json and stored looks from before the modes; off was a plain color then
  if (typeof look.shaderEnabled === "boolean") return look.shaderEnabled ? "ANIMATED" : "SOLID";
  return undefined;
}
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);
// a full http(s) address: where the page sends the customer or reads the cabinet
export const absoluteUrl = (value: unknown): string | undefined =>
  typeof value === "string" && /^https?:\/\/[^/\s]+/i.test(value) ? url(value) : undefined;

// an image: a full address or one next to the page (/assets/logo.svg)
const url = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  try {
    const parsed = new URL(value, location.href);
    return ["https:", "http:"].includes(parsed.protocol) ? value : undefined;
  } catch {
    return undefined;
  }
};

/** Only the fields that hold what they should: a typo in remnashop.json falls through instead of breaking the page. */
export function sanitize(raw: unknown): Appearance {
  if (!raw || typeof raw !== "object") return {};
  const look = raw as Record<string, unknown>;
  const tones = Array.isArray(look.shaderTones) ? look.shaderTones.slice(0, 3).map((t) => hex(t) ?? null) : undefined;
  return {
    brandName: text(look.brandName),
    logoUrl: url(look.logoUrl),
    faviconUrl: url(look.faviconUrl),
    themeColor: hex(look.themeColor),
    primaryColor: hex(look.primaryColor),
    backgroundMode: backgroundMode(look),
    shaderBase: hex(look.shaderBase),
    shaderTones: tones,
    themeColors: themeColors(look.themeColors),
    customCss: supportedCss(look.customCss),
  };
}

/** The look the cabinet gave on an earlier visit, if any. */
export function rememberedCabinetAppearance(): Appearance | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/**
 * The web cabinet's appearance, through the cabinet's own proxy (its /api/ is the shop's /api/v1/), so the page
 * names only the cabinet's public address, never the shop's. Null when it is down, slow or refuses CORS.
 */
export async function fetchCabinetAppearance(cabinetUrl: string): Promise<Appearance | null> {
  const base = `${cabinetUrl.replace(/\/+$/, "")}/api/appearance/cabinet`;
  try {
    const res = await fetch(base, { signal: AbortSignal.timeout(CABINET_TIMEOUT_MS) });
    if (!res.ok) return null;
    const shop: ShopAppearance = await res.json();
    // a fresh version per load, as the cabinet does: a replaced image shows at once
    const version = Date.now();
    const look = sanitize({
      brandName: shop.brand_name,
      logoUrl: shop.has_logo ? `${base}/logo?v=${version}` : undefined,
      faviconUrl: shop.has_favicon ? `${base}/favicon?v=${version}` : undefined,
      primaryColor: shop.primary_color,
      backgroundMode: shop.background_mode,
      shaderEnabled: shop.shader_enabled,
      shaderBase: shop.shader_base,
      shaderTones: shop.shader_tones,
      themeColors: shop.theme_colors,
      customCss: shop.custom_css,
    });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(look));
    } catch {
      // private mode: no memory between visits
    }
    return look;
  } catch {
    return null;
  }
}

/** Field by field, the first that has a value; every layer's logo kept in order for the fallbacks. */
export function mergeAppearance(...layers: Appearance[]): Appearance {
  const logoUrls = [...new Set(layers.map((layer) => layer.logoUrl).filter((u): u is string => !!u))];
  const out: Appearance = { logoUrls };
  for (const layer of [...layers].reverse()) {
    for (const [key, value] of Object.entries(layer) as [keyof Appearance, never][]) {
      if (value !== null && value !== undefined && key !== "logoUrls") out[key] = value;
    }
  }
  // color by color: remnashop.json can change one and keep the cabinet's others
  const colors = Object.assign({}, ...[...layers].reverse().map((layer) => layer.themeColors ?? {}));
  if (Object.keys(colors).length) out.themeColors = colors;
  return out;
}

export function shaderStops(look: Appearance): string[] {
  return resolveShaderStops(look.primaryColor ?? null, { base: look.shaderBase ?? null, tones: look.shaderTones ?? null });
}

/** The panel config's branding under the shop's name; its logo last among the logos to try. */
export function withBranding(config: AppConfig, look: Appearance): AppConfig {
  const panelLogo = config.brandingSettings.logoUrl;
  return {
    ...config,
    brandingSettings: {
      ...config.brandingSettings,
      title: look.brandName || config.brandingSettings.title,
      logoUrls: [...new Set([...(look.logoUrls ?? []), ...(panelLogo ? [panelLogo] : [])])],
    },
  };
}

const THEME_PROPERTIES = ["--color-primary", "--color-primary-foreground", "--color-primary-hover", "--color-accent"] as const;

/** The accent and what derives from it, the tab's title and icon, the browser bar's colour. */
export function applyAppearance(look: Appearance) {
  const root = document.documentElement.style;
  if (look.primaryColor) {
    const theme = deriveTheme(look.primaryColor);
    root.setProperty("--color-primary", theme.primary);
    root.setProperty("--color-primary-foreground", theme.primaryForeground);
    root.setProperty("--color-primary-hover", theme.primaryHover);
    root.setProperty("--color-accent", theme.accent);
  } else {
    for (const property of THEME_PROPERTIES) root.removeProperty(property);
  }
  if (look.brandName) document.title = look.brandName;
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (look.faviconUrl && icon) {
    // the shop's icon may not be an SVG
    icon.removeAttribute("type");
    icon.href = look.faviconUrl;
  }
  const background = shaderStops(look)[0];
  // the solid background, and what shows before the shader's first frame
  document.documentElement.style.backgroundColor = background;
  // set by hand, else the background's
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", look.themeColor ?? background);
  for (const name of THEME_COLORS) root.removeProperty(`--color-${name}`);
  for (const [name, value] of Object.entries(look.themeColors ?? {})) root.setProperty(`--color-${name}`, value);
  applyCustomCss(look.customCss ?? "");
}

const CUSTOM_CSS_ELEMENT_ID = "custom-css";

// last in <head>, as the cabinet's: it wins over the page's own styles at equal specificity
function applyCustomCss(css: string) {
  let element = document.getElementById(CUSTOM_CSS_ELEMENT_ID);
  if (!css) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement("style");
    element.id = CUSTOM_CSS_ELEMENT_ID;
  }
  element.textContent = css;
  document.head.append(element);
}
