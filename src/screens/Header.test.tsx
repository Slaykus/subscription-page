import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Links } from "../lib/contacts";
import { LangContext, pluralTranslator, translator } from "../lib/i18n";
import type { AppConfig, Subscription } from "../lib/panel";
import { Home } from "./Home";
import { Header } from "./parts";

const CABINET = "https://cab.example";
const BOT = "https://t.me/own";
const config: AppConfig = {
  locales: ["ru", "en"],
  brandingSettings: { title: "Shop", logoUrl: "https://cab.example/logo.png" },
  svgLibrary: {},
  platforms: {},
};
const sub: Subscription = {
  username: "u",
  userStatus: "ACTIVE",
  isActive: true,
  daysLeft: 5,
  expiresAt: "2030-01-01T00:00:00Z",
  trafficUsedBytes: "0",
  trafficLimitBytes: "0",
  subscriptionUrl: "https://sub.example/abc",
};

let root: Root;
let host: HTMLDivElement;
const show = (node: ReactNode) =>
  act(async () =>
    root.render(<LangContext.Provider value={{ lang: "ru", t: translator("ru"), tn: pluralTranslator("ru") }}>{node}</LangContext.Provider>),
  );
const header = (links: Partial<Links>) => show(<Header config={config} links={{ canBuy: true, ...links }} onLang={() => undefined} />);
const count = (href: string) => host.querySelectorAll(`a[href="${href}"]`).length;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "Image",
    class {
      onload?: () => void;
      set src(_: string) {
        this.onload?.();
      }
    },
  );
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("Header", () => {
  it("leads to the cabinet, not the bot, when the shop has both", async () => {
    await header({ cabinetUrl: CABINET, botUrl: BOT });
    expect([count(CABINET), count(BOT)]).toEqual([1, 0]);
    expect(host.textContent).toContain("Личный кабинет");
  });

  it("puts the bot in the cabinet's place when there is no cabinet", async () => {
    await header({ botUrl: BOT });
    expect(count(BOT)).toBe(1);
    expect(host.textContent).toContain("Открыть бота");
  });

  it("keeps language and support alone when the shop has neither", async () => {
    await header({ supportUrl: "https://t.me/help" });
    expect(host.querySelectorAll("a")).toHaveLength(1);
    expect(count("https://t.me/help")).toBe(1);
    expect(host.querySelector('button[aria-label="Язык"]')).not.toBeNull();
  });

  it("shows the logo uncropped", async () => {
    await header({});
    expect(host.querySelector("img")!.className).not.toContain("rounded");
  });
});

describe("Home", () => {
  // the phone's and the computer's layouts are both in the page, CSS shows one
  const home = (links: Partial<Links>, over: Partial<Subscription> = {}) =>
    show(<Home config={config} sub={{ ...sub, ...over }} links={{ canBuy: true, ...links }} here={null} onStart={() => undefined} onLang={() => undefined} />);

  it("links to the bot under the subscription only beside a cabinet", async () => {
    await home({ cabinetUrl: CABINET, botUrl: BOT });
    expect([count(CABINET), count(BOT)]).toEqual([2, 2]);
    await home({ botUrl: BOT });
    expect(count(BOT)).toBe(2);
    await home({ cabinetUrl: CABINET });
    expect([count(CABINET), count(BOT)]).toEqual([2, 0]);
  });

  it("renews a working subscription from its card, one that doesn't work from the big button", async () => {
    const RENEW = "https://cab.example/?link=abc&renew=1";
    const labels = () => [...host.querySelectorAll("a")].filter((a) => a.getAttribute("href") === RENEW).map((a) => a.textContent);
    await home({ renewUrl: RENEW });
    expect(labels()).toEqual(["Продлить", "Продлить"]);
    await home({ renewUrl: RENEW }, { userStatus: "EXPIRED", expiresAt: "2020-01-01T00:00:00Z" });
    expect(labels()).toEqual(["Продлить подписку", "Продлить подписку"]);
    await home({ renewUrl: RENEW }, { expiresAt: "2099-01-01T00:00:00Z" });
    expect(labels()).toEqual([]);
    await home({});
    expect(host.textContent).not.toContain("Продлить");
  });
});
