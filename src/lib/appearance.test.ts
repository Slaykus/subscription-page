import { describe, expect, it, vi } from "vitest";

import { fetchCabinetAppearance, mergeAppearance, rememberedCabinetAppearance, sanitize, shaderStops, supportedCss, withBranding } from "./appearance";

describe("mergeAppearance", () => {
  it("takes each field from the first layer that has it", () => {
    const explicit = { primaryColor: "#ff0000", brandName: null };
    const shop = { primaryColor: "#00ff00", brandName: "Shop", backgroundMode: "SOLID" as const };
    expect(mergeAppearance(explicit, shop)).toEqual({ primaryColor: "#ff0000", brandName: "Shop", backgroundMode: "SOLID", logoUrls: [] });
  });

  it("merges theme colors one by one", () => {
    const look = mergeAppearance({ themeColors: { foreground: "#000000" } }, { themeColors: { foreground: "#ffffff", tint: "#000000" } });
    expect(look.themeColors).toEqual({ foreground: "#000000", tint: "#000000" });
  });

  it("keeps every layer's logo in order, so a dead one gives way to the next", () => {
    const look = mergeAppearance({ logoUrl: "https://own/logo.svg" }, { logoUrl: "https://cabinet/logo" });
    expect(look.logoUrl).toBe("https://own/logo.svg");
    const config = { locales: ["en"], brandingSettings: { title: "Panel", logoUrl: "https://panel/logo.svg" }, svgLibrary: {}, platforms: {} };
    expect(withBranding(config, look).brandingSettings.logoUrls).toEqual(["https://own/logo.svg", "https://cabinet/logo", "https://panel/logo.svg"]);
  });
});

describe("shaderStops", () => {
  it("is the cabinet's default background without any colors", () => {
    expect(shaderStops({})).toEqual(["#12101a", "#172028", "#142030", "#0f1023"]);
  });

  it("keeps explicit tones and derives the missing ones from the base", () => {
    const stops = shaderStops({ shaderBase: "#101820", shaderTones: ["#202020", null, null] });
    expect(stops[0]).toBe("#101820");
    expect(stops[1]).toBe("#202020");
    expect(stops).toHaveLength(4);
  });
});

describe("fetchCabinetAppearance and rememberedCabinetAppearance", () => {
  const answer = { brand_name: "Shop", primary_color: "#a78bfa", shader_base: null, shader_tones: null, shader_enabled: true, has_logo: true, has_favicon: false };

  it("reads the cabinet's look through its proxy and remembers it", async () => {
    localStorage.clear();
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(answer)));
    vi.stubGlobal("fetch", fetchMock);
    const look = await fetchCabinetAppearance("https://cabinet.example");
    expect(fetchMock.mock.calls[0][0]).toBe("https://cabinet.example/api/appearance/cabinet");
    expect(look).toMatchObject({ brandName: "Shop", primaryColor: "#a78bfa" });
    expect(look?.logoUrl).toMatch(/^https:\/\/cabinet\.example\/api\/appearance\/cabinet\/logo\?v=/);
    expect(rememberedCabinetAppearance()).toMatchObject({ brandName: "Shop", primaryColor: "#a78bfa" });
    vi.unstubAllGlobals();
  });

  it("takes the cabinet's background mode, theme and the part of its CSS this page has", async () => {
    localStorage.clear();
    const themed = {
      ...answer,
      background_mode: "STATIC",
      theme_colors: { foreground: "#101010", tint: "#000000" },
      custom_css: ":root { --radius-card: 8px } .bottom-nav { display: none }",
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(themed))));
    expect(await fetchCabinetAppearance("https://cabinet.example")).toMatchObject({
      backgroundMode: "STATIC",
      themeColors: { foreground: "#101010", tint: "#000000" },
      customCss: ":root{--radius-card:8px}",
    });
    expect(rememberedCabinetAppearance()?.customCss).toBe(":root{--radius-card:8px}");
    vi.unstubAllGlobals();
  });

  it("is null while the cabinet is down, and nothing is remembered on a first visit", async () => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    expect(await fetchCabinetAppearance("https://cabinet.example")).toBeNull();
    expect(rememberedCabinetAppearance()).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("sanitize", () => {
  it("drops fields that don't hold what they should", () => {
    expect(
      sanitize({ brandName: "  ", primaryColor: "red", shaderBase: "#12", shaderTones: ["#101010", "nope"], logoUrl: "javascript:alert(1)", shaderEnabled: "yes", backgroundMode: "BLUR", themeColors: { foreground: "red", sidebar: "#000000" }, customCss: ".x { color: red }" }),
    ).toEqual({ shaderTones: ["#101010", null] });
  });

  it("keeps valid ones", () => {
    expect(sanitize({ brandName: "My VPN", primaryColor: "#A78BFA", logoUrl: "https://x.example/l.svg", shaderEnabled: false })).toMatchObject({
      brandName: "My VPN",
      primaryColor: "#A78BFA",
      logoUrl: "https://x.example/l.svg",
      backgroundMode: "SOLID",
    });
  });

  it("prefers the background mode to the older shader switch", () => {
    expect(sanitize({ backgroundMode: "STATIC", shaderEnabled: true }).backgroundMode).toBe("STATIC");
    expect(sanitize({ shaderEnabled: true }).backgroundMode).toBe("ANIMATED");
  });

  it("keeps only the theme colors this page has", () => {
    expect(sanitize({ themeColors: { foreground: "#111111", tint: "#00000080", sidebar: "#ffffff", error: "red" } }).themeColors).toEqual({
      foreground: "#111111",
      tint: "#00000080",
    });
  });
});

describe("supportedCss", () => {
  it("keeps the page's variables set on :root or html", () => {
    expect(supportedCss(":root, html { --color-foreground: #111; --radius-card: 8px; }")).toBe(":root{--color-foreground:#111;--radius-card:8px}");
  });

  it("drops the cabinet's selectors, other properties and unknown variables", () => {
    const css = `
      /* the cabinet's nav */
      .bottom-nav { background: red; }
      :root { color: red; --sidebar-width: 20px; --color-primary: #ff0000 }
      body { --color-foreground: #000; }
    `;
    expect(supportedCss(css)).toBe(":root{--color-primary:#ff0000}");
  });

  it("drops what applies only somewhere or loads anything", () => {
    const css = `
      @import url("https://evil.example/x.css");
      @media (min-width: 600px) { :root { --color-foreground: #000 } }
      :root { --color-surface: url(https://evil.example/p.png); --color-well: #0000003d }
    `;
    expect(supportedCss(css)).toBe(":root{--color-well:#0000003d}");
  });

  it("gives nothing for CSS with nothing this page has", () => {
    expect(supportedCss(".card { border-radius: 0 }")).toBeUndefined();
    expect(supportedCss(42)).toBeUndefined();
  });
});
