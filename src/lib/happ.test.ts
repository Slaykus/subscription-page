import * as cryptoHapp from "@kastov/cryptohapp";
import { describe, expect, it, vi } from "vitest";

import { appBuilding, deepLink } from "./guide";
import { linkToOpen, opener } from "./telegram";
import type { AppConfig, PanelApp } from "./panel";

const sub = "https://sp.example.invalid/example123";
const template = "{{HAPP_CRYPT4_LINK}}";
const app: PanelApp = { name: "Happ", blocks: [{ title: {}, description: {}, buttons: [{ type: "subscriptionLink", text: {}, link: template }] }] };
const config: AppConfig = { locales: ["en"], brandingSettings: { title: "" }, svgLibrary: {}, platforms: { macos: { displayName: {}, apps: [app] } } };

describe("Happ import", () => {
  it.each(["3", "4"])("generates one full URI for crypt%s", (version) => {
    const key = "{{HAPP_CRYPT" + version + "_LINK}}";
    const prefix = "happ://crypt" + version + "/";
    const result = deepLink(key, sub);
    expect(result.startsWith(prefix)).toBe(true);
    expect(result.slice(prefix.length)).toMatch(/^[a-zA-Z0-9+/_=-]+$/);
    expect(result).not.toContain(sub);
    expect(deepLink(prefix + key, sub)).toBe(result);
  });

  it("uses only the current subscription and allowed button for the Mini App handoff", () => {
    const href = deepLink(template, sub);
    const target = opener(href, "https://connect.example.invalid/example123#tgWebAppPlatform=ios");
    expect(target?.event).toBe("web_app_open_link");
    const hash = new URL((target!.data as { url: string }).url).hash;
    expect(hash).toBe("#open=happ-v4");
    expect(linkToOpen(hash)).toBeNull();
    const second = sub + "second";
    const otherLink = linkToOpen(hash, second)!;
    expect(otherLink).toMatch(/^happ:\/\/crypt4\//);
    expect(otherLink).not.toBe(href);
    expect(appBuilding(config, second, otherLink)).toBe(app);
    expect(appBuilding(config, second, href)).toBeUndefined();
    expect(appBuilding({ ...config, platforms: {} }, second, otherLink)).toBeUndefined();
    expect(appBuilding(config, second, "happ://crypt4/arbitrary")).toBeUndefined();
  });

  it("falls back to copying when the link cannot be generated", () => {
    const make = vi.spyOn(cryptoHapp, "createHappCryptoLink").mockReturnValueOnce(null);
    try {
      expect(deepLink(template, sub + "/unavailable")).toBe("");
    } finally {
      make.mockRestore();
    }
  });

  it("does not navigate on unknown templates or missing subscriptions", () => {
    expect(deepLink(template, "")).toBe("");
    expect(deepLink("{{HAPP_CRYPT0_LINK}}", sub)).toBe("");
    expect(deepLink("%7B%7BHAPP_CRYPT4_LINK%7D%7D", sub)).toBe("");
  });

  it("preserves regular templates and the exact subscription URL", () => {
    const url = sub + "?data=%7B%7B";
    expect(deepLink("incy://import/{{SUBSCRIPTION_LINK}}", url)).toBe("incy://import/" + url);
  });
});
