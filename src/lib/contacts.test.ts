import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchContacts, rememberedContacts, resolveLinks, type Contacts } from "./contacts";

const OPEN: Contacts = { supportUrl: "https://t.me/help", serviceOpen: true, purchasesOpen: true };
const EXTRAS = { cabinetUrl: "https://cab.example", renewUrl: "https://cab.example/purchase" };

describe("resolveLinks", () => {
  it("takes remnashop.json first, then the shop, then the panel's support", () => {
    expect(resolveLinks({ ...EXTRAS, botUrl: "https://t.me/own", supportUrl: "https://own.example/help" }, OPEN, "https://panel.example")).toEqual({
      renewUrl: "https://cab.example/purchase",
      botUrl: "https://t.me/own",
      cabinetUrl: "https://cab.example",
      supportUrl: "https://own.example/help",
      canBuy: true,
    });
    expect(resolveLinks({}, OPEN, "https://panel.example")).toMatchObject({ botUrl: undefined, supportUrl: "https://t.me/help" });
    expect(resolveLinks({}, null, "https://panel.example").supportUrl).toBe("https://panel.example");
  });

  it("shows the bot only when remnashop.json names it", () => {
    expect(resolveLinks(EXTRAS, OPEN).botUrl).toBeUndefined();
    expect(resolveLinks({ ...EXTRAS, botUrl: "https://t.me/own" }, OPEN)).toMatchObject({ botUrl: "https://t.me/own", cabinetUrl: "https://cab.example" });
    expect(resolveLinks({ botUrl: "https://t.me/own" }, null).botUrl).toBe("https://t.me/own");
  });

  it("a restricted shop keeps only support, even links set by hand", () => {
    const links = resolveLinks({ ...EXTRAS, botUrl: "https://t.me/own" }, { ...OPEN, serviceOpen: false, purchasesOpen: false });
    expect(links).toEqual({ renewUrl: undefined, botUrl: undefined, cabinetUrl: undefined, supportUrl: "https://t.me/help", canBuy: false });
  });

  it("payments off take away renewing only", () => {
    const links = resolveLinks(EXTRAS, { ...OPEN, purchasesOpen: false });
    expect(links.renewUrl).toBeUndefined();
    expect(links.canBuy).toBe(false);
    expect(links.cabinetUrl).toBe("https://cab.example");
  });

  it("without word from the shop everything set stays", () => {
    expect(resolveLinks(EXTRAS, null).renewUrl).toBe("https://cab.example/purchase");
  });

  it("renews this subscription in the cabinet unless a renew link is set", () => {
    const cabinet = { cabinetUrl: "https://cab.example", botUrl: "https://t.me/own" };
    expect(resolveLinks(cabinet, null, undefined, "https://sub.example/AbC-1").renewUrl).toBe("https://cab.example/?link=AbC-1&renew=1");
    expect(resolveLinks(cabinet, null).renewUrl).toBe("https://cab.example");
    expect(resolveLinks(EXTRAS, null, undefined, "https://sub.example/AbC-1").renewUrl).toBe("https://cab.example/purchase");
  });

  it("renews in the bot when there is no renew link or cabinet", () => {
    expect(resolveLinks({ botUrl: "https://t.me/own" }, null).renewUrl).toBe("https://t.me/own");
    expect(resolveLinks({ botUrl: "https://t.me/own" }, { ...OPEN, purchasesOpen: false }).renewUrl).toBeUndefined();
  });
});

describe("fetchContacts", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("reads and remembers the shop's answer, checking its links", async () => {
    const body = { bot_username: "shop_bot", support_url: "javascript:alert(1)", service_open: true, purchases_open: false };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body))));
    const expected = { supportUrl: undefined, serviceOpen: true, purchasesOpen: false };
    expect(await fetchContacts("https://cab.example")).toEqual(expected);
    expect(rememberedContacts()).toEqual(expected);
  });

  it("is null when the cabinet is down, and remembers nothing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect(await fetchContacts("https://cab.example")).toBeNull();
    expect(rememberedContacts()).toBeNull();
  });
});
